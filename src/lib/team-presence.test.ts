// @ts-expect-error bun:test liefert hier keine Typdeklarationen; Ausführung: bun test
import { describe, expect, test } from "bun:test";
import { coveredSessions, normTime, type DaySession } from "./team-presence";

// Sportschule: Seepferdchen (Anna + Ben) parallel zu Bronze (Carla), danach Aufbaukurs (Dora)
const day: DaySession[] = [
  { id: "seepferdchen", start: "15:00", end: "15:45", planned: ["anna", "ben"] },
  { id: "bronze", start: "15:00", end: "15:45", planned: ["carla"] },
  { id: "aufbau", start: "15:45", end: "16:30", planned: ["dora"] },
];
const all = { arrived: null, left: null };

describe("coveredSessions", () => {
  test("eingeteilt = Einsatz, danach frei = Backup, parallel fremder Kurs = nichts", () => {
    expect(coveredSessions(day, all, "anna")).toEqual([
      { sessionId: "seepferdchen", missedMinutes: 0, planned: true },
      { sessionId: "aufbau", missedMinutes: 0, planned: false },
    ]);
  });

  test("ging früher: späterer Kurs zählt nicht mehr", () => {
    expect(coveredSessions(day, { arrived: null, left: "15:45" }, "anna")).toEqual([
      { sessionId: "seepferdchen", missedMinutes: 0, planned: true },
    ]);
  });

  test("kam später: verpasste Minuten", () => {
    expect(coveredSessions(day, { arrived: "15:20", left: null }, "carla")).toEqual([
      { sessionId: "bronze", missedMinutes: 20, planned: true },
      { sessionId: "aufbau", missedMinutes: 0, planned: false },
    ]);
  });

  test("Juniors zählen in allen Kursen ihrer Zeit, ohne Einsatz/Backup", () => {
    expect(coveredSessions(day, { arrived: null, left: "15:30" }, null)).toEqual([
      { sessionId: "seepferdchen", missedMinutes: 15, planned: false },
      { sessionId: "bronze", missedMinutes: 15, planned: false },
    ]);
  });

  test("Termin ohne Uhrzeit zählt immer", () => {
    const s: DaySession[] = [{ id: "x", start: null, end: null, planned: [] }];
    expect(coveredSessions(s, { arrived: "18:00", left: "19:00" }, "anna")).toEqual([
      { sessionId: "x", missedMinutes: 0, planned: false },
    ]);
  });
});

describe("normTime", () => {
  test("vereinheitlicht und prüft", () => {
    expect(normTime("9:05")).toBe("09:05");
    expect(normTime("16:30:00")).toBe("16:30");
    expect(normTime("")).toBeNull();
    expect(() => normTime("25:00")).toThrow();
  });
});
