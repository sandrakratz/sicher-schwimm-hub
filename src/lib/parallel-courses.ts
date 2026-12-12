import { normLocation } from "@/lib/hourly-stats";

/** Ein Kurstermin mit Ort und Uhrzeit (Uhrzeit ggf. aus dem Zeitplan des Kurses). */
export type PlacedSession = {
  location: string | null;
  start: string | null;
  end: string | null;
};

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/**
 * Laufen zwei Termine parallel? Gleiches Bad (Schreibweise egal) und überlappende Zeit. Fehlt bei
 * einem Termin die Uhrzeit, reicht das gleiche Bad am gleichen Tag.
 */
export function runsParallel(a: PlacedSession, b: PlacedSession): boolean {
  if (!a.location || !b.location || normLocation(a.location) !== normLocation(b.location))
    return false;
  if (!a.start || !b.start) return true;
  const aEnd = a.end ? minutes(a.end) : minutes(a.start) + 60;
  const bEnd = b.end ? minutes(b.end) : minutes(b.start) + 60;
  return minutes(a.start) < bEnd && minutes(b.start) < aEnd;
}
