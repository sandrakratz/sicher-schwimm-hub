/* eslint-disable @typescript-eslint/no-explicit-any -- neue Tabellen fehlen noch in den generierten Typen */
// Juniortrainer:innen (Verwaltung), Team-Anwesenheit (Juniors bei Kursen und beim Mitgliederschwimmen,
// Aufsicht beim Mitgliederschwimmen) und die Statistik „Anwesend pro Stunde“ für die Bäder.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertStaff, assertTeam, isStaff, type AuthCtx } from "@/lib/auth-guards.server";
import { fullName, todayBerlinIso } from "@/lib/format";
import {
  buildHourlyStats,
  isAdultOn,
  normLocation,
  teamKeyFor,
  type KnownPerson,
  type HourlyRow,
  type StatSlot,
} from "@/lib/hourly-stats";
import { sessionTimes } from "@/lib/ics";
import { ageOn } from "@/lib/reports";

const uuid = z.string().uuid();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

async function db(): Promise<any> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function audit(userId: string, action: string, entityId: string, metadata = {}) {
  const { logAudit } = await import("@/lib/audit.server");
  await logAudit(null, userId, {
    action,
    entity: "junior_trainers",
    entity_id: entityId,
    metadata,
  });
}

const hhmm = (t: string | null | undefined) => (t ? String(t).slice(0, 5) : null);

// ---------------------------------------------------------------------------
// Verwaltung: Juniortrainer:innen
// ---------------------------------------------------------------------------

export type JuniorTrainer = {
  id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  ended_at: string | null;
  end_reason: string | null;
  /** Wie oft als anwesend eingetragen (Kurse + Mitgliederschwimmen) */
  attendance_count: number;
};

export const listJuniorTrainers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<JuniorTrainer[]> => {
    await assertStaff(context);
    const admin = await db();
    const { data, error } = await admin
      .from("junior_trainers")
      .select("id,first_name,last_name,date_of_birth,ended_at,end_reason")
      .order("last_name")
      .order("first_name");
    if (error) throw new Error(error.message);
    const { data: att } = await admin
      .from("team_attendance")
      .select("junior_id")
      .not("junior_id", "is", null)
      .limit(10000);
    const counts = new Map<string, number>();
    for (const a of att ?? []) counts.set(a.junior_id, (counts.get(a.junior_id) ?? 0) + 1);
    return (data ?? []).map((j: any) => ({ ...j, attendance_count: counts.get(j.id) ?? 0 }));
  });

const juniorInput = z.object({
  id: uuid.optional(),
  first_name: z.string().trim().min(1).max(80),
  last_name: z.string().trim().min(1).max(80),
  date_of_birth: isoDate,
});

export const saveJuniorTrainer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => juniorInput.parse(i))
  .handler(async ({ data, context }) => {
    await assertStaff(context);
    if (data.date_of_birth > todayBerlinIso())
      throw new Error("Das Geburtsdatum liegt in der Zukunft.");
    const admin = await db();
    const row = {
      first_name: data.first_name,
      last_name: data.last_name,
      date_of_birth: data.date_of_birth,
      updated_at: new Date().toISOString(),
    };
    const q = data.id
      ? admin.from("junior_trainers").update(row).eq("id", data.id)
      : admin.from("junior_trainers").insert(row);
    const { data: saved, error } = await q.select("id").single();
    if (error) throw new Error(error.message);
    await audit(
      context.userId,
      data.id ? "junior_trainer.updated" : "junior_trainer.created",
      saved.id,
    );
    return { id: saved.id as string };
  });

/** Mithilfe beenden (Grund Pflicht) oder wieder aufnehmen (reason = null). */
export const setJuniorTrainerEnded = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ id: uuid, reason: z.string().trim().min(3).max(300).nullable() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertStaff(context);
    const admin = await db();
    const { error } = await admin
      .from("junior_trainers")
      .update({
        ended_at: data.reason ? new Date().toISOString() : null,
        end_reason: data.reason,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    await audit(
      context.userId,
      data.reason ? "junior_trainer.ended" : "junior_trainer.resumed",
      data.id,
      {
        reason: data.reason,
      },
    );
    return { ok: true as const };
  });

export type JuniorAttendanceEntry = {
  date: string;
  kind: "kurs" | "mitgliederschwimmen";
  /** Kursname bzw. „Mitgliederschwimmen“ */
  label: string;
  start: string | null;
  end: string | null;
};

/** Alle Termine, an denen eine Juniortrainer:in als anwesend eingetragen ist (neueste zuerst). */
export const listJuniorAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: uuid }).parse(i))
  .handler(async ({ data, context }): Promise<JuniorAttendanceEntry[]> => {
    await assertStaff(context);
    const admin = await db();
    const { data: rows, error } = await admin
      .from("team_attendance")
      .select(
        "course_sessions(session_date,start_time,end_time,courses(name)),family_swim_events(event_date,start_time,end_time)",
      )
      .eq("junior_id", data.id)
      .limit(5000);
    if (error) throw new Error(error.message);
    const out: JuniorAttendanceEntry[] = [];
    for (const r of rows ?? []) {
      const s = r.course_sessions;
      const e = r.family_swim_events;
      if (s)
        out.push({
          date: s.session_date,
          kind: "kurs",
          label: s.courses?.name ?? "Kurs",
          start: hhmm(s.start_time),
          end: hhmm(s.end_time),
        });
      else if (e)
        out.push({
          date: e.event_date,
          kind: "mitgliederschwimmen",
          label: "Mitgliederschwimmen",
          start: hhmm(e.start_time),
          end: hhmm(e.end_time),
        });
    }
    return out.sort(
      (a, b) => b.date.localeCompare(a.date) || (b.start ?? "").localeCompare(a.start ?? ""),
    );
  });

/** Ab diesem Alter (und mit Bronze-Rettungsschwimmabzeichen) werden Juniors als Trainer:in bezahlt. */
export const JUNIOR_TRAINER_MIN_AGE = 14;

/**
 * Juniortrainer:in wird bezahlte Trainer:in: Das bestehende Konto (per E-Mail gefunden) bekommt die
 * Rolle „Trainer/in“ und erscheint damit in Dienstplan, Qualifikationen und Übungsleitergeldern.
 * Bronze wird als Rettungsschwimmer-Nachweis eingetragen (falls noch keiner da ist). Die Mithilfe als
 * Junior endet; die bisherigen Junior-Anwesenheiten bleiben in der Statistik (nicht in der Abrechnung).
 */
export const promoteJuniorTrainer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        id: uuid,
        email: z.string().trim().toLowerCase().email().max(200),
        bronzeConfirmed: z.literal(true),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertStaff(context);
    const admin = await db();
    const { data: junior, error: jErr } = await admin
      .from("junior_trainers")
      .select("id,first_name,last_name,date_of_birth,ended_at")
      .eq("id", data.id)
      .maybeSingle();
    if (jErr) throw new Error(jErr.message);
    if (!junior) throw new Error("Juniortrainer:in nicht gefunden.");
    if (junior.ended_at) throw new Error("Die Mithilfe ist bereits beendet.");
    const age = ageOn(junior.date_of_birth, todayBerlinIso());
    if (age == null || age < JUNIOR_TRAINER_MIN_AGE)
      throw new Error(
        `${junior.first_name} ist noch keine ${JUNIOR_TRAINER_MIN_AGE} Jahre alt und kann noch nicht als Trainer:in bezahlt werden.`,
      );

    const { data: profile } = await admin
      .from("profiles")
      .select("id,first_name,last_name")
      .ilike("email", data.email.replace(/[\\%_]/g, "\\$&"))
      .maybeSingle();
    if (!profile)
      throw new Error(
        `Zu ${data.email} gibt es noch kein Konto. ${junior.first_name} muss sich zuerst auf der Webseite registrieren.`,
      );

    const { error: roleErr } = await admin
      .from("user_roles")
      .insert({ user_id: profile.id, role: "trainer" });
    if (roleErr && !String(roleErr.message).toLowerCase().includes("duplicate"))
      throw new Error(roleErr.message);

    const { data: existing } = await admin
      .from("trainer_qualifications")
      .select("id")
      .eq("trainer_id", profile.id)
      .eq("kind", "rettungsschwimmer")
      .maybeSingle();
    if (!existing) {
      const { error: qErr } = await admin.from("trainer_qualifications").insert({
        trainer_id: profile.id,
        kind: "rettungsschwimmer",
        note: "Bronze (bei Übernahme als Juniortrainer:in vom Vorstand bestätigt)",
      });
      if (qErr) throw new Error(qErr.message);
    }

    const today = todayBerlinIso();
    const { error: endErr } = await admin
      .from("junior_trainers")
      .update({
        ended_at: new Date().toISOString(),
        end_reason: `Als Trainer:in übernommen am ${today.split("-").reverse().join(".")}`,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id);
    if (endErr) throw new Error(endErr.message);

    await audit(context.userId, "junior_trainer.promoted", data.id, { trainer_id: profile.id });
    const { logAudit } = await import("@/lib/audit.server");
    await logAudit(null, context.userId, {
      action: "user.role_granted",
      entity: "user_roles",
      entity_id: profile.id,
      metadata: { role: "trainer", from_junior: data.id },
    });
    return { trainerId: profile.id as string };
  });

/** Nur für Fehleinträge: löscht die Person samt ihrer Anwesenheiten. */
export const deleteJuniorTrainer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: uuid }).parse(i))
  .handler(async ({ data, context }) => {
    await assertStaff(context);
    const admin = await db();
    const { error } = await admin.from("junior_trainers").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    await audit(context.userId, "junior_trainer.deleted", data.id);
    return { ok: true as const };
  });

// ---------------------------------------------------------------------------
// Trainerbereich: wer aus dem Team war da?
// ---------------------------------------------------------------------------

export type TeamMember = {
  kind: "junior" | "trainer";
  id: string;
  name: string;
  present: boolean;
  /** Nur Juniortrainer:innen am Kurstermin: für die Sortierung auf „Heute“. */
  firstName?: string;
  lastName?: string;
  dob?: string | null;
  /** Einsätze in den letzten 90 Tagen. */
  visits?: number;
};

/** Juniortrainer:innen, die am Tag mithelfen (nicht vorher beendet). */
async function juniorsOn(admin: any, day: string) {
  const { data, error } = await admin
    .from("junior_trainers")
    .select("id,first_name,last_name,date_of_birth,ended_at")
    .order("first_name");
  if (error) throw new Error(error.message);
  return (data ?? []).filter((j: any) => !j.ended_at || String(j.ended_at).slice(0, 10) >= day);
}

async function sessionForTeam(ctx: AuthCtx, sessionId: string) {
  const admin = await db();
  const { data: s } = await admin
    .from("course_sessions")
    .select("id,course_id,session_date")
    .eq("id", sessionId)
    .maybeSingle();
  if (!s) throw new Error("Termin nicht gefunden.");
  if (!(await isStaff(ctx.supabase, ctx.userId))) {
    const { data: ok } = await ctx.supabase.rpc("is_trainer_of_course", {
      _trainer_id: ctx.userId,
      _course_id: s.course_id,
    });
    if (!ok) throw new Error("Forbidden");
  }
  return { admin, session: s as { id: string; course_id: string; session_date: string } };
}

/** Juniortrainer:innen eines Kurstermins mit „war da“. */
export const listSessionJuniors = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ sessionId: uuid }).parse(i))
  .handler(async ({ data, context }): Promise<TeamMember[]> => {
    const { admin, session } = await sessionForTeam(context, data.sessionId);
    const juniors = await juniorsOn(admin, session.session_date);
    const { data: att } = await admin
      .from("team_attendance")
      .select("junior_id")
      .eq("session_id", session.id)
      .not("junior_id", "is", null);
    const present = new Set((att ?? []).map((a: any) => a.junior_id));
    // Wie oft war wer in den letzten 90 Tagen dabei? (Kurse und Mitgliederschwimmen)
    const since = new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString();
    const { data: recent } = await admin
      .from("team_attendance")
      .select("junior_id")
      .not("junior_id", "is", null)
      .gte("recorded_at", since);
    const visits = new Map<string, number>();
    for (const r of recent ?? []) visits.set(r.junior_id, (visits.get(r.junior_id) ?? 0) + 1);
    return juniors.map((j: any) => ({
      kind: "junior" as const,
      id: j.id,
      name: fullName(j.first_name, j.last_name),
      present: present.has(j.id),
      firstName: String(j.first_name ?? "").trim(),
      lastName: String(j.last_name ?? "").trim(),
      dob: j.date_of_birth ?? null,
      visits: visits.get(j.id) ?? 0,
    }));
  });

export const setSessionJunior = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ sessionId: uuid, juniorId: uuid, present: z.boolean() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { admin, session } = await sessionForTeam(context, data.sessionId);
    if (session.session_date > todayBerlinIso())
      throw new Error("Die Anwesenheit kann erst am Termintag erfasst werden.");
    if (data.present) {
      // Doppelter Eintrag (eindeutiger Index) = war schon eingetragen
      const { error } = await admin
        .from("team_attendance")
        .insert({ junior_id: data.juniorId, session_id: session.id, recorded_by: context.userId });
      if (error && !/duplicate/i.test(error.message)) throw new Error(error.message);
    } else {
      const { error } = await admin
        .from("team_attendance")
        .delete()
        .eq("session_id", session.id)
        .eq("junior_id", data.juniorId);
      if (error) throw new Error(error.message);
    }
    return { ok: true as const };
  });

async function eventForTeam(ctx: AuthCtx, eventId: string) {
  await assertTeam(ctx);
  const admin = await db();
  const { data: e } = await admin
    .from("family_swim_events")
    .select("id,event_date,start_time,end_time,location")
    .eq("id", eventId)
    .maybeSingle();
  if (!e) throw new Error("Termin nicht gefunden.");
  return { admin, event: e as any };
}

export type EventTeam = {
  members: TeamMember[];
  /** Kurse, die zur selben Zeit am selben Ort laufen – deren Trainer:innen haben die Aufsicht */
  parallelCourses: string[];
};

/** Team beim Mitgliederschwimmen: Trainer:innen (Aufsicht) und Juniortrainer:innen. */
export const listEventTeam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ eventId: uuid }).parse(i))
  .handler(async ({ data, context }): Promise<EventTeam> => {
    const { admin, event } = await eventForTeam(context, data.eventId);
    const [{ data: roles }, juniors, { data: att }, { data: sessions }] = await Promise.all([
      admin.from("user_roles").select("user_id").eq("role", "trainer"),
      juniorsOn(admin, event.event_date),
      admin
        .from("team_attendance")
        .select("junior_id,trainer_id")
        .eq("family_swim_event_id", event.id),
      admin
        .from("course_sessions")
        .select("start_time,end_time,courses!inner(name,location,schedule,duration)")
        .eq("session_date", event.event_date),
    ]);
    const trainerIds = [...new Set((roles ?? []).map((r: any) => r.user_id as string))];
    const { data: profiles } = trainerIds.length
      ? await admin.from("profiles").select("id,first_name,last_name,email").in("id", trainerIds)
      : { data: [] };
    const present = new Set((att ?? []).map((a: any) => a.junior_id ?? a.trainer_id));
    const loc = normLocation(event.location);
    const eventStart = hhmm(event.start_time);
    const eventEnd = hhmm(event.end_time);
    const parallel = (sessions ?? [])
      .filter((s: any) => {
        if (normLocation(s.courses?.location) !== loc || !eventStart || !eventEnd) return false;
        const t = sessionTimes(s, s.courses);
        return !!t?.end && t.start < eventEnd && t.end > eventStart;
      })
      .map((s: any) => String(s.courses.name));
    const trainers = (profiles ?? [])
      .map((p: any) => ({
        kind: "trainer" as const,
        id: p.id as string,
        name: fullName(p.first_name, p.last_name) || p.email || "—",
        present: present.has(p.id),
      }))
      .sort((a: TeamMember, b: TeamMember) => a.name.localeCompare(b.name));
    return {
      members: [
        ...trainers,
        ...juniors.map((j: any) => ({
          kind: "junior" as const,
          id: j.id,
          name: fullName(j.first_name, j.last_name),
          present: present.has(j.id),
        })),
      ],
      parallelCourses: [...new Set<string>(parallel)],
    };
  });

export const setEventTeamMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        eventId: uuid,
        kind: z.enum(["junior", "trainer"]),
        id: uuid,
        present: z.boolean(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const { admin, event } = await eventForTeam(context, data.eventId);
    if (event.event_date > todayBerlinIso())
      throw new Error("Die Anwesenheit kann erst am Termintag erfasst werden.");
    const col = data.kind === "junior" ? "junior_id" : "trainer_id";
    if (data.kind === "trainer") {
      const { data: role } = await admin
        .from("user_roles")
        .select("user_id")
        .eq("user_id", data.id)
        .eq("role", "trainer")
        .maybeSingle();
      if (!role) throw new Error("Keine Trainer:in.");
    }
    if (data.present) {
      const { error } = await admin
        .from("team_attendance")
        .insert({ [col]: data.id, family_swim_event_id: event.id, recorded_by: context.userId });
      if (error && !/duplicate/i.test(error.message)) throw new Error(error.message);
    } else {
      const { error } = await admin
        .from("team_attendance")
        .delete()
        .eq("family_swim_event_id", event.id)
        .eq(col, data.id);
      if (error) throw new Error(error.message);
    }
    return { ok: true as const };
  });

// ---------------------------------------------------------------------------
// Statistik: Anwesend pro Stunde
// ---------------------------------------------------------------------------

/**
 * Kinder und Erwachsene je Ort und Stunde in einem Monat: Kursteilnehmer:innen (bei Eltern-Kind-Kursen
 * plus eine Begleitperson je Kind), Trainer:innen, Juniortrainer:innen und Mitgliederschwimmen.
 * Nur Zahlen, keine Namen. Gezählt wird nur, was als anwesend erfasst ist; „offen“ = noch nicht erfasst.
 */
export const getHourlyStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }).parse(i),
  )
  .handler(async ({ data, context }): Promise<HourlyRow[]> => {
    await assertTeam(context);
    const admin = await db();
    const { fetchAll, fetchIn } = await import("@/lib/fetch-all");
    const from = `${data.month}-01`;
    const [y, m] = data.month.split("-").map(Number) as [number, number];
    const to = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    const today = todayBerlinIso();
    const until = to < today ? to : today;
    if (from > until) return [];

    // --- Kurse ---
    const sessions = await fetchAll<any>((f, t) =>
      admin
        .from("course_sessions")
        .select("id,course_id,session_date,start_time,end_time")
        .gte("session_date", from)
        .lte("session_date", until)
        .order("id")
        .range(f, t),
    );
    const courseIds = [...new Set(sessions.map((s) => s.course_id as string))];
    const sessionIds = sessions.map((s) => s.id as string);
    const [courses, cancels, participants, attendance, trainerAtt, teamAtt, juniors] =
      await Promise.all([
        fetchIn<any>(courseIds, (c, f, t) =>
          admin
            .from("courses")
            .select("id,name,location,schedule,duration,program_id,archived_at")
            .in("id", c)
            .order("id")
            .range(f, t),
        ),
        fetchIn<any>(courseIds, (c, f, t) =>
          admin
            .from("course_session_cancellations")
            .select("id,course_id,session_date,start_time")
            .in("course_id", c)
            .gte("session_date", from)
            .lte("session_date", until)
            .order("id")
            .range(f, t),
        ),
        fetchIn<any>(courseIds, (c, f, t) =>
          admin
            .from("course_participants")
            .select("id,course_id,date_of_birth,status,created_at")
            .in("course_id", c)
            .order("id")
            .range(f, t),
        ),
        fetchIn<any>(sessionIds, (c, f, t) =>
          admin
            .from("course_attendance")
            .select("id,session_id,participant_id,status")
            .in("session_id", c)
            .order("id")
            .range(f, t),
        ),
        fetchIn<any>(sessionIds, (c, f, t) =>
          admin
            .from("trainer_session_attendance")
            .select("id,session_id,trainer_id")
            .in("session_id", c)
            .eq("present", true)
            .order("id")
            .range(f, t),
        ),
        fetchIn<any>(sessionIds, (c, f, t) =>
          admin
            .from("team_attendance")
            .select("id,session_id,junior_id")
            .in("session_id", c)
            .order("id")
            .range(f, t),
        ),
        admin
          .from("junior_trainers")
          .select("id,first_name,last_name,date_of_birth")
          .then((r: any) => r.data ?? []),
      ]);
    const programIds = [...new Set(courses.map((c) => c.program_id).filter(Boolean) as string[])];
    const programs = programIds.length
      ? ((
          await admin
            .from("course_programs")
            .select("id,parent_in_water,min_age_years")
            .in("id", programIds)
        ).data ?? [])
      : [];

    const courseById = new Map(courses.map((c) => [c.id, c]));
    const programById = new Map<string, any>(programs.map((p: any) => [p.id, p]));
    const juniorDob = new Map<string, string>(juniors.map((j: any) => [j.id, j.date_of_birth]));
    const partById = new Map(participants.map((p) => [p.id, p]));
    const isCancelled = (s: any) =>
      cancels.some(
        (c) =>
          c.course_id === s.course_id &&
          c.session_date === s.session_date &&
          (!c.start_time || !s.start_time || hhmm(c.start_time) === hhmm(s.start_time)),
      );
    const bySession = <T extends { session_id: string }>(rows: T[]) => {
      const map = new Map<string, T[]>();
      for (const r of rows) map.set(r.session_id, [...(map.get(r.session_id) ?? []), r]);
      return map;
    };
    const attBySession = bySession(attendance);
    const trBySession = bySession(trainerAtt);
    const teamBySession = bySession(teamAtt);

    const slots: StatSlot[] = [];
    for (const s of sessions) {
      const course = courseById.get(s.course_id);
      // Termine nach dem Archivieren zählen nicht (z. B. Kurs nur geplant, nie gelaufen);
      // wer nach Kursende archiviert, behält die gelaufenen Stunden in der Statistik.
      if (!course || isCancelled(s)) continue;
      if (course.archived_at && String(course.archived_at).slice(0, 10) <= s.session_date) continue;
      const program = course.program_id ? programById.get(course.program_id) : null;
      const adultCourse = (program?.min_age_years ?? 0) >= 18;
      const records = attBySession.get(s.id) ?? [];
      const recorded = new Set(records.map((r) => r.participant_id));
      const persons: StatSlot["persons"] = [];
      for (const r of records) {
        if (r.status !== "present") continue;
        const p = partById.get(r.participant_id);
        const adult = isAdultOn(p?.date_of_birth, s.session_date, adultCourse);
        persons.push({ key: `p:${r.participant_id}`, adult });
        if (program?.parent_in_water && !adult)
          persons.push({ key: `parent:${r.participant_id}`, adult: true });
      }
      for (const t of trBySession.get(s.id) ?? [])
        persons.push({ key: `t:${t.trainer_id}`, adult: true });
      for (const j of teamBySession.get(s.id) ?? [])
        if (j.junior_id)
          persons.push({
            key: `j:${j.junior_id}`,
            adult: isAdultOn(juniorDob.get(j.junior_id), s.session_date, false),
          });
      const open = participants.filter(
        (p) =>
          p.course_id === s.course_id &&
          p.status === "confirmed" &&
          String(p.created_at).slice(0, 10) <= s.session_date &&
          !recorded.has(p.id),
      ).length;
      const times = sessionTimes(s, course);
      slots.push({
        location: course.location || "Ort nicht hinterlegt",
        date: s.session_date,
        start: times?.start ?? null,
        end: times?.end ?? null,
        label: course.name,
        persons,
        open,
      });
    }

    // --- Mitgliederschwimmen ---
    const { data: events } = await admin
      .from("family_swim_events")
      .select("id,event_date,start_time,end_time,location,status")
      .gte("event_date", from)
      .lte("event_date", until)
      .neq("status", "cancelled");
    const eventIds = (events ?? []).map((e: any) => e.id as string);
    if (eventIds.length) {
      const [{ data: reqs }, { data: team }, { data: roles }] = await Promise.all([
        admin
          .from("family_swim_requests")
          .select("id,event_id,status,seats,attendance,persons")
          .in("event_id", eventIds)
          .in("status", ["confirmed", "attended", "no_show"]),
        admin
          .from("team_attendance")
          .select("family_swim_event_id,junior_id,trainer_id")
          .in("family_swim_event_id", eventIds),
        admin.from("user_roles").select("user_id").eq("role", "trainer"),
      ]);
      // Trainer:innen und Juniortrainer:innen, die selbst mitschwimmen, zählen nur einmal
      const trainerIds = [...new Set((roles ?? []).map((r: any) => r.user_id as string))];
      const { data: profiles } = trainerIds.length
        ? await admin.from("profiles").select("id,first_name,last_name").in("id", trainerIds)
        : { data: [] };
      const knownTrainers: KnownPerson[] = (profiles ?? []).map((p: any) => ({
        id: p.id,
        name: fullName(p.first_name, p.last_name),
      }));
      const knownJuniors: KnownPerson[] = juniors.map((j: any) => ({
        id: j.id,
        name: fullName(j.first_name, j.last_name),
        dob: j.date_of_birth,
      }));
      for (const e of events ?? []) {
        const persons: StatSlot["persons"] = [];
        let open = 0;
        for (const r of (reqs ?? []).filter((x: any) => x.event_id === e.id)) {
          if (r.status === "confirmed" || !Array.isArray(r.attendance)) {
            open += r.seats ?? 0;
            continue;
          }
          const dobByKey = new Map<string, string | null>(
            ((r.persons ?? []) as any[]).map((p) => [String(p.key ?? ""), p.date_of_birth ?? null]),
          );
          for (const a of r.attendance as any[]) {
            if (!a.present) continue;
            const key = teamKeyFor(
              String(a.name ?? ""),
              dobByKey.get(String(a.key ?? "")),
              knownJuniors,
              knownTrainers,
            );
            if (key?.startsWith("j:"))
              persons.push({
                key,
                adult: isAdultOn(juniorDob.get(key.slice(2)), e.event_date, false),
              });
            else if (key) persons.push({ key, adult: true });
            else persons.push({ key: `f:${r.id}:${a.key}`, adult: a.role !== "child" });
          }
        }
        for (const t of (team ?? []).filter((x: any) => x.family_swim_event_id === e.id)) {
          if (t.trainer_id) persons.push({ key: `t:${t.trainer_id}`, adult: true });
          if (t.junior_id)
            persons.push({
              key: `j:${t.junior_id}`,
              adult: isAdultOn(juniorDob.get(t.junior_id), e.event_date, false),
            });
        }
        slots.push({
          location: e.location || "Ort nicht hinterlegt",
          date: e.event_date,
          start: hhmm(e.start_time),
          end: hhmm(e.end_time),
          label: "Mitgliederschwimmen",
          persons,
          open,
        });
      }
    }
    return buildHourlyStats(slots);
  });
