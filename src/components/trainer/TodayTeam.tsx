import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  listTeamToday,
  setTeamPresence,
  setTeamPresenceTimes,
  type BathTeam,
  type PresenceMember,
} from "@/lib/team-presence.functions";
import { arrangeJuniors } from "@/lib/junior-order";

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Berlin",
  });

/** Kurzer Zusatz im Knopf, wenn jemand nicht die ganze Zeit da war. */
function timesNote(m: PresenceMember): string {
  const p = m.presence;
  if (!p) return "";
  return [p.arrived && `ab ${p.arrived}`, p.left && `bis ${p.left}`].filter(Boolean).join(" ");
}

/**
 * „Team heute“ auf der Seite „Heute“: einmal pro Tag und Bad antippen, wer da war (Trainer:innen
 * und Juniortrainer:innen) – auch für Kolleg:innen. Angetippt = zur geplanten Kurszeit da; nur wer
 * später kam oder früher ging (ab 10 Minuten), bekommt eine Uhrzeit. Daraus entstehen die Einträge
 * je Kurs für Statistik und Abrechnung.
 */
export function TodayTeam() {
  const load = useServerFn(listTeamToday);
  const [baths, setBaths] = useState<BathTeam[]>([]);
  const [me, setMe] = useState<string | null>(null);

  async function refresh() {
    setBaths(await load());
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([supabase.auth.getUser(), load()])
      .then(([{ data: u }, b]) => {
        if (cancelled) return;
        setMe(u.user?.id ?? null);
        setBaths(b);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [load]);

  return (
    <>
      {baths.map((b) => (
        <BathCard key={b.locationKey} bath={b} me={me} onChanged={refresh} />
      ))}
    </>
  );
}

function BathCard({
  bath,
  me,
  onChanged,
}: {
  bath: BathTeam;
  me: string | null;
  onChanged: () => Promise<void>;
}) {
  const save = useServerFn(setTeamPresence);
  const [busy, setBusy] = useState<string | null>(null);
  const [extra, setExtra] = useState("");
  const [timesOpen, setTimesOpen] = useState(false);

  async function toggle(m: PresenceMember, present = !m.presence) {
    setBusy(m.id);
    try {
      await save({
        data: { locationKey: bath.locationKey, kind: m.kind, id: m.id, present },
      });
      await onChanged();
      const who = m.id === me ? "Du bist" : `${m.firstName || m.name} ist`;
      toast.success(`${who} ${present ? "für heute eingetragen" : "nicht mehr eingetragen"}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
    } finally {
      setBusy(null);
    }
  }

  const { main, more } = arrangeJuniors(
    bath.juniors.map((j) => ({
      id: j.id,
      firstName: j.firstName ?? j.name,
      lastName: j.lastName ?? "",
      dob: j.dob ?? null,
      visits: j.visits ?? 0,
      present: !!j.presence,
    })),
  );
  const juniorById = new Map(bath.juniors.map((j) => [j.id, j]));
  const present = [...bath.trainers, ...bath.juniors].filter((m) => m.presence);
  const courses = bath.courses
    .map((c) => (c.start ? `${c.name} ${c.start}${c.end ? `–${c.end}` : ""}` : c.name))
    .join(" · ");

  const memberButton = (m: PresenceMember, label: string) => {
    const note = timesNote(m);
    return (
      <Button
        key={m.id}
        type="button"
        size="sm"
        className="h-auto min-h-11 flex-col gap-0 py-1"
        variant={m.presence ? "default" : "outline"}
        aria-pressed={!!m.presence}
        disabled={busy === m.id || !!m.presence?.locked}
        title={m.presence?.locked ? "Vom Vorstand bestätigt" : undefined}
        onClick={() => toggle(m)}
      >
        <span>
          {m.presence ? "✓ " : ""}
          {label}
        </span>
        {note && <span className="text-[11px] font-normal opacity-90">{note}</span>}
      </Button>
    );
  };

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div>
          <div className="font-semibold">Team heute · {bath.location}</div>
          <p className="text-xs text-muted-foreground">{courses}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Tippe alle an, die da sind – auch deine Kolleg:innen. Einmal pro Tag reicht, es gilt für
            alle Kurse hier.
          </p>
        </div>

        <div className="space-y-2">
          <div className="text-sm font-semibold">Trainer:innen</div>
          <div className="flex flex-wrap gap-2">
            {bath.trainers.map((t) => memberButton(t, `${t.name}${t.id === me ? " (du)" : ""}`))}
          </div>
        </div>

        {bath.juniors.length > 0 && (
          <div className="space-y-2 border-t pt-3">
            <div className="text-sm font-semibold">Juniortrainer:innen</div>
            <div className="flex flex-wrap gap-2">
              {main.map((c) => memberButton(juniorById.get(c.id)!, c.label))}
            </div>
            {more.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor={`weitere-${bath.locationKey}`}>
                  Weitere Juniortrainer:innen
                </label>
                <select
                  id={`weitere-${bath.locationKey}`}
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
                    const j = juniorById.get(extra);
                    if (j) await toggle(j, true);
                    setExtra("");
                  }}
                >
                  Eintragen
                </Button>
              </div>
            )}
          </div>
        )}

        {present.length > 0 && (
          <div className="border-t pt-3">
            {timesOpen ? (
              <TimesForm members={present} onDone={onChanged} onClose={() => setTimesOpen(false)} />
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="min-h-11 px-0 text-left underline"
                onClick={() => setTimesOpen(true)}
              >
                Kam jemand später oder ging früher? Uhrzeit eintragen
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** „kam um“ / „ging um“ für eine angetippte Person. Leer = zur geplanten Zeit. */
function TimesForm({
  members,
  onDone,
  onClose,
}: {
  members: PresenceMember[];
  onDone: () => Promise<void>;
  onClose: () => void;
}) {
  const saveTimes = useServerFn(setTeamPresenceTimes);
  const [personId, setPersonId] = useState("");
  const person = members.find((m) => m.id === personId) ?? null;
  const [arrived, setArrived] = useState("");
  const [left, setLeft] = useState("");
  const [busy, setBusy] = useState(false);

  function pick(id: string) {
    setPersonId(id);
    const m = members.find((x) => x.id === id);
    setArrived(m?.presence?.arrived ?? "");
    setLeft(m?.presence?.left ?? "");
  }

  async function submit() {
    if (!person?.presence) return;
    setBusy(true);
    try {
      await saveTimes({
        data: { presenceId: person.presence.id, arrived: arrived || null, left: left || null },
      });
      await onDone();
      toast.success(`Uhrzeit für ${person.firstName || person.name} gespeichert`);
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="text-sm font-semibold">Uhrzeit eintragen</div>
      <p className="text-xs text-muted-foreground">
        Nur nötig, wenn jemand mindestens 10 Minuten später kam oder früher ging. Leer heißt: zur
        geplanten Kurszeit.
      </p>
      <select
        aria-label="Person"
        className="h-11 w-full rounded-md border bg-background px-3 text-sm"
        value={personId}
        onChange={(e) => pick(e.target.value)}
      >
        <option value="">Person wählen …</option>
        {members.map((m) => (
          <option key={m.id} value={m.id} disabled={m.presence?.locked}>
            {m.name}
            {m.presence?.locked ? " (bestätigt)" : ""}
          </option>
        ))}
      </select>
      {person?.presence && (
        <>
          <p className="text-xs text-muted-foreground">
            Eingetragen um {clock(person.presence.recordedAt)} Uhr
            {person.presence.recordedByName ? ` von ${person.presence.recordedByName}` : ""}.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1 text-sm">
              <span>Gekommen um</span>
              <input
                type="time"
                className="h-11 w-full rounded-md border bg-background px-3"
                value={arrived}
                onChange={(e) => setArrived(e.target.value)}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span>Gegangen um</span>
              <input
                type="time"
                className="h-11 w-full rounded-md border bg-background px-3"
                value={left}
                onChange={(e) => setLeft(e.target.value)}
              />
            </label>
          </div>
        </>
      )}
      <div className="flex gap-2">
        <Button type="button" className="min-h-11" disabled={!person || busy} onClick={submit}>
          Speichern
        </Button>
        <Button type="button" variant="outline" className="min-h-11" onClick={onClose}>
          Abbrechen
        </Button>
      </div>
    </div>
  );
}
