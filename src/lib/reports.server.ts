/* eslint-disable @typescript-eslint/no-explicit-any -- neuere Tabellen/Spalten fehlen in den generierten Typen */
// Server-only: Mitgliedschaften laden und Geburtstagsglückwünsche (Knopf im Eingang + täglicher Cron).
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { fetchAll } from "@/lib/fetch-all";
import { addDaysIso, todayBerlinIso } from "@/lib/format";
import {
  activeOn,
  ageOn,
  personsOf,
  upcomingBirthdays,
  type MemberPerson,
  type MembershipRow,
} from "@/lib/reports";

export async function loadMemberships(): Promise<MembershipRow[]> {
  return fetchAll<MembershipRow>((f, t) =>
    (supabaseAdmin as any)
      .from("memberships")
      .select(
        "id,first_name,last_name,date_of_birth,gender,email,member_email,guardian_email,membership_type,status,start_date,valid_until,approved_at,created_at,family_members",
      )
      .order("id")
      .range(f, t),
  );
}

/** Nachträglich gratulieren geht bis 3 Tage nach dem Geburtstag. */
const BACK = 3;

/** Geburtstage von 3 Tagen zurück bis 30 Tage voraus; inTagen < 0 = vorbei. */
export function birthdayWindow(persons: MemberPerson[], today = todayBerlinIso()) {
  return upcomingBirthdays(persons, addDaysIso(today, -BACK), 30 + BACK).map((b) => ({
    ...b,
    inTagen: b.inTagen - BACK,
  }));
}
export type WindowBirthday = ReturnType<typeof birthdayWindow>[number];

export const birthdayKeyOf = (membershipId: string, rolle: string, vorname: string) =>
  `${membershipId}|${rolle}|${vorname.toLowerCase()}`;

/** Wann in diesem Jahr schon gratuliert wurde (je Schlüssel); fehlgeschlagene Mails zählen nicht. */
export async function birthdayGreetingsSent(
  today = todayBerlinIso(),
): Promise<Map<string, string>> {
  const { data, error } = await (supabaseAdmin as any)
    .from("email_send_log")
    .select("created_at,metadata,status")
    .eq("template_name", "birthday-greeting")
    .gte("created_at", `${today.slice(0, 4)}-01-01`)
    .neq("status", "failed")
    .limit(5000);
  if (error) throw new Error(error.message);
  const out = new Map<string, string>();
  for (const s of data ?? []) {
    const k = (s.metadata as any)?.birthday_key as string | undefined;
    if (k && !out.has(k)) out.set(k, s.created_at as string);
  }
  return out;
}

/** Glückwunsch an eine Person; bei Kindern (oder unter 16) geht die Mail an die Eltern. */
export async function sendBirthdayGreetingTo(
  m: MembershipRow,
  p: WindowBirthday,
  senderUserId: string | null,
): Promise<boolean> {
  if (!p.email) return false;
  const key = birthdayKeyOf(p.membershipId, p.rolle, p.vorname);
  const child = p.rolle === "Kind" || (ageOn(p.geburtsdatum, p.tag) ?? 99) < 16;
  const { queueTemplateEmail } = await import("@/lib/email-send.server");
  const res = await queueTemplateEmail({
    templateName: "birthday-greeting",
    recipientEmail: p.email,
    templateData: {
      first_name: p.vorname,
      child,
      age: child ? p.wirdAlt : null,
      family: child ? `Familie ${m.last_name ?? p.nachname}`.trim() : null,
    },
    // Pro Person und Jahr höchstens einmal
    idempotencyKey: `birthday-${key}-${p.tag.slice(0, 4)}`,
    senderUserId,
    metadata: { birthday_key: key },
  });
  return res.queued;
}

/** Täglicher Lauf: allen aktiven Mitgliedern (inkl. Partner:in, Kinder) mit Geburtstag heute gratulieren. */
export async function sendTodaysBirthdayGreetings() {
  const today = todayBerlinIso();
  const memberships = (await loadMemberships()).filter((m) => activeOn(m, today));
  const byId = new Map(memberships.map((m) => [m.id, m]));
  const due = birthdayWindow(memberships.flatMap(personsOf), today).filter((b) => b.inTagen === 0);
  if (due.length === 0) return { today, due: 0, sent: 0, skipped: 0 };
  const already = await birthdayGreetingsSent(today);
  let sent = 0;
  let skipped = 0;
  for (const p of due) {
    if (!p.email || already.has(birthdayKeyOf(p.membershipId, p.rolle, p.vorname))) {
      skipped++;
      continue;
    }
    if (await sendBirthdayGreetingTo(byId.get(p.membershipId)!, p, null)) sent++;
  }
  return { today, due: due.length, sent, skipped };
}
