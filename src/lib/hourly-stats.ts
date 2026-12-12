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

/**
 * Fasst Termine am selben Ort und Tag zusammen, deren Zeiten sich überschneiden, und zählt jede
 * Person einmal. Termine ohne Uhrzeit bleiben einzeln. Neueste Tage zuerst, am Tag nach Uhrzeit.
 */
export function buildHourlyStats(slots: StatSlot[]): HourlyRow[] {
  const groups = new Map<string, StatSlot[]>();
  for (const s of slots) {
    const k = `${s.date}|${normLocation(s.location)}`;
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  const rows: HourlyRow[] = [];
  for (const list of groups.values()) {
    const timed = list
      .filter((s) => s.start && s.end)
      .sort((a, b) => a.start!.localeCompare(b.start!));
    const clusters: StatSlot[][] = [];
    let end = "";
    for (const s of timed) {
      const last = clusters[clusters.length - 1];
      if (last && s.start! < end) {
        last.push(s);
        if (s.end! > end) end = s.end!;
      } else {
        clusters.push([s]);
        end = s.end!;
      }
    }
    for (const s of list.filter((x) => !(x.start && x.end))) clusters.push([s]);
    for (const c of clusters) {
      const people = new Map<string, boolean>();
      for (const s of c) for (const p of s.persons) people.set(p.key, p.adult);
      const adults = [...people.values()].filter(Boolean).length;
      rows.push({
        location: c[0]!.location,
        date: c[0]!.date,
        start: c[0]!.start,
        end: c.reduce<string | null>((m, s) => (s.end && (!m || s.end > m) ? s.end : m), null),
        labels: [...new Set(c.map((s) => s.label))],
        children: people.size - adults,
        adults,
        open: c.reduce((n, s) => n + s.open, 0),
      });
    }
  }
  return rows.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      (a.start ?? "99").localeCompare(b.start ?? "99") ||
      a.location.localeCompare(b.location),
  );
}
