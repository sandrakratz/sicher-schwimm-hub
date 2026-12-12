// @ts-expect-error bun:test liefert hier keine Typdeklarationen; Ausführung: bun test
import { describe, expect, it } from "bun:test";
import { buildHourlyStats, isAdultOn, type StatSlot } from "./hourly-stats";

const slot = (p: Partial<StatSlot>): StatSlot => ({
  location: "Sportschule Hennef",
  date: "2027-02-13",
  start: "11:00",
  end: "11:45",
  label: "Kurs",
  persons: [],
  open: 0,
  ...p,
});

describe("buildHourlyStats", () => {
  it("fasst parallele Kurse am selben Ort zusammen", () => {
    const rows = buildHourlyStats([
      slot({
        label: "Seepferdchen",
        persons: [
          { key: "p:1", adult: false },
          { key: "p:2", adult: false },
          { key: "t:a", adult: true },
        ],
      }),
      slot({
        label: "Bronze",
        persons: [
          { key: "p:3", adult: false },
          { key: "t:b", adult: true },
          { key: "j:x", adult: false },
        ],
        open: 2,
      }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ children: 4, adults: 2, open: 2 });
    expect(rows[0]!.labels).toEqual(["Seepferdchen", "Bronze"]);
  });

  it("zählt eine Person, die in zwei parallelen Terminen steht, nur einmal", () => {
    const rows = buildHourlyStats([
      slot({ persons: [{ key: "t:a", adult: true }] }),
      slot({
        label: "Mitgliederschwimmen",
        start: "11:15",
        end: "12:00",
        persons: [
          { key: "t:a", adult: true },
          { key: "f:1", adult: true },
        ],
      }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ adults: 2, start: "11:00", end: "12:00" });
  });

  it("trennt aufeinanderfolgende Stunden, andere Orte und Tage", () => {
    const rows = buildHourlyStats([
      slot({ persons: [{ key: "p:1", adult: false }] }),
      slot({ start: "11:45", end: "12:30", persons: [{ key: "p:2", adult: false }] }),
      slot({ location: "Kurhaus", persons: [{ key: "p:3", adult: false }] }),
      slot({ date: "2027-02-20", persons: [{ key: "p:4", adult: false }] }),
    ]);
    expect(rows).toHaveLength(4);
    expect(rows[0]!.date).toBe("2027-02-20");
  });

  it("lässt Termine ohne Uhrzeit einzeln stehen", () => {
    const rows = buildHourlyStats([slot({ start: null, end: null }), slot({})]);
    expect(rows).toHaveLength(2);
  });
});

describe("isAdultOn", () => {
  it("wechselt am 18. Geburtstag", () => {
    expect(isAdultOn("2009-02-13", "2027-02-12", false)).toBe(false);
    expect(isAdultOn("2009-02-13", "2027-02-13", false)).toBe(true);
  });
  it("nimmt ohne Geburtsdatum den Ersatzwert", () => {
    expect(isAdultOn(null, "2027-02-13", true)).toBe(true);
    expect(isAdultOn(null, "2027-02-13", false)).toBe(false);
  });
});
