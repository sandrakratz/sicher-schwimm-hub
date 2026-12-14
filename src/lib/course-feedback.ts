// Rückmeldung nach Kursende: reine Hilfsfunktionen (Client und Server).

/** Freie Texte ohne Freigabe für die Webseite werden nach so vielen Monaten geleert (Vorstand 14.12.2026). */
export const FEEDBACK_TEXT_MONTHS = 6;
export const FEEDBACK_TEXT_MAX = 2000;

/**
 * Name für die Webseite: nur Vorname und Anfangsbuchstabe des Nachnamens.
 * „Anna Maria Beispiel“ → „Anna Maria B.“, „Anna“ → „Anna“, leer → null.
 */
export function publicDisplayName(fullName: string | null | undefined): string | null {
  const parts = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return null;
  if (parts.length === 1) return parts[0]!.slice(0, 40);
  const last = parts[parts.length - 1]!;
  return `${parts.slice(0, -1).join(" ").slice(0, 60)} ${last.charAt(0).toUpperCase()}.`;
}

/** Durchschnitt mit einer Nachkommastelle, null ohne Werte. */
export function averageRating(ratings: number[]): number | null {
  if (!ratings.length) return null;
  return Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10;
}
