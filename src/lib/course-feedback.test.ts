// @ts-expect-error bun:test liefert hier keine Typdeklarationen; Ausführung: bun test
import { describe, expect, test } from "bun:test";
import {
  averageRating,
  MIN_PUBLIC_REVIEWS,
  publicDisplayName,
  summarizePublicReviews,
  type PublicReviewRow,
} from "./course-feedback";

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

const row = (p: Partial<PublicReviewRow>): PublicReviewRow => ({
  rating: 5,
  liked: null,
  public_ok: false,
  public_name: null,
  public_approved_at: null,
  created_at: "2027-01-10T10:00:00Z",
  program: "Seepferdchen",
  ...p,
});

describe("summarizePublicReviews", () => {
  test("ohne Rückmeldung nichts anzeigen, ab der ersten schon", () => {
    expect(MIN_PUBLIC_REVIEWS).toBe(1);
    expect(summarizePublicReviews([])).toBeNull();
    expect(summarizePublicReviews([row({ rating: 4 })])?.average).toBe(4);
  });

  test("Schnitt aus allen Sternen, Zitate nur freigegeben und geprüft", () => {
    const rows = [
      ...Array.from({ length: 7 }, () => row({ rating: 5 })),
      row({ rating: 1, liked: "Nichts", created_at: "2027-01-02T10:00:00Z" }),
      row({ rating: 4, liked: "Tolle Trainer", public_ok: true, public_name: "Erika B." }),
      row({
        rating: 5,
        liked: "Super",
        public_ok: true,
        public_name: "Max M.",
        public_approved_at: "2027-01-12T10:00:00Z",
        created_at: "2027-01-11T10:00:00Z",
      }),
    ];
    const s = summarizePublicReviews(rows)!;
    expect(s.count).toBe(10);
    expect(s.average).toBe(4.5);
    expect(s.distribution).toEqual([1, 0, 0, 1, 8]);
    expect(s.since).toBe("2027-01-02");
    expect(s.quotes).toEqual([
      { text: "Super", name: "Max M.", rating: 5, program: "Seepferdchen", month: "2027-01" },
    ]);
  });
});
