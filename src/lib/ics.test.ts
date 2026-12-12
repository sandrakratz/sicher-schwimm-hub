// @ts-expect-error bun:test liefert hier keine Typdeklarationen; Ausführung: bun test
import { describe, expect, it } from "bun:test";
import { parseTimeRange, sessionTimes } from "./ics";

describe("sessionTimes", () => {
  const aufbau = { schedule: "Samstags 12:00–12:45 Uhr", duration: "45 Minuten" };

  it("nimmt den Zeitplan des Kurses, wenn der Termin keine Uhrzeit hat", () => {
    expect(sessionTimes({ start_time: null, end_time: null }, aufbau)).toEqual({
      start: "12:00",
      end: "12:45",
    });
  });

  it("die Uhrzeit am Termin hat Vorrang", () => {
    expect(sessionTimes({ start_time: "11:15:00", end_time: "12:00:00" }, aufbau)).toEqual({
      start: "11:15",
      end: "12:00",
    });
  });

  it("fehlt nur das Ende am Termin, kommt es aus dem Zeitplan", () => {
    expect(sessionTimes({ start_time: "12:00:00", end_time: null }, aufbau)).toEqual({
      start: "12:00",
      end: "12:45",
    });
  });

  it("ohne Uhrzeit am Termin und im Zeitplan: keine Zeit", () => {
    expect(sessionTimes({ start_time: null }, { schedule: "samstags" })).toBeNull();
    expect(sessionTimes({ start_time: null }, null)).toBeNull();
  });
});

describe("parseTimeRange mit den Schreibweisen aus den Kursen", () => {
  const cases: [string, string | null, string, string][] = [
    ["samstags 12:00 - 12:45 Uhr", "45 Minuten pro Einheit", "12:00", "12:45"],
    ["samstags 11:00 Uhr- 11:45 Uhr", "10 Wochen", "11:00", "11:45"],
    ["Sa 11:00–11:45 Uhr", "10 Wochen", "11:00", "11:45"],
    ["Sonntags 13.00-13.45 Uhr", "8", "13:00", "13:45"],
    ["sonntags 12:00 - 12:40 Uhr", "8 Termine · ca. 40 Minuten", "12:00", "12:40"],
    ["So 12:00-12:40", null, "12:00", "12:40"],
    ["Sonntag 12:00-13:30 Uhr", "5", "12:00", "13:30"],
  ];
  for (const [schedule, duration, start, end] of cases)
    it(schedule, () => expect(parseTimeRange(schedule, duration)).toEqual({ start, end }));
});
