// Rückmeldung nach Kursende: reine Hilfsfunktionen (Client und Server).

/** Freie Texte ohne Freigabe für die Webseite werden nach so vielen Monaten geleert (Vorstand 14.12.2026). */
export const FEEDBACK_TEXT_MONTHS = 6;
export const FEEDBACK_TEXT_MAX = 2000;
/**
 * Bewertungen erscheinen auf der Webseite ab so vielen Rückmeldungen. Vorstand 17.12.2026: schon ab
 * der ersten, damit Familien sehen, dass ihre Rückmeldung ankommt (vorher 10).
 */
export const MIN_PUBLIC_REVIEWS = 1;
/** Höchstzahl Zitate auf der Webseite (neueste zuerst). */
export const MAX_PUBLIC_QUOTES = 30;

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

export type PublicReviewRow = {
  rating: number;
  liked: string | null;
  public_ok: boolean;
  public_name: string | null;
  public_approved_at: string | null;
  created_at: string;
  program: string | null;
};

export type PublicQuote = {
  text: string;
  name: string | null;
  rating: number;
  program: string | null;
  /** Monat der Rückmeldung, JJJJ-MM */
  month: string;
};

export type PublicReviews = {
  count: number;
  average: number;
  /** Anzahl je Sterne, Index 0 = 1 Stern … Index 4 = 5 Sterne */
  distribution: [number, number, number, number, number];
  /** Datum der ältesten Rückmeldung (JJJJ-MM-TT) */
  since: string;
  quotes: PublicQuote[];
};

/**
 * Zahlen für die Webseite. Der Durchschnitt zählt ALLE Sterne (auch schlechte, auch ohne Text);
 * Zitate nur mit Freigabe der Familie und Prüfung durch den Vorstand. Unter MIN_PUBLIC_REVIEWS → null.
 */
export function summarizePublicReviews(rows: PublicReviewRow[]): PublicReviews | null {
  if (rows.length < MIN_PUBLIC_REVIEWS) return null;
  const distribution: PublicReviews["distribution"] = [0, 0, 0, 0, 0];
  for (const r of rows) distribution[r.rating - 1]! += 1;
  const quotes = rows
    .filter((r) => r.public_ok && r.public_approved_at && r.liked?.trim())
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, MAX_PUBLIC_QUOTES)
    .map((r) => ({
      text: r.liked!.trim(),
      name: r.public_name,
      rating: r.rating,
      program: r.program,
      month: r.created_at.slice(0, 7),
    }));
  return {
    count: rows.length,
    average: averageRating(rows.map((r) => r.rating))!,
    distribution,
    since: rows.map((r) => r.created_at.slice(0, 10)).sort()[0]!,
    quotes,
  };
}
