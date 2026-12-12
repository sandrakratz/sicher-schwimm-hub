// @ts-expect-error bun:test liefert hier keine Typdeklarationen; Ausführung: bun test
import { describe, expect, it } from "bun:test";
import { sessionTimes } from "./ics";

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
