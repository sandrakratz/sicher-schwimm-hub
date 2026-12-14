// @ts-expect-error bun:test liefert hier keine Typdeklarationen; Ausführung: bun test
import { describe, expect, test } from "bun:test";
import { averageRating, publicDisplayName } from "./course-feedback";

describe("publicDisplayName", () => {
  test("nur Vorname und Anfangsbuchstabe", () => {
    expect(publicDisplayName("Erika Beispiel")).toBe("Erika B.");
    expect(publicDisplayName("Anna Maria  musterfrau")).toBe("Anna Maria M.");
    expect(publicDisplayName("Erika")).toBe("Erika");
    expect(publicDisplayName("  ")).toBeNull();
    expect(publicDisplayName(null)).toBeNull();
  });
});

describe("averageRating", () => {
  test("eine Nachkommastelle, leer = null", () => {
    expect(averageRating([5, 4, 4])).toBe(4.3);
    expect(averageRating([])).toBeNull();
  });
});
