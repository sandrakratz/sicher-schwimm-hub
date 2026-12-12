import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { TrainerCourse } from "@/lib/trainer-courses.functions";

/**
 * Nachbarkurse für „Heute“: fremde Kurse, die heute im selben Bad zur gleichen Zeit wie ein eigener
 * laufen. Nur Name und Hinweis der Kinder (inkl. Gesundheitsangabe aus der Anmeldung, wie beim
 * eigenen Kurs), keine Kontakte, kein Geburtsdatum, keine Ergebnisse. Der Vorstand sieht ohnehin
 * alle Kurse des Tages und bekommt hier nichts.
 */
export const listParallelCourses = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<TrainerCourse[]> => {
    const { isStaff, assertTrainer } = await import("@/lib/auth-guards.server");
    if (await isStaff(context.supabase, context.userId)) return [];
    await assertTrainer(context);
    const { parallelSessionsToday } = await import("@/lib/parallel-courses.server");
    const sessions = await parallelSessionsToday(context);
    const ids = [...sessions.keys()];
    if (ids.length === 0) return [];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: courses }, { data: parts }] = await Promise.all([
      supabaseAdmin
        .from("courses")
        .select("id,name,location,schedule,starts_on,ends_on")
        .in("id", ids),
      supabaseAdmin
        .from("course_participants")
        .select("id,course_id,request_id,request_health_hidden,participant_name,status,notes")
        .in("course_id", ids)
        .neq("status", "cancelled")
        .order("participant_name", { ascending: true }),
    ]);
    const requestIds = (parts ?? []).map((p) => p.request_id).filter(Boolean) as string[];
    const { data: requests } = requestIds.length
      ? await supabaseAdmin.from("course_requests").select("id,health_info").in("id", requestIds)
      : { data: [] as { id: string; health_info: string | null }[] };
    const health = new Map((requests ?? []).map((r) => [r.id as string, r.health_info]));
    return (courses ?? []).map((c) => ({
      id: c.id as string,
      name: c.name as string,
      location: (c.location ?? null) as string | null,
      schedule: (c.schedule ?? null) as string | null,
      starts_on: (c.starts_on ?? null) as string | null,
      ends_on: (c.ends_on ?? null) as string | null,
      supporting: true,
      limited: true,
      // Läuft heute (deshalb gelistet); Wochentage braucht „Heute“ hier nicht.
      weekdays: [],
      participants: (parts ?? [])
        .filter((p) => p.course_id === c.id)
        .map((p) => ({
          id: p.id as string,
          name: (p.participant_name ?? "") as string,
          date_of_birth: null,
          email: null,
          phone: null,
          status: p.status as string,
          notes: (p.notes ?? null) as string | null,
          health_info: (p.request_health_hidden
            ? null
            : (health.get(p.request_id as string) ?? null)) as string | null,
          paid: false,
          goal_reached: null,
          badge: null,
          achievement: null,
          exam_level: null,
          exam_criteria: {},
          exam_date: null,
          exam_pass_no: null,
          belt_blocks: null,
          prev_belt: null,
        })),
    }));
  });
