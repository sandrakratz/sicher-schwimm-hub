// Server-only: Folgekurs-Vorschläge für Kinder aus beendeten Kursen (Abschlussmail und Seite /folgekurs).
// Die Einstufung (Abzeichen, Gurt) kommt wie in der Verwaltung „Folgekurse“ aus buildCandidates.

import type { CourseProgram } from "@/lib/courses-public.functions";
import {
  BOOKING_ROW_SELECT,
  buildCandidates,
  toBookingRow,
  type BookingRowRaw,
} from "@/lib/follow-up-candidates";
import { hasLaterBooking, suggestFollowups, type FollowupSuggestion } from "@/lib/course-followup";
import { todayBerlinIso } from "@/lib/format";

export type FollowupSource = {
  id: string;
  date_of_birth: string | null;
  participant_email: string | null;
  programId: string | null;
  programAdult: boolean;
};

export type FollowupResult = {
  /** Das Kind hat schon einen später beginnenden Kurs gebucht. */
  alreadyBooked: boolean;
  suggestions: FollowupSuggestion[];
};

const lower = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

/** Vorschläge für mehrere Buchungen auf einmal (wenige Abfragen, wichtig für den Versand per Cron). */
export async function followupsFor(
  sources: FollowupSource[],
  today: string,
): Promise<Map<string, FollowupResult>> {
  const out = new Map<string, FollowupResult>();
  const emails = [
    ...new Set(sources.map((s) => s.participant_email).filter((e): e is string => !!e)),
  ];
  if (!emails.length) return out;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { loadPrograms } = await import("@/lib/courses-public.server");
  const [{ data: family, error }, { data: waiting }, programs] = await Promise.all([
    supabaseAdmin
      .from("course_participants")
      .select(BOOKING_ROW_SELECT)
      .in("participant_email", emails),
    supabaseAdmin
      .from("waitlist_entries")
      .select("child_name,child_dob,parent_email")
      .eq("status", "waiting")
      .in("parent_email", emails),
    loadPrograms() as Promise<CourseProgram[]>,
  ]);
  if (error) throw new Error(error.message);
  const rows = ((family ?? []) as unknown as BookingRowRaw[]).map(toBookingRow);

  for (const s of sources) {
    const email = lower(s.participant_email);
    const mine = rows.filter((r) => lower(r.participant_email) === email);
    const wait = (waiting ?? []).filter((w) => lower(w.parent_email) === email);
    const candidate = buildCandidates(mine, wait, today).find((c) =>
      c.history.some((h) => h.id === s.id),
    );
    // Status „gebucht“: ein künftiger Kurs ist gebucht; bei länger zurückliegenden Kursen zählt
    // auch ein inzwischen laufender Kurs als „schon gebucht“.
    if (!candidate || candidate.status === "gebucht" || hasLaterBooking(candidate.history, s.id)) {
      out.set(s.id, { alreadyBooked: true, suggestions: [] });
      continue;
    }
    out.set(s.id, {
      alreadyBooked: false,
      suggestions: suggestFollowups({
        group: candidate.group,
        lastProgramId: s.programId,
        lastProgramAdult: s.programAdult,
        childDob: s.date_of_birth,
        today,
        programs,
      }),
    });
  }
  return out;
}

type TokenRow = {
  id: string;
  course_id: string;
  status: string;
  participant_name: string | null;
  date_of_birth: string | null;
  participant_email: string | null;
  participant_phone: string | null;
  payer_street: string | null;
  payer_zip: string | null;
  payer_city: string | null;
  is_member: boolean | null;
  course_requests: { parent_name: string | null } | null;
  courses: {
    name: string;
    program_id: string | null;
    course_programs: { min_age_years: number | null } | null;
  } | null;
};

/** Buchung zum Schlüssel aus der Mail (derselbe Schlüssel wie bei „Kind krank melden“). */
export async function participantByToken(token: string): Promise<TokenRow | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("course_participants")
    .select(
      "id,course_id,status,participant_name,date_of_birth,participant_email,participant_phone,payer_street,payer_zip,payer_city,is_member,course_requests(parent_name),courses!course_participants_course_id_fkey(name,program_id,course_programs(min_age_years))",
    )
    .eq("push_token", token)
    .maybeSingle();
  const row = data as unknown as TokenRow | null;
  if (!row || row.status !== "confirmed" || !row.participant_email) return null;
  return row;
}

async function isOptedOut(email: string): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // Tabelle ist neu und fehlt noch in den generierten Typen
  const { data } = await (supabaseAdmin as any)
    .from("marketing_optouts")
    .select("email")
    .eq("email", lower(email))
    .maybeSingle();
  return !!data;
}

/** Daten für die Seite /folgekurs: Kind, Kontakt (vorausgefüllt) und passende Kurse. */
export async function loadFollowupOffer(token: string) {
  const p = await participantByToken(token);
  if (!p) return null;
  const email = p.participant_email!;
  const programAdult = (p.courses?.course_programs?.min_age_years ?? 0) >= 18;
  const [result, optedOut] = await Promise.all([
    followupsFor(
      [
        {
          id: p.id,
          date_of_birth: p.date_of_birth,
          participant_email: email,
          programId: p.courses?.program_id ?? null,
          programAdult,
        },
      ],
      todayBerlinIso(),
    ),
    isOptedOut(email),
  ]);
  const r = result.get(p.id) ?? { alreadyBooked: false, suggestions: [] };
  return {
    childName: p.participant_name ?? "",
    childDob: p.date_of_birth,
    adult: programAdult,
    parentName: p.course_requests?.parent_name ?? (programAdult ? p.participant_name : null) ?? "",
    email,
    phone: p.participant_phone ?? "",
    street: p.payer_street ?? "",
    zip: p.payer_zip ?? "",
    city: p.payer_city ?? "",
    isMember: p.is_member === true,
    lastCourse: p.courses?.name ?? "",
    alreadyBooked: r.alreadyBooked,
    suggestions: r.suggestions,
    optedOut,
  };
}

/** Widerspruch gegen Kursempfehlungen per E-Mail (gilt für die Adresse, nicht nur für dieses Kind). */
export async function optOutFollowupMails(token: string): Promise<boolean> {
  const p = await participantByToken(token);
  if (!p) return false;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await (supabaseAdmin as any)
    .from("marketing_optouts")
    .upsert({ email: lower(p.participant_email) }, { onConflict: "email", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
  return true;
}
