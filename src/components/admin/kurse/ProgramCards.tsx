import { Link } from "@tanstack/react-router";
import { Euro, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { todayBerlinIso } from "@/lib/format";
import { fmtDate } from "@/components/admin/kurse/shared";
import type { Course, CourseCounts, ProgramRow } from "@/components/admin/kurse/shared";

/** Zeitraum ist vorbei (Ende überschritten oder abgeschlossen), aber noch nicht archiviert. Die Webseite zeigt ihn nicht mehr. */
function isOver(t: Course, today: string) {
  return t.status === "completed" || (!!t.ends_on && t.ends_on < today);
}

type TermState = { label: string; className: string; title: string };

/** Belegung und Buchbarkeit eines Zeitraums, so wie die Webseite rechnet (Wartelisten-Angebote zählen als belegt). */
function termStats(t: Course, p: ProgramRow, counts: Record<string, CourseCounts>) {
  const confirmed = counts[t.id]?.confirmed ?? 0;
  const reserved = counts[t.id]?.offered ?? 0;
  const max = t.max_participants;
  const free = max != null ? Math.max(0, max - confirmed - reserved) : null;
  const state: TermState = !p.is_public
    ? {
        label: "intern",
        className: "",
        title: "Das Kursangebot ist intern und nicht auf der Webseite.",
      }
    : !t.is_public
      ? { label: "intern", className: "", title: "Dieser Zeitraum ist nicht auf der Webseite." }
      : !p.bookable
        ? {
            label: "nicht buchbar",
            className: "",
            title:
              "Beim Kursangebot ist „buchbar“ ausgeschaltet. Eltern können nicht direkt buchen.",
          }
        : free === 0
          ? {
              label: "ausgebucht",
              className: "bg-destructive text-destructive-foreground hover:bg-destructive",
              title: "Alle Plätze sind belegt oder reserviert.",
            }
          : {
              label: "buchbar",
              className: "bg-success text-success-foreground hover:bg-success",
              title: "Eltern können diesen Zeitraum auf der Webseite buchen.",
            };
  return { confirmed, reserved, max, free, state };
}

/** Eine Zeile je Zeitraum: Datum, Zeitplan, Buchbarkeit und Belegung mit Balken. */
function TermLine({
  t,
  p,
  counts,
  today,
}: {
  t: Course;
  p: ProgramRow;
  counts: Record<string, CourseCounts>;
  today: string;
}) {
  const s = termStats(t, p, counts);
  const running = !!t.starts_on && t.starts_on <= today;
  const pct = (n: number) => (s.max ? Math.min(100, (n / s.max) * 100) : 0);
  return (
    <Link
      to="/admin/kurs/$courseId"
      params={{ courseId: t.id }}
      onClick={(e) => e.stopPropagation()}
      title="Teilnehmer dieses Zeitraums öffnen"
      className="block rounded-md border bg-background/60 px-3 py-2 text-xs space-y-1.5 hover:border-primary/40 hover:bg-muted/40"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-medium text-foreground">
            {fmtDate(t.starts_on) || "Start offen"} – {fmtDate(t.ends_on) || "Ende offen"}
            {running && <span className="ml-1.5 font-normal text-muted-foreground">· läuft</span>}
          </div>
          <div className="text-muted-foreground truncate">{t.schedule || "Zeitplan offen"}</div>
        </div>
        <Badge
          variant="secondary"
          className={`shrink-0 ${s.state.className}`}
          title={s.state.title}
        >
          {s.state.label}
        </Badge>
      </div>
      {s.max != null && s.max > 0 && (
        <div className="flex h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className="bg-primary" style={{ width: `${pct(s.confirmed)}%` }} />
          <div className="bg-primary/40" style={{ width: `${pct(s.reserved)}%` }} />
        </div>
      )}
      <div className="flex flex-wrap gap-x-3 text-muted-foreground">
        <span>
          <b className="text-foreground">{s.confirmed}</b>
          {s.max != null ? ` / ${s.max}` : ""} belegt
        </span>
        {s.reserved > 0 && (
          <span title="Plätze, die gerade einem Kind von der Warteliste angeboten sind">
            <b className="text-foreground">{s.reserved}</b> reserviert
          </span>
        )}
        {s.free != null ? (
          <span>
            <b className="text-foreground">{s.free}</b> frei
          </span>
        ) : (
          <span>keine Platzgrenze</span>
        )}
      </div>
    </Link>
  );
}

const CARD = "border-0 shadow-soft cursor-pointer transition hover:shadow-lg";

/** Aktuelle (nicht beendete) Zeiträume, der zuerst beginnende vorn. */
function currentTerms(terms: Course[], today: string) {
  return terms
    .filter((t) => !isOver(t, today))
    .sort((a, b) => (a.starts_on ?? "9999").localeCompare(b.starts_on ?? "9999"));
}

const DAY_NAMES = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

/** Wochentag (1 = Montag … 7 = Sonntag) eines ISO-Datums. */
function isoWeekday(iso: string) {
  return new Date(`${iso}T12:00:00Z`).getUTCDay() || 7;
}

/**
 * Übliche Anfangszeit eines Zeitraums: aus den Terminen, sonst aus dem Zeitplan-Text
 * („sonntags 12:00 Uhr“, „Sa 11.30–12.15“, „samstags 11 Uhr“).
 */
function termTime(t: Course, counts: Record<string, CourseCounts>) {
  if (counts[t.id]?.startTime) return counts[t.id]?.startTime;
  const m =
    t.schedule?.match(/\b(\d{1,2})[:.]([0-5]\d)\b(?!\.)/) ?? t.schedule?.match(/\b(\d{1,2})\s*Uhr/);
  if (!m || Number(m[1]) > 23) return undefined;
  return `${m[1].padStart(2, "0")}:${m[2] ?? "00"}`;
}

function ProgramCard({
  p,
  terms,
  time,
  counts,
  waiting,
  onOpen,
  onNewTerm,
}: {
  p: ProgramRow;
  terms: Course[];
  /** Uhrzeit des nächsten Zeitraums, oben auf der Karte */
  time?: string;
  counts: Record<string, CourseCounts>;
  waiting: number;
  onOpen: () => void;
  onNewTerm: () => void;
}) {
  const today = todayBerlinIso();
  const current = currentTerms(terms, today);
  const over = terms.length - current.length;
  return (
    <Card className={CARD} onClick={onOpen}>
      <CardContent className="p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            {time && (
              <div className="text-sm font-semibold tabular-nums text-primary">{time} Uhr</div>
            )}
            <div className="font-display text-lg font-semibold text-primary-deep">{p.name}</div>
            <div className="text-xs text-muted-foreground">{p.location || "Ort offen"}</div>
          </div>
          {!p.is_public ? (
            <Badge variant="secondary" className="text-xs">
              Intern
            </Badge>
          ) : (
            !p.bookable && (
              <Badge
                variant="secondary"
                className="text-xs"
                title="Beim Kursangebot ist „buchbar“ ausgeschaltet. Eltern können nicht direkt buchen."
              >
                Nicht buchbar
              </Badge>
            )
          )}
        </div>
        <div className="text-xs text-muted-foreground space-y-0.5">
          <div>
            {p.age_range || "Alter offen"}
            {p.min_age_years != null ? ` (min. ${p.min_age_years} J.)` : ""}
          </div>
          <div>
            <Euro className="inline h-3 w-3 mr-1" />
            {p.price_non_member ?? "—"} € / {p.price_member ?? "—"} € (Mitgl.)
          </div>
        </div>

        <div className="space-y-2">
          {current.length === 0 ? (
            <p className="text-xs text-muted-foreground">Kein aktueller Zeitraum angelegt.</p>
          ) : (
            current.map((t) => <TermLine key={t.id} t={t} p={p} counts={counts} today={today} />)
          )}
          {over > 0 && (
            <p
              className="text-xs text-muted-foreground"
              title="Diese Zeiträume sind vorbei, aber noch nicht archiviert. Archivieren auf der Seite des Kursangebots."
            >
              {over} {over === 1 ? "beendeter Zeitraum" : "beendete Zeiträume"} noch nicht
              archiviert
            </p>
          )}
        </div>

        {waiting > 0 && (
          <div
            className="text-xs"
            title="Die Warteliste gilt für das ganze Angebot, nicht für einen einzelnen Zeitraum."
          >
            <b>{waiting}</b> {waiting === 1 ? "Familie wartet" : "Familien warten"} auf einen Platz
            in diesem Angebot
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <Button
            size="sm"
            variant="outline"
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
          >
            Öffnen
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              onNewTerm();
            }}
          >
            <Plus className="h-4 w-4" /> Neuer Zeitraum
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/** Übersicht aller Kursangebote als Karten, plus Karte „Ohne Kursangebot“. */
export function ProgramCards({
  programs,
  counts,
  termsOf,
  waitingFor,
  onOpen,
  onNewTerm,
}: {
  programs: ProgramRow[];
  counts: Record<string, CourseCounts>;
  termsOf: (programId: string | null) => Course[];
  waitingFor: (programId: string | null) => number;
  onOpen: (p: ProgramRow | null) => void;
  onNewTerm: (p: ProgramRow) => void;
}) {
  const unassigned = termsOf(null);
  const today = todayBerlinIso();

  // Angebote nach Wochentag und üblicher Uhrzeit ihres nächsten Zeitraums gruppieren: parallele Kurse
  // stehen nebeneinander, aufeinanderfolgende in zeitlicher Reihenfolge. Interne Angebote mit laufendem
  // Zeitraum gehören dazu (sie finden ja im Bad statt), die Karte trägt dann das Zeichen „Intern“.
  type Entry = { p: ProgramRow; terms: Course[]; time?: string };
  const days = new Map<number, Entry[]>();
  const withoutTerm: Entry[] = [];
  for (const p of programs) {
    const terms = termsOf(p.id).filter((t) => !t.archived_at);
    const next = currentTerms(terms, today)[0];
    const entry: Entry = { p, terms, time: next ? termTime(next, counts) : undefined };
    if (!next?.starts_on) withoutTerm.push(entry);
    else {
      const day = isoWeekday(next.starts_on);
      days.set(day, [...(days.get(day) ?? []), entry]);
    }
  }
  // Array.sort ist stabil: bei gleicher Uhrzeit bleibt die Reihenfolge des Kursangebots erhalten
  const sections = [...days]
    .sort((a, b) => a[0] - b[0])
    .map(([day, entries]) => ({
      title: DAY_NAMES[day % 7],
      places: [...new Set(entries.map((e) => e.p.location).filter(Boolean))].join(", "),
      entries: [...entries].sort((a, b) => (a.time ?? "99").localeCompare(b.time ?? "99")),
    }));
  if (withoutTerm.length)
    sections.push({ title: "Ohne aktuellen Zeitraum", places: "", entries: withoutTerm });

  return (
    <div className="space-y-8">
      {programs.length === 0 && unassigned.length === 0 && (
        <Card className="border-0 shadow-soft">
          <CardContent className="py-10 text-center text-muted-foreground text-sm">
            Noch keine Kurse angelegt.
          </CardContent>
        </Card>
      )}

      {sections.map((s) => (
        <section key={s.title} className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-primary-deep">
            {s.title}
            {s.places && (
              <span className="ml-2 text-sm font-normal text-muted-foreground">· {s.places}</span>
            )}
          </h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {s.entries.map(({ p, terms, time }) => (
              <ProgramCard
                key={p.id}
                p={p}
                terms={terms}
                time={time}
                counts={counts}
                waiting={waitingFor(p.id)}
                onOpen={() => onOpen(p)}
                onNewTerm={() => onNewTerm(p)}
              />
            ))}
          </div>
        </section>
      ))}

      {unassigned.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Card className={CARD} onClick={() => onOpen(null)}>
            <CardContent className="p-5 space-y-3">
              <div className="font-display text-lg font-semibold text-primary-deep">
                Ohne Kursangebot
              </div>
              <p className="text-xs text-muted-foreground">
                Zeiträume, die keinem Kurs zugeordnet sind und daher nicht auf der Webseite
                erscheinen.
              </p>
              <Badge variant="outline" className="text-xs">
                {unassigned.length} Zeiträume
              </Badge>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
