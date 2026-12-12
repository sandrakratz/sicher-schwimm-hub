// @ts-expect-error bun:test liefert hier keine Typdeklarationen; Ausführung: bun test
import { describe, expect, it } from "bun:test";
import { runsParallel } from "./parallel-courses";

const s = (location: string | null, start: string | null, end: string | null) => ({
  location,
  start,
  end,
});

describe("runsParallel", () => {
  it("gleiches Bad, überlappende Zeit", () => {
    expect(
      runsParallel(
        s("Sportschule Hennef", "11:00", "11:45"),
        s("sportschule  hennef", "11:30", "12:15"),
      ),
    ).toBe(true);
  });
  it("gleiches Bad, nacheinander", () => {
    expect(
      runsParallel(
        s("Sportschule Hennef", "11:00", "11:45"),
        s("Sportschule Hennef", "11:45", "12:30"),
      ),
    ).toBe(false);
  });
  it("anderes Bad", () => {
    expect(
      runsParallel(
        s("Sportschule Hennef", "11:00", "12:00"),
        s("Kurhaus am Park", "11:00", "12:00"),
      ),
    ).toBe(false);
    expect(runsParallel(s(null, "11:00", "12:00"), s("Kurhaus am Park", "11:00", "12:00"))).toBe(
      false,
    );
  });
  it("ohne Uhrzeit reicht das gleiche Bad", () => {
    expect(
      runsParallel(s("Sportschule Hennef", null, null), s("Sportschule Hennef", "15:00", "16:00")),
    ).toBe(true);
  });
});
