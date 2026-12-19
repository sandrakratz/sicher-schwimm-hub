import { todayBerlinIso } from "@/lib/format";

/** Wie lange nach Kursende noch abgenommen bzw. nachgetragen werden darf. */
const EXAM_GRACE_DAYS = 30;

type CourseDates = {
  starts_on: string | null;
  ends_on: string | null;
  archived_at: string | null;
};

/** Frühestes Kursende (YYYY-MM-DD), mit dem ein Kurs noch zur Abnahme offen ist. */
export function examWindowStart(today: string = todayBerlinIso()): string {
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - EXAM_GRACE_DAYS);
  return d.toISOString().slice(0, 10);
}

/**
 * Kurs ist zur Abnahme offen: hat begonnen, ist höchstens 30 Tage vorbei und wurde nicht abgesagt
 * (archiviert, bevor er zu Ende gelaufen ist).
 */
export function inExamWindow(c: CourseDates, today: string = todayBerlinIso()): boolean {
  const starts = c.starts_on?.slice(0, 10) ?? null;
  const ends = c.ends_on?.slice(0, 10) ?? null;
  if (c.archived_at && (!ends || ends >= today)) return false;
  return (starts == null || starts <= today) && (ends == null || ends >= examWindowStart(today));
}

/**
 * Trainer:innen dürfen in jedem zur Abnahme offenen Kurs abnehmen, auch ohne Einteilung (Vertretung,
 * Abnahme durch eine andere Person). In eigenen Kursen gilt keine Zeitgrenze.
 */
export async function mayExamCourse(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  userId: string,
  courseId: string,
): Promise<boolean> {
  const { data: own } = await supabase.rpc("is_trainer_of_course", {
    _trainer_id: userId,
    _course_id: courseId,
  });
  if (own) return true;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: course } = await supabaseAdmin
    .from("courses")
    .select("starts_on,ends_on,archived_at")
    .eq("id", courseId)
    .maybeSingle();
  return course ? inExamWindow(course) : false;
}
