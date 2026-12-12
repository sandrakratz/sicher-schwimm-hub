import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  listCourseTrainerAttendance,
  setOwnTrainerAttendance,
  type TrainerAttendanceRow,
  type TrainerSessionRow,
} from "@/lib/trainer-attendance.functions";
import {
  listSessionJuniors,
  setSessionJunior,
  type TeamMember,
} from "@/lib/team-attendance.functions";
import { arrangeJuniors } from "@/lib/junior-order";

/**
 * „Heute dabei“ in der Kurskarte auf „Heute“: eigene Anwesenheit für den heutigen Termin und die
 * Juniortrainer:innen. Alle Termine (zum Nachtragen) stehen weiter unter Kurse › Meine Anwesenheit.
 */
export function TodayTeam({ courseId, today }: { courseId: string; today: string }) {
  const loadOwn = useServerFn(listCourseTrainerAttendance);
  const saveOwn = useServerFn(setOwnTrainerAttendance);
  const loadJuniors = useServerFn(listSessionJuniors);
  const saveJunior = useServerFn(setSessionJunior);
  const [session, setSession] = useState<TrainerSessionRow | null>(null);
  const [mine, setMine] = useState<TrainerAttendanceRow | null>(null);
  const [juniors, setJuniors] = useState<TeamMember[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [extra, setExtra] = useState("");

  async function refreshOwn() {
    const [{ data: u }, res] = await Promise.all([
      supabase.auth.getUser(),
      loadOwn({ data: { courseId } }),
    ]);
    const s = res.sessions.find((x) => x.session_date === today) ?? null;
    setSession(s);
    setMine(
      s
        ? (res.rows.find((r) => r.session_id === s.id && r.trainer_id === u.user?.id) ?? null)
        : null,
    );
    return s;
  }

  useEffect(() => {
    let cancelled = false;
    refreshOwn()
      .then(async (s) => {
        if (!s || cancelled) return;
        const m = await loadJuniors({ data: { sessionId: s.id } });
        if (!cancelled) setJuniors(m);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, today]);

  if (!session) return null;

  async function own(present: boolean | null) {
    setBusy("me");
    try {
      await saveOwn({ data: { sessionId: session!.id, present } });
      await refreshOwn();
      toast.success(
        present === null
          ? "Deine Anwesenheit ist zurückgesetzt."
          : present
            ? "Du bist für heute als anwesend eingetragen."
            : "Du bist für heute als nicht anwesend eingetragen.",
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
    } finally {
      setBusy(null);
    }
  }

  async function junior(id: string, present: boolean) {
    const m = juniors.find((x) => x.id === id);
    if (!m) return;
    setBusy(id);
    try {
      await saveJunior({ data: { sessionId: session!.id, juniorId: id, present } });
      setJuniors((prev) => prev.map((x) => (x.id === id ? { ...x, present } : x)));
      toast.success(
        `${m.firstName || m.name} ${present ? "als anwesend eingetragen" : "nicht mehr als anwesend eingetragen"}`,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
    } finally {
      setBusy(null);
    }
  }

  const { main, more } = arrangeJuniors(
    juniors.map((j) => ({
      id: j.id,
      firstName: j.firstName ?? j.name,
      lastName: j.lastName ?? "",
      dob: j.dob ?? null,
      visits: j.visits ?? 0,
      present: j.present,
    })),
  );
  const locked = !!mine?.confirmed_at;

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="text-sm font-semibold">Heute dabei</div>
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          className="min-h-11"
          variant={mine?.present === true ? "default" : "outline"}
          aria-pressed={mine?.present === true}
          disabled={busy === "me" || locked}
          onClick={() => own(mine?.present === true ? null : true)}
        >
          {mine?.present === true ? "✓ " : ""}Ich war da
        </Button>
        <Button
          type="button"
          className="min-h-11"
          variant={mine?.present === false ? "default" : "outline"}
          aria-pressed={mine?.present === false}
          disabled={busy === "me" || locked}
          onClick={() => own(mine?.present === false ? null : false)}
        >
          Ich war nicht da
        </Button>
      </div>
      {locked && (
        <p className="text-xs text-muted-foreground">
          Vom Vorstand bestätigt – Änderung nicht mehr möglich.
        </p>
      )}

      {juniors.length > 0 && (
        <div className="space-y-2 border-t pt-3">
          <div className="text-sm font-semibold">Juniortrainer:innen</div>
          <div className="flex flex-wrap gap-2">
            {main.map((m) => (
              <Button
                key={m.id}
                type="button"
                size="sm"
                className="min-h-11"
                variant={m.present ? "default" : "outline"}
                aria-pressed={m.present}
                disabled={busy === m.id}
                onClick={() => junior(m.id, !m.present)}
              >
                {m.present ? "✓ " : ""}
                {m.label}
              </Button>
            ))}
          </div>
          {more.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor={`weitere-${courseId}`}>
                Weitere Juniortrainer:innen
              </label>
              <select
                id={`weitere-${courseId}`}
                className="h-11 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm"
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
              >
                <option value="">Weitere …</option>
                {more.map((g) => (
                  <optgroup key={g.family} label={g.family}>
                    {g.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <Button
                type="button"
                className="min-h-11"
                disabled={!extra || busy === extra}
                onClick={async () => {
                  await junior(extra, true);
                  setExtra("");
                }}
              >
                Eintragen
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
