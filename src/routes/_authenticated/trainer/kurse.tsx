import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { useServerFn } from "@tanstack/react-start";
import {
  listMyTrainerCourses,
  type TrainerParticipant,
  type TrainerCourse,
} from "@/lib/trainer-courses.functions";
import { formatDateBerlin } from "@/lib/format";
import { toast } from "sonner";
import { CourseDayCard } from "@/components/trainer/CourseDayCard";
import {
  listFamilySwimForTrainers,
  type TrainerFamilySwimEvent,
} from "@/lib/familienschwimmen.functions";
import {
  FamilySwimDay,
  FamilySwimUpcoming,
  type AttendanceSaved,
} from "@/components/trainer/FamilySwimDay";

const WEEKDAYS = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const NO_DAY = 0;
/** So viele Tage vor Kursstart erscheint ein Kurs in der Tagesansicht. */
const UPCOMING_DAYS = 14;
const isoWeekday = (dateIso: string) =>
  new Date(`${dateIso.slice(0, 10)}T12:00:00Z`).getUTCDay() || 7;

export const Route = createFileRoute("/_authenticated/trainer/kurse")({
  beforeLoad: async () => {
    const { assertHasAnyRole } = await import("@/lib/role-guard");
    const { redirect } = await import("@tanstack/react-router");
    try {
      await assertHasAnyRole({ data: { roles: ["admin", "board", "trainer"] } });
    } catch {
      throw redirect({ to: "/portal" });
    }
  },
  component: Page,
  head: () => ({
    meta: [
      { title: "Kurse – Trainerbereich | Sicher Schwimmen e.V." },
      {
        name: "description",
        content: "Teilnehmerinformationen zu den eigenen zugeteilten Kursen.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

function Page() {
  const [courses, setCourses] = useState<TrainerCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const load = useServerFn(listMyTrainerCourses);
  const [swimEvents, setSwimEvents] = useState<TrainerFamilySwimEvent[]>([]);
  // Gewählter Kurs (ID) oder Mitgliederschwimmen („swim:<ID>“); ohne Wahl: der nächste Kurs
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const loadSwim = useServerFn(listFamilySwimForTrainers);
  // Nach dem Speichern der Anwesenheit die Liste lokal nachziehen (ohne Neuladen).
  const applyAttendance: AttendanceSaved = (requestId, presentKeys) =>
    setSwimEvents((prev) =>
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
  useEffect(() => {
    // Das Mitgliederschwimmen ist eine Zugabe: schlägt es fehl, bleiben die Kurse trotzdem nutzbar.
    loadSwim()
      .then(setSwimEvents)
      .catch(() => setSwimEvents([]));
  }, []);

  const applyParticipant = (participantId: string, patch: Partial<TrainerParticipant>) =>
    setCourses((prev) =>
      prev.map((c) => ({
        ...c,
        participants: c.participants.map((p) => (p.id === participantId ? { ...p, ...patch } : p)),
      })),
    );

  useEffect(() => {
    (async () => {
      try {
        setCourses(await load());
      } catch (e: unknown) {
        toast.error((e as Error)?.message || "Laden fehlgeschlagen");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Erledigt: Kurs abgelaufen oder keine aktiven Teilnehmenden
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
  const isDone = (c: TrainerCourse) =>
    (c.ends_on != null && c.ends_on.slice(0, 10) < today) ||
    !c.participants.some((p) => p.status !== "cancelled");
  // Kurse, die erst in mehr als 14 Tagen beginnen, brauchen noch keinen Platz in der Tagesansicht.
  const soonLimit = new Date(`${today}T12:00:00Z`);
  soonLimit.setUTCDate(soonLimit.getUTCDate() + UPCOMING_DAYS);
  const soonIso = soonLimit.toISOString().slice(0, 10);
  const isLater = (c: TrainerCourse) => c.starts_on != null && c.starts_on.slice(0, 10) > soonIso;
  const ownCourses = courses.filter((c) => !isDone(c) && !c.supporting);
  const activeCourses = ownCourses.filter((c) => !isLater(c));
  const laterCourses = ownCourses.filter(isLater);
  const doneCourses = courses.filter((c) => isDone(c) && !c.supporting);
  // Vorstand/Verwaltung: weitere laufende Kurse ohne Einteilung, eingeklappt in einer eigenen Rubrik
  const supportCourses = courses.filter((c) => c.supporting && !isDone(c));

  // Mitgliederschwimmen: ohne Zusagen irrelevant (ausgeblendet); weiter als 14 Tage entfernt → Sammelkarte.
  const swimWithSeats = swimEvents.filter((e) => e.groups.length > 0);
  const swimSoon = swimWithSeats.filter((e) => e.event_date <= soonIso);
  const swimLater = swimWithSeats.filter((e) => e.event_date > soonIso);

  // Eine Ebene: oben den Kurs (oder das Mitgliederschwimmen) wählen, darunter steht alles dazu.
  // Laufende Kurse mit heutigem Wochentag zuerst, weitere Kurse über die Auswahl „Weitere Kurse“.
  const todayWd = isoWeekday(today);
  const dayOf = (c: TrainerCourse) =>
    c.weekdays.length === 0 ? NO_DAY : (c.weekdays.find((w) => w >= todayWd) ?? c.weekdays[0]);
  const chips: Array<
    | { key: string; kind: "course"; course: TrainerCourse; label: string; today: boolean }
    | { key: string; kind: "swim"; event: TrainerFamilySwimEvent; label: string; today: boolean }
  > = [
    ...swimSoon.map((e) => ({
      key: `swim:${e.id}`,
      kind: "swim" as const,
      event: e,
      label: `Mitgliederschwimmen · ${formatDateBerlin(e.event_date)}`,
      today: e.event_date === today,
    })),
    ...activeCourses.map((c) => ({
      key: c.id,
      kind: "course" as const,
      course: c,
      label: `${c.name}${c.weekdays.length ? ` · ${c.weekdays.map((w) => WEEKDAYS[w - 1].slice(0, 2)).join("/")}` : ""}`,
      today: c.weekdays.includes(todayWd),
    })),
  ].sort(
    (a, b) =>
      Number(b.today) - Number(a.today) ||
      (a.kind === "course" && b.kind === "course"
        ? ((dayOf(a.course) - todayWd + 7) % 7) - ((dayOf(b.course) - todayWd + 7) % 7)
        : 0),
  );
  const more: Array<{ label: string; list: TrainerCourse[] }> = [
    { label: `Beginnen in mehr als ${UPCOMING_DAYS} Tagen`, list: laterCourses },
    { label: "Zum Aushelfen (nicht eingeteilt)", list: supportCourses },
    { label: "Erledigt", list: doneCourses },
  ].filter((g) => g.list.length > 0);
  const allCourses = [...activeCourses, ...laterCourses, ...supportCourses, ...doneCourses];
  const selectedKey =
    (pickedKey &&
    (chips.some((c) => c.key === pickedKey) || allCourses.some((c) => c.id === pickedKey))
      ? pickedKey
      : null) ??
    chips[0]?.key ??
    null;
  const selectedChip = chips.find((c) => c.key === selectedKey) ?? null;
  const selectedCourse =
    selectedChip?.kind === "course"
      ? selectedChip.course
      : (allCourses.find((c) => c.id === selectedKey) ?? null);
  const selectedSwim = selectedChip?.kind === "swim" ? selectedChip.event : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Kurse</h1>
        <p className="text-sm text-muted-foreground">
          Kurs wählen – darunter Anwesenheit, Zeitnahme, Ergebnisse und deine eigene Anwesenheit.
        </p>
      </div>

      {loading && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">Lädt…</CardContent>
        </Card>
      )}

      {!loading && courses.length === 0 && swimWithSeats.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Du bist aktuell keinem Kurs zugeteilt.
          </CardContent>
        </Card>
      )}

      {(chips.length > 0 || more.length > 0) && (
        <div className="space-y-2">
          <div role="group" aria-label="Kurs wählen" className="flex gap-2 overflow-x-auto pb-1">
            {chips.map((c) => {
              const on = c.key === selectedKey;
              return (
                <button
                  key={c.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPickedKey(c.key)}
                  className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${
                    on
                      ? "border-primary-deep bg-primary-deep text-white"
                      : "border-border bg-card hover:border-primary"
                  }`}
                >
                  {c.label}
                  {c.today && (
                    <span className={`ml-1 text-xs ${on ? "text-accent" : "text-primary"}`}>
                      heute
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {more.length > 0 && (
            <label className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">Weitere Kurse:</span>
              <select
                className="h-11 rounded-md border bg-background px-3 text-sm"
                value={chips.some((c) => c.key === selectedKey) ? "" : (selectedKey ?? "")}
                onChange={(e) => e.target.value && setPickedKey(e.target.value)}
              >
                <option value="">Bitte wählen …</option>
                {more.map((g) => (
                  <optgroup key={g.label} label={g.label}>
                    {g.list.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.starts_on ? ` · ab ${formatDateBerlin(c.starts_on)}` : ""}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {selectedSwim && (
        <FamilySwimDay key={selectedSwim.id} event={selectedSwim} open onSaved={applyAttendance} />
      )}
      {selectedCourse && (
        <CourseDayCard
          key={selectedCourse.id}
          course={selectedCourse}
          onParticipantChange={applyParticipant}
          onReload={async () => setCourses(await load())}
        />
      )}

      {swimLater.length > 0 && <FamilySwimUpcoming events={swimLater} onSaved={applyAttendance} />}
    </div>
  );
}
