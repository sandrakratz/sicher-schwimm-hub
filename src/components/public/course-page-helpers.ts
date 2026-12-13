import { formatDateBerlin } from "@/lib/format";

/** Immer sichtbar: der Mitgliedsrabatt hängt an der im System bestätigten Mitgliedschaft (siehe member-claim.ts). */
export const MEMBER_DISCOUNT_NOTE =
  "Der Mitgliedsrabatt wird erst dann automatisch abgezogen, wenn die Mitgliedschaft durch den Vorstand bestätigt wurde.";

/** „01.03.2026 – 31.05.2026“; ohne Startdatum „Termin folgt“. */
export function formatTermRange(startsOn: string | null, endsOn: string | null): string {
  return `${startsOn ? formatDateBerlin(startsOn) : "Termin folgt"}${endsOn ? ` – ${formatDateBerlin(endsOn)}` : ""}`;
}

/** Absätze einer Kursbeschreibung (durch Leerzeilen getrennt). */
export function splitParagraphs(text: string | null | undefined): string[] {
  return (text ?? "").split(/\n\s*\n/).filter(Boolean);
}
