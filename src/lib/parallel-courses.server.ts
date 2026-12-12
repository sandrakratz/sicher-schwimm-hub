// Aushilfe im Nachbarkurs (Vorstand 12.12.2026, „Variante A“): Trainer:innen dürfen in Kursen, die
// heute im selben Bad zur gleichen Zeit wie ein eigener Kurs laufen, die Kinder abhaken und die
// Hinweise sehen. Nur für den heutigen Termin, ohne Elternkontakte, Ergebnisse oder Umbuchen.
import type { AuthCtx } from "@/lib/auth-guards.server";
import { sessionTimes } from "@/lib/ics";
import { todayBerlinIso } from "@/lib/format";
import { runsParallel, type PlacedSession } from "@/lib/parallel-courses";

type Row = {
  id: string;
  course_id: string;
  start_time: string | null;
  end_time: string | null;
  courses: {
    location: string | null;
    schedule: string | null;
    duration: string | null;
    archived_at: string | null;
  } | null;
};

/** Heutige Termine fremder Kurse, die parallel zu einem eigenen laufen: Kurs-ID → Termin-ID. */
export async function parallelSessionsToday(ctx: AuthCtx): Promise<Map<string, string>> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const today = todayBerlinIso();
  const { data } = await supabaseAdmin
    .from("course_sessions")
    .select(
      "id,course_id,start_time,end_time,courses!inner(location,schedule,duration,archived_at)",
    )
    .eq("session_date", today);
  const rows = ((data ?? []) as unknown as Row[]).filter(
    (r) => r.courses && !r.courses.archived_at,
  );
  const placed = (r: Row): PlacedSession => {
    const t = sessionTimes(r, r.courses);
    return { location: r.courses?.location ?? null, start: t?.start ?? null, end: t?.end ?? null };
  };
  const own = new Set<string>();
  for (const courseId of new Set(rows.map((r) => r.course_id))) {
    const { data: mine } = await ctx.supabase.rpc("is_trainer_of_course", {
      _trainer_id: ctx.userId,
      _course_id: courseId,
    });
    if (mine) own.add(courseId);
  }
  const mineToday = rows.filter((r) => own.has(r.course_id)).map(placed);
  const out = new Map<string, string>();
  for (const r of rows) {
    if (own.has(r.course_id)) continue;
    if (mineToday.some((m) => runsParallel(m, placed(r)))) out.set(r.course_id, r.id);
  }
  return out;
}
