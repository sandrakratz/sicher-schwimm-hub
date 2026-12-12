import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowRight } from "lucide-react";
import { OpenAvailabilityNotice } from "@/components/OpenAvailabilityNotice";
import { getMyPayoutDetails } from "@/lib/trainer-payout.functions";
import { TodayCourses } from "@/components/trainer/TodayCourses";
import { OfflineToday } from "@/components/trainer/OfflineToday";
import { toast } from "sonner";
import { useMySessions } from "@/components/trainer/useMySessions";
import { useReplacementCount } from "@/lib/use-replacement-count";

export const Route = createFileRoute("/_authenticated/trainer/")({
  beforeLoad: async () => {
    // Ohne Netz keine Rollenprüfung am Server möglich: „Heute“ zeigt dann nur, was auf diesem Gerät
    // gespeichert ist (Anmeldung prüft schon das übergeordnete Layout).
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    const { assertHasAnyRole } = await import("@/lib/role-guard");
    const { redirect } = await import("@tanstack/react-router");
    try {
      await assertHasAnyRole({ data: { roles: ["admin", "board", "trainer"] } });
    } catch {
      throw redirect({ to: "/portal" });
    }
  },
  head: () => ({
    meta: [
      { title: "Heute – Trainerbereich | Sicher Schwimmen e.V." },
      {
        name: "description",
        content: "Die Einsätze dieser Woche mit Bestätigen und Absagen direkt am Termin.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: TrainerHome,
});

/**
 * „Heute“: was jetzt ansteht – Hinweise, die eine Handlung brauchen, am Kurstag die heutigen Kurse
 * zum Abhaken mit den Zahlen für das Bad, dann die Einsätze dieser Woche. Alle Einsätze und
 * Ersatzanfragen stehen unter „Einsätze“, Persönliches unter „Ich“.
 */
function TrainerHome() {
  const online = useOnline();
  if (!online)
    return (
      <div className="max-w-4xl space-y-4">
        <h1 className="font-display text-2xl font-bold text-primary-deep sm:text-3xl">Heute</h1>
        <p className="text-sm text-muted-foreground">
          Kein Netz: Du siehst die auf diesem Gerät gespeicherten Einsätze. Abgehaktes wird
          übertragen, sobald wieder Netz da ist.
        </p>
        <OfflineToday />
      </div>
    );
  return <OnlineHome />;
}

/** Online oder nicht? Folgt den Ereignissen des Browsers. */
function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return online;
}

function OnlineHome() {
  const { upcoming, me, loading, today } = useMySessions();
  const replacementCount = useReplacementCount(true);
  // Offline Abgehaktes, das noch auf dem Gerät wartet, beim Öffnen übertragen.
  useEffect(() => {
    void (async () => {
      const { listQueue } = await import("@/lib/offline-store");
      if ((await listQueue()).length === 0) return;
      const { syncQueue } = await import("@/lib/offline-sync");
      const r = await syncQueue();
      if (r.sent > 0) toast.success(`${r.sent} offline erfasste Einträge übertragen.`);
    })().catch(() => {});
  }, []);

  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="font-display text-2xl font-bold text-primary-deep sm:text-3xl">Heute</h1>

      <OpenAvailabilityNotice />
      <PayoutIbanNotice />
      {!loading && me && <UnconfirmedNotice sessionIds={upcoming.map((r) => r.id)} me={me} />}

      {replacementCount > 0 && (
        <Card className="border-0 bg-warning/15 shadow-soft">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="text-sm">
              <div className="font-semibold text-primary-deep">
                Ersatz gesucht: {replacementCount} Termin{replacementCount === 1 ? "" : "e"}
              </div>
              <div className="text-muted-foreground">Kannst du einspringen?</div>
            </div>
            <Link
              to="/trainer/verfuegbarkeit"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              Ansehen <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      )}

      <TodayCourses today={today} />

      <Link
        to="/trainer/statistik"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline"
      >
        Statistik: Kinder und Erwachsene pro Stunde{" "}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

/** Hinweis auf noch nicht bestätigte Einsätze; Bestätigen und Absagen geht unter „Einsätze“. */
function UnconfirmedNotice({ sessionIds, me }: { sessionIds: string[]; me: string }) {
  const [count, setCount] = useState(0);
  const key = sessionIds.join(",");
  useEffect(() => {
    if (!key) return;
    void (async () => {
      // Spalte confirmed_at kann fehlen, solange die Migration nicht eingespielt ist: dann kein Hinweis.
      type Row = { session_id: string; confirmed_at: string | null };
      const { data, error } = await (
        supabase as unknown as {
          from: (t: string) => {
            select: (c: string) => {
              eq: (k: string, v: string) => Promise<{ data: Row[] | null; error: unknown }>;
            };
          };
        }
      )
        .from("course_session_assignments")
        .select("session_id,confirmed_at")
        .eq("trainer_id", me);
      if (error) return;
      const upcoming = new Set(key.split(","));
      setCount((data ?? []).filter((r) => !r.confirmed_at && upcoming.has(r.session_id)).length);
    })();
  }, [key, me]);
  if (count === 0) return null;
  return (
    <Card className="border-0 bg-warning/15 shadow-soft">
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="text-sm font-semibold text-primary-deep">
          {count} Einsatz{count === 1 ? "" : "e"} noch bestätigen
        </div>
        <Link
          to="/trainer/verfuegbarkeit"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"
        >
          Zu den Einsätzen <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </CardContent>
    </Card>
  );
}

/** Hinweis, solange für die Auszahlung der Übungsleiterpauschale noch keine IBAN hinterlegt ist. */
function PayoutIbanNotice() {
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", u.user.id);
      if (!(roles ?? []).some((r) => r.role === "trainer")) return;
      const res = await getMyPayoutDetails();
      setMissing(!res.details);
    })().catch(() => setMissing(false));
  }, []);
  if (!missing) return null;
  return (
    <Card className="border-0 shadow-soft bg-accent/10">
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="text-sm">
          <div className="font-semibold text-primary-deep">Deine IBAN fehlt noch</div>
          <div className="text-muted-foreground">
            Damit wir die Übungsleiterpauschale überweisen können, trag bitte deine Bankverbindung
            ein.
          </div>
        </div>
        <Link
          to="/trainer/ich"
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"
        >
          IBAN eintragen
        </Link>
      </CardContent>
    </Card>
  );
}
