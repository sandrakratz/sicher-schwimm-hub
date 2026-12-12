// Anwesenheit pro Stunde für die Bäder: parallele Termine am selben Ort zusammenfassen und
// Kinder/Erwachsene zählen. Reine Logik, ohne Datenbank (Tests in hourly-stats.test.ts).

import { ageOn } from "@/lib/reports";

/** Eine anwesende Person. `key` macht sie eindeutig, damit niemand doppelt zählt
 *  (z. B. Trainer:in, die beim Kurs und beim parallelen Mitgliederschwimmen eingetragen ist). */
export type SlotPerson = { key: string; adult: boolean };

/** Ein Termin (Kursstunde oder Mitgliederschwimmen) mit den Anwesenden. */
export type StatSlot = {
  location: string;
  date: string;
  /** „HH:MM“ oder null, wenn keine Uhrzeit hinterlegt ist */
  start: string | null;
  end: string | null;
  label: string;
  persons: SlotPerson[];
  /** Personen, deren Anwesenheit noch nicht erfasst ist (nicht mitgezählt) */
  open: number;
};

export type HourlyRow = {
  location: string;
  date: string;
  start: string | null;
  end: string | null;
  labels: string[];
  children: number;
  adults: number;
  open: number;
};

/** Volljährig am Tag? Ohne Geburtsdatum entscheidet `fallbackAdult`. */
export function isAdultOn(dob: string | null | undefined, day: string, fallbackAdult: boolean) {
  const age = ageOn(dob ?? null, day);
  return age == null ? fallbackAdult : age >= 18;
}

/** Ort vergleichbar machen: Groß-/Kleinschreibung und Leerzeichen (auch geschützte) egal. */
export const normLocation = (s: string | null | undefined) =>
  String(s ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

const pad = (n: number) => String(n).padStart(2, "0");
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Volle Uhrzeit-Stunden, in die ein Termin hineinreicht, z. B. 11:30–12:15 → [11, 12]. */
export function hoursOf(start: string, end: string): number[] {
  const from = Math.floor(minutes(start) / 60);
  const to = Math.ceil(minutes(end) / 60);
  const out: number[] = [];
  for (let h = from; h < Math.max(to, from + 1); h++) out.push(h);
  return out;
}

/**
 * Zählt je Ort, Tag und voller Stunde (11:00–12:00, 12:00–13:00 …), wer im Bad war: alle Termine,
 * die in diese Stunde hineinreichen, zusammen; jede Person einmal. Termine ohne Uhrzeit stehen
 * einzeln. Neueste Tage zuerst, am Tag nach Uhrzeit.
 */
export function buildHourlyStats(slots: StatSlot[]): HourlyRow[] {
  const buckets = new Map<string, { hour: number | null; slots: StatSlot[] }>();
  let untimed = 0;
  for (const s of slots) {
    const hours = s.start && s.end ? hoursOf(s.start, s.end) : [null];
    for (const h of hours) {
      const k = `${s.date}|${normLocation(s.location)}|${h ?? `ohne-${untimed++}`}`;
      const b = buckets.get(k) ?? { hour: h, slots: [] };
      b.slots.push(s);
      buckets.set(k, b);
    }
  }
  const rows: HourlyRow[] = [];
  for (const { hour, slots: c } of buckets.values()) {
    const people = new Map<string, boolean>();
    for (const s of c) for (const p of s.persons) people.set(p.key, p.adult);
    const adults = [...people.values()].filter(Boolean).length;
    rows.push({
      location: c[0]!.location,
      date: c[0]!.date,
      start: hour == null ? null : `${pad(hour)}:00`,
      end: hour == null ? null : `${pad(hour + 1)}:00`,
      labels: [...new Set(c.map((s) => s.label))],
      children: people.size - adults,
      adults,
      open: c.reduce((n, s) => n + s.open, 0),
    });
  }
  return rows.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      (a.start ?? "99").localeCompare(b.start ?? "99") ||
      a.location.localeCompare(b.location),
  );
}

/** Name vergleichbar machen (Groß-/Kleinschreibung und Leerzeichen egal). */
const normName = normLocation;

export type KnownPerson = { id: string; name: string; dob?: string | null };

/**
 * Ist eine Teilnehmerin des Mitgliederschwimmens zugleich Trainer:in oder Juniortrainer:in?
 * Dann bekommt sie deren Schlüssel und zählt in der Stunde nur einmal. Vergleich über den vollen
 * Namen; bei Juniortrainer:innen zusätzlich über das Geburtsdatum, sofern es bekannt ist.
 */
export function teamKeyFor(
  name: string,
  dob: string | null | undefined,
  juniors: KnownPerson[],
  trainers: KnownPerson[],
): string | null {
  const n = normName(name);
  if (!n) return null;
  const j = juniors.find(
    (x) => normName(x.name) === n && (!dob || !x.dob || x.dob.slice(0, 10) === dob.slice(0, 10)),
  );
  if (j) return `j:${j.id}`;
  const t = trainers.find((x) => normName(x.name) === n);
  return t ? `t:${t.id}` : null;
}
