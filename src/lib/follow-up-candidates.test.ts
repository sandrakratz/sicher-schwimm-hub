// @ts-expect-error bun:test liefert hier keine Typdeklarationen; Ausführung: bun test
import { describe, expect, test } from "bun:test";
import {
  buildCandidates,
  loadInfo,
  STAGE_NEXT,
  STAGE_OF,
  type BookingRow,
} from "./follow-up-candidates";

const TODAY = "2027-01-10";

function row(over: Partial<BookingRow>): BookingRow {
  return {
    id: "r1",
    participant_name: "Lotta Beispiel",
    date_of_birth: "2020-05-01",
    participant_email: "familie@example.org",
    participant_phone: null,
    status: "confirmed",
    exam_level: null,
    goal_reached: null,
    badge: null,
    belt_blocks: null,
    is_member: null,
    member_confirmed: false,
    course_name: "Seepferdchen Mi 16:30",
    starts_on: "2026-11-01",
    ends_on: "2027-01-31",
    parent_name: "Eva Beispiel",
    contact_permission: true,
    request_level: null,
    ...over,
  };
}

describe("buildCandidates: Folgekurs-Status", () => {
  test("ohne späteren Kurs und ohne Angebot: offen", () => {
    const [c] = buildCandidates([row({})], [], TODAY);
    expect(c?.status).toBe("offen");
    expect(c?.phase).toBe("läuft");
  });

  test("später beginnender Kurs: gebucht, mit Kursname", () => {
    const rows = [
      row({}),
      row({
        id: "r2",
        course_name: "Aufbaukurs Sa 10:00",
        starts_on: "2027-02-06",
        ends_on: "2027-04-10",
      }),
    ];
    const [c] = buildCandidates(rows, [], TODAY);
    expect(c?.status).toBe("gebucht");
    expect(c?.nextCourse).toEqual({ name: "Aufbaukurs Sa 10:00", starts_on: "2027-02-06" });
    expect(c?.lastCourse).toBe("Seepferdchen Mi 16:30");
  });

  test("laufendes Angebot: angebot; wartender Eintrag bleibt nur Hinweis", () => {
    const offered = buildCandidates(
      [row({})],
      [
        {
          child_name: "lotta beispiel",
          child_dob: "2020-05-01",
          status: "offered",
          offer_course: "Seepferdchen Sa 09:00",
          offer_expires_at: "2027-01-15T10:00:00Z",
        },
      ],
      TODAY,
    )[0];
    expect(offered?.status).toBe("angebot");
    expect(offered?.offer?.course).toBe("Seepferdchen Sa 09:00");
    expect(offered?.onWaitlist).toBe(false);

    const waiting = buildCandidates(
      [row({})],
      [{ child_name: "Lotta Beispiel", child_dob: "2020-05-01" }],
      TODAY,
    )[0];
    expect(waiting?.status).toBe("offen");
    expect(waiting?.onWaitlist).toBe(true);
  });

  test("gebucht geht vor Angebot", () => {
    const [c] = buildCandidates(
      [row({}), row({ id: "r2", starts_on: "2027-02-06" })],
      [{ child_name: "Lotta Beispiel", child_dob: "2020-05-01", status: "offered" }],
      TODAY,
    );
    expect(c?.status).toBe("gebucht");
    expect(c?.offer).toBeNull();
  });
});

describe("Mitgliedschaft", () => {
  test("ohne Angabe: offen", () => {
    expect(buildCandidates([row({})], [], TODAY)[0]?.member).toBe("offen");
  });
  test("neueste Buchung mit Angabe zählt", () => {
    const rows = [
      row({ id: "a", starts_on: "2026-03-01", ends_on: "2026-05-01", is_member: false }),
      row({ id: "b", is_member: true, member_confirmed: true }),
    ];
    expect(buildCandidates(rows, [], TODAY)[0]?.member).toBe("bestätigt");
  });
  test("angegeben, aber nicht bestätigt; spätere Buchung ohne Angabe ändert nichts", () => {
    const rows = [
      row({ id: "a", starts_on: "2026-03-01", ends_on: "2026-05-01", is_member: true }),
      row({ id: "b" }),
    ];
    expect(buildCandidates(rows, [], TODAY)[0]?.member).toBe("angegeben");
  });
});

describe("Schreibweisen", () => {
  test("dasselbe Kind mit zwei Schreibweisen: ein Eintrag, beide Schlüssel als aliases", () => {
    const list = buildCandidates(
      [
        row({ participant_name: "Paul Koßmann", starts_on: "2026-05-01", ends_on: "2026-07-01" }),
        row({ id: "r2", participant_name: "Paul Kossmann" }),
      ],
      [],
      TODAY,
    );
    expect(list).toHaveLength(1);
    expect(list[0]!.aliases.sort()).toEqual(["paul kossmann|2020-05-01"]);
    const spaced = buildCandidates(
      [
        row({ participant_name: "Paul Kosman", starts_on: "2026-05-01", ends_on: "2026-07-01" }),
        row({ id: "r2", participant_name: "Paul Kossmann" }),
      ],
      [],
      TODAY,
    );
    expect(spaced).toHaveLength(1);
    expect(spaced[0]!.aliases).toContain(spaced[0]!.key);
    expect(spaced[0]!.aliases.sort()).toEqual([
      "paul kosman|2020-05-01",
      "paul kossmann|2020-05-01",
    ]);
  });
});

describe("Stufen", () => {
  test("angelegte, aber nicht bestandene Prüfung zählt nicht als Abzeichen", () => {
    const earlier = { starts_on: "2026-09-01", ends_on: "2026-10-01" };
    const [open] = buildCandidates(
      [
        row({ ...earlier, exam_level: "seepferdchen", goal_reached: null }),
        row({ id: "r2", course_name: "Schwimmabzeichen Seepferdchen" }),
      ],
      [],
      TODAY,
    );
    expect(open?.level).toBe(0);
    expect(STAGE_OF[open!.group]).toBe("seepferdchen");

    const [passed] = buildCandidates(
      [
        row({ ...earlier, exam_level: "seepferdchen", goal_reached: true }),
        row({ id: "r2", course_name: "Schwimmabzeichen Bronze" }),
      ],
      [],
      TODAY,
    );
    expect(passed?.level).toBe(2);
    expect(STAGE_OF[passed!.group]).toBe("fortgeschrittene");
  });

  test("im Aufbaukurs ohne eingetragene Prüfung: Fortgeschrittene, nicht Seepferdchen", () => {
    const [aufbau] = buildCandidates(
      [row({ course_name: "Schwimmabzeichen Aufbaukurs (Bronze, Silber, Gold)" })],
      [],
      TODAY,
    );
    expect(STAGE_OF[aufbau!.group]).toBe("fortgeschrittene");
    const [seepferdchen] = buildCandidates(
      [row({ course_name: "Schwimmabzeichen Seepferdchen" })],
      [],
      TODAY,
    );
    expect(STAGE_OF[seepferdchen!.group]).toBe("seepferdchen");
  });

  test("Bronze und Aufbau sind zusammen „Fortgeschrittene“", () => {
    expect(STAGE_OF.bronze).toBe("fortgeschrittene");
    expect(STAGE_OF.aufbau).toBe("fortgeschrittene");
    expect(STAGE_NEXT.fortgeschrittene.test("Abzeichenkurs Bronze/Silber aufbaukurs")).toBe(true);
    expect(STAGE_NEXT.schwimmstarter.test("Seepferdchen Kurhaus")).toBe(true);
  });
});

describe("loadInfo", () => {
  test("Angebote zählen als belegt", () => {
    expect(loadInfo({ booked: 5, reserved: 1, capacity: 8 })).toEqual({ free: 2, over: 0 });
  });
  test("voll und überbucht", () => {
    expect(loadInfo({ booked: 8, reserved: 0, capacity: 8 })).toEqual({ free: 0, over: 0 });
    expect(loadInfo({ booked: 8, reserved: 2, capacity: 9 })).toEqual({ free: 0, over: 1 });
  });
  test("ohne Platzgrenze", () => {
    expect(loadInfo({ booked: 3, reserved: 0, capacity: null })).toEqual({ free: null, over: 0 });
  });
});
