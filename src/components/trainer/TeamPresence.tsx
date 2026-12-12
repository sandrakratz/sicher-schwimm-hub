import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  listEventTeam,
  listSessionJuniors,
  setEventTeamMember,
  setSessionJunior,
  type EventTeam,
  type TeamMember,
} from "@/lib/team-attendance.functions";
import { todayBerlinIso } from "@/lib/format";

/** Knöpfe „war da“ für eine Liste von Personen; ab dem Termintag anklickbar. */
function PresenceButtons({
  members,
  date,
  onToggle,
}: {
  members: TeamMember[];
  date: string;
  onToggle: (m: TeamMember) => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const future = date > todayBerlinIso();
  return (
    <div className="flex flex-wrap gap-2">
      {members.map((m) => (
        <Button
          key={`${m.kind}:${m.id}`}
          type="button"
          size="sm"
          variant={m.present ? "default" : "outline"}
          className="min-h-11"
          disabled={future || busy === m.id}
          aria-pressed={m.present}
          onClick={async () => {
            setBusy(m.id);
            try {
              await onToggle(m);
            } finally {
              setBusy(null);
            }
          }}
        >
          {m.present ? "✓ " : ""}
          {m.name}
        </Button>
      ))}
      {future && (
        <p className="w-full text-xs text-muted-foreground">Abhaken geht ab dem Termintag.</p>
      )}
    </div>
  );
}

/** Kurstermin: welche Juniortrainer:innen waren dabei? (zählt in der Statistik „Pro Stunde“) */
export function SessionJuniors({ sessionId, date }: { sessionId: string; date: string }) {
  const load = useServerFn(listSessionJuniors);
  const save = useServerFn(setSessionJunior);
  const [members, setMembers] = useState<TeamMember[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    setMembers(null);
    load({ data: { sessionId } })
      .then((m) => !cancelled && setMembers(m))
      .catch(() => !cancelled && setMembers([]));
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  if (!members || members.length === 0) return null;
  return (
    <div className="mt-3 space-y-2 border-t pt-3">
      <div className="text-sm font-semibold">Juniortrainer:innen heute dabei</div>
      <PresenceButtons
        members={members}
        date={date}
        onToggle={async (m) => {
          try {
            await save({ data: { sessionId, juniorId: m.id, present: !m.present } });
            setMembers((prev) =>
              (prev ?? []).map((x) => (x.id === m.id ? { ...x, present: !m.present } : x)),
            );
            toast.success(
              `${m.name} ${m.present ? "nicht mehr als anwesend eingetragen" : "als anwesend eingetragen"}`,
            );
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
          }
        }}
      />
    </div>
  );
}

/** Mitgliederschwimmen: Aufsicht und Juniortrainer:innen vor Ort. */
export function EventTeamPresence({ eventId, date }: { eventId: string; date: string }) {
  const load = useServerFn(listEventTeam);
  const save = useServerFn(setEventTeamMember);
  const [team, setTeam] = useState<EventTeam | null>(null);

  useEffect(() => {
    let cancelled = false;
    load({ data: { eventId } })
      .then((t) => !cancelled && setTeam(t))
      .catch(() => !cancelled && setTeam({ members: [], parallelCourses: [] }));
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  if (!team) return null;
  const toggle = async (m: TeamMember) => {
    try {
      await save({ data: { eventId, kind: m.kind, id: m.id, present: !m.present } });
      setTeam((prev) =>
        prev
          ? {
              ...prev,
              members: prev.members.map((x) =>
                x.kind === m.kind && x.id === m.id ? { ...x, present: !m.present } : x,
              ),
            }
          : prev,
      );
      toast.success(
        `${m.name} ${m.present ? "nicht mehr als anwesend eingetragen" : "als anwesend eingetragen"}`,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
    }
  };
  const trainers = team.members.filter((m) => m.kind === "trainer");
  const juniors = team.members.filter((m) => m.kind === "junior");
  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div>
        <div className="text-sm font-semibold">Aufsicht</div>
        {team.parallelCourses.length > 0 ? (
          <p className="text-xs text-muted-foreground">
            Parallel läuft {team.parallelCourses.join(", ")}. Die Trainer:innen dort haben die
            Aufsicht, hier muss niemand extra eingetragen werden.
          </p>
        ) : (
          <>
            <p className="mb-2 text-xs text-muted-foreground">
              Parallel läuft kein Kurs. Bitte trag ein, wer die Aufsicht hatte.
            </p>
            <PresenceButtons members={trainers} date={date} onToggle={toggle} />
          </>
        )}
      </div>
      {juniors.length > 0 && (
        <div>
          <div className="mb-2 text-sm font-semibold">Juniortrainer:innen dabei</div>
          <PresenceButtons members={juniors} date={date} onToggle={toggle} />
        </div>
      )}
    </div>
  );
}
