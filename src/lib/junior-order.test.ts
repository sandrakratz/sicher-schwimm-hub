// @ts-expect-error bun:test liefert hier keine Typdeklarationen; Ausführung: bun test
import { describe, expect, it } from "bun:test";
import { arrangeJuniors, type JuniorLite } from "./junior-order";

const j = (
  id: string,
  first: string,
  last: string,
  visits: number,
  dob = "2012-01-01",
): JuniorLite => ({
  id,
  firstName: first,
  lastName: last,
  dob,
  visits,
  present: false,
});

describe("arrangeJuniors", () => {
  const list = [
    j("1", "Lotta", "Muster", 6),
    j("2", "Anna", "Muster", 5),
    j("3", "Paul", "Beispiel", 0, "2015-05-05"),
    j("4", "Ben", "Beispiel", 1, "2011-02-02"),
    j("5", "Clara", "Beispiel", 0, "2018-08-08"),
  ];
  it("zeigt Häufige vorne nach Vornamen, Seltene nach Familie, Ältere zuerst", () => {
    const r = arrangeJuniors(list);
    expect(r.main.map((m) => m.label)).toEqual(["Anna", "Lotta"]);
    expect(r.more).toEqual([
      {
        family: "Beispiel",
        members: [
          { id: "4", label: "Ben", present: false },
          { id: "3", label: "Paul", present: false },
          { id: "5", label: "Clara", present: false },
        ],
      },
    ]);
  });
  it("holt heute Anwesende nach vorne", () => {
    const r = arrangeJuniors(list.map((x) => (x.id === "5" ? { ...x, present: true } : x)));
    expect(r.main.map((m) => m.label)).toEqual(["Anna", "Clara", "Lotta"]);
  });
  it("zeigt ohne Vorgeschichte alle vorne und unterscheidet gleiche Vornamen", () => {
    const r = arrangeJuniors([j("1", "Mia", "Muster", 0), j("2", "Mia", "Beispiel", 0)]);
    expect(r.main.map((m) => m.label)).toEqual(["Mia B.", "Mia M."]);
    expect(r.more).toEqual([]);
  });
});
