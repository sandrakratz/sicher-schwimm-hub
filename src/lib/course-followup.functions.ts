import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const tokenSchema = z.object({ token: z.string().trim().min(20).max(80) });

/**
 * Seite /folgekurs (Link aus der Abschlussmail, ohne Konto): passende Folgekurse und die bekannten
 * Kontaktdaten zum Vorausfüllen. Gebucht wird danach über die normale Buchung bzw. Warteliste.
 */
export const getFollowupOffer = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => tokenSchema.parse(input))
  .handler(async ({ data }) => {
    const { loadFollowupOffer } = await import("@/lib/course-followup.server");
    const offer = await loadFollowupOffer(data.token);
    return offer ? { found: true as const, ...offer } : { found: false as const };
  });

/** „Keine Kursempfehlungen mehr per E-Mail“ (Widerspruch nach § 7 Abs. 3 UWG). */
export const stopFollowupMails = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => tokenSchema.parse(input))
  .handler(async ({ data }) => {
    const { optOutFollowupMails } = await import("@/lib/course-followup.server");
    return { ok: await optOutFollowupMails(data.token) };
  });
