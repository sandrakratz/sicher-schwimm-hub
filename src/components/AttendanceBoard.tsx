import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, ChevronDown, Pencil } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { updateParticipantHint } from "@/lib/trainer-courses.functions";
import { combineChildHint } from "@/lib/child-hint";
import { cn } from "@/lib/utils";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import {
  listCourseAttendance,
  setAttendance,
  type AttendanceRecord,
  type AttendanceSession,
  type AttendanceStatus,
} from "@/lib/attendance.functions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateBerlin, formatDateTimeBerlin, todayBerlinIso } from "@/lib/format";
import { toast } from "sonner";

export type AttendanceParticipant = {
  id: string;
  name: string;
  no?: number | null;
  hint?: string | null;
  paid?: boolean | null;
};

/** Nur unbezahlte Kinder werden markiert – bezahlt ist der Normalfall. */
function PaidBadge({ paid }: { paid?: boolean | null }) {
  if (paid !== false) return null;
  return (
    <span className="ml-2 inline-flex shrink-0 items-center rounded-full bg-destructive px-2 py-0.5 text-[11px] font-bold text-destructive-foreground">
      nicht bezahlt
    </span>
  );
}

/** Hinweis mit Stift zum Bearbeiten. */
function HintEditor({
  id,
  hint,
  editable,
  onSaved,
  className,
}: {
  id: string;
  hint?: string | null;
  editable: boolean;
  onSaved: (id: string, hint: string | null) => void;
  className?: string;
}) {
  const saveHint = useServerFn(updateParticipantHint);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(hint ?? "");
  const [saving, setSaving] = useState(false);
  if (editing) {
    return (
      <div className={cn("space-y-2", className)}>
        <Textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="z. B. Asthma, Hörgeräte, Angst vor tiefem Wasser …"
        />
        <div className="flex gap-2">
          <Button
            size="sm"
            className="min-h-10"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                const r = await saveHint({ data: { participantId: id, hint: text } });
                onSaved(id, r.hint);
                setEditing(false);
                toast.success("Hinweis gespeichert");
              } catch (e) {
                toast.error((e as Error)?.message || "Speichern fehlgeschlagen");
              } finally {
                setSaving(false);
              }
            }}
          >
            Speichern
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="min-h-10"
            onClick={() => {
              setText(hint ?? "");
              setEditing(false);
            }}
          >
            Abbrechen
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className={cn("flex items-start gap-1", className)}>
      <div className="min-w-0 flex-1">
        <ChildHint hint={hint} />
      </div>
      {editable && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-8 shrink-0 px-2 text-xs text-muted-foreground"
          onClick={() => {
            setText(hint ?? "");
            setEditing(true);
          }}
          aria-label="Hinweis bearbeiten"
        >
          <Pencil className="h-3.5 w-3.5" />
          {hint?.trim() ? "" : <span className="ml-1">Hinweis</span>}
        </Button>
      )}
    </div>
  );
}

/** Wichtiger Dauer-Hinweis zum Kind (Gesundheit, Angst …) – immer sichtbar. */
function ChildHint({ hint, className }: { hint?: string | null; className?: string }) {
  if (!hint?.trim()) return null;
  return (
    <div
      className={cn(
        "flex items-start gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900",
        className,
      )}
    >
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span className="whitespace-pre-wrap">{hint}</span>
    </div>
  );
}

/** Kleine Gurt-Nummer (1–10) vor dem Namen. */
function BeltNo({ no }: { no?: number | null }) {
  if (!no) return null;
  return (
    <span className="mr-2 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded border px-1 text-[11px] font-semibold text-muted-foreground">
      {no}
    </span>
  );
}

const STATUS_OPTIONS: { value: AttendanceStatus; label: string; className: string }[] = [
  { value: "present", label: "Anwesend", className: "bg-green-600 text-white border-transparent" },
  {
    value: "excused",
    label: "Entschuldigt",
    className: "bg-amber-100 text-amber-900 border-transparent",
  },
  { value: "absent", label: "Gefehlt", className: "bg-red-100 text-red-900 border-transparent" },
];

function sessionLabel(s: AttendanceSession): string {
  const time = s.start_time ? ` · ${s.start_time.slice(0, 5)} Uhr` : "";
  return `${s.session_index}. Termin – ${formatDateBerlin(s.session_date)}${time}`;
}

export function AttendanceBoard({
  courseId,
  participants,
  readOnly = false,
  renderDetails,
  editableHints = false,
  onHintSaved,
}: {
  courseId: string;
  participants?: AttendanceParticipant[];
  readOnly?: boolean;
  /** Details zum Kind, die beim Klick auf den Namen aufklappen. */
  renderDetails?: (participantId: string) => ReactNode;
  /** Hinweis zum Kind per Stift bearbeitbar. */
  editableHints?: boolean;
  onHintSaved?: (participantId: string, hint: string | null) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const toggleOpen = (id: string) => setOpenId((v) => (v === id ? null : id));
  const load = useServerFn(listCourseAttendance);
  const save = useServerFn(setAttendance);
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [people, setPeople] = useState<AttendanceParticipant[]>(participants || []);
  const [sessionId, setSessionId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const applyHint = (id: string, hint: string | null) => {
    setPeople((ps) => ps.map((p) => (p.id === id ? { ...p, hint } : p)));
    onHintSaved?.(id, hint);
  };
  const hintEl = (p: AttendanceParticipant, className?: string) => (
    <HintEditor
      key={`${p.id}-${p.hint ?? ""}`}
      id={p.id}
      hint={p.hint}
      editable={editableHints && !readOnly}
      onSaved={applyHint}
      className={className}
    />
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await load({ data: { courseId } });
        if (cancelled) return;
        setSessions(res.sessions);
        setRecords(res.records);
        const today = todayBerlinIso();
        const next =
          res.sessions.find((s) => s.session_date >= today) ||
          res.sessions[res.sessions.length - 1];
        setSessionId(next?.id || "");
      } catch (e: unknown) {
        if (!cancelled)
          toast.error((e as Error)?.message || "Anwesenheit konnte nicht geladen werden");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  useEffect(() => {
    if (participants && participants.length > 0) {
      setPeople(participants);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("course_participants")
        .select("id,participant_name,status,notes,paid,request_id,request_health_hidden")
        .eq("course_id", courseId)
        .neq("status", "cancelled");
      const rows =
        (data as {
          id: string;
          participant_name: string | null;
          notes: string | null;
          paid: boolean;
          request_id: string | null;
          request_health_hidden: boolean;
        }[]) || [];
      // Gesundheitsangaben aus der Anmeldung dazunehmen (siehe combineChildHint)
      const requestIds = rows.map((p) => p.request_id).filter(Boolean) as string[];
      const healthByRequest = new Map<string, string | null>();
      if (requestIds.length > 0) {
        const { data: reqs } = await supabase
          .from("course_requests")
          .select("id,health_info")
          .in("id", requestIds);
        (reqs || []).forEach((r) => healthByRequest.set(r.id, r.health_info));
      }
      if (cancelled) return;
      setPeople(
        rows
          .map((p) => ({
            id: p.id,
            name: p.participant_name || "—",
            hint: combineChildHint(
              p.notes,
              p.request_id && !p.request_health_hidden ? healthByRequest.get(p.request_id) : null,
            ),
            paid: p.paid,
          }))
          .sort((a, b) => a.name.localeCompare(b.name, "de"))
          .map((p, i) => ({ ...p, no: i + 1 })),
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [courseId, participants]);

  const byParticipant = useMemo(() => {
    const m = new Map<string, AttendanceRecord>();
    records.filter((r) => r.session_id === sessionId).forEach((r) => m.set(r.participant_id, r));
    return m;
  }, [records, sessionId]);

  async function update(
    participantId: string,
    status: AttendanceStatus | null,
    note?: string | null,
  ) {
    if (!sessionId || readOnly) return;
    setBusy(participantId);
    const prev = records;
    try {
      await save({ data: { sessionId, participantId, status, note: note ?? null } });
      setRecords((rs) => {
        const rest = rs.filter(
          (r) => !(r.session_id === sessionId && r.participant_id === participantId),
        );
        if (status === null) return rest;
        return [
          ...rest,
          {
            session_id: sessionId,
            participant_id: participantId,
            status,
            note: note?.trim() ? note.trim() : null,
            updated_at: new Date().toISOString(),
            recorded_by_name: null,
          },
        ];
      });
    } catch (e: unknown) {
      setRecords(prev);
      toast.error((e as Error)?.message || "Speichern fehlgeschlagen");
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <p className="text-sm text-muted-foreground">Anwesenheit wird geladen…</p>;

  if (sessions.length === 0) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          Für diesen Kurs sind noch keine Termine angelegt. Sobald Termine eingetragen sind, kann
          hier die Anwesenheit erfasst werden.
        </p>
        {people.length === 0 && (
          <p className="text-sm text-muted-foreground">Keine Teilnehmenden.</p>
        )}
        {people.map((p) => (
          <div key={p.id} className="rounded-lg border p-3">
            {renderDetails ? (
              <button
                type="button"
                onClick={() => toggleOpen(p.id)}
                aria-expanded={openId === p.id}
                className="flex min-h-11 w-full items-center text-left text-sm font-semibold"
              >
                <BeltNo no={p.no} />
                <span
                  className={cn(
                    "truncate",
                    p.paid === false && "rounded bg-destructive/10 px-1 text-destructive",
                  )}
                >
                  {p.name}
                </span>
                <PaidBadge paid={p.paid} />
                <ChevronDown
                  className={cn(
                    "ml-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                    openId === p.id && "rotate-180",
                  )}
                />
              </button>
            ) : (
              <span className="flex items-center text-sm font-semibold">
                <BeltNo no={p.no} />
                <span
                  className={cn(
                    p.paid === false && "rounded bg-destructive/10 px-1 text-destructive",
                  )}
                >
                  {p.name}
                </span>
                <PaidBadge paid={p.paid} />
              </span>
            )}
            {hintEl(p, "mt-2")}
            {renderDetails && openId === p.id && (
              <div className="mt-3 border-t pt-3">{renderDetails(p.id)}</div>
            )}
          </div>
        ))}
      </div>
    );
  }

  const counts = STATUS_OPTIONS.map((o) => ({
    ...o,
    count: Array.from(byParticipant.values()).filter((r) => r.status === o.value).length,
  }));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={sessionId} onValueChange={setSessionId}>
          <SelectTrigger className="h-11 w-full sm:w-[16rem]">
            <SelectValue placeholder="Termin wählen" />
          </SelectTrigger>
          <SelectContent>
            {sessions.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {sessionLabel(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {counts.map((c) => (
          <Badge key={c.value} className={c.className}>
            {c.label}: {c.count}
          </Badge>
        ))}
        <span className="text-xs text-muted-foreground">
          Offen: {Math.max(people.length - byParticipant.size, 0)}
        </span>
      </div>

      {/* Mobile: große Tipp-Flächen pro Kind */}
      <div className="space-y-2 md:hidden">
        {people.length === 0 && (
          <p className="text-sm text-muted-foreground">Keine Teilnehmenden.</p>
        )}
        {people.map((p) => {
          const rec = byParticipant.get(p.id);
          return (
            <div key={p.id} className="rounded-lg border p-3">
              <div className="flex items-center justify-between gap-2">
                {renderDetails ? (
                  <button
                    type="button"
                    onClick={() => toggleOpen(p.id)}
                    aria-expanded={openId === p.id}
                    className="flex min-h-11 min-w-0 flex-1 items-center text-left text-sm font-semibold"
                  >
                    <BeltNo no={p.no} />
                    <span
                      className={cn(
                        "truncate",
                        p.paid === false && "rounded bg-destructive/10 px-1 text-destructive",
                      )}
                    >
                      {p.name}
                    </span>
                    <PaidBadge paid={p.paid} />
                    <ChevronDown
                      className={cn(
                        "ml-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                        openId === p.id && "rotate-180",
                      )}
                    />
                  </button>
                ) : (
                  <span className="flex min-w-0 items-center truncate text-sm font-semibold">
                    <BeltNo no={p.no} />
                    <span
                      className={cn(
                        "truncate",
                        p.paid === false && "rounded bg-destructive/10 px-1 text-destructive",
                      )}
                    >
                      {p.name}
                    </span>
                    <PaidBadge paid={p.paid} />
                  </span>
                )}

                {rec && (
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {formatDateTimeBerlin(rec.updated_at)}
                  </span>
                )}
              </div>
              {hintEl(p, "mt-2")}
              <div className="mt-2 grid grid-cols-3 gap-2">
                {STATUS_OPTIONS.map((o) => (
                  <Button
                    key={o.value}
                    type="button"
                    variant={rec?.status === o.value ? "default" : "outline"}
                    disabled={readOnly || busy === p.id}
                    className="min-h-11 px-1 text-xs"
                    onClick={() => update(p.id, rec?.status === o.value ? null : o.value, null)}
                  >
                    {o.label}
                  </Button>
                ))}
              </div>
              {renderDetails && openId === p.id && (
                <div className="mt-3 border-t pt-3">{renderDetails(p.id)}</div>
              )}
            </div>
          );
        })}
      </div>

      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Kind</TableHead>
              <TableHead>Anwesenheit</TableHead>
              <TableHead>Wichtiger Hinweis</TableHead>
              <TableHead>Zuletzt gespeichert</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-muted-foreground">
                  Keine Teilnehmenden.
                </TableCell>
              </TableRow>
            )}
            {people.map((p) => {
              const rec = byParticipant.get(p.id);
              return (
                <Fragment key={p.id}>
                  <TableRow>
                    <TableCell className="font-medium">
                      {renderDetails ? (
                        <button
                          type="button"
                          onClick={() => toggleOpen(p.id)}
                          aria-expanded={openId === p.id}
                          className="flex items-center text-left hover:underline"
                        >
                          <BeltNo no={p.no} />
                          <span
                            className={cn(
                              p.paid === false && "rounded bg-destructive/10 px-1 text-destructive",
                            )}
                          >
                            {p.name}
                          </span>
                          <PaidBadge paid={p.paid} />
                          <ChevronDown
                            className={cn(
                              "ml-1 h-4 w-4 text-muted-foreground transition-transform",
                              openId === p.id && "rotate-180",
                            )}
                          />
                        </button>
                      ) : (
                        <span className="flex items-center">
                          <BeltNo no={p.no} />
                          <span
                            className={cn(
                              p.paid === false && "rounded bg-destructive/10 px-1 text-destructive",
                            )}
                          >
                            {p.name}
                          </span>
                          <PaidBadge paid={p.paid} />
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {STATUS_OPTIONS.map((o) => (
                          <Button
                            key={o.value}
                            type="button"
                            size="sm"
                            variant={rec?.status === o.value ? "default" : "outline"}
                            disabled={readOnly || busy === p.id}
                            onClick={() =>
                              update(p.id, rec?.status === o.value ? null : o.value, null)
                            }
                          >
                            {o.label}
                          </Button>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-xs">
                      {p.hint?.trim() || editableHints ? (
                        hintEl(p)
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {rec ? (
                        <>
                          {formatDateTimeBerlin(rec.updated_at)}
                          {rec.recorded_by_name ? ` · ${rec.recorded_by_name}` : ""}
                        </>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                  </TableRow>
                  {renderDetails && openId === p.id && (
                    <TableRow>
                      <TableCell colSpan={4} className="bg-muted/30">
                        {renderDetails(p.id)}
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export default AttendanceBoard;
