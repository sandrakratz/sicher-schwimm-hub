import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { fullName } from "@/lib/format";

export type TrainerAttendanceRow = {
  session_id: string;
  trainer_id: string;
  trainer_name: string;
  present: boolean;
  note: string | null;
  recorded_at: string;
  confirmed_at: string | null;
  confirmed_by_name: string | null;
};

export type TrainerSessionRow = {
  id: string;
  session_index: number;
  session_date: string;
  start_time: string | null;
  end_time: string | null;
};

async function displayNames(ids: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return map;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("profiles")
    .select("id,first_name,last_name,email")
    .in("id", unique);
  (data || []).forEach(
    (p: {
      id: string;
      first_name: string | null;
      last_name: string | null;
      email: string | null;
    }) => {
      map.set(p.id, fullName(p.first_name, p.last_name) || p.email || "—");
    },
  );
  return map;
}

async function rolesOf(supabase: any, userId: string): Promise<string[]> {
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  return ((data || []) as { role: string }[]).map((r) => r.role);
}

async function assertTrainerOfCourse(supabase: any, userId: string, courseId: string) {
  const { data } = await supabase.rpc("is_trainer_of_course", {
    _trainer_id: userId,
    _course_id: courseId,
  });
  if (!data) throw new Error("Forbidden");
}

/** Termine eines Kurses inkl. Trainer-Anwesenheitseinträgen. */
export const listCourseTrainerAttendance = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { courseId: string }) => {
    if (!d || typeof d.courseId !== "string" || d.courseId.length < 8)
      throw new Error("courseId required");
    return d;
  })
  .handler(
    async ({
      data,
      context,
    }): Promise<{
      sessions: TrainerSessionRow[];
      rows: TrainerAttendanceRow[];
      isStaff: boolean;
    }> => {
      const roles = await rolesOf(context.supabase, context.userId);
      if (!roles.some((r) => ["admin", "board", "trainer"].includes(r)))
        throw new Error("Forbidden");
      const isStaff = roles.some((r) => ["admin", "board"].includes(r));
      // Trainer:innen sehen nur die Einträge ihrer eigenen Kurse
      if (!isStaff) await assertTrainerOfCourse(context.supabase, context.userId, data.courseId);

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: sessions } = await supabaseAdmin
        .from("course_sessions")
        .select("id,session_index,session_date,start_time,end_time")
        .eq("course_id", data.courseId)
        .order("session_index", { ascending: true });
      const list = (sessions || []) as TrainerSessionRow[];
      if (list.length === 0) return { sessions: [], rows: [], isStaff };

      const { data: att } = await supabaseAdmin
        .from("trainer_session_attendance")
        .select("session_id,trainer_id,present,note,recorded_at,confirmed_at,confirmed_by")
        .in(
          "session_id",
          list.map((s) => s.id),
        );

      const names = await displayNames([
        ...(att || []).map((a: any) => a.trainer_id as string),
        ...(att || []).map((a: any) => a.confirmed_by as string).filter(Boolean),
      ]);

      const rows: TrainerAttendanceRow[] = (att || []).map((a: any) => ({
        session_id: a.session_id,
        trainer_id: a.trainer_id,
        trainer_name: names.get(a.trainer_id) || "—",
        present: !!a.present,
        note: a.note ?? null,
        recorded_at: a.recorded_at,
        confirmed_at: a.confirmed_at ?? null,
        confirmed_by_name: a.confirmed_by ? names.get(a.confirmed_by) || null : null,
      }));

      return { sessions: list, rows, isStaff };
    },
  );

/** Trainer:in trägt die eigene Anwesenheit ein (nur solange unbestätigt). */
export const setOwnTrainerAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sessionId: string; present: boolean | null; note?: string | null }) => {
    if (!d || typeof d.sessionId !== "string" || d.sessionId.length < 8)
      throw new Error("sessionId required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const roles = await rolesOf(context.supabase, context.userId);
    if (!roles.some((r) => ["admin", "board", "trainer"].includes(r))) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Eintragen darf nur, wer zum Kurs des Termins gehört (Vorstand/Admin immer)
    const { data: sess } = await supabaseAdmin
      .from("course_sessions")
      .select("course_id")
      .eq("id", data.sessionId)
      .maybeSingle();
    if (!sess) throw new Error("Kurstermin nicht gefunden");
    if (!roles.some((r) => ["admin", "board"].includes(r))) {
      await assertTrainerOfCourse(context.supabase, context.userId, sess.course_id as string);
    }
    const { data: existing } = await supabaseAdmin
      .from("trainer_session_attendance")
      .select("id,confirmed_at")
      .eq("session_id", data.sessionId)
      .eq("trainer_id", context.userId)
      .maybeSingle();

    if (existing?.confirmed_at) {
      throw new Error(
        "Der Eintrag wurde bereits vom Vorstand bestätigt und kann nicht mehr geändert werden.",
      );
    }

    if (data.present === null) {
      if (existing) {
        const { error } = await supabaseAdmin
          .from("trainer_session_attendance")
          .delete()
          .eq("id", existing.id);
        if (error) throw error;
      }
    } else if (existing) {
      const { error } = await supabaseAdmin
        .from("trainer_session_attendance")
        .update({
          present: data.present,
          note: data.note?.trim() || null,
          recorded_at: new Date().toISOString(),
          recorded_by: context.userId,
        })
        .eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await supabaseAdmin.from("trainer_session_attendance").insert({
        session_id: data.sessionId,
        trainer_id: context.userId,
        present: data.present,
        note: data.note?.trim() || null,
        recorded_by: context.userId,
      });
      if (error) throw error;
    }

    try {
      const { logAudit } = await import("@/lib/audit.server");
      await logAudit(null, context.userId, {
        action: "trainer_attendance_recorded",
        entity: "course_sessions",
        entity_id: data.sessionId,
        metadata: { present: data.present },
      });
    } catch (err) {
      console.warn("[trainer-attendance] Nicht-kritischer Fehler:", err);
    }

    return { ok: true };
  });

/** Vorstand bestätigt Einträge eines Termins (oder hebt die Bestätigung auf). */
export const confirmTrainerAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      sessionId: string;
      trainerId?: string | null;
      confirm: boolean;
      /** Nur mit trainerId: Backup (nicht eingeteilt) trotzdem abrechnen */
      billUnassigned?: boolean;
      /** Nur mit trainerId: gekürzte Stunden (null = volle Stunden) */
      billedHours?: number | null;
    }) => {
      if (!d || typeof d.sessionId !== "string" || d.sessionId.length < 8)
        throw new Error("sessionId required");
      if (
        d.billedHours != null &&
        (typeof d.billedHours !== "number" || !(d.billedHours > 0 && d.billedHours <= 12))
      )
        throw new Error("Bitte Stunden über 0 und bis 12 angeben.");
      if ((d.billUnassigned !== undefined || d.billedHours !== undefined) && !d.trainerId)
        throw new Error("trainerId required");
      return d;
    },
  )
  .handler(async ({ data, context }) => {
    const roles = await rolesOf(context.supabase, context.userId);
    if (!roles.some((r) => ["admin", "board"].includes(r))) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Neue Spalten fehlen noch in den generierten Typen
    let q = (supabaseAdmin as any)
      .from("trainer_session_attendance")
      .update(
        data.confirm
          ? {
              confirmed_at: new Date().toISOString(),
              confirmed_by: context.userId,
              ...(data.billUnassigned !== undefined
                ? { bill_unassigned: data.billUnassigned }
                : {}),
              ...(data.billedHours !== undefined
                ? { billed_hours_override: data.billedHours }
                : {}),
            }
          : { confirmed_at: null, confirmed_by: null },
      )
      .eq("session_id", data.sessionId);
    if (data.trainerId) q = q.eq("trainer_id", data.trainerId);
    const { error } = await q;
    if (error) throw error;

    try {
      const { logAudit } = await import("@/lib/audit.server");
      await logAudit(null, context.userId, {
        action: data.confirm ? "trainer_attendance_confirmed" : "trainer_attendance_unconfirmed",
        entity: "course_sessions",
        entity_id: data.sessionId,
        metadata: {
          trainer_id: data.trainerId || null,
          bill_unassigned: data.billUnassigned ?? null,
          billed_hours: data.billedHours ?? null,
        },
      });
    } catch (err) {
      console.warn("[trainer-attendance] Nicht-kritischer Fehler:", err);
    }

    return { ok: true };
  });

/** Anzahl noch nicht bestätigter Trainer-Einträge (für Adminhinweis). */
export const countUnconfirmedTrainerAttendance = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<number> => {
    const roles = await rolesOf(context.supabase, context.userId);
    if (!roles.some((r) => ["admin", "board"].includes(r))) return 0;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("trainer_session_attendance")
      .select("id", { count: "exact", head: true })
      .is("confirmed_at", null);
    return count || 0;
  });

export type OpenAttendanceRow = {
  session_id: string;
  trainer_id: string;
  trainer_name: string;
  present: boolean;
  recorded_at: string;
  course_name: string;
  session_index: number;
  session_date: string;
  start_time: string | null;
  /** Minuten des Termins, die die Person laut Tageseintrag nicht da war */
  missed_minutes: number;
  /** Für den Termin eingeteilt (sonst Backup) */
  planned: boolean;
};

/** Alle noch nicht bestätigten Trainer-Einträge über alle Kurse (Vorstand/Admin). */
export const listOpenTrainerAttendance = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<OpenAttendanceRow[]> => {
    const roles = await rolesOf(context.supabase, context.userId);
    if (!roles.some((r) => ["admin", "board"].includes(r))) throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: att } = await (supabaseAdmin as any)
      .from("trainer_session_attendance")
      .select("session_id,trainer_id,present,recorded_at,missed_minutes")
      .is("confirmed_at", null)
      .limit(1000);
    const list = (att || []) as {
      session_id: string;
      trainer_id: string;
      present: boolean;
      recorded_at: string;
      missed_minutes: number | null;
    }[];
    if (list.length === 0) return [];

    const { data: sess } = await supabaseAdmin
      .from("course_sessions")
      .select("id,course_id,session_index,session_date,start_time,assigned_trainer_id")
      .in("id", Array.from(new Set(list.map((a) => a.session_id))));
    const sessions = (sess || []) as {
      id: string;
      course_id: string;
      session_index: number;
      session_date: string;
      start_time: string | null;
      assigned_trainer_id: string | null;
    }[];
    const { data: assigned } = await supabaseAdmin
      .from("course_session_assignments")
      .select("session_id,trainer_id")
      .in(
        "session_id",
        sessions.map((s) => s.id),
      );
    const assignedKeys = new Set((assigned || []).map((a) => `${a.session_id}:${a.trainer_id}`));
    const { data: crs } = await supabaseAdmin
      .from("courses")
      .select("id,name,trainer_id")
      .in("id", Array.from(new Set(sessions.map((s) => s.course_id))));
    const courseById = new Map(
      ((crs || []) as { id: string; name: string; trainer_id: string | null }[]).map(
        (c) => [c.id, c] as const,
      ),
    );
    const sessionById = new Map(sessions.map((s) => [s.id, s]));
    const names = await displayNames(list.map((a) => a.trainer_id));

    return list
      .flatMap((a) => {
        const s = sessionById.get(a.session_id);
        if (!s) return [];
        return [
          {
            session_id: a.session_id,
            trainer_id: a.trainer_id,
            trainer_name: names.get(a.trainer_id) || "—",
            present: !!a.present,
            recorded_at: a.recorded_at,
            course_name: courseById.get(s.course_id)?.name || "—",
            session_index: s.session_index,
            session_date: s.session_date,
            start_time: s.start_time,
            missed_minutes: a.missed_minutes ?? 0,
            planned:
              assignedKeys.has(`${a.session_id}:${a.trainer_id}`) ||
              s.assigned_trainer_id === a.trainer_id ||
              courseById.get(s.course_id)?.trainer_id === a.trainer_id,
          },
        ];
      })
      .sort(
        (x, y) =>
          x.session_date.localeCompare(y.session_date) ||
          x.course_name.localeCompare(y.course_name) ||
          x.trainer_name.localeCompare(y.trainer_name),
      );
  });

/**
 * Vorstand korrigiert den Eintrag einer Trainer:in (z. B. zu Unrecht „anwesend“).
 * Die Korrektur gilt sofort als bestätigt; abgerechnet werden nur bestätigte „anwesend“-Einträge.
 */
export const correctTrainerAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: { sessionId: string; trainerId: string; present: boolean; note?: string | null }) => {
      if (!d || typeof d.sessionId !== "string" || d.sessionId.length < 8)
        throw new Error("sessionId required");
      if (typeof d.trainerId !== "string" || d.trainerId.length < 8)
        throw new Error("trainerId required");
      return d;
    },
  )
  .handler(async ({ data, context }) => {
    const roles = await rolesOf(context.supabase, context.userId);
    if (!roles.some((r) => ["admin", "board"].includes(r))) throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: existing } = await supabaseAdmin
      .from("trainer_session_attendance")
      .select("id,present")
      .eq("session_id", data.sessionId)
      .eq("trainer_id", data.trainerId)
      .maybeSingle();
    const now = new Date().toISOString();
    const reason = data.note?.trim();
    const note = `Vom Vorstand ${existing ? "korrigiert" : "eingetragen"}${reason ? `: ${reason}` : ""}`;
    if (existing) {
      const { error } = await supabaseAdmin
        .from("trainer_session_attendance")
        .update({
          present: data.present,
          note,
          confirmed_at: now,
          confirmed_by: context.userId,
        })
        .eq("id", existing.id);
      if (error) throw error;
    } else {
      // Trainer:in hat nichts eingetragen: Vorstand trägt für sie/ihn ein (sofort bestätigt)
      const { error } = await supabaseAdmin.from("trainer_session_attendance").insert({
        session_id: data.sessionId,
        trainer_id: data.trainerId,
        present: data.present,
        note,
        recorded_by: context.userId,
        confirmed_at: now,
        confirmed_by: context.userId,
      });
      if (error) throw error;
    }

    try {
      const { logAudit } = await import("@/lib/audit.server");
      await logAudit(null, context.userId, {
        action: "trainer_attendance_corrected",
        entity: "course_sessions",
        entity_id: data.sessionId,
        metadata: {
          trainer_id: data.trainerId,
          was_present: existing ? !!existing.present : null,
          present: data.present,
          reason: reason || null,
        },
      });
    } catch (err) {
      console.warn("[trainer-attendance] Nicht-kritischer Fehler:", err);
    }
    return { ok: true };
  });
