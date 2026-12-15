// @ts-expect-error bun:test liefert hier keine Typdeklarationen; Ausführung: bun test
import { describe, expect, test } from "bun:test";
import { followupOldestDay, hasLaterBooking, suggestFollowups } from "./course-followup";
import type { CourseProgram, CourseTerm } from "./courses-public.functions";

const TODAY = "2027-01-10";

function term(id: string, starts_on: string, is_full = false): CourseTerm {
  return {
    id,
    name: `Kurs ${id}`,
    starts_on,
    ends_on: null,
    schedule: null,
    location: null,
    is_full,
    price_member: 90,
    price_non_member: 120,
    course_info: null,
    lanes: null,
    start_tentative: false,
    tentative_note: null,
    time_notice: null,
    dates: [],
  };
}

function program(
  id: string,
  slug: string,
  terms: CourseTerm[],
  extra: Partial<CourseProgram> = {},
): CourseProgram {
  return {
    id,
    name: slug,
    slug,
    target_group: null,
    age_range: null,
    min_age_years: null,
    max_age_years: null,
    description: null,
    requirements: null,
    duration: null,
    location: null,
    price_member: 90,
    price_non_member: 120,
    payment_due_days: 14,
    bookable: true,
    waitlist_open: true,
    sort_order: 0,
    course_info: null,
    terms,
    open_terms: terms.filter((t) => !t.is_full).length,
    ...extra,
  };
}

const wasserzeit = (terms: CourseTerm[]) =>
  program("p-wz", "wasserzeit", terms, { max_age_years: 4, sort_order: 1 });
const starter = (terms: CourseTerm[]) =>
  program("p-st", "schwimmstarter", terms, { min_age_years: 4, max_age_years: 7, sort_order: 2 });

describe("suggestFollowups", () => {
  test("Wasserzeit: Schwimmstarter und Wasserzeit, solange das Alter für beide passt", () => {
    const out = suggestFollowups({
      group: "wasserzeit",
      lastProgramId: "p-wz",
      lastProgramAdult: false,
      childDob: "2022-12-01", // 4 Jahre am 1.2.2027
      today: TODAY,
      programs: [wasserzeit([term("w1", "2027-02-01")]), starter([term("s1", "2027-02-01")])],
    });
    expect(out.map((s) => s.program.slug)).toEqual(["schwimmstarter", "wasserzeit"]);
  });

  test("Wasserzeit: zu jung für den Schwimmstarter → nur Wasserzeit", () => {
    const out = suggestFollowups({
      group: "wasserzeit",
      lastProgramId: "p-wz",
      lastProgramAdult: false,
      childDob: "2024-06-01",
      today: TODAY,
      programs: [wasserzeit([term("w1", "2027-02-01")]), starter([term("s1", "2027-02-01")])],
    });
    expect(out.map((s) => s.program.slug)).toEqual(["wasserzeit"]);
  });

  test("Warteliste nur, wenn kein Vorschlag einen freien Termin hat", () => {
    const base = {
      group: "wasserzeit" as const,
      lastProgramId: "p-wz",
      lastProgramAdult: false,
      childDob: "2022-12-01",
      today: TODAY,
    };
    const withFree = suggestFollowups({
      ...base,
      programs: [wasserzeit([term("w1", "2027-02-01")]), starter([term("s1", "2027-02-01", true)])],
    });
    expect(withFree.map((s) => [s.program.slug, s.waitlist])).toEqual([["wasserzeit", false]]);

    const allFull = suggestFollowups({
      ...base,
      programs: [
        wasserzeit([term("w1", "2027-02-01", true)]),
        starter([term("s1", "2027-02-01", true)]),
      ],
    });
    expect(allFull.map((s) => [s.program.slug, s.waitlist])).toEqual([
      ["schwimmstarter", true],
      ["wasserzeit", true],
    ]);
  });

  test("bereits begonnene Termine und nicht buchbare Angebote fallen weg", () => {
    const out = suggestFollowups({
      group: "bronze",
      lastProgramId: "p-sp",
      lastProgramAdult: false,
      childDob: "2019-05-01",
      today: TODAY,
      programs: [
        program("p-a", "aufbaukurs", [term("a1", "2027-01-05"), term("a2", "2027-03-01")]),
        program("p-b", "bronze-intensiv", [term("b1", "2027-02-01")], { bookable: false }),
      ],
    });
    expect(out).toHaveLength(1);
    expect(out[0].terms.map((t) => t.id)).toEqual(["a2"]);
  });

  test("Erwachsene: nur das eigene Angebot erneut", () => {
    const adult = program("p-e", "erwachsenenschwimmen", [term("e1", "2027-03-01")], {
      min_age_years: 18,
    });
    const out = suggestFollowups({
      group: "seepferdchen",
      lastProgramId: "p-e",
      lastProgramAdult: true,
      childDob: null,
      today: TODAY,
      programs: [adult, program("p-sp", "seepferdchen", [term("sp1", "2027-02-01")])],
    });
    expect(out.map((s) => s.program.slug)).toEqual(["erwachsenenschwimmen"]);
  });

  test("kein passender nächster Schritt → letztes Angebot wiederholen", () => {
    const out = suggestFollowups({
      group: "schwimmstarter",
      lastProgramId: "p-st",
      lastProgramAdult: false,
      childDob: "2022-06-01",
      today: TODAY,
      programs: [
        starter([term("s1", "2027-02-01")]),
        program("p-sp", "seepferdchen", [term("sp1", "2027-02-01")], { min_age_years: 5 }),
      ],
    });
    expect(out.map((s) => s.program.slug)).toEqual(["schwimmstarter"]);
  });
});

describe("hasLaterBooking", () => {
  const history = [
    { id: "sep", starts_on: "2026-09-01" },
    { id: "nov", starts_on: "2026-11-01" },
  ];
  test("späterer Kurs (auch schon laufend) zählt als selbst gebucht", () => {
    expect(hasLaterBooking(history, "sep")).toBe(true);
  });
  test("der zuletzt besuchte Kurs hat keinen späteren", () => {
    expect(hasLaterBooking(history, "nov")).toBe(false);
  });
});

describe("followupOldestDay", () => {
  test("zur Einführung bis zum Nachhol-Stichtag zurück, später nur 10 Tage", () => {
    expect(followupOldestDay("2026-12-06")).toBe("2026-09-15");
    expect(followupOldestDay("2027-03-01")).toBe("2026-09-15");
    expect(followupOldestDay("2026-09-01")).toBe("2026-09-01");
  });
});

describe("childFirstName (Abschlussmail)", () => {
  test("lässt nur den Nachnamen weg", async () => {
    const { childFirstName } = await import("./email-templates/course-followup");
    expect(childFirstName("Max Beispiel")).toBe("Max");
    expect(childFirstName("Anna Lena  Beispiel ")).toBe("Anna Lena");
    expect(childFirstName("Max")).toBe("Max");
    expect(childFirstName(null)).toBe("Ihr Kind");
    expect(childFirstName("  ")).toBe("Ihr Kind");
  });
});
