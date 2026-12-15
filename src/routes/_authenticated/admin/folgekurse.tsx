import { useServerFn } from "@tanstack/react-start";
import { logExport } from "@/lib/export-log.functions";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Download } from "lucide-react";
import { formatDateBerlin, todayBerlinIso } from "@/lib/format";
import { fetchAll } from "@/lib/fetch-all";
import { beltLabel } from "@/lib/belt";
import {
  FollowupChildDialog,
  FollowupStatusBadge,
  MemberBadge,
  type CourseOption,
} from "@/components/admin/FollowupChildDialog";
import { CourseLoadBar } from "@/components/admin/CourseLoadBar";
import { listFollowupNotes, type FollowupNote } from "@/lib/followup-notes.functions";
import {
  BOOKING_ROW_SELECT,
  buildCandidates,
  LEVEL_LABEL,
  loadInfo,
  MEMBER_LABEL,
  STAGE_LABEL,
  STAGE_NEXT,
  STAGE_OF,
  STAGES,
  toBookingRow,
  type BookingRowRaw,
  type Candidate,
  type Stage,
  type WaitingRow,
} from "@/lib/follow-up-candidates";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/_authenticated/admin/folgekurse")({
  ssr: false,
  beforeLoad: async () => {
    const { assertHasAnyRole } = await import("@/lib/role-guard");
    const { redirect } = await import("@tanstack/react-router");
    try {
      await assertHasAnyRole({ data: { roles: ["admin", "board"] } });
    } catch {
      throw redirect({ to: "/portal" });
    }
  },
  component: Page,
  head: () => ({
    meta: [
      { title: "Folgekurse – Verwaltung | Sicher Schwimmen e.V." },
      {
        name: "description",
        content:
          "Kinder aus laufenden und beendeten Kursen, freie Plätze in den Folgekursen, Angebote und Buchungen.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

type Raw = BookingRowRaw;
type StatusTab = "alle" | Candidate["status"];

const BELT_STAGES: Stage[] = ["wasserzeit", "schwimmstarter"];

const STAGE_HELP: Record<Stage, string> = {
  wasserzeit:
    "Kinder aus der Wasserzeit. Als Nächstes passen Schwimmstarter oder, solange das Alter passt, noch einmal Wasserzeit. Entscheidend ist der Gurt-Stand (weniger Klötzchen = weiter); der Schwimmstarter ist für 4–7 Jahre.",
  schwimmstarter:
    "Kinder aus dem Schwimmstarter. Als Nächstes passt Seepferdchen (ab 5 Jahren). Entscheidend ist der Gurt-Stand (weniger Klötzchen = weiter).",
  seepferdchen:
    "Kinder, die bei uns einen Kurs hatten und (noch) kein Seepferdchen eingetragen haben.",
  fortgeschrittene:
    "Kinder mit Seepferdchen, Bronze, Silber oder Gold (Prüfung eingetragen oder von den Eltern angegeben). Als Nächstes passt ein Abzeichenkurs.",
};

const STATUS_TABS: { key: StatusTab; label: string }[] = [
  { key: "alle", label: "Alle" },
  { key: "offen", label: "Noch offen" },
  { key: "angebot", label: "Angebot gesendet" },
  { key: "gebucht", label: "Gebucht" },
];

const STATUS_TEXT: Record<Candidate["status"], string> = {
  offen: "noch offen",
  angebot: "Angebot gesendet",
  gebucht: "gebucht",
};

function Page() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [stage, setStage] = useState<Stage>("seepferdchen");
  const [tab, setTab] = useState<StatusTab>("offen");
  const [search, setSearch] = useState("");
  const [onlyRunning, setOnlyRunning] = useState(true);
  const [onlyOk, setOnlyOk] = useState(false);
  // Gurt-Filter (nur Wasserzeit/Schwimmstarter): höchstens so viele Klötzchen; "" = alle
  const [maxBelt, setMaxBelt] = useState("");

  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [notes, setNotes] = useState<FollowupNote[]>([]);

  /** Notiz eines Kindes, auch wenn sie unter einer anderen Schreibweise gespeichert ist. */
  const noteFor = (c: Candidate) => notes.find((n) => c.aliases.includes(n.childKey)) ?? null;

  function noteSaved(c: Candidate, saved: FollowupNote | null) {
    setNotes((prev) => [
      ...prev.filter((n) => !c.aliases.includes(n.childKey)),
      ...(saved ? [saved] : []),
    ]);
  }

  async function load() {
    // Notizen getrennt laden: ein Fehler dort soll die Übersicht nicht blockieren
    listFollowupNotes()
      .then(setNotes)
      .catch((e) =>
        toast.error(`Notizen konnten nicht geladen werden: ${e instanceof Error ? e.message : e}`),
      );
    try {
      const today = todayBerlinIso();
      const now = new Date().toISOString();
      const [raw, entries, upcomingRes] = await Promise.all([
        fetchAll<Raw>((from, to) =>
          supabase
            .from("course_participants")
            .select(BOOKING_ROW_SELECT)
            .order("id")
            .range(from, to),
        ),
        fetchAll<{
          child_name: string | null;
          child_dob: string | null;
          status: string;
          offer_course_id: string | null;
          offer_expires_at: string | null;
        }>((from, to) =>
          supabase
            .from("waitlist_entries")
            .select("child_name,child_dob,status,offer_course_id,offer_expires_at")
            .in("status", ["waiting", "offered"])
            .order("id")
            .range(from, to),
        ),
        supabase
          .from("courses")
          .select("id,name,starts_on,ends_on,schedule,max_participants,course_programs(name,slug)")
          .is("archived_at", null)
          .gt("starts_on", today)
          .order("starts_on"),
      ]);
      if (upcomingRes.error) throw new Error(upcomingRes.error.message);
      const upcoming = upcomingRes.data ?? [];

      // Auslastung wie beim Buchen: bestätigte Buchungen + laufende Angebote (Frist nicht vorbei)
      const liveOffers = entries.filter(
        (e) => e.status === "offered" && (e.offer_expires_at ?? "") >= now,
      );
      const count = (ids: (string | null)[]) => {
        const m = new Map<string, number>();
        for (const id of ids) if (id) m.set(id, (m.get(id) ?? 0) + 1);
        return m;
      };
      const booked = count(raw.filter((r) => r.status === "confirmed").map((r) => r.course_id));
      const reserved = count(liveOffers.map((e) => e.offer_course_id));
      const courseName = new Map(upcoming.map((c) => [c.id, c.name]));

      const waiting: WaitingRow[] = [
        ...entries
          .filter((e) => e.status === "waiting")
          .map((e) => ({
            child_name: e.child_name,
            child_dob: e.child_dob,
            status: "waiting" as const,
          })),
        ...liveOffers.map((e) => ({
          child_name: e.child_name,
          child_dob: e.child_dob,
          status: "offered" as const,
          offer_course: (e.offer_course_id && courseName.get(e.offer_course_id)) || null,
          offer_expires_at: e.offer_expires_at,
        })),
      ];
      setCandidates(buildCandidates(raw.map(toBookingRow), waiting, today));

      setCourses(
        upcoming.map((c) => {
          const program = c.course_programs as { name: string; slug: string } | null;
          return {
            id: c.id,
            name: c.name,
            starts_on: c.starts_on as string,
            ends_on: c.ends_on,
            schedule: c.schedule,
            matchText: [c.name, program?.name, program?.slug].filter(Boolean).join(" "),
            booked: booked.get(c.id) ?? 0,
            reserved: reserved.get(c.id) ?? 0,
            capacity: c.max_participants,
          };
        }),
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Laden fehlgeschlagen");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);

  // Grundmenge: Zeitraum (nur laufende Kurse) gilt für die Kästen oben und die Liste
  const pool = useMemo(
    () => candidates.filter((c) => !onlyRunning || c.phase === "läuft"),
    [candidates, onlyRunning],
  );

  const stageCourses = useMemo(
    () =>
      Object.fromEntries(
        STAGES.map((s) => [s, courses.filter((c) => STAGE_NEXT[s].test(c.matchText))]),
      ) as Record<Stage, CourseOption[]>,
    [courses],
  );

  // Liste: Stufe + Suche/Filter, danach erst der Reiter (damit die Reiter zählen können)
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pool.filter(
      (c) =>
        STAGE_OF[c.group] === stage &&
        (!onlyOk || c.contactOk === true) &&
        (!BELT_STAGES.includes(stage) ||
          !maxBelt ||
          (c.belt != null && c.belt <= Number(maxBelt))) &&
        (!q ||
          `${c.name} ${c.parent} ${c.email} ${c.lastCourse} ${noteFor(c)?.note ?? ""}`
            .toLowerCase()
            .includes(q)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- noteFor hängt nur von notes ab
  }, [pool, stage, search, onlyOk, maxBelt, notes]);

  const visible = useMemo(() => {
    const list = filtered.filter((c) => tab === "alle" || c.status === tab);
    // Bei Wasserzeit/Schwimmstarter: Kinder mit den wenigsten Klötzchen zuerst, ohne Eintrag zuletzt
    return BELT_STAGES.includes(stage)
      ? [...list].sort((a, b) => (a.belt ?? 99) - (b.belt ?? 99))
      : list;
  }, [filtered, tab, stage]);

  const logExportFn = useServerFn(logExport);
  async function download() {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    for (const s of STAGES) {
      const ws = wb.addWorksheet(STAGE_LABEL[s].slice(0, 31));
      ws.columns = [
        { header: "Kind", width: 24 },
        { header: "Alter", width: 7 },
        { header: "Mitglied", width: 24 },
        { header: "Eltern", width: 24 },
        { header: "E-Mail", width: 32 },
        { header: "Telefon", width: 18 },
        { header: "Kontakt erlaubt", width: 16 },
        { header: "Letzter Kurs", width: 40 },
        { header: "Zeitraum", width: 24 },
        { header: "Stand", width: 10 },
        { header: "Einstufung", width: 22 },
        { header: "Quelle der Einstufung", width: 20 },
        { header: "Gurt-Stand", width: 16 },
        { header: "Folgekurs", width: 18 },
        { header: "Folgekurs: Kurs", width: 40 },
        { header: "Auf Warteliste", width: 14 },
        { header: "Alle bisherigen Kurse", width: 60 },
      ];
      for (const c of candidates.filter((x) => STAGE_OF[x.group] === s)) {
        ws.addRow([
          c.name,
          c.age ?? "",
          MEMBER_LABEL[c.member],
          c.parent,
          c.email,
          c.phone,
          contactText(c),
          c.lastCourse,
          `${formatDateBerlin(c.lastStart)} – ${formatDateBerlin(c.lastEnd)}`,
          c.phase,
          LEVEL_LABEL[c.level],
          c.levelSource,
          beltLabel(c.belt),
          STATUS_TEXT[c.status],
          c.nextCourse?.name ?? c.offer?.course ?? "",
          c.onWaitlist ? "ja" : "",
          c.courses.join(" | "),
        ]);
      }
      ws.getRow(1).font = { bold: true };
      ws.views = [{ state: "frozen", ySplit: 1 }];
      ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };
    }
    const buf = await wb.xlsx.writeBuffer();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([buf], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    );
    a.download = `folgekurse-${todayBerlinIso()}.xlsx`;
    a.click();
    URL.revokeObjectURL(a.href);
    // Im Verwaltungsprotokoll vermerken; ein Fehler dort darf den Download nicht stören.
    void logExportFn({ data: { kind: "follow_up_courses", rows: candidates.length } }).catch(
      () => {},
    );
  }

  return (
    <div className="max-w-7xl space-y-4">
      <h1 className="font-display text-3xl font-bold text-primary-deep">Folgekurse</h1>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-3xl text-sm text-muted-foreground">
          Oben siehst du je Stufe, wie viele Kinder noch keinen Folgekurs haben und wie voll die
          passenden kommenden Kurse sind. Blau = gebucht, gelb = durch ein laufendes Angebot
          reserviert, Strich = Platzgrenze. Ein Klick auf eine Stufe zeigt unten ihre Kinder, ein
          Klick auf ein Kind öffnet Verlauf, Angebot und Buchung.
        </p>
        <Button variant="outline" onClick={download} disabled={loading || !candidates.length}>
          <Download className="mr-2 h-4 w-4" /> Excel herunterladen
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Checkbox
          id="only-running"
          checked={onlyRunning}
          onCheckedChange={(v) => setOnlyRunning(v === true)}
        />
        <Label htmlFor="only-running" className="text-sm">
          Nur Kinder aus laufenden Kursen (sonst auch aus beendeten)
        </Label>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {STAGES.map((s) => {
          const kids = pool.filter((c) => STAGE_OF[c.group] === s);
          const open = kids.filter((c) => c.status === "offen").length;
          const offered = kids.filter((c) => c.status === "angebot").length;
          const bookedKids = kids.filter((c) => c.status === "gebucht").length;
          const list = stageCourses[s];
          const free = list.reduce((sum, c) => sum + (loadInfo(c).free ?? 0), 0);
          return (
            <div
              key={s}
              className={`rounded-lg border p-3 ${
                stage === s ? "border-accent bg-accent/10" : "border-border"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setStage(s);
                  setMaxBelt("");
                }}
                className="flex w-full items-baseline justify-between gap-3 text-left"
                aria-pressed={stage === s}
              >
                <span className="text-lg font-semibold text-primary-deep">{STAGE_LABEL[s]}</span>
                <span className="text-sm">
                  <b>{open}</b> offen · {offered} Angebot · {bookedKids} gebucht
                </span>
              </button>
              {list.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  Keine passenden kommenden Kurse angelegt.
                </p>
              ) : (
                <ul className="mt-2">
                  {list.map((c) => (
                    <li
                      key={c.id}
                      className="grid grid-cols-[minmax(0,1fr)_14rem] items-center gap-3 border-t border-border py-1.5"
                    >
                      <div className="text-sm">
                        <Link
                          to="/admin/kurs/$courseId"
                          params={{ courseId: c.id }}
                          className="font-medium text-primary underline-offset-2 hover:underline"
                        >
                          {c.name}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          ab {formatDateBerlin(c.starts_on)}
                        </div>
                      </div>
                      <CourseLoadBar load={c} />
                    </li>
                  ))}
                </ul>
              )}
              <p
                className={`mt-1 border-t border-border pt-2 text-sm ${
                  open > free ? "font-semibold text-destructive" : "text-muted-foreground"
                }`}
              >
                Zusammen {free} {free === 1 ? "Platz" : "Plätze"} frei für {open}{" "}
                {open === 1 ? "offenes Kind" : "offene Kinder"}
              </p>
            </div>
          );
        })}
      </div>

      <h2 className="pt-2 text-xl font-semibold text-primary-deep">Kinder: {STAGE_LABEL[stage]}</h2>
      <p className="text-sm text-muted-foreground">{STAGE_HELP[stage]}</p>

      <div className="flex flex-wrap gap-2" role="tablist">
        {STATUS_TABS.map((t) => {
          const n =
            t.key === "alle" ? filtered.length : filtered.filter((c) => c.status === t.key).length;
          return (
            <Button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              variant={tab === t.key ? "default" : "outline"}
              size="sm"
              onClick={() => setTab(t.key)}
            >
              {t.label} ({n})
            </Button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Input
          className="max-w-xs"
          placeholder="Suche nach Kind, Eltern, Kurs …"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="flex items-center gap-2">
          <Checkbox id="only-ok" checked={onlyOk} onCheckedChange={(v) => setOnlyOk(v === true)} />
          <Label htmlFor="only-ok" className="text-sm">
            Nur Eltern mit Kontakt-Erlaubnis
          </Label>
        </div>
        {BELT_STAGES.includes(stage) && (
          <div className="flex items-center gap-2">
            <Label htmlFor="max-belt" className="text-sm">
              Gurt-Stand
            </Label>
            <NativeSelect
              id="max-belt"
              value={maxBelt}
              onChange={(e) => setMaxBelt(e.target.value)}
            >
              <option value="">alle</option>
              <option value="4">höchstens 4 Klötzchen</option>
              <option value="3">höchstens 3 Klötzchen</option>
              <option value="2">höchstens 2 Klötzchen</option>
              <option value="1">höchstens 1 Klötzchen</option>
              <option value="0">ohne Gurt</option>
            </NativeSelect>
          </div>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Lade …</p>
      ) : visible.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            Keine Kinder in dieser Auswahl.
            {onlyRunning && " Es werden nur Kinder aus laufenden Kursen gezeigt (Häkchen oben)."}
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table className="w-full text-sm">
            <TableHeader className="bg-muted/50 text-left">
              <TableRow>
                <TableHead className="p-2 h-auto">Kind</TableHead>
                <TableHead className="p-2 h-auto">Eltern / Kontakt</TableHead>
                <TableHead className="p-2 h-auto">Aktueller bzw. letzter Kurs</TableHead>
                <TableHead className="p-2 h-auto">Stand des Kindes</TableHead>
                <TableHead className="p-2 h-auto">Folgekurs</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((c) => (
                <TableRow key={c.key} className="border-t border-border align-top">
                  <TableCell className="p-2">
                    <button
                      type="button"
                      className="text-left font-semibold text-primary underline-offset-2 hover:underline"
                      onClick={() => setSelected(c)}
                    >
                      {c.name}
                    </button>
                    <div className="text-xs text-muted-foreground">
                      {c.age != null ? `${c.age} Jahre` : "Alter unbekannt"}
                    </div>
                    <div className="mt-1">
                      <MemberBadge candidate={c} />
                    </div>
                    {noteFor(c) && (
                      <div
                        className="mt-1 line-clamp-2 max-w-56 text-xs italic text-foreground"
                        title={noteFor(c)!.note}
                      >
                        Notiz: {noteFor(c)!.note}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="p-2">
                    <div>{c.parent || "—"}</div>
                    <div className="text-xs text-muted-foreground">{c.email}</div>
                    <div className="text-xs text-muted-foreground">{c.phone}</div>
                    <div className="text-xs text-muted-foreground">{contactText(c)}</div>
                  </TableCell>
                  <TableCell className="p-2">
                    <div>{c.lastCourse}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatDateBerlin(c.lastStart)} – {formatDateBerlin(c.lastEnd)}
                    </div>
                    <Badge variant={c.phase === "läuft" ? "default" : "secondary"}>{c.phase}</Badge>
                  </TableCell>
                  <TableCell className="p-2">
                    {!BELT_STAGES.includes(STAGE_OF[c.group]) && (
                      <>
                        <div>{LEVEL_LABEL[c.level]}</div>
                        <div className="text-xs text-muted-foreground">{c.levelSource}</div>
                      </>
                    )}
                    <div
                      className={
                        BELT_STAGES.includes(STAGE_OF[c.group])
                          ? ""
                          : "text-xs text-muted-foreground"
                      }
                    >
                      Gurt: {beltLabel(c.belt)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {c.courses.length === 1
                        ? "1 Kurs bei uns"
                        : `${c.courses.length} Kurse bei uns`}
                    </div>
                  </TableCell>
                  <TableCell className="p-2">
                    <FollowupStatusBadge candidate={c} />
                    {c.nextCourse && (
                      <div className="text-xs text-muted-foreground">
                        {c.nextCourse.name}, ab {formatDateBerlin(c.nextCourse.starts_on)}
                      </div>
                    )}
                    {c.offer && (
                      <div className="text-xs text-muted-foreground">
                        {c.offer.course}, Antwort bis {formatDateBerlin(c.offer.expiresAt)}
                      </div>
                    )}
                    {c.onWaitlist && (
                      <div>
                        <Badge variant="outline">auf Warteliste</Badge>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <FollowupChildDialog
        candidate={selected}
        courses={courses}
        note={selected ? noteFor(selected) : null}
        onNoteSaved={(saved) => selected && noteSaved(selected, saved)}
        onClose={() => setSelected(null)}
        onDone={load}
      />

      <p className="text-xs text-muted-foreground">
        Der Stand stammt aus den Prüfungen, die Trainer:innen im Kurs eintragen, sonst aus der
        Angabe der Eltern bei der Anfrage. Ohne beides steht „kein Abzeichen erfasst“. Bei laufenden
        Kursen ist das Ergebnis oft noch offen. Ein Angebot hält den Platz bis zum Ende der Frist;
        danach nimmt das System es automatisch zurück und meldet es im Eingang.
      </p>
    </div>
  );
}

function contactText(c: Candidate): string {
  if (c.contactOk === true) return "Kontakt erlaubt";
  if (c.contactOk === false) return "Kontakt nicht erlaubt";
  return "Kontakt unbekannt (Direktbuchung)";
}
