// Server-only: öffentliche Kursangebote mit Terminen und freien Plätzen. Genutzt von der Kursseite
// (courses-public.functions.ts) und von der Warteliste, die nur ohne buchbaren Platz greift.
import { addDaysIso, todayBerlinIso } from "@/lib/format";
import { meetsMinAge, withinMaxAge } from "@/lib/waitlist-age";
import type { CourseProgram, CourseTerm } from "@/lib/courses-public.functions";

function todayIso() {
  return todayBerlinIso();
}

export async function loadPrograms(slug?: string): Promise<Array<CourseProgram>> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  let programQuery = supabaseAdmin
    .from("course_programs")
    .select("*")
    .eq("is_public", true)
    .order("sort_order", { ascending: true });
  if (slug) programQuery = programQuery.eq("slug", slug);

  const { data: programs, error } = await programQuery;
  if (error) throw new Error(error.message);
  if (!programs || programs.length === 0) return [];

  const programIds = programs.map((p) => p.id);
  const today = todayIso();

  const { data: courses } = await supabaseAdmin
    .from("courses")
    .select(
      "id,name,program_id,starts_on,ends_on,schedule,location,max_participants,price_member,price_non_member,is_public,status,archived_at,course_info,min_participants,lanes,start_tentative,tentative_note,time_notice,session_breaks",
    )
    .in("program_id", programIds)
    .eq("is_public", true)
    .is("archived_at", null)
    .order("starts_on", { ascending: true });

  const relevant = (courses ?? []).filter(
    (c) => c.status !== "completed" && (!c.ends_on || c.ends_on >= today),
  );

  const counts = new Map<string, number>();
  if (relevant.length > 0) {
    const ids = relevant.map((c) => c.id);
    const [{ data: parts }, { data: held }] = await Promise.all([
      supabaseAdmin.from("course_participants").select("course_id,status").in("course_id", ids),
      supabaseAdmin
        .from("waitlist_entries")
        .select("offer_course_id")
        .eq("status", "offered")
        .in("offer_course_id", ids)
        .gte("offer_expires_at", new Date().toISOString()),
    ]);
    for (const p of parts ?? []) {
      if (p.status !== "confirmed") continue;
      counts.set(p.course_id, (counts.get(p.course_id) ?? 0) + 1);
    }
    // Plätze mit laufendem Wartelisten-Angebot sind reserviert
    for (const h of held ?? []) {
      if (!h.offer_course_id) continue;
      counts.set(h.offer_course_id, (counts.get(h.offer_course_id) ?? 0) + 1);
    }
  }

  const sessMap = new Map<string, CourseTerm["dates"]>();
  if (relevant.length > 0) {
    const { data: sess } = await supabaseAdmin
      .from("course_sessions")
      .select("course_id,session_index,session_date,start_time,end_time")
      .in(
        "course_id",
        relevant.map((c) => c.id),
      );
    for (const s of sess ?? []) {
      const arr = sessMap.get(s.course_id) ?? [];
      arr.push({
        date: s.session_date,
        start: s.start_time?.slice(0, 5) ?? null,
        end: s.end_time?.slice(0, 5) ?? null,
        index: s.session_index,
        note: null,
      });
      sessMap.set(s.course_id, arr);
    }
    for (const c of relevant) {
      const arr = sessMap.get(c.id) ?? [];
      const breaks = Array.isArray((c as any).session_breaks)
        ? ((c as any).session_breaks as any[])
        : [];
      const sessionDates = new Set(arr.map((s) => s.date));
      for (const b of breaks)
        if (b?.date && !sessionDates.has(String(b.date)))
          arr.push({
            date: String(b.date),
            start: null,
            end: null,
            index: null,
            note: b.note ? String(b.note) : "kein Termin",
          });
      arr.sort((a, b) => a.date.localeCompare(b.date));
      sessMap.set(c.id, arr);
    }
  }

  // Wartende Familien je Angebot (Warteliste)
  const waitCounts = new Map<string, number>();
  {
    const { data: waiting } = await supabaseAdmin
      .from("waitlist_entries")
      .select("program_id,course_id,status")
      .eq("status", "waiting");
    const courseToProgram = new Map<string, string>();
    for (const c of relevant) if (c.program_id) courseToProgram.set(c.id, c.program_id);
    for (const w of waiting ?? []) {
      const pid = w.program_id ?? (w.course_id ? courseToProgram.get(w.course_id) : null);
      if (!pid) continue;
      waitCounts.set(pid, (waitCounts.get(pid) ?? 0) + 1);
    }
  }

  return programs.map((p) => {
    const terms: Array<CourseTerm> = relevant
      .filter((c) => c.program_id === p.id)
      .map((c) => {
        const confirmed = counts.get(c.id) ?? 0;
        const free =
          c.max_participants != null ? Math.max(0, c.max_participants - confirmed) : null;
        return {
          id: c.id,
          name: c.name,
          starts_on: c.starts_on,
          ends_on: c.ends_on,
          schedule: c.schedule,
          min_participants: c.min_participants ?? null,
          lanes: c.lanes ?? null,
          start_tentative: !!c.start_tentative,
          tentative_note: c.tentative_note ?? null,
          time_notice: c.time_notice ?? null,
          dates: sessMap.get(c.id) ?? [],
          location: c.location ?? p.location,
          max_participants: c.max_participants,
          confirmed_count: confirmed,
          free_slots: free,
          is_full: free != null && free <= 0,
          price_member: c.price_member ?? p.price_member,
          price_non_member: c.price_non_member ?? p.price_non_member,
          course_info: (c as any).course_info ?? (p as any).course_info ?? null,
        };
      });

    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      target_group: p.target_group,
      age_range: p.age_range,
      min_age_years: p.min_age_years,
      max_age_years: (p as any).max_age_years ?? null,
      description: p.description,
      requirements: p.requirements,
      duration: p.duration,
      location: p.location,
      price_member: p.price_member,
      price_non_member: p.price_non_member,
      payment_due_days: p.payment_due_days,
      bookable: (p as any).bookable !== false,
      waitlist_open: (p as any).waitlist_open !== false,
      sort_order: p.sort_order,
      course_info: (p as any).course_info ?? null,
      terms,
      open_terms: terms.filter((t) => !t.is_full).length,
      free_slots_total: terms.some((t) => t.free_slots != null)
        ? terms.reduce((sum, t) => sum + (t.free_slots ?? 0), 0)
        : null,
      waitlist_count: waitCounts.get(p.id) ?? 0,
    };
  });
}

/**
 * Termine eines Angebots, die das Kind jetzt direkt buchen kann: Angebot öffentlich und buchbar,
 * Termin nicht voll (laufende Wartelisten-Angebote zählen als belegt) und Alter zu Kursbeginn passend.
 * Gibt es solche Termine, darf das Kind nur noch für Kurse auf die Warteliste, die nach dem letzten
 * freien Termin beginnen (availableFrom = Tag nach dessen Start), nicht als Reserve für volle Termine.
 */
export async function bookableTermsFor(
  programId: string,
  childDob: string | null,
): Promise<{ program: CourseProgram; terms: CourseTerm[]; availableFrom: string | null } | null> {
  const program = (await loadPrograms()).find((p) => p.id === programId);
  if (!program || !program.bookable) return null;
  const terms = program.terms.filter(
    (t) =>
      !t.is_full &&
      meetsMinAge(childDob, t.starts_on, program.min_age_years) &&
      withinMaxAge(childDob, t.starts_on, program.max_age_years),
  );
  if (!terms.length) return null;
  const lastStart = terms
    .map((t) => t.starts_on)
    .filter((d): d is string => !!d)
    .sort()
    .at(-1);
  return { program, terms, availableFrom: lastStart ? addDaysIso(lastStart, 1) : null };
}
