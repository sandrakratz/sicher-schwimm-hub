/**
 * Juniortrainer:innen auf „Heute“: wer oft dabei ist, steht als Knopf mit Vornamen vorne; wer selten
 * kommt, steht in einer Auswahl „Weitere“, nach Familie gruppiert. Sortiert sich von selbst nach den
 * Besuchen der letzten Monate, ohne feste Namensliste.
 */
export type JuniorLite = {
  id: string;
  firstName: string;
  lastName: string;
  dob: string | null;
  /** Einsätze in den letzten 90 Tagen. */
  visits: number;
  present: boolean;
};

export type JuniorChoice = { id: string; label: string; present: boolean };

/** Ab so vielen Einsätzen in 90 Tagen gilt jemand als „oft dabei“. */
export const OFTEN = 2;

export function arrangeJuniors(list: JuniorLite[]): {
  main: JuniorChoice[];
  more: { family: string; members: JuniorChoice[] }[];
} {
  const firstCount = new Map<string, number>();
  for (const j of list) firstCount.set(j.firstName, (firstCount.get(j.firstName) ?? 0) + 1);
  const label = (j: JuniorLite) =>
    (firstCount.get(j.firstName) ?? 0) > 1 && j.lastName
      ? `${j.firstName} ${j.lastName.slice(0, 1)}.`
      : j.firstName || j.lastName;
  const choice = (j: JuniorLite): JuniorChoice => ({
    id: j.id,
    label: label(j),
    present: j.present,
  });
  // Noch kaum Daten (z. B. kurz nach dem Start): alle vorne zeigen.
  const enoughHistory = list.reduce((n, j) => n + j.visits, 0) >= 5;
  const isMain = (j: JuniorLite) => !enoughHistory || j.present || j.visits >= OFTEN;
  const byFirst = (a: JuniorLite, b: JuniorLite) => label(a).localeCompare(label(b), "de");
  const main = list.filter(isMain).sort(byFirst).map(choice);
  const families = new Map<string, JuniorLite[]>();
  for (const j of list.filter((x) => !isMain(x)))
    families.set(j.lastName, [...(families.get(j.lastName) ?? []), j]);
  const more = [...families.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], "de"))
    .map(([family, members]) => ({
      family,
      // Ältere zuerst
      members: members
        .sort((a, b) => (a.dob ?? "9999").localeCompare(b.dob ?? "9999") || byFirst(a, b))
        .map(choice),
    }));
  return { main, more };
}
