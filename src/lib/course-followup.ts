// Abschlussmail nach Kursende: Welcher Folgekurs passt? Reine Rechenlogik ohne Datenbankzugriff
// (genutzt vom täglichen Versand und von der Seite /folgekurs, auf der die Eltern buchen).

import type { CourseProgram, CourseTerm } from "@/lib/courses-public.functions";
import { isAdultProgram } from "@/lib/adult-course";
import { meetsMinAge, withinMaxAge } from "@/lib/waitlist-age";
import { NEXT_PROGRAM, type Group } from "@/lib/follow-up-candidates";

/** Abschlussmail geht so viele Tage nach dem letzten Kurstermin raus … */
export const FOLLOWUP_DAYS_AFTER = 3;
/** … und wird bis zu diesem Tag nachgeholt (z. B. wenn das Tageslimit erreicht war). */
export const FOLLOWUP_LAST_DAY = 10;
/**
 * Nur Buchungen ab diesem Tag: Seitdem weisen Buchungsformular und Bestätigung darauf hin, dass wir
 * nach Kursende Folgekurse per E-Mail empfehlen und man jederzeit widersprechen kann (§ 7 Abs. 3 UWG).
 */
export const FOLLOWUP_NOTICE_SINCE = "2026-12-16";

/**
 * Hinweis bei jeder Buchung, Wartelisten-Eintragung und in der Buchungsbestätigung (§ 7 Abs. 3 Nr. 4 UWG:
 * klarer Hinweis auf das Widerspruchsrecht schon bei Erhebung der Adresse).
 */
export const FOLLOWUP_MAIL_NOTICE =
  "Nach Kursende empfehlen wir Ihnen per E-Mail passende Folgekurse. Dem können Sie jederzeit widersprechen, über den Link in jeder dieser E-Mails oder per E-Mail an info@sicher-schwimmen.com. Dabei entstehen Ihnen nur die üblichen Übermittlungskosten.";

/** Höchstens so viele Termine je Angebot zeigen. */
const MAX_TERMS = 4;

export type FollowupSuggestion = {
  program: CourseProgram;
  /** Termine, die das Kind jetzt direkt buchen kann (frei, Alter passt, Beginn in der Zukunft). */
  terms: CourseTerm[];
  /** Kein freier Termin: Eintrag auf die Warteliste möglich. */
  waitlist: boolean;
};

/**
 * Vorschläge für das Kind, Reihenfolge: nächster Schritt vor Wiederholung.
 * - `group` aus der Folgekurs-Liste (Abzeichen/Gurt), null = kein Vorschlag nach Schema
 * - Erwachsene bekommen nur ihr eigenes Angebot erneut angeboten.
 * - Hat der nächste Schritt keinen freien Termin (z. B. noch zu jung), kommt das letzte Angebot dazu.
 * - Nur öffentliche, buchbare Angebote. Warteliste nur, wenn kein Vorschlag einen freien Termin hat
 *   (die Warteliste ist keine Reserve für volle Termine).
 */
export function suggestFollowups(opts: {
  group: Group | null;
  lastProgramId: string | null;
  lastProgramAdult: boolean;
  childDob: string | null;
  today: string;
  programs: CourseProgram[];
}): FollowupSuggestion[] {
  const { childDob, today } = opts;
  const usable = opts.programs.filter((p) => p.bookable);

  const build = (p: CourseProgram): FollowupSuggestion | null => {
    const terms = p.terms
      .filter(
        (t) =>
          !t.is_full &&
          !!t.starts_on &&
          t.starts_on > today &&
          meetsMinAge(childDob, t.starts_on, p.min_age_years) &&
          withinMaxAge(childDob, t.starts_on, p.max_age_years),
      )
      .sort((a, b) => (a.starts_on ?? "").localeCompare(b.starts_on ?? ""))
      .slice(0, MAX_TERMS);
    const waitlist =
      !terms.length && p.waitlist_open && withinMaxAge(childDob, today, p.max_age_years);
    if (!terms.length && !waitlist) return null;
    return { program: p, terms, waitlist };
  };

  const next = !opts.lastProgramAdult && opts.group ? NEXT_PROGRAM[opts.group] : null;
  let out = next
    ? usable
        .filter((p) => !isAdultProgram(p) && (next.test(p.slug) || next.test(p.name)))
        // nächster Schritt vor Wiederholung, sonst Reihenfolge der Webseite
        .sort(
          (a, b) =>
            Number(a.id === opts.lastProgramId) - Number(b.id === opts.lastProgramId) ||
            a.sort_order - b.sort_order,
        )
        .map(build)
        .filter((s): s is FollowupSuggestion => s !== null)
    : [];

  // Kein freier Termin im nächsten Schritt (z. B. noch zu jung): das letzte Angebot wiederholen
  if (!out.some((s) => s.terms.length)) {
    const same = usable.find((p) => p.id === opts.lastProgramId);
    const s = same && !out.some((o) => o.program.id === same.id) ? build(same) : null;
    if (s) out.push(s);
  }

  if (out.some((s) => s.terms.length)) out = out.filter((s) => s.terms.length);
  return out;
}
