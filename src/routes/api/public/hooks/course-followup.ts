import { createFileRoute } from "@tanstack/react-router";
import { addDaysIso as addDays, todayBerlinIso } from "@/lib/format";
import { FOLLOWUP_DAYS_AFTER, FOLLOWUP_LAST_DAY, followupOldestDay } from "@/lib/course-followup";

/**
 * Abschlussmail nach Kursende: Dank, passender Folgekurs (Link zu /folgekurs) und Bitte um eine
 * Rückmeldung (/rueckmeldung, danach Google-Bewertung). Geht 3 Tage nach dem letzten Termin an jede bestätigte Buchung, einmal je Kind
 * und Kurs, und wird bis Tag 10 nachgeholt. Zur Einführung einmalig auch für Kurse, die seit
 * FOLLOWUP_BACKLOG_SINCE geendet haben (verteilt auf mehrere Tage, ältere zuerst).
 * Nicht für: Kurse mit „keine Abschlussmail“ (courses.followup_mail_off), abgesagte Kurse (alle Kinder
 * abgemeldet, also keine bestätigte Buchung), Adressen mit Widerspruch (marketing_optouts) oder auf der Sperrliste.
 *
 * Höchstzahl Mails pro Aufruf wegen der Cloudflare-Grenze von ca. 50 Abfragen nach außen: fest ca. 11
 * (Kurse, Teilnehmer, Protokoll, Widerspruch, Sperrliste, Familie, Warteliste, Angebote), je Mail 2,
 * am Ende 1. Der Rest folgt im nächsten Aufruf (Dedupe über das Sendeprotokoll).
 */
const MAX_MAILS_PER_RUN = 15;
const MAX_FAILED_ATTEMPTS = 10;
const SITE = "https://sicher-schwimmen.com";
const TEMPLATE = "course-followup";

type CourseRow = {
  id: string;
  name: string;
  ends_on: string;
  program_id: string | null;
  course_programs: { min_age_years: number | null } | null;
  course_sessions: Array<{ session_date: string }> | null;
};

export const Route = createFileRoute("/api/public/hooks/course-followup")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { cronUnauthorized, isCronAuthorized } = await import("@/lib/cron-auth.server");
        if (!isCronAuthorized(request)) return cronUnauthorized();
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { queueTemplateEmail, checkDailyLimitWarning } =
          await import("@/lib/email-send.server");
        const { followupsFor } = await import("@/lib/course-followup.server");
        const { FEEDBACK_TEXT_MONTHS } = await import("@/lib/course-feedback");

        const json = (body: unknown, status = 200) =>
          new Response(JSON.stringify(body), {
            status,
            headers: { "Content-Type": "application/json" },
          });

        // Löschfrist Rückmeldungen: freie Texte ohne Freigabe für die Webseite nach 6 Monaten leeren,
        // Sterne bleiben. Läuft hier mit, weil dieser Aufruf täglich kommt.
        const textCutoff = new Date();
        textCutoff.setMonth(textCutoff.getMonth() - FEEDBACK_TEXT_MONTHS);
        const { error: clearError } = await (supabaseAdmin as any)
          .from("course_feedback")
          .update({ liked: null, improve: null, texts_cleared_at: new Date().toISOString() })
          .eq("public_ok", false)
          .is("texts_cleared_at", null)
          .lt("created_at", textCutoff.toISOString());
        if (clearError) console.error("course_feedback: Texte leeren fehlgeschlagen", clearError);

        // Löschfrist Notizen in „Folgekurse“: 6 Monate nach der letzten Änderung
        const { FOLLOWUP_NOTE_MONTHS } = await import("@/lib/followup-notes.functions");
        const noteCutoff = new Date();
        noteCutoff.setMonth(noteCutoff.getMonth() - FOLLOWUP_NOTE_MONTHS);
        const { error: noteError } = await (supabaseAdmin as any)
          .from("followup_notes")
          .delete()
          .lt("updated_at", noteCutoff.toISOString());
        if (noteError) console.error("followup_notes: Löschen fehlgeschlagen", noteError);

        const today = todayBerlinIso();
        const newest = addDays(today, -FOLLOWUP_DAYS_AFTER);
        const oldest = followupOldestDay(addDays(today, -FOLLOWUP_LAST_DAY));

        // Letzter Kurstag = letzter Termin, sonst Kursende (wie beim Teilleistungsnachweis)
        const { data: courses, error } = await supabaseAdmin
          .from("courses")
          .select(
            "id,name,ends_on,program_id,course_programs(min_age_years),course_sessions(session_date)",
          )
          .gte("ends_on", oldest)
          .lte("ends_on", addDays(today, 60))
          // Archivierte Kurse gehören dazu: Beendete Kurse werden von Hand archiviert. Abgesagte
          // Kurse fallen trotzdem raus, weil dort keine bestätigte Buchung mehr übrig ist.
          .eq("followup_mail_off" as never, false as never);
        if (error) return json({ error: error.message }, 500);
        const ended = ((courses ?? []) as unknown as CourseRow[]).filter((c) => {
          const dates = (c.course_sessions ?? []).map((s) => s.session_date).sort();
          const last = dates.length ? dates[dates.length - 1] : c.ends_on;
          return last >= oldest && last <= newest;
        });
        if (!ended.length) return json({ success: true, courses: 0, queued: 0 });
        // Ältere Kurse zuerst (wichtig beim einmaligen Nachholen)
        ended.sort((a, b) => a.ends_on.localeCompare(b.ends_on));
        const courseById = new Map(ended.map((c) => [c.id, c]));
        const courseOrder = new Map(ended.map((c, i) => [c.id, i]));

        const { data: participants } = await supabaseAdmin
          .from("course_participants")
          .select(
            "id,course_id,participant_name,date_of_birth,participant_email,is_member,push_token,created_at,course_requests(parent_name)",
          )
          .in("course_id", [...courseById.keys()])
          .eq("status", "confirmed")
          .is("transferred_to_course_id", null)
          .order("created_at", { ascending: true });
        const eligible = (participants ?? [])
          .filter((p) => p.participant_email && p.push_token)
          .sort(
            (a, b) => (courseOrder.get(a.course_id) ?? 0) - (courseOrder.get(b.course_id) ?? 0),
          );

        // Schon gesendet? Eine Abfrage über alle Mails dieser Art seit dem ältesten Kursende
        // (beim Nachholen sind es zu viele Schlüssel für eine Liste in der Adresse).
        const keyOf = (id: string) => `course-followup-${id}`;
        const done = new Set<string>();
        const failedCount = new Map<string, number>();
        if (eligible.length) {
          const { data: logRows } = await supabaseAdmin
            .from("email_send_log")
            .select("status,metadata")
            .eq("template_name", TEMPLATE)
            .gte("created_at", oldest)
            .limit(5000);
          for (const row of logRows ?? []) {
            const key = (row.metadata as { idempotency_key?: string } | null)?.idempotency_key;
            if (!key) continue;
            if (row.status === "failed") failedCount.set(key, (failedCount.get(key) ?? 0) + 1);
            else done.add(key);
          }
        }
        let open = eligible.filter(
          (p) =>
            !done.has(keyOf(p.id)) && (failedCount.get(keyOf(p.id)) ?? 0) < MAX_FAILED_ATTEMPTS,
        );

        // Widerspruch gegen Kursempfehlungen und Sperrliste (Rückläufer, Abmeldung)
        const emails = [...new Set(open.map((p) => p.participant_email!.trim().toLowerCase()))];
        const blocked = new Set<string>();
        if (emails.length) {
          const [{ data: optouts }, { data: suppressed }] = await Promise.all([
            (supabaseAdmin as any).from("marketing_optouts").select("email").in("email", emails),
            supabaseAdmin.from("suppressed_emails").select("email").in("email", emails),
          ]);
          for (const r of [...(optouts ?? []), ...(suppressed ?? [])])
            blocked.add(String(r.email).toLowerCase());
        }
        open = open.filter((p) => !blocked.has(p.participant_email!.trim().toLowerCase()));
        const batch = open.slice(0, MAX_MAILS_PER_RUN);

        const followups = await followupsFor(
          batch.map((p) => {
            const c = courseById.get(p.course_id);
            return {
              id: p.id,
              date_of_birth: p.date_of_birth,
              participant_email: p.participant_email,
              programId: c?.program_id ?? null,
              programAdult: (c?.course_programs?.min_age_years ?? 0) >= 18,
            };
          }),
          today,
        );

        let queued = 0;
        let failed = 0;
        let providerDown = false;
        for (const p of batch) {
          if (providerDown) break;
          const c = courseById.get(p.course_id);
          const f = followups.get(p.id) ?? { alreadyBooked: false, suggestions: [] };
          const adult = (c?.course_programs?.min_age_years ?? 0) >= 18;
          const offerUrl = `${SITE}/folgekurs?token=${p.push_token}`;
          const result = await queueTemplateEmail({
            templateName: TEMPLATE,
            recipientEmail: p.participant_email,
            idempotencyKey: keyOf(p.id),
            metadata: { participant_id: p.id, course_id: p.course_id },
            knownSuppressed: blocked,
            skipLimitWarning: true,
            templateData: {
              parent_name:
                ((p as any).course_requests?.parent_name as string | null) ??
                (adult ? p.participant_name : null),
              child_name: p.participant_name,
              course_name: c?.name ?? null,
              adult,
              is_member: p.is_member === true,
              already_booked: f.alreadyBooked,
              suggestions: f.suggestions.map((s) => ({
                program_name: s.program.name,
                waitlist: s.waitlist,
                terms: s.terms.map((t) => ({
                  starts_on: t.starts_on,
                  schedule: t.schedule,
                  location: t.location,
                })),
              })),
              offer_url: f.suggestions.length ? offerUrl : undefined,
              feedback_url: `${SITE}/rueckmeldung?token=${p.push_token}`,
              optout_url: `${offerUrl}&abbestellen=1`,
              site_base_url: SITE,
            },
          });
          if (result.queued) queued += 1;
          else if (result.reason === "send_failed") {
            failed += 1;
            if (result.retryable) providerDown = true;
          }
        }
        if (queued > 0) await checkDailyLimitWarning();

        return json({
          success: true,
          courses: ended.length,
          candidates: eligible.length,
          queued,
          failed,
          remaining: open.length - queued,
          ...(providerDown ? { providerDown: true } : {}),
        });
      },
    },
  },
});
