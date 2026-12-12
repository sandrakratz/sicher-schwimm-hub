// @ts-expect-error bun:test liefert hier keine Typdeklarationen; Ausführung: bun test
import { describe, expect, it } from "bun:test";
import { entryTime, isOlderThanStored } from "./attendance-merge";

const now = new Date("2027-02-13T12:30:00Z");

describe("Offline-Anwesenheit: neuere Eingabe gewinnt", () => {
  it("verwirft das alte „da“ von 11:05, wenn um 11:10 schon „entschuldigt“ gespeichert ist", () => {
    const entry = entryTime("2027-02-13T11:05:00Z", now);
    expect(isOlderThanStored(entry, "2027-02-13T11:10:00Z")).toBe(true);
  });
  it("übernimmt die Offline-Eingabe, wenn sie neuer ist oder noch nichts gespeichert ist", () => {
    const entry = entryTime("2027-02-13T11:15:00Z", now);
    expect(isOlderThanStored(entry, "2027-02-13T11:10:00Z")).toBe(false);
    expect(isOlderThanStored(entry, null)).toBe(false);
  });
  it("nimmt ohne oder bei unmöglicher Eingabezeit „jetzt“", () => {
    expect(entryTime(undefined, now)).toEqual(now);
    expect(entryTime("Unsinn", now)).toEqual(now);
    expect(entryTime("2027-02-14T08:00:00Z", now)).toEqual(now);
  });
});
