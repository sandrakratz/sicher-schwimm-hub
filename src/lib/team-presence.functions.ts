/* eslint-disable @typescript-eslint/no-explicit-any -- neue Tabelle/Spalten fehlen noch in den generierten Typen */
// Team-Anwesenheit pro Tag und Bad auf „Heute“ (Vorstand 19.12.2026). Eine Person tippt das ganze
// Team einmal am Tag an; daraus entstehen die Einträge je Kurstermin (trainer_session_attendance für
// Abrechnung/Statistik, team_attendance für Juniortrainer:innen). Bestätigt wird wie bisher.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isStaff, type AuthCtx } from "@/lib/auth-guards.server";
import { fullName, todayBerlinIso } from "@/lib/format";
import { normLocation } from "@/lib/hourly-stats";
import { sessionTimes } from "@/lib/ics";
import { coveredSessions, normTime, type DaySession } from "@/lib/team-presence";

const uuid = z.string().uuid();
const hhmm = (t: string | null | undefined) => (t ? String(t).slice(0, 5) : null);

async function db(): Promise<any> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

type Bath = {
  location: string;
  key: string;
  sessions: (DaySession & { courseId: string; courseName: string })[];
};

/** Alle heutigen Kurstermine, nach Bad gruppiert, mit Einteilung. */
async function bathsOn(admin: any, day: string): Promise<Bath[]> {
  const { data, error } = await admin
    .from("course_sessions")
    .select(
      "id,course_id,start_time,end_time,assigned_trainer_id,courses!inner(name,location,schedule,duration,archived_at,trainer_id)",
    )
    .eq("session_date", day);
  if (error) throw new Error(error.message);
  const rows = (data ?? []).filter((r: any) => r.courses && !r.courses.archived_at);
  const ids = rows.map((r: any) => r.id as string);
  const { data: assigned } = ids.length
    ? await admin
        .from("course_session_assignments")
        .select("session_id,trainer_id")
        .in("session_id", ids)
    : { data: [] };
  const baths = new Map<string, Bath>();
  for (const r of rows) {
    const location = String(r.courses.location ?? "").trim() || "Ort nicht hinterlegt";
    const key = normLocation(location);
    const t = sessionTimes(r, r.courses);
    const planned = [
      r.courses.trainer_id,
      r.assigned_trainer_id,
      ...(assigned ?? []).filter((a: any) => a.session_id === r.id).map((a: any) => a.trainer_id),
    ].filter(Boolean) as string[];
    const b = baths.get(key) ?? { location, key, sessions: [] };
    b.sessions.push({
      id: r.id,
      courseId: r.course_id,
      courseName: r.courses.name,
      start: t?.start ?? null,
      end: t?.end ?? null,
      planned: [...new Set(planned)],
    });
    baths.set(key, b);
  }
  return [...baths.values()]
    .map((b) => ({
      ...b,
      sessions: b.sessions.sort((x, y) => (x.start ?? "").localeCompare(y.start ?? "")),
    }))
    .sort((a, b) => a.location.localeCompare(b.location, "de"));
}

/** Bäder, in denen die Person heute eintragen darf: Vorstand alle, Trainer:innen mit eigenem Kurs dort. */
async function allowedBaths(ctx: AuthCtx, baths: Bath[]): Promise<Bath[]> {
  if (await isStaff(ctx.supabase, ctx.userId)) return baths;
  const out: Bath[] = [];
  for (const b of baths) {
    for (const courseId of new Set(b.sessions.map((s) => s.courseId))) {
      const { data: mine, error } = await ctx.supabase.rpc("is_trainer_of_course", {
        _trainer_id: ctx.userId,
        _course_id: courseId,
      });
      if (error) throw new Error("Berechtigungsprüfung fehlgeschlagen");
      if (mine) {
        out.push(b);
        break;
      }
    }
  }
  return out;
}

async function bathFor(ctx: AuthCtx, admin: any, day: string, key: string): Promise<Bath> {
  const bath = (await allowedBaths(ctx, await bathsOn(admin, day))).find((b) => b.key === key);
  if (!bath) throw new Error("Forbidden");
  return bath;
}

type PresenceRow = {
  id: string;
  day: string;
  location_key: string;
  trainer_id: string | null;
  junior_id: string | null;
  arrived_time: string | null;
  left_time: string | null;
};

/** Hat der Vorstand aus diesem Tageseintrag schon etwas bestätigt? Dann bleibt er, wie er ist. */
async function isLocked(admin: any, presenceId: string): Promise<boolean> {
  const { count } = await admin
    .from("trainer_session_attendance")
    .select("id", { count: "exact", head: true })
    .eq("presence_id", presenceId)
    .not("confirmed_at", "is", null);
  return (count ?? 0) > 0;
}

const LOCKED = "Vom Vorstand bereits bestätigt – Änderung nur noch in der Verwaltung möglich.";

/** Einträge je Kurstermin aus dem Tageseintrag neu ableiten. */
async function syncPresence(admin: any, bath: Bath, p: PresenceRow, userId: string) {
  const covered = coveredSessions(
    bath.sessions,
    { arrived: hhmm(p.arrived_time), left: hhmm(p.left_time) },
    p.trainer_id,
  );
  const coveredIds = new Set(covered.map((c) => c.sessionId));
  const sessionIds = bath.sessions.map((s) => s.id);
  const now = new Date().toISOString();

  if (p.trainer_id) {
    const { data: existing, error } = await admin
      .from("trainer_session_attendance")
      .select("id,session_id,confirmed_at,presence_id")
      .eq("trainer_id", p.trainer_id)
      .in("session_id", sessionIds);
    if (error) throw new Error(error.message);
    const bySession = new Map<string, any>((existing ?? []).map((e: any) => [e.session_id, e]));
    for (const c of covered) {
      const e = bySession.get(c.sessionId);
      if (e?.confirmed_at) continue;
      const row = {
        present: true,
        presence_id: p.id,
        missed_minutes: c.missedMinutes,
        recorded_at: now,
        recorded_by: userId,
      };
      const res = e
        ? await admin.from("trainer_session_attendance").update(row).eq("id", e.id)
        : await admin
            .from("trainer_session_attendance")
            .insert({ ...row, session_id: c.sessionId, trainer_id: p.trainer_id });
      if (res.error) throw new Error(res.error.message);
    }
    const stale = (existing ?? []).filter(
      (e: any) => e.presence_id === p.id && !e.confirmed_at && !coveredIds.has(e.session_id),
    );
    if (stale.length) {
      const { error: delErr } = await admin
        .from("trainer_session_attendance")
        .delete()
        .in(
          "id",
          stale.map((e: any) => e.id),
        );
      if (delErr) throw new Error(delErr.message);
    }
  } else if (p.junior_id) {
    const { data: existing, error } = await admin
      .from("team_attendance")
      .select("id,session_id,presence_id")
      .eq("junior_id", p.junior_id)
      .in("session_id", sessionIds);
    if (error) throw new Error(error.message);
    const bySession = new Map<string, any>((existing ?? []).map((e: any) => [e.session_id, e]));
    for (const c of covered) {
      const e = bySession.get(c.sessionId);
      const res = e
        ? await admin.from("team_attendance").update({ presence_id: p.id }).eq("id", e.id)
        : await admin.from("team_attendance").insert({
            junior_id: p.junior_id,
            session_id: c.sessionId,
            presence_id: p.id,
            recorded_by: userId,
          });
      if (res.error) throw new Error(res.error.message);
    }
    const stale = (existing ?? []).filter(
      (e: any) => e.presence_id === p.id && !coveredIds.has(e.session_id),
    );
    if (stale.length) {
      const { error: delErr } = await admin
        .from("team_attendance")
        .delete()
        .in(
          "id",
          stale.map((e: any) => e.id),
        );
      if (delErr) throw new Error(delErr.message);
    }
  }
}

async function audit(userId: string, action: string, p: PresenceRow, metadata = {}) {
  try {
    const { logAudit } = await import("@/lib/audit.server");
    await logAudit(null, userId, {
      action,
      entity: "team_presence",
      entity_id: p.id,
      metadata: {
        day: p.day,
        trainer_id: p.trainer_id,
        junior_id: p.junior_id,
        ...metadata,
      },
    });
  } catch (err) {
    console.warn("[team-presence] Nicht-kritischer Fehler:", err);
  }
}

// ---------------------------------------------------------------------------

export type PresenceInfo = {
  id: string;
  arrived: string | null;
  left: string | null;
  /** Wann und von wem eingetragen (Nachweis) */
  recordedAt: string;
  recordedByName: string | null;
  locked: boolean;
};

export type PresenceMember = {
  kind: "trainer" | "junior";
  id: string;
  name: string;
  /** Trainer:innen: heute in diesem Bad eingeteilt (steht vorne) */
  planned: boolean;
  presence: PresenceInfo | null;
  /** Nur Juniortrainer:innen, für die Sortierung */
  firstName?: string;
  lastName?: string;
  dob?: string | null;
  visits?: number;
};

export type BathTeam = {
  location: string;
  locationKey: string;
  courses: { name: string; start: string | null; end: string | null }[];
  trainers: PresenceMember[];
  juniors: PresenceMember[];
};

/** „Heute“: Team je Bad mit Tageseintrag. */
export const listTeamToday = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BathTeam[]> => {
    const admin = await db();
    const day = todayBerlinIso();
    const baths = await allowedBaths(context, await bathsOn(admin, day));
    if (baths.length === 0) return [];

    const since = new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString();
    const [{ data: roles }, { data: juniors }, { data: presence }, { data: recent }] =
      await Promise.all([
        admin.from("user_roles").select("user_id").eq("role", "trainer"),
        admin.from("junior_trainers").select("id,first_name,last_name,date_of_birth,ended_at"),
        admin.from("team_presence").select("*").eq("day", day),
        admin
          .from("team_attendance")
          .select("junior_id,recorded_at")
          .not("junior_id", "is", null)
          .gte("recorded_at", since),
      ]);
    const rows = (presence ?? []) as (PresenceRow & {
      recorded_at: string;
      recorded_by: string | null;
      updated_by: string | null;
    })[];
    const { data: lockedRows } = rows.length
      ? await admin
          .from("trainer_session_attendance")
          .select("presence_id")
          .in(
            "presence_id",
            rows.map((r) => r.id),
          )
          .not("confirmed_at", "is", null)
      : { data: [] };
    const locked = new Set((lockedRows ?? []).map((r: any) => r.presence_id as string));
    const trainerIds: string[] = [...new Set<string>((roles ?? []).map((r: any) => r.user_id))];
    const peopleIds = [
      ...new Set([
        ...trainerIds,
        ...rows.flatMap((r) => [r.trainer_id, r.recorded_by, r.updated_by]),
      ]),
    ].filter(Boolean) as string[];
    const { data: profiles } = peopleIds.length
      ? await admin.from("profiles").select("id,first_name,last_name,email").in("id", peopleIds)
      : { data: [] };
    const nameOf = new Map<string, string>(
      (profiles ?? []).map((p: any) => [
        p.id,
        fullName(p.first_name, p.last_name) || p.email || "—",
      ]),
    );
    // Einsatztage der letzten 90 Tage (ein Tag mit mehreren Kursen zählt einmal)
    const visits = new Map<string, number>();
    const seen = new Set<string>();
    for (const r of recent ?? []) {
      const k = `${r.junior_id}|${String(r.recorded_at).slice(0, 10)}`;
      if (seen.has(k)) continue;
      seen.add(k);
      visits.set(r.junior_id, (visits.get(r.junior_id) ?? 0) + 1);
    }
    const activeJuniors = (juniors ?? []).filter(
      (j: any) => !j.ended_at || String(j.ended_at).slice(0, 10) >= day,
    );

    return baths.map((b) => {
      const mine = rows.filter((r) => r.location_key === b.key);
      const info = (r: (typeof mine)[number] | undefined): PresenceInfo | null =>
        r
          ? {
              id: r.id,
              arrived: hhmm(r.arrived_time),
              left: hhmm(r.left_time),
              recordedAt: r.recorded_at,
              recordedByName: r.recorded_by ? (nameOf.get(r.recorded_by) ?? null) : null,
              locked: locked.has(r.id),
            }
          : null;
      const planned = new Set(b.sessions.flatMap((s) => s.planned));
      const ids: string[] = [
        ...new Set([...trainerIds, ...(mine.map((r) => r.trainer_id).filter(Boolean) as string[])]),
      ];
      return {
        location: b.location,
        locationKey: b.key,
        courses: b.sessions.map((s) => ({ name: s.courseName, start: s.start, end: s.end })),
        trainers: ids
          .map((id) => ({
            kind: "trainer" as const,
            id,
            name: nameOf.get(id) ?? "—",
            planned: planned.has(id),
            presence: info(mine.find((r) => r.trainer_id === id)),
          }))
          .sort(
            (x, y) => Number(y.planned) - Number(x.planned) || x.name.localeCompare(y.name, "de"),
          ),
        juniors: activeJuniors.map((j: any) => ({
          kind: "junior" as const,
          id: j.id,
          name: fullName(j.first_name, j.last_name),
          planned: false,
          presence: info(mine.find((r) => r.junior_id === j.id)),
          firstName: String(j.first_name ?? "").trim(),
          lastName: String(j.last_name ?? "").trim(),
          dob: j.date_of_birth ?? null,
          visits: visits.get(j.id) ?? 0,
        })),
      };
    });
  });

/** Person für heute in diesem Bad an- oder austippen. */
export const setTeamPresence = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        locationKey: z.string().min(1).max(200),
        kind: z.enum(["trainer", "junior"]),
        id: uuid,
        present: z.boolean(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const admin = await db();
    const day = todayBerlinIso();
    const bath = await bathFor(context, admin, day, data.locationKey);
    const col = data.kind === "trainer" ? "trainer_id" : "junior_id";
    const { data: found, error } = await admin
      .from("team_presence")
      .select("*")
      .eq("day", day)
      .eq("location_key", bath.key)
      .eq(col, data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    let p = found as PresenceRow | null;

    if (!data.present) {
      if (!p) return { ok: true as const };
      if (await isLocked(admin, p.id)) throw new Error(LOCKED);
      // Abgeleitete, unbestätigte Einträge gehen mit; danach der Tageseintrag selbst
      const del1 = await admin
        .from("trainer_session_attendance")
        .delete()
        .eq("presence_id", p.id)
        .is("confirmed_at", null);
      if (del1.error) throw new Error(del1.error.message);
      const del2 = await admin.from("team_attendance").delete().eq("presence_id", p.id);
      if (del2.error) throw new Error(del2.error.message);
      const del3 = await admin.from("team_presence").delete().eq("id", p.id);
      if (del3.error) throw new Error(del3.error.message);
      await audit(context.userId, "team_presence.removed", p);
      return { ok: true as const };
    }

    if (!p) {
      if (data.kind === "trainer") {
        const { data: role } = await admin
          .from("user_roles")
          .select("user_id")
          .eq("user_id", data.id)
          .eq("role", "trainer")
          .maybeSingle();
        if (!role) throw new Error("Diese Person ist keine Trainer:in.");
      } else {
        const { data: j } = await admin
          .from("junior_trainers")
          .select("id,ended_at")
          .eq("id", data.id)
          .maybeSingle();
        if (!j || (j.ended_at && String(j.ended_at).slice(0, 10) < day))
          throw new Error("Juniortrainer:in nicht gefunden.");
      }
      const ins = await admin
        .from("team_presence")
        .insert({
          day,
          location: bath.location,
          location_key: bath.key,
          [col]: data.id,
          recorded_by: context.userId,
          updated_by: context.userId,
        })
        .select("*")
        .single();
      if (ins.error) {
        // Gleichzeitig von zwei Handys angetippt: der andere Eintrag gilt
        if (!/duplicate/i.test(ins.error.message)) throw new Error(ins.error.message);
        const again = await admin
          .from("team_presence")
          .select("*")
          .eq("day", day)
          .eq("location_key", bath.key)
          .eq(col, data.id)
          .single();
        if (again.error) throw new Error(again.error.message);
        p = again.data;
      } else {
        p = ins.data;
        await audit(context.userId, "team_presence.added", p!);
      }
    }
    await syncPresence(admin, bath, p!, context.userId);
    return { ok: true as const };
  });

/** „kam um“ / „ging um“ für einen Tageseintrag (leer = zur geplanten Zeit). */
export const setTeamPresenceTimes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        presenceId: uuid,
        arrived: z.string().max(8).nullable(),
        left: z.string().max(8).nullable(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const arrived = normTime(data.arrived);
    const left = normTime(data.left);
    if (arrived && left && arrived >= left)
      throw new Error("„Gegangen um“ muss nach „gekommen um“ liegen.");
    const admin = await db();
    const { data: found, error } = await admin
      .from("team_presence")
      .select("*")
      .eq("id", data.presenceId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!found) throw new Error("Eintrag nicht gefunden.");
    if (found.day !== todayBerlinIso())
      throw new Error("Uhrzeiten lassen sich nur am selben Tag ändern.");
    const bath = await bathFor(context, admin, found.day, found.location_key);
    if (await isLocked(admin, found.id)) throw new Error(LOCKED);
    const upd = await admin
      .from("team_presence")
      .update({
        arrived_time: arrived,
        left_time: left,
        updated_by: context.userId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", found.id)
      .select("*")
      .single();
    if (upd.error) throw new Error(upd.error.message);
    await syncPresence(admin, bath, upd.data, context.userId);
    await audit(context.userId, "team_presence.times", upd.data, { arrived, left });
    return { ok: true as const };
  });
