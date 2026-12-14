import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  FEEDBACK_TEXT_MAX,
  publicDisplayName,
  summarizePublicReviews,
  type PublicReviewRow,
} from "@/lib/course-feedback";

const tokenSchema = z.object({ token: z.string().trim().min(20).max(80) });

const submitSchema = tokenSchema.extend({
  rating: z.number().int().min(1).max(5),
  liked: z.string().trim().max(FEEDBACK_TEXT_MAX).optional().or(z.literal("")),
  improve: z.string().trim().max(FEEDBACK_TEXT_MAX).optional().or(z.literal("")),
  publicOk: z.boolean(),
});

type FeedbackRow = {
  id: string;
  participant_id: string;
  course_id: string | null;
  rating: number;
  liked: string | null;
  improve: string | null;
  public_ok: boolean;
  public_name: string | null;
  public_approved_at: string | null;
  texts_cleared_at: string | null;
  created_at: string;
  updated_at: string;
};

/** Neue Tabelle, noch nicht in den generierten Typen. */
async function feedbackTable() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return (supabaseAdmin as any).from("course_feedback");
}

/** Seite /rueckmeldung (Link aus der Abschlussmail, ohne Konto): Kurs, Kind und bisherige Antwort. */
export const getFeedbackForm = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => tokenSchema.parse(input))
  .handler(async ({ data }) => {
    const { participantByToken } = await import("@/lib/course-followup.server");
    const p = await participantByToken(data.token);
    if (!p) return { found: false as const };
    const { data: existing } = await (
      await feedbackTable()
    )
      .select("rating,liked,improve,public_ok")
      .eq("participant_id", p.id)
      .maybeSingle();
    const e = existing as Pick<FeedbackRow, "rating" | "liked" | "improve" | "public_ok"> | null;
    return {
      found: true as const,
      childName: p.participant_name ?? "",
      adult: (p.courses?.course_programs?.min_age_years ?? 0) >= 18,
      courseName: p.courses?.name ?? "",
      existing: e
        ? {
            rating: e.rating,
            liked: e.liked ?? "",
            improve: e.improve ?? "",
            publicOk: e.public_ok,
          }
        : null,
    };
  });

/** Rückmeldung speichern (eine je Buchung, erneutes Absenden ändert sie). */
export const submitFeedback = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => submitSchema.parse(input))
  .handler(async ({ data }) => {
    const { participantByToken } = await import("@/lib/course-followup.server");
    const p = await participantByToken(data.token);
    if (!p) return { ok: false as const };
    const adult = (p.courses?.course_programs?.min_age_years ?? 0) >= 18;
    const author = p.course_requests?.parent_name ?? (adult ? p.participant_name : null);
    const liked = data.liked?.trim() || null;
    const improve = data.improve?.trim() || null;
    const publicOk = data.publicOk && !!liked;
    // Prüfung durch den Vorstand bleibt nur, wenn der freigegebene Text unverändert ist
    const { data: before } = await (
      await feedbackTable()
    )
      .select("liked,public_approved_at")
      .eq("participant_id", p.id)
      .maybeSingle();
    const prev = before as Pick<FeedbackRow, "liked" | "public_approved_at"> | null;
    const keepApproval = publicOk && !!prev?.public_approved_at && prev.liked === liked;
    const { error } = await (
      await feedbackTable()
    ).upsert(
      {
        participant_id: p.id,
        course_id: p.course_id,
        rating: data.rating,
        liked,
        improve,
        // Freigabe nur sinnvoll, wenn es einen Text gibt
        public_ok: publicOk,
        public_name: publicOk ? publicDisplayName(author) : null,
        public_approved_at: keepApproval ? prev!.public_approved_at : null,
        texts_cleared_at: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "participant_id" },
    );
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export type FeedbackListItem = {
  id: string;
  createdAt: string;
  rating: number;
  liked: string | null;
  improve: string | null;
  publicOk: boolean;
  publicName: string | null;
  /** Vom Vorstand für die Webseite geprüft */
  publicApproved: boolean;
  textsCleared: boolean;
  courseId: string | null;
  courseName: string;
  courseStart: string | null;
  childName: string;
  participantId: string;
};

/** Verwaltung „Rückmeldungen“: alle Rückmeldungen, neueste zuerst (nur Vorstand/Administration). */
export const listFeedback = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertStaff } = await import("@/lib/auth-guards.server");
    await assertStaff(context);
    const { data, error } = await (
      await feedbackTable()
    )
      .select(
        "id,participant_id,course_id,rating,liked,improve,public_ok,public_name,public_approved_at,texts_cleared_at,created_at,course_participants(participant_name),courses(name,starts_on)",
      )
      .order("created_at", { ascending: false })
      .limit(2000);
    if (error) throw new Error(error.message);
    type Row = FeedbackRow & {
      course_participants: { participant_name: string | null } | null;
      courses: { name: string; starts_on: string | null } | null;
    };
    return ((data ?? []) as Row[]).map((r): FeedbackListItem => ({
      id: r.id,
      createdAt: r.created_at,
      rating: r.rating,
      liked: r.liked,
      improve: r.improve,
      publicOk: r.public_ok,
      publicName: r.public_name,
      publicApproved: r.public_ok && !!r.public_approved_at,
      textsCleared: !!r.texts_cleared_at,
      courseId: r.course_id,
      courseName: r.courses?.name ?? "Kurs gelöscht",
      courseStart: r.courses?.starts_on ?? null,
      childName: r.course_participants?.participant_name ?? "",
      participantId: r.participant_id,
    }));
  });

const publicationSchema = z.object({
  id: z.string().uuid(),
  action: z.enum(["approve", "unapprove", "withdraw"]),
});

/**
 * Verwaltung: Lob-Text auf der Webseite zeigen („approve“), wieder herausnehmen („unapprove“) oder
 * den Widerruf der Familie eintragen („withdraw“: Einwilligung und Name werden entfernt).
 */
export const setFeedbackPublication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => publicationSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { assertStaff } = await import("@/lib/auth-guards.server");
    await assertStaff(context);
    const patch =
      data.action === "approve"
        ? { public_approved_at: new Date().toISOString() }
        : data.action === "unapprove"
          ? { public_approved_at: null }
          : { public_ok: false, public_name: null, public_approved_at: null };
    let q = (await feedbackTable()).update(patch).eq("id", data.id);
    // Zeigen nur, wenn die Familie zugestimmt hat und es einen Text gibt
    if (data.action === "approve") q = q.eq("public_ok", true).not("liked", "is", null);
    const { data: rows, error } = await q.select("id");
    if (error) throw new Error(error.message);
    if (!rows?.length) throw new Error("Diese Rückmeldung ist nicht für die Webseite freigegeben.");
    return { ok: true as const };
  });

/**
 * Öffentliche Bewertungen (Startseite, /bewertungen): Schnitt aus allen Sternen, Zitate nur mit
 * Freigabe der Familie und Prüfung durch den Vorstand. Unter der Mindestzahl: null.
 */
export const getPublicReviews = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await (
    await feedbackTable()
  )
    .select(
      "rating,liked,public_ok,public_name,public_approved_at,created_at,courses(course_programs(name))",
    )
    .order("created_at", { ascending: true })
    .limit(10000);
  if (error) {
    console.error("getPublicReviews", error);
    return null;
  }
  type Row = Omit<PublicReviewRow, "program"> & {
    courses: { course_programs: { name: string } | null } | null;
  };
  return summarizePublicReviews(
    ((data ?? []) as Row[]).map(({ courses, ...r }) => ({
      ...r,
      program: courses?.course_programs?.name ?? null,
    })),
  );
});
