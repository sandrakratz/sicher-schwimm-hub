/**
 * Offline erfasste Anwesenheit kommt oft erst Stunden später an. Damit sie keine neuere Eingabe
 * einer anderen Trainer:in überschreibt, zählt der Zeitpunkt der Eingabe, nicht der Übertragung.
 */

/** Eingabezeit prüfen: nur gültige Zeiten, höchstens „jetzt“ (falsch gehende Handyuhr). */
export function entryTime(markedAt: string | null | undefined, now: Date): Date {
  const t = markedAt ? new Date(markedAt) : null;
  return t && !Number.isNaN(t.getTime()) && t <= now ? t : now;
}

/** Ist schon eine neuere Eingabe gespeichert? Dann wird die ältere verworfen. */
export function isOlderThanStored(
  entry: Date,
  storedUpdatedAt: string | null | undefined,
): boolean {
  if (!storedUpdatedAt) return false;
  const stored = new Date(storedUpdatedAt);
  return !Number.isNaN(stored.getTime()) && stored > entry;
}
