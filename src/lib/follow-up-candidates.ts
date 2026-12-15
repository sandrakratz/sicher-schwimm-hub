// Folgekurs-Kandidaten: aus den Buchungen je Kind ableiten, wer als Nächstes in welchen Kurs passt.
// Reine Rechenlogik ohne Datenbankzugriff (wird von der Verwaltungsseite und vom Excel-Export genutzt).

/** Skala wie `course_programs.min_swim_level`: 0 unbekannt, 2 Seepferdchen, 3 Bronze, 5 Silber, 6 Gold. */
export type SwimLevel = 0 | 2 | 3 | 5 | 6;

export const LEVEL_LABEL: Record<SwimLevel, string> = {
  0: "kein Abzeichen erfasst",
  2: "Seepferdchen",
  3: "Bronze",
  5: "Silber",
  6: "Gold",
};

export type BookingRow = {
  id: string;
  participant_name: string | null;
  date_of_birth: string | null;
  participant_email: string | null;
  participant_phone: string | null;
  status: string;
  exam_level: string | null;
  goal_reached: boolean | null;
  badge: string | null;
  belt_blocks: number | null;
  /** Mitglied laut Buchung (null = offen) und ob die Verwaltung das bestätigt hat */
  is_member: boolean | null;
  member_confirmed: boolean;
  course_name: string;
  starts_on: string | null;
  ends_on: string | null;
  parent_name: string | null;
  contact_permission: boolean | null;
  request_level: string | null;
};

/** Wartelisteneintrag: `waiting` = wartet, `offered` = laufendes Platzangebot (Frist noch nicht vorbei). */
export type WaitingRow = {
  child_name: string | null;
  child_dob: string | null;
  status?: "waiting" | "offered";
  /** Nur bei `offered`: angebotener Kurs und Frist */
  offer_course?: string | null;
  offer_expires_at?: string | null;
};

export type Group = "wasserzeit" | "schwimmstarter" | "seepferdchen" | "bronze" | "aufbau";

export const GROUP_LABEL: Record<Group, string> = {
  wasserzeit: "Aus Wasserzeit – bereit für Schwimmstarter?",
  schwimmstarter: "Aus Schwimmstarter – bereit für Seepferdchen?",
  seepferdchen: "Seepferdchen noch offen",
  bronze: "Seepferdchen vorhanden – bereit für Bronze",
  aufbau: "Bronze/Silber/Gold vorhanden – Aufbaukurs",
};

/**
 * Welche Kursangebote (Name oder Slug) als Nächstes passen. Gilt für die Verwaltung („Folgekurse“)
 * und für die Abschlussmail. Wasserzeit: Schwimmstarter oder, solange das Alter passt, noch einmal
 * Wasserzeit (Vorstand 14.12.2026).
 */
export const NEXT_PROGRAM: Record<Group, RegExp> = {
  wasserzeit: /schwimmstarter|wasserzeit/i,
  schwimmstarter: /seepferdchen/i,
  seepferdchen: /seepferdchen/i,
  bronze: /bronze|aufbau/i,
  aufbau: /aufbau|bronze|silber|gold/i,
};

/**
 * Stufen der Übersicht „Folgekurse“ (Vorstand 15.12.2026). Bronze und Aufbau bleiben intern getrennt,
 * weil die Abschlussmail je nach Abzeichen andere Kurse vorschlägt; angezeigt werden sie zusammen.
 */
export type Stage = "wasserzeit" | "schwimmstarter" | "seepferdchen" | "fortgeschrittene";

export const STAGES: Stage[] = ["wasserzeit", "schwimmstarter", "seepferdchen", "fortgeschrittene"];

export const STAGE_LABEL: Record<Stage, string> = {
  wasserzeit: "Wasserzeit",
  schwimmstarter: "Schwimmstarter",
  seepferdchen: "Seepferdchen",
  fortgeschrittene: "Abzeichenkurs Fortgeschrittene",
};

export const STAGE_OF: Record<Group, Stage> = {
  wasserzeit: "wasserzeit",
  schwimmstarter: "schwimmstarter",
  seepferdchen: "seepferdchen",
  bronze: "fortgeschrittene",
  aufbau: "fortgeschrittene",
};

/** Kurse, die für die Kinder einer Stufe als Nächstes in Frage kommen. */
export const STAGE_NEXT: Record<Stage, RegExp> = {
  wasserzeit: NEXT_PROGRAM.wasserzeit,
  schwimmstarter: NEXT_PROGRAM.schwimmstarter,
  seepferdchen: NEXT_PROGRAM.seepferdchen,
  fortgeschrittene: NEXT_PROGRAM.aufbau,
};

/** Auslastung eines Kurses: bestätigte Buchungen, laufende Angebote, Kontingent (null = ohne Grenze). */
export type CourseLoad = { booked: number; reserved: number; capacity: number | null };

/** Freie Plätze (null = ohne Grenze) und um wie viele der Kurs überbucht ist. Wie `freeSlots` im Server. */
export function loadInfo(l: CourseLoad): { free: number | null; over: number } {
  if (l.capacity == null) return { free: null, over: 0 };
  const taken = l.booked + l.reserved;
  return { free: Math.max(0, l.capacity - taken), over: Math.max(0, taken - l.capacity) };
}

/** Zeile aus `course_participants` mit dieser Auswahl → `BookingRow`. */
export const BOOKING_ROW_SELECT =
  "id,participant_name,date_of_birth,participant_email,participant_phone,status,exam_level,goal_reached,badge,belt_blocks,is_member,member_confirmed,course_id,courses!course_participants_course_id_fkey(name,starts_on,ends_on),course_requests(parent_name,contact_permission,swimming_level)";

export type BookingRowRaw = {
  id: string;
  participant_name: string | null;
  date_of_birth: string | null;
  participant_email: string | null;
  participant_phone: string | null;
  status: string;
  exam_level: string | null;
  goal_reached: boolean | null;
  badge: string | null;
  belt_blocks: number | null;
  is_member: boolean | null;
  member_confirmed: boolean;
  course_id: string;
  courses: { name: string; starts_on: string | null; ends_on: string | null } | null;
  course_requests: {
    parent_name: string | null;
    contact_permission: boolean | null;
    swimming_level: string | null;
  } | null;
};

export function toBookingRow(r: BookingRowRaw): BookingRow {
  return {
    id: r.id,
    participant_name: r.participant_name,
    date_of_birth: r.date_of_birth,
    participant_email: r.participant_email,
    participant_phone: r.participant_phone,
    status: r.status,
    exam_level: r.exam_level,
    goal_reached: r.goal_reached,
    badge: r.badge,
    belt_blocks: r.belt_blocks,
    is_member: r.is_member,
    member_confirmed: r.member_confirmed,
    course_name: r.courses?.name ?? "—",
    starts_on: r.courses?.starts_on ?? null,
    ends_on: r.courses?.ends_on ?? null,
    parent_name: r.course_requests?.parent_name ?? null,
    contact_permission: r.course_requests?.contact_permission ?? null,
    request_level: r.course_requests?.swimming_level ?? null,
  };
}

/** Mitgliedschaft laut neuester Buchung mit Angabe (Anzeige in Liste, Dialog und Excel). */
export type MemberState = "bestätigt" | "angegeben" | "nein" | "offen";

export const MEMBER_LABEL: Record<MemberState, string> = {
  bestätigt: "Mitglied ✓",
  angegeben: "Mitglied (nicht bestätigt)",
  nein: "Nicht-Mitglied",
  offen: "Mitgliedschaft offen",
};

export type Candidate = {
  /** Name (klein, ohne Akzente) | Geburtsdatum; auch Schlüssel der Notiz (`followup_notes.child_key`) */
  key: string;
  /** Alle Schreibweisen desselben Kindes als Schlüssel (enthält `key`) */
  aliases: string[];
  name: string;
  dob: string | null;
  age: number | null;
  parent: string;
  email: string;
  phone: string;
  /** true = Kontakt per Anfrage erlaubt, false = ausdrücklich nicht, null = Direktbuchung (unbekannt) */
  contactOk: boolean | null;
  level: SwimLevel;
  /** Woher die Einstufung stammt: von der Trainer:in erfasst, Angabe der Eltern oder unbekannt */
  levelSource: "Prüfung erfasst" | "Angabe Eltern" | "nicht erfasst";
  lastCourse: string;
  lastStart: string;
  lastEnd: string;
  /** Kurs ist schon vorbei oder läuft noch (Ergebnis dann ggf. noch offen) */
  phase: "beendet" | "läuft";
  onWaitlist: boolean;
  /** Folgekurs: noch offen, Platzangebot läuft, oder ein später beginnender Kurs ist gebucht */
  status: "offen" | "angebot" | "gebucht";
  /** Bei „gebucht“: der nächste gebuchte Kurs */
  nextCourse: { name: string; starts_on: string } | null;
  /** Bei „angebot“: angebotener Kurs und Frist */
  offer: { course: string; expiresAt: string } | null;
  courses: string[];
  /** Alle bisherigen Buchungen (ohne Storno) in zeitlicher Reihenfolge */
  history: {
    id: string;
    course: string;
    starts_on: string;
    ends_on: string;
    belt: number | null;
  }[];
  group: Group;
  /** Mitglied ja (in der Verwaltung bestätigt oder nur angegeben), nein oder offen */
  member: MemberState;
  /** Klötzchen am Gurt im letzten Kurs mit erfasstem Stand (6 = Anfänger … 0 = ohne Gurt), null = nicht erfasst */
  belt: number | null;
};

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/** Name zum Vergleichen: ohne Groß-/Kleinschreibung, Akzente und ß (ß = ss). */
function nameKey(name: string | null | undefined): string {
  return norm(name)
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z ]/g, "");
}

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length]!;
}

const EXAM_RANK: Record<string, SwimLevel> = {
  seepferdchen: 2,
  seeraeuber: 2,
  bronze: 3,
  silber: 5,
  gold: 6,
};

/** Liest ein Abzeichen aus Freitext („Seepferdchen vorgeschritten“, „Silber“ …). */
export function levelFromText(text: string | null | undefined): SwimLevel {
  const t = norm(text);
  if (!t) return 0;
  if (/\bgold\b/.test(t)) return 6;
  if (/\bsilber\b/.test(t)) return 5;
  if (/\bbronze\b|freischwimmer/.test(t)) return 3;
  // „ohne Abzeichen“ / „kein Seepferdchen“ nicht als Seepferdchen werten
  if (
    /seepferd|fr(ü|ue)hschwimmer/.test(t) &&
    !/\b(ohne|kein|keins|noch nicht|vorbereitung)\b/.test(t)
  )
    return 2;
  return 0;
}

export function ageOn(dob: string | null, today: string): number | null {
  if (!dob) return null;
  const [y, m, d] = dob.slice(0, 10).split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  if (!y || !m || !d || !ty || !tm || !td) return null;
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

/**
 * Gruppiert Buchungen je Kind (Name + Geburtsdatum) und liefert alle Kinder, die bei uns einen Kurs
 * hatten oder gerade haben (nicht storniert). Wer schon einen später beginnenden Kurs hat, kommt mit
 * Status „gebucht“; ein laufendes Platzangebot ergibt „angebot“. Wartende Einträge sind nur ein Hinweis.
 */
export function buildCandidates(
  rows: BookingRow[],
  waiting: WaitingRow[],
  today: string,
): Candidate[] {
  // Dasselbe Kind kann mit leicht anderer Schreibweise gebucht sein (Koßmann/Kossmann, Goschnik/Goschnick):
  // gleiches Geburtsdatum und fast gleicher Name gelten als dasselbe Kind.
  const known: { key: string; name: string; dob: string | null }[] = [];
  // Alle Schreibweisen je Kind (für Notizen, die unter einer anderen Schreibweise gespeichert sind)
  const aliases = new Map<string, Set<string>>();
  const kidKey = (name: string | null, dob: string | null) => {
    const n = nameKey(name);
    const exact = `${n}|${dob ?? ""}`;
    const hit = known.find(
      (k) => k.dob === dob && (dob ? editDistance(k.name, n) <= 2 : k.name === n),
    );
    const key = hit?.key ?? exact;
    if (!hit) known.push({ key, name: n, dob });
    aliases.set(key, (aliases.get(key) ?? new Set()).add(exact));
    return key;
  };

  const byKid = new Map<string, BookingRow[]>();
  for (const r of rows) {
    if (r.status === "cancelled" || !r.participant_name) continue;
    const k = kidKey(r.participant_name, r.date_of_birth);
    byKid.set(k, [...(byKid.get(k) ?? []), r]);
  }

  const waitKeys = new Set(
    waiting
      .filter((w) => (w.status ?? "waiting") === "waiting")
      .map((w) => kidKey(w.child_name, w.child_dob)),
  );
  const offers = new Map<string, { course: string; expiresAt: string }>();
  for (const w of waiting)
    if (w.status === "offered")
      offers.set(kidKey(w.child_name, w.child_dob), {
        course: w.offer_course ?? "—",
        expiresAt: w.offer_expires_at ?? "",
      });

  const out: Candidate[] = [];
  for (const [key, list] of byKid) {
    list.sort((a, b) => (a.starts_on ?? "").localeCompare(b.starts_on ?? ""));
    const later = list.find((r) => (r.starts_on ?? "") > today); // Folgekurs schon gebucht
    const offer = later ? null : (offers.get(key) ?? null);
    const started = list.filter((r) => (r.starts_on ?? "") <= today);
    if (!started.length) continue;
    const last = started[started.length - 1]!;

    // Einstufung: beste bestandene Prüfung, sonst Angabe der Eltern aus der Anfrage.
    // `exam_level` allein heißt nur „an dieser Prüfung wird gearbeitet“; bestanden ist sie erst mit
    // goal_reached = true (wie in der Abzeichen-Auswertung, reports.ts).
    let level: SwimLevel = 0;
    let levelSource: Candidate["levelSource"] = "nicht erfasst";
    for (const r of list) {
      const fromExam = r.exam_level && r.goal_reached === true ? (EXAM_RANK[r.exam_level] ?? 0) : 0;
      const fromBadge = r.goal_reached === false ? 0 : levelFromText(r.badge);
      const v = Math.max(fromExam, fromBadge) as SwimLevel;
      if (v > level) {
        level = v;
        levelSource = "Prüfung erfasst";
      }
    }
    if (levelSource === "nicht erfasst") {
      for (const r of list) {
        const v = levelFromText(r.request_level);
        if (v > level) {
          level = v;
          levelSource = "Angabe Eltern";
        }
      }
    }

    // Wasserzeit/Schwimmstarter haben keine Prüfung; dort zählt der Gurt-Stand. Wer im Aufbau- bzw.
    // Bronzekurs ist, hat das Seepferdchen schon, auch wenn die Prüfung noch nicht eingetragen ist.
    const stage: Group | null =
      level >= 2
        ? null
        : /wasserzeit/i.test(last.course_name)
          ? "wasserzeit"
          : /schwimmstarter/i.test(last.course_name)
            ? "schwimmstarter"
            : /aufbau|bronze|silber|gold|fortgeschritt/i.test(last.course_name)
              ? "bronze"
              : null;
    const group: Group = stage ?? (level >= 3 ? "aufbau" : level === 2 ? "bronze" : "seepferdchen");
    const belt = [...started].reverse().find((r) => r.belt_blocks != null)?.belt_blocks ?? null;
    // Mitgliedschaft kann sich ändern: die neueste Buchung mit Angabe zählt
    const withMember = [...list].reverse().find((r) => r.is_member != null);
    const member: MemberState = !withMember
      ? "offen"
      : !withMember.is_member
        ? "nein"
        : withMember.member_confirmed
          ? "bestätigt"
          : "angegeben";
    const contact = list.find((r) => r.participant_email) ?? list[0]!;
    const permissions = list.map((r) => r.contact_permission).filter((p) => p != null);

    out.push({
      key,
      aliases: [...(aliases.get(key) ?? [key])],
      name: last.participant_name!,
      dob: last.date_of_birth,
      age: ageOn(last.date_of_birth, today),
      parent: list.find((r) => r.parent_name)?.parent_name ?? "",
      email: contact.participant_email ?? "",
      phone: contact.participant_phone ?? "",
      contactOk: permissions.length ? permissions.some((p) => p === true) : null,
      level,
      levelSource,
      lastCourse: last.course_name,
      lastStart: last.starts_on ?? "",
      lastEnd: last.ends_on ?? "",
      phase: (last.ends_on ?? "") < today ? "beendet" : "läuft",
      onWaitlist: waitKeys.has(key),
      status: later ? "gebucht" : offer ? "angebot" : "offen",
      nextCourse: later ? { name: later.course_name, starts_on: later.starts_on ?? "" } : null,
      offer,
      courses: list.map((r) => r.course_name),
      history: list.map((r) => ({
        id: r.id,
        course: r.course_name,
        starts_on: r.starts_on ?? "",
        ends_on: r.ends_on ?? "",
        belt: r.belt_blocks,
      })),
      group,
      belt,
      member,
    });
  }
  return out.sort(
    (a, b) => a.lastEnd.localeCompare(b.lastEnd) || a.name.localeCompare(b.name, "de"),
  );
}
