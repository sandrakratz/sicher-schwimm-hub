import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card, CardContent } from "@/components/ui/card";
import { CourseDayCard } from "@/components/trainer/CourseDayCard";
import { FamilySwimDay, type AttendanceSaved } from "@/components/trainer/FamilySwimDay";
import { TodayTeam } from "@/components/trainer/TodayTeam";
import {
  listMyTrainerCourses,
  type TrainerCourse,
  type TrainerParticipant,
} from "@/lib/trainer-courses.functions";
import {
  listFamilySwimForTrainers,
  type TrainerFamilySwimEvent,
} from "@/lib/familienschwimmen.functions";
import { getHourlyStats } from "@/lib/team-attendance.functions";
import { listParallelCourses } from "@/lib/parallel-courses.functions";
import { cn } from "@/lib/utils";

const isoWeekday = (dateIso: string) =>
  new Date(`${dateIso.slice(0, 10)}T12:00:00Z`).getUTCDay() || 7;

/**
 * Läuft der Kurs heute? Heutiger Wochentag, innerhalb der Kurslaufzeit, mit Kindern. Der Vorstand
 * bekommt vom Server zusätzlich die Kurse, in denen er nicht eingeteilt ist (`supporting`), und
 * sieht so alle Kurse des Tages.
 */
function runsToday(c: TrainerCourse, today: string): boolean {
  return (
    c.weekdays.includes(isoWeekday(today)) &&
    (c.starts_on == null || c.starts_on.slice(0, 10) <= today) &&
    (c.ends_on == null || c.ends_on.slice(0, 10) >= today) &&
    c.participants.some((p) => p.status !== "cancelled")
  );
}

/**
 * „Heute“ am Kurstag: die heutigen Kurse (und das Mitgliederschwimmen) direkt zum Abhaken, ohne
 * Auswählen, darunter die Zahlen für das Bad. An Tagen ohne Kurs zeigt die Seite nichts davon.
 */
export function TodayCourses({ today }: { today: string }) {
  const load = useServerFn(listMyTrainerCourses);
  const loadSwim = useServerFn(listFamilySwimForTrainers);
  const [courses, setCourses] = useState<TrainerCourse[]>([]);
  const loadParallel = useServerFn(listParallelCourses);
  const [parallel, setParallel] = useState<TrainerCourse[]>([]);
  const [swim, setSwim] = useState<TrainerFamilySwimEvent[]>([]);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    // Fehler hier dürfen „Heute“ nicht blockieren: Hinweise und Einsätze bleiben sichtbar.
    load()
      .then(setCourses)
      .catch(() => setCourses([]));
    // Nachbarkurse im selben Bad zur gleichen Zeit (nur abhaken); für den Vorstand leer.
    loadParallel()
      .then(setParallel)
      .catch(() => setParallel([]));
    loadSwim()
      .then(setSwim)
      .catch(() => setSwim([]));
  }, [load, loadSwim, loadParallel]);

  const todays = [
    ...courses.filter((c) => runsToday(c, today)),
    ...parallel.filter((p) => !courses.some((c) => c.id === p.id)),
  ];
  const swimToday = swim.filter((e) => e.event_date === today && e.groups.length > 0);
  const tabs = [
    ...todays.map((c) => ({
      key: c.id,
      label: c.name,
      sub: c.limited ? "Nachbarkurs · nur abhaken" : (c.schedule ?? ""),
    })),
    ...swimToday.map((e) => ({
      key: `swim:${e.id}`,
      label: "Mitgliederschwimmen",
      sub: `${e.start_time?.slice(0, 5) ?? ""}${e.end_time ? `–${e.end_time.slice(0, 5)}` : ""}`,
    })),
  ];
  if (tabs.length === 0) return null;
  const key = tabs.some((t) => t.key === picked) ? picked! : tabs[0]!.key;
  const course = todays.find((c) => c.id === key) ?? null;
  const event = swimToday.find((e) => `swim:${e.id}` === key) ?? null;

  const applyParticipant = (participantId: string, patch: Partial<TrainerParticipant>) =>
    setCourses((prev) =>
      prev.map((c) => ({
        ...c,
        participants: c.participants.map((p) => (p.id === participantId ? { ...p, ...patch } : p)),
      })),
    );
  const applySwim: AttendanceSaved = (requestId, presentKeys) =>
    setSwim((prev) =>
      prev.map((e) => ({
        ...e,
        groups: e.groups.map((g) =>
          g.id !== requestId
            ? g
            : {
                ...g,
                status: presentKeys.length ? "attended" : "no_show",
                persons: g.persons.map((p) => ({ ...p, present: presentKeys.includes(p.key) })),
              },
        ),
      })),
    );

  return (
    <section aria-label="Kurse heute" className="space-y-3">
      <TodayTeam />
      {tabs.length > 1 && (
        <div role="group" aria-label="Kurs wählen" className="grid grid-cols-2 gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={t.key === key}
              onClick={() => setPicked(t.key)}
              className={cn(
                "min-h-14 rounded-xl border-2 px-3 py-2 text-left",
                t.key === key
                  ? "border-primary-deep bg-primary-deep text-white"
                  : "border-border bg-card",
              )}
            >
              <div className="truncate text-sm font-bold">{t.label}</div>
              {t.sub && <div className="truncate text-xs opacity-80">{t.sub}</div>}
            </button>
          ))}
        </div>
      )}
      {course && (
        <CourseDayCard
          key={course.id}
          course={course}
          onParticipantChange={applyParticipant}
          onReload={async () => setCourses(await load())}
          variant="heute"
        />
      )}
      {event && <FamilySwimDay key={event.id} event={event} open onSaved={applySwim} />}
      <BathNumbers today={today} />
    </section>
  );
}

/** Die Zahlen, die das Bad je Stunde braucht: alle Kurse, Mitgliederschwimmen und Team zusammen. */
function BathNumbers({ today }: { today: string }) {
  const loadStats = useServerFn(getHourlyStats);
  const { data } = useQuery({
    queryKey: ["hourly-stats", today.slice(0, 7)],
    queryFn: () => loadStats({ data: { month: today.slice(0, 7) } }),
    refetchInterval: 60_000,
  });
  const rows = (data ?? []).filter((r) => r.date === today);
  if (rows.length === 0) return null;
  return (
    <Card className="border-0 bg-primary-deep text-white shadow-soft">
      <CardContent className="space-y-2 p-4">
        <div className="text-sm font-semibold">Für das Bad · heute, alle Kurse zusammen</div>
        {rows.map((r) => (
          <div
            key={`${r.location}-${r.start}`}
            className="flex flex-wrap items-baseline justify-between gap-2 border-t border-white/20 pt-2"
          >
            <div>
              <div className="font-semibold">
                {r.start ? `${r.start}–${r.end} Uhr` : "ohne Uhrzeit"}
              </div>
              <div className="text-xs opacity-80">{r.location}</div>
              {r.open > 0 && (
                <div className="text-xs font-semibold text-amber-200">
                  noch {r.open} nicht abgehakt
                </div>
              )}
            </div>
            <div className="flex gap-4 text-center">
              <div>
                <div className="text-2xl font-bold">{r.children}</div>
                <div className="text-xs">Kinder</div>
              </div>
              <div>
                <div className="text-2xl font-bold">{r.adults}</div>
                <div className="text-xs">Erwachsene</div>
              </div>
            </div>
          </div>
        ))}
        <div className="text-xs opacity-80">Aktualisiert sich jede Minute.</div>
      </CardContent>
    </Card>
  );
}
