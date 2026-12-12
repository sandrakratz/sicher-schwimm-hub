/* eslint-disable @typescript-eslint/no-explicit-any -- neue Tabellen sind noch nicht in den generierten Typen */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertStaff, assertTeam } from "@/lib/auth-guards.server";
import { fetchIn } from "@/lib/fetch-all";
import {
  checkKeyOf,
  expiryFrom,
  kindInfo,
  MULTI_KINDS,
  QUALIFICATION_KINDS,
} from "@/lib/trainer-qualifications";
import { fullName, todayBerlinIso } from "@/lib/format";

const SITE = "https://sicher-schwimmen.com";

function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

const urlFor = (token: string) => `${SITE}/api/public/trainer-ics?token=${token}`;

/** Persönlicher Kalender-Link (legt den geheimen Token beim ersten Aufruf an). */
export const getMyCalendarUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = context.supabase as any;
    const { data, error } = await db
      .from("trainer_calendar_tokens")
      .select("token")
      .eq("trainer_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (data?.token) return { url: urlFor(data.token as string) };
    const token = newToken();
    const ins = await db
      .from("trainer_calendar_tokens")
      .insert({ trainer_id: context.userId, token });
    if (ins.error) throw new Error(ins.error.message);
    return { url: urlFor(token) };
  });

/** Neuer Link; der alte funktioniert danach nicht mehr (z. B. wenn er weitergegeben wurde). */
export const rotateMyCalendarUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const token = newToken();
    const res = await (context.supabase as any)
      .from("trainer_calendar_tokens")
      .upsert({ trainer_id: context.userId, token, created_at: new Date().toISOString() });
    if (res.error) throw new Error(res.error.message);
    return { url: urlFor(token) };
  });

/** Eigene Einteilungen bestätigen („Ich habe es gesehen und kann“). */
export const confirmAssignments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ sessionIds: z.array(z.string().uuid()).min(1).max(500) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const ids = [...new Set(data.sessionIds)];
    let confirmed = 0;
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = ids.slice(i, i + 100);
      const res = await db
        .from("course_session_assignments")
        .update({ confirmed_at: new Date().toISOString() })
        .eq("trainer_id", context.userId)
        .is("confirmed_at", null)
        .in("session_id", chunk)
        .select("session_id");
      if (res.error) throw new Error(res.error.message);
      confirmed += (res.data ?? []).length;
    }
    return { confirmed };
  });

/** Wer ist außer mir noch bei diesen Terminen eingeteilt? (Namen für „Mein Team“.) */
export const teamForSessions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ sessionIds: z.array(z.string().uuid()).max(300) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    // Nur Team-Rollen (Trainer, Vorstand, Admin) dürfen Namen der Kolleg:innen sehen
    await assertTeam(context);

    const rows = await fetchIn<{ session_id: string; trainer_id: string }>(
      data.sessionIds,
      (chunk, f, t) =>
        db
          .from("course_session_assignments")
          .select("session_id,trainer_id")
          .in("session_id", chunk)
          .order("id")
          .range(f, t),
    );
    const people = [...new Set(rows.map((r) => r.trainer_id))];
    const profiles = await fetchIn<any>(people, (chunk, f, t) =>
      db.from("profiles").select("id,first_name,last_name").in("id", chunk).order("id").range(f, t),
    );
    const name = new Map(
      profiles.map((p) => [p.id as string, fullName(p.first_name, p.last_name) || "Unbekannt"]),
    );
    const team: Record<string, { id: string; name: string }[]> = {};
    for (const r of rows)
      (team[r.session_id] ??= []).push({ id: r.trainer_id, name: name.get(r.trainer_id) ?? "?" });
    return { team };
  });

// ---------------------------------------------------------------------------------------------
// Qualifikationen: Übersicht für den Vorstand
// ---------------------------------------------------------------------------------------------

export type QualificationOverviewRow = {
  trainerId: string;
  name: string;
  email: string;
  qualifications: {
    id: string;
    kind: string;
    issued_on: string | null;
    valid_until: string | null;
    note: string | null;
    checked: boolean;
  }[];
};

/** Alle Trainer:innen mit ihren Nachweisen und dem Prüfstatus (nur Vorstand/Verwaltung). */
export const listQualificationOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<QualificationOverviewRow[]> => {
    await assertStaff(context);
    const { loadQualificationOverview } = await import("@/lib/qualifications.server");
    return loadQualificationOverview();
  });

/** Vorstand: Nachweis als „geprüft“ markieren oder die Markierung entfernen. */
export const setQualificationChecked = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        trainerId: z.string().uuid(),
        qualificationId: z.string().uuid(),
        checked: z.boolean(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertStaff(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    if (data.checked) {
      await markQualificationChecked(db, data.trainerId, data.qualificationId, context.userId);
      return { ok: true };
    }
    const { data: q, error } = await db
      .from("trainer_qualifications")
      .select("kind")
      .eq("id", data.qualificationId)
      .eq("trainer_id", data.trainerId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!q) throw new Error("Kein Nachweis eingetragen");
    const del = await db
      .from("trainer_qualification_checks")
      .delete()
      .eq("trainer_id", data.trainerId)
      .eq("kind", checkKeyOf(q.kind as string, data.qualificationId));
    if (del.error) throw new Error(del.error.message);
    return { ok: true };
  });

/**
 * Nachweis als geprüft markieren. Beim Führungszeugnis kommt jede Einsicht dauerhaft in die Historie
 * (dasselbe Zeugnis, also gleiches Ausstellungsdatum, nur einmal). `checkedAt` = Tag der Einsicht.
 */
async function markQualificationChecked(
  db: any,
  trainerId: string,
  qualificationId: string,
  actorId: string,
  checkedAt: string = new Date().toISOString(),
) {
  const { data: q, error } = await db
    .from("trainer_qualifications")
    .select("kind,issued_on,valid_until")
    .eq("id", qualificationId)
    .eq("trainer_id", trainerId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!q) throw new Error("Kein Nachweis eingetragen");
  const res = await db.from("trainer_qualification_checks").upsert({
    trainer_id: trainerId,
    kind: checkKeyOf(q.kind as string, qualificationId),
    stamp: `${q.issued_on ?? ""}|${q.valid_until ?? ""}`,
    checked_at: checkedAt,
    checked_by: actorId,
  });
  if (res.error) throw new Error(res.error.message);

  // Führungszeugnis: jede Einsicht dauerhaft in die Historie (Nachweis über die ganze Tätigkeit);
  // dasselbe Zeugnis (gleiches Ausstellungsdatum) nur einmal.
  if (q.kind === "fuehrungszeugnis") {
    let dup = db
      .from("trainer_fz_checks")
      .select("id", { count: "exact", head: true })
      .eq("trainer_id", trainerId);
    dup = q.issued_on ? dup.eq("issued_on", q.issued_on) : dup.is("issued_on", null);
    const { count } = await dup;
    if (!count) {
      const { data: people } = await db
        .from("profiles")
        .select("id,first_name,last_name,email")
        .in("id", [trainerId, actorId]);
      const nameOf = (id: string) => {
        const p = (people ?? []).find((x: any) => x.id === id);
        return p ? fullName(p.first_name, p.last_name) || p.email || "?" : "?";
      };
      const ins = await db.from("trainer_fz_checks").insert({
        trainer_id: trainerId,
        trainer_name: nameOf(trainerId),
        issued_on: q.issued_on ?? null,
        checked_at: checkedAt,
        checked_by: actorId,
        checked_by_name: nameOf(actorId),
      });
      if (ins.error)
        throw new Error(`Einsicht konnte nicht im Nachweis vermerkt werden: ${ins.error.message}`);
    }
  }
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Datum ungültig");

/**
 * Vorstand trägt einen Nachweis für eine Trainer:in ein (z. B. auf Papier abgegeben). Er gilt sofort
 * als geprüft; beim Führungszeugnis mit dem Tag der Einsicht. Gleiche Art ersetzt den bisherigen
 * Eintrag, „Sonstiges“ kommt immer dazu (wie beim Eintragen durch die Trainer:in selbst).
 */
export const saveQualificationForTrainer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        trainerId: z.string().uuid(),
        kind: z.enum(QUALIFICATION_KINDS.map((k) => k.value) as [string, ...string[]]),
        issuedOn: isoDate,
        validUntil: isoDate.nullable(),
        note: z.string().trim().max(120).nullable(),
        /** Nur Führungszeugnis: Tag der Einsicht durch den Vorstand */
        inspectedOn: isoDate.nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertStaff(context);
    const today = todayBerlinIso();
    if (data.issuedOn > today) throw new Error("Das Ausstellungsdatum liegt in der Zukunft.");
    if (data.inspectedOn && data.inspectedOn > today)
      throw new Error("Das Datum der Einsicht liegt in der Zukunft.");
    if (data.inspectedOn && data.inspectedOn < data.issuedOn)
      throw new Error("Die Einsicht kann nicht vor der Ausstellung liegen.");
    if (data.kind === "sonstiges" && !data.note)
      throw new Error("Bitte eine Bezeichnung für den Nachweis angeben.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: role } = await db
      .from("user_roles")
      .select("user_id")
      .eq("user_id", data.trainerId)
      .eq("role", "trainer")
      .maybeSingle();
    if (!role) throw new Error("Diese Person hat keine Rolle Trainer/in.");

    const payload = {
      trainer_id: data.trainerId,
      kind: data.kind,
      issued_on: data.issuedOn,
      valid_until: kindInfo(data.kind)?.years
        ? expiryFrom(data.kind, data.issuedOn)
        : data.validUntil,
      note: data.note || null,
      updated_at: new Date().toISOString(),
    };
    // Eindeutigkeit ist ein partieller Index (nicht bei „Sonstiges“), daher kein upsert(onConflict).
    let id: string | null = null;
    if (!MULTI_KINDS.includes(data.kind)) {
      const upd = await db
        .from("trainer_qualifications")
        .update(payload)
        .eq("trainer_id", data.trainerId)
        .eq("kind", data.kind)
        .select("id");
      if (upd.error) throw new Error(upd.error.message);
      id = upd.data?.[0]?.id ?? null;
    }
    if (!id) {
      const ins = await db.from("trainer_qualifications").insert(payload).select("id").single();
      if (ins.error) throw new Error(ins.error.message);
      id = ins.data.id as string;
    }

    const checkedAt = data.inspectedOn
      ? new Date(`${data.inspectedOn}T12:00:00+01:00`).toISOString()
      : new Date().toISOString();
    await markQualificationChecked(db, data.trainerId, id!, context.userId, checkedAt);

    const { logAudit } = await import("@/lib/audit.server");
    await logAudit(null, context.userId, {
      action: "trainer_qualification.entered_by_board",
      entity: "trainer_qualifications",
      entity_id: id!,
      metadata: {
        trainer_id: data.trainerId,
        kind: data.kind,
        issued_on: data.issuedOn,
        inspected_on: data.inspectedOn,
      },
    });
    return { ok: true as const };
  });

export type FzHistoryRow = {
  trainerId: string;
  trainerName: string;
  issuedOn: string | null;
  checkedAt: string;
  checkedByName: string | null;
  /** Rolle „Trainer/in“ entfernt am (sonst aktiv) */
  leftAt: string | null;
};

/** Nachweis: alle Einsichtnahmen in Führungszeugnisse, auch von ausgeschiedenen Trainer:innen. */
export const listFzHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FzHistoryRow[]> => {
    await assertStaff(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const [{ data: rows, error }, { data: dep }] = await Promise.all([
      db
        .from("trainer_fz_checks")
        .select("trainer_id,trainer_name,issued_on,checked_at,checked_by_name")
        .order("trainer_name")
        .order("checked_at"),
      db.from("trainer_departures").select("trainer_id,left_at"),
    ]);
    if (error) throw new Error(error.message);
    const left = new Map(
      (dep ?? []).map((d: any) => [d.trainer_id as string, d.left_at as string]),
    );
    return (rows ?? []).map((r: any) => ({
      trainerId: r.trainer_id,
      trainerName: r.trainer_name,
      issuedOn: r.issued_on ?? null,
      checkedAt: r.checked_at,
      checkedByName: r.checked_by_name ?? null,
      leftAt: (left.get(r.trainer_id) as string | undefined) ?? null,
    }));
  });
