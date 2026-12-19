import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { fullName, todayBerlinIso } from "@/lib/format";
import type { AuthCtx } from "@/lib/auth-guards.server";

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
  .inputValidator((d: { sessionId: string; trainerId?: string | null; confirm: boolean }) => {
    if (!d || typeof d.sessionId !== "string" || d.sessionId.length < 8)
      throw new Error("sessionId required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const roles = await rolesOf(context.supabase, context.userId);
    if (!roles.some((r) => ["admin", "board"].includes(r))) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin
      .from("trainer_session_attendance")
      .update(
        data.confirm
          ? { confirmed_at: new Date().toISOString(), confirmed_by: context.userId }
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
        metadata: { trainer_id: data.trainerId || null },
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
};

/** Alle noch nicht bestätigten Trainer-Einträge über alle Kurse (Vorstand/Admin). */
export const listOpenTrainerAttendance = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<OpenAttendanceRow[]> => {
    const roles = await rolesOf(context.supabase, context.userId);
    if (!roles.some((r) => ["admin", "board"].includes(r))) throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: att } = await supabaseAdmin
      .from("trainer_session_attendance")
      .select("session_id,trainer_id,present,recorded_at")
      .is("confirmed_at", null)
      .limit(1000);
    const list = (att || []) as {
      session_id: string;
      trainer_id: string;
      present: boolean;
      recorded_at: string;
    }[];
    if (list.length === 0) return [];

    const { data: sess } = await supabaseAdmin
      .from("course_sessions")
      .select("id,course_id,session_index,session_date,start_time")
      .in("id", Array.from(new Set(list.map((a) => a.session_id))));
    const sessions = (sess || []) as {
      id: string;
      course_id: string;
      session_index: number;
      session_date: string;
      start_time: string | null;
    }[];
    const { data: crs } = await supabaseAdmin
      .from("courses")
      .select("id,name")
      .in("id", Array.from(new Set(sessions.map((s) => s.course_id))));
    const courseName = new Map(
      ((crs || []) as { id: string; name: string }[]).map((c) => [c.id, c.name] as const),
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
            course_name: courseName.get(s.course_id) || "—",
            session_index: s.session_index,
            session_date: s.session_date,
            start_time: s.start_time,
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

export type SessionTrainer = {
  id: string;
  name: string;
  /** Für den Termin als „war da“ eingetragen */
  present: boolean;
  /** Eintrag vom Vorstand bestätigt: nicht mehr änderbar */
  confirmed: boolean;
  /** Fest am Kurs oder für den Termin eingeteilt (steht vorne) */
  planned: boolean;
};

/** Termin laden und prüfen, ob die Person dort eintragen darf (Vorstand/Admin oder Trainer:in des Kurses). */
async function sessionForTrainerTeam(
  supabase: AuthCtx["supabase"],
  userId: string,
  sessionId: string,
) {
  const roles = await rolesOf(supabase, userId);
  if (!roles.some((r) => ["admin", "board", "trainer"].includes(r))) throw new Error("Forbidden");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: sess } = await supabaseAdmin
    .from("course_sessions")
    .select("id,course_id,session_date,assigned_trainer_id")
    .eq("id", sessionId)
    .maybeSingle();
  if (!sess) throw new Error("Kurstermin nicht gefunden");
  if (!roles.some((r) => ["admin", "board"].includes(r))) {
    await assertTrainerOfCourse(supabase, userId, sess.course_id as string);
  }
  return { admin: supabaseAdmin, session: sess };
}

/**
 * Alle Trainer:innen mit „war da“ für einen Kurstermin („Heute“ im Trainerbereich). So kann eine
 * Person das ganze Team eintragen, wenn nur eine ihr Handy dabeihat. Eingeteilte stehen vorne.
 */
export const listSessionTrainers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sessionId: string }) => {
    if (!d || typeof d.sessionId !== "string" || d.sessionId.length < 8)
      throw new Error("sessionId required");
    return d;
  })
  .handler(async ({ data, context }): Promise<SessionTrainer[]> => {
    const { admin, session } = await sessionForTrainerTeam(
      context.supabase,
      context.userId,
      data.sessionId,
    );
    const [{ data: roles }, { data: att }, { data: assigned }, { data: course }] =
      await Promise.all([
        admin.from("user_roles").select("user_id").eq("role", "trainer"),
        admin
          .from("trainer_session_attendance")
          .select("trainer_id,present,confirmed_at")
          .eq("session_id", session.id),
        admin.from("course_session_assignments").select("trainer_id").eq("session_id", session.id),
        admin.from("courses").select("trainer_id").eq("id", session.course_id).maybeSingle(),
      ]);
    const planned = new Set<string>(
      [
        course?.trainer_id,
        session.assigned_trainer_id,
        ...(assigned ?? []).map((a: { trainer_id: string }) => a.trainer_id),
      ].filter(Boolean) as string[],
    );
    const entries = new Map((att ?? []).map((a) => [a.trainer_id, a] as const));
    // Auch wer die Rolle inzwischen nicht mehr hat, aber eingetragen ist, bleibt sichtbar
    const ids = [...new Set([...(roles ?? []).map((r) => r.user_id), ...entries.keys()])];
    const names = await displayNames(ids);
    return ids
      .map((id) => {
        const e = entries.get(id);
        return {
          id,
          name: names.get(id) || "—",
          present: !!e?.present,
          confirmed: !!e?.confirmed_at,
          planned: planned.has(id),
        };
      })
      .sort((a, b) => Number(b.planned) - Number(a.planned) || a.name.localeCompare(b.name, "de"));
  });

/**
 * Trainer:in für einen Kurstermin als „war da“ eintragen oder austragen – auch für Kolleg:innen.
 * Bestätigte Einträge bleiben gesperrt; der Vorstand bestätigt wie bisher vor der Abrechnung.
 */
export const setSessionTrainer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sessionId: string; trainerId: string; present: boolean }) => {
    if (!d || typeof d.sessionId !== "string" || d.sessionId.length < 8)
      throw new Error("sessionId required");
    if (typeof d.trainerId !== "string" || d.trainerId.length < 8)
      throw new Error("trainerId required");
    if (typeof d.present !== "boolean") throw new Error("present required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { admin, session } = await sessionForTrainerTeam(
      context.supabase,
      context.userId,
      data.sessionId,
    );
    if ((session.session_date as string) > todayBerlinIso())
      throw new Error("Die Anwesenheit kann erst am Termintag erfasst werden.");

    const [{ data: role }, { data: existing }] = await Promise.all([
      admin
        .from("user_roles")
        .select("user_id")
        .eq("user_id", data.trainerId)
        .eq("role", "trainer")
        .maybeSingle(),
      admin
        .from("trainer_session_attendance")
        .select("id,confirmed_at")
        .eq("session_id", session.id)
        .eq("trainer_id", data.trainerId)
        .maybeSingle(),
    ]);
    if (!role && !existing) throw new Error("Diese Person ist keine Trainer:in.");
    if (existing?.confirmed_at)
      throw new Error(
        "Der Eintrag wurde bereits vom Vorstand bestätigt und kann nicht mehr geändert werden.",
      );

    if (!data.present) {
      if (existing) {
        const { error } = await admin
          .from("trainer_session_attendance")
          .delete()
          .eq("id", existing.id);
        if (error) throw error;
      }
    } else if (existing) {
      const { error } = await admin
        .from("trainer_session_attendance")
        .update({
          present: true,
          recorded_at: new Date().toISOString(),
          recorded_by: context.userId,
        })
        .eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await admin.from("trainer_session_attendance").insert({
        session_id: session.id,
        trainer_id: data.trainerId,
        present: true,
        recorded_by: context.userId,
      });
      if (error) throw error;
    }

    try {
      const { logAudit } = await import("@/lib/audit.server");
      await logAudit(null, context.userId, {
        action: "trainer_attendance_recorded",
        entity: "course_sessions",
        entity_id: session.id,
        metadata: { trainer_id: data.trainerId, present: data.present },
      });
    } catch (err) {
      console.warn("[trainer-attendance] Nicht-kritischer Fehler:", err);
    }
    return { ok: true };
  });
