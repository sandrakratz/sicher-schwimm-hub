import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  listCourseTrainerAttendance,
  listSessionTrainers,
  setSessionTrainer,
  type SessionTrainer,
  type TrainerSessionRow,
} from "@/lib/trainer-attendance.functions";
import {
  listSessionJuniors,
  setSessionJunior,
  type TeamMember,
} from "@/lib/team-attendance.functions";
import { arrangeJuniors } from "@/lib/junior-order";

/**
 * „Heute dabei“ in der Kurskarte auf „Heute“: wer aus dem Team (Trainer:innen und
 * Juniortrainer:innen) beim heutigen Termin da war. Eine Person kann alle eintragen, falls nur eine
 * ihr Handy dabeihat. Alle Termine (zum Nachtragen) stehen weiter unter Kurse › Meine Anwesenheit.
 */
export function TodayTeam({ courseId, today }: { courseId: string; today: string }) {
  const loadSessions = useServerFn(listCourseTrainerAttendance);
  const loadTrainers = useServerFn(listSessionTrainers);
  const saveTrainer = useServerFn(setSessionTrainer);
  const loadJuniors = useServerFn(listSessionJuniors);
  const saveJunior = useServerFn(setSessionJunior);
  const [session, setSession] = useState<TrainerSessionRow | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [trainers, setTrainers] = useState<SessionTrainer[]>([]);
  const [juniors, setJuniors] = useState<TeamMember[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [extra, setExtra] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [{ data: u }, res] = await Promise.all([
        supabase.auth.getUser(),
        loadSessions({ data: { courseId } }),
      ]);
      const s = res.sessions.find((x) => x.session_date === today) ?? null;
      if (cancelled) return;
      setMe(u.user?.id ?? null);
      setSession(s);
      if (!s) return;
      const [t, j] = await Promise.all([
        loadTrainers({ data: { sessionId: s.id } }),
        loadJuniors({ data: { sessionId: s.id } }),
      ]);
      if (cancelled) return;
      setTrainers(t);
      setJuniors(j);
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, today]);

  if (!session) return null;

  async function trainer(t: SessionTrainer) {
    const present = !t.present;
    setBusy(t.id);
    try {
      await saveTrainer({ data: { sessionId: session!.id, trainerId: t.id, present } });
      setTrainers((prev) => prev.map((x) => (x.id === t.id ? { ...x, present } : x)));
      toast.success(
        `${t.id === me ? "Du bist" : `${t.name} ist`} ${present ? "als anwesend eingetragen" : "nicht mehr als anwesend eingetragen"}`,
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

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="text-sm font-semibold">Heute dabei</div>
      <div className="space-y-2">
        <div className="text-sm font-semibold">Trainer:innen</div>
        <p className="text-xs text-muted-foreground">
          Tippe alle an, die heute da waren – auch deine Kolleg:innen.
        </p>
        <div className="flex flex-wrap gap-2">
          {trainers.map((t) => (
            <Button
              key={t.id}
              type="button"
              size="sm"
              className="min-h-11"
              variant={t.present ? "default" : "outline"}
              aria-pressed={t.present}
              disabled={busy === t.id || t.confirmed}
              title={
                t.confirmed ? "Vom Vorstand bestätigt – Änderung nicht mehr möglich" : undefined
              }
              onClick={() => trainer(t)}
            >
              {t.present ? "✓ " : ""}
              {t.name}
              {t.id === me ? " (du)" : ""}
            </Button>
          ))}
        </div>
        {trainers.some((t) => t.confirmed) && (
          <p className="text-xs text-muted-foreground">
            Ausgegraute Einträge hat der Vorstand schon bestätigt, sie lassen sich nicht mehr
            ändern.
          </p>
        )}
      </div>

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
