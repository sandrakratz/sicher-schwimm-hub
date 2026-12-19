// Team-Anwesenheit pro Tag und Bad (Vorstand 19.12.2026): Wer angetippt ist, war zur geplanten
// Kurszeit da. Aus dem Tageseintrag (ggf. „kam um“ / „ging um“) leitet sich ab, für welche
// Kurstermine des Tages in diesem Bad die Person zählt.

/** Ab so vielen verpassten Minuten sieht der Vorstand den Eintrag beim Bestätigen markiert. */
export const DEVIATION_MINUTES = 10;

export type DaySession = {
  id: string;
  /** „HH:MM“, ggf. aus dem Zeitplan des Kurses; null = ohne Uhrzeit */
  start: string | null;
  end: string | null;
  /** Für diesen Termin eingeteilte Trainer:innen (Einteilung, alte Einzelzuordnung, fester Kurstrainer) */
  planned: string[];
};

export type PresenceWindow = { arrived: string | null; left: string | null };

export type CoveredSession = {
  sessionId: string;
  /** Minuten des Termins, die die Person nicht da war (zu spät gekommen + früher gegangen) */
  missedMinutes: number;
  /** Nur Trainer:innen: eingeteilt (Einsatz) oder nicht (Backup) */
  planned: boolean;
};

export const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

function span(s: DaySession): [number, number] | null {
  if (!s.start) return null;
  const a = toMinutes(s.start);
  return [a, s.end ? toMinutes(s.end) : a + 60];
}

const overlaps = (x: [number, number], y: [number, number]) => x[0] < y[1] && y[0] < x[1];

/**
 * Für welche Termine zählt die Person? Ein Termin zählt, wenn er sich mit der Anwesenheitszeit
 * überschneidet (Termine ohne Uhrzeit zählen immer). Trainer:innen zählen in einem Termin, für den
 * sie nicht eingeteilt sind, nur als Backup, wenn sie zur selben Zeit nicht in einem eigenen
 * Termin eingeteilt sind (sonst gar nicht). Juniortrainer:innen: trainerId = null.
 */
export function coveredSessions(
  sessions: DaySession[],
  presence: PresenceWindow,
  trainerId: string | null,
): CoveredSession[] {
  const from = presence.arrived ? toMinutes(presence.arrived) : -Infinity;
  const until = presence.left ? toMinutes(presence.left) : Infinity;
  const window: [number, number] = [from, until];
  const isPlanned = (s: DaySession) => !!trainerId && s.planned.includes(trainerId);
  const covered = sessions.filter((s) => {
    const t = span(s);
    return !t || overlaps(t, window);
  });
  const ownSpans = covered.filter(isPlanned).map(span);
  return covered.flatMap((s) => {
    const planned = isPlanned(s);
    const t = span(s);
    if (trainerId && !planned && ownSpans.some((o) => !o || !t || overlaps(o, t))) return [];
    const missed = t ? Math.max(0, from - t[0]) + Math.max(0, t[1] - until) : 0;
    return [
      {
        sessionId: s.id,
        missedMinutes: t ? Math.min(missed, t[1] - t[0]) : 0,
        planned: trainerId ? planned : false,
      },
    ];
  });
}

/** „HH:MM“ prüfen und vereinheitlichen; leer = null. */
export function normTime(v: string | null | undefined): string | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(s);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59)
    throw new Error("Bitte eine Uhrzeit wie 16:30 angeben.");
  return `${m[1]!.padStart(2, "0")}:${m[2]}`;
}
