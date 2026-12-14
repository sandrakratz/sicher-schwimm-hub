import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  exportExamProtocol,
  type TrainerCourse,
  type TrainerParticipant,
} from "@/lib/trainer-courses.functions";
import { formatDateBerlin, todayBerlinIso } from "@/lib/format";
import { TodayTeam } from "@/components/trainer/TodayTeam";
import { AttendanceBoard } from "@/components/AttendanceBoard";
import { TrainerAttendancePanel } from "@/components/TrainerAttendancePanel";
import { ParticipantCard, ParticipantDetails } from "@/components/trainer/ParticipantCard";
import { buildBeltNumbers } from "@/lib/trainer-belt-no";
import { combineChildHint } from "@/lib/child-hint";
import { type ParticipantResult } from "@/components/trainer/ParticipantResultEditor";
import { CourseBroadcastDialog } from "@/components/admin/CourseBroadcastDialog";
import { TransferParticipantDialog } from "@/components/admin/TransferParticipantDialog";
import { listTransferTargets } from "@/lib/participant-transfer.functions";

/**
 * Ein Kurs im Trainerbereich: Kinder abhaken (Name antippen = Akte mit Eltern-Kontakt, Ergebnis,
 * Gürtel, Umbuchen), Hinweis zum Kind, eigene Anwesenheit mit Juniortrainer:innen, Eilnachricht,
 * Protokoll. Genutzt unter „Kurse“ und auf „Heute“.
 */
export function CourseDayCard({
  course: c,
  onParticipantChange,
  onReload,
  variant = "kurse",
}: {
  course: TrainerCourse;
  /** Änderung an einem Kind lokal übernehmen (ohne Neuladen). */
  onParticipantChange: (participantId: string, patch: Partial<TrainerParticipant>) => void;
  /** Nach dem Umbuchen die Kurse neu laden. */
  onReload: () => Promise<void>;
  /** „heute“: schlank fürs Becken (Eilnachricht oben, Kinder, heute dabei); „kurse“: alles mit Reitern. */
  variant?: "kurse" | "heute";
}) {
  const applyPhone = (id: string, phone: string | null) => onParticipantChange(id, { phone });
  const applyResult = (id: string, result: ParticipantResult) => onParticipantChange(id, result);
  const applyBelt = (id: string, blocks: number | null) =>
    onParticipantChange(id, { belt_blocks: blocks });
  const exportProtocol = useServerFn(exportExamProtocol);
  const [exporting, setExporting] = useState<string | null>(null);
  const [broadcast, setBroadcast] = useState<{ id: string; name: string } | null>(null);
  const [transferPart, setTransferPart] = useState<{
    id: string;
    participant_name: string | null;
    participant_email: string | null;
    course_id: string;
  } | null>(null);
  const [targets, setTargets] = useState<
    Array<{
      id: string;
      name: string;
      starts_on: string | null;
      schedule: string | null;
      location: string | null;
      free: number | null;
    }>
  >([]);
  const loadTargets = useServerFn(listTransferTargets);
  useEffect(() => {
    if (transferPart && targets.length === 0) {
      loadTargets()
        .then(setTargets)
        .catch((e) => toast.error((e as Error)?.message || "Kurse konnten nicht geladen werden"));
    }
  }, [transferPart, targets.length, loadTargets]);

  // Prüfungsprotokoll nach DPO als PDF für die Vereinsakte herunterladen.
  async function downloadProtocol(courseId: string) {
    setExporting(courseId);
    try {
      const res = await exportProtocol({ data: { courseId } });
      const bin = atob(res.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      toast.error((e as Error)?.message || "Export fehlgeschlagen");
    } finally {
      setExporting(null);
    }
  }

  return (
    <>
      <CourseBroadcastDialog course={broadcast} onClose={() => setBroadcast(null)} />
      <TransferParticipantDialog
        participant={transferPart}
        courses={targets.filter((t) => t.id !== transferPart?.course_id)}
        onClose={() => setTransferPart(null)}
        onDone={async () => {
          setTransferPart(null);
          await onReload();
        }}
      />
      {renderCourse(c)}
    </>
  );

  function renderCourse(c: TrainerCourse) {
    const beltNo = buildBeltNumbers(c.participants);
    const kidsBoard = (
      <>
        <p className="mb-2 text-xs text-muted-foreground">
          {c.limited
            ? "Nachbarkurs im selben Bad: Du kannst die Kinder abhaken und die Hinweise sehen. Kontakte und Ergebnisse haben die Trainer:innen des Kurses."
            : "Tipp: Auf den Namen tippen, um Geburtsdatum, Kontakt der Eltern, Ergebnisse und den Prüfungsnachweis zu öffnen."}
        </p>
        <AttendanceBoard
          courseId={c.id}
          participants={c.participants
            .filter((p) => p.status !== "cancelled")
            .map((p) => ({
              id: p.id,
              name: p.name || "—",
              no: beltNo.get(p.id) ?? null,
              hint: combineChildHint(p.notes, p.health_info),
              paid: c.limited ? null : p.paid,
            }))}
          editableHints={!c.limited}
          onHintSaved={(id, hint) => onParticipantChange(id, { notes: hint })}
          renderDetails={
            c.limited
              ? undefined
              : (id) => {
                  const p = c.participants.find((x) => x.id === id);
                  if (!p) return null;
                  return (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mb-2 min-h-11"
                        onClick={() =>
                          setTransferPart({
                            id: p.id,
                            participant_name: p.name,
                            participant_email: p.email,
                            course_id: c.id,
                          })
                        }
                      >
                        Kind umbuchen
                      </Button>
                      <ParticipantDetails
                        p={p}
                        editablePhone
                        onPhoneSaved={applyPhone}
                        editableResult
                        onResultSaved={applyResult}
                        onBeltSaved={applyBelt}
                      />
                    </>
                  );
                }
          }
        />
      </>
    );
    return (
      <Card key={c.id} className="border-0 shadow-soft">
        <CardContent className="space-y-4 p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-primary-deep">{c.name}</h2>
              <p className="text-sm text-muted-foreground">
                {[
                  c.location,
                  c.schedule,
                  c.starts_on ? `ab ${formatDateBerlin(c.starts_on)}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <Badge variant="secondary">{c.participants.length} Teilnehmende</Badge>
          </div>
          {c.limited ? (
            kidsBoard
          ) : variant === "heute" ? (
            <>
              <Button
                variant="destructive"
                className="min-h-11 w-full"
                onClick={() => setBroadcast({ id: c.id, name: c.name })}
              >
                Eilnachricht an alle Eltern
              </Button>
              {kidsBoard}
              <TodayTeam courseId={c.id} today={todayBerlinIso()} />
            </>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => downloadProtocol(c.id)}
                  disabled={exporting === c.id}
                >
                  {exporting === c.id ? "Erstellt…" : "Prüfungsprotokoll (PDF)"}
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link to="/trainer/abzeichen/$courseId" params={{ courseId: c.id }}>
                    Abzeichen vorbereiten
                  </Link>
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setBroadcast({ id: c.id, name: c.name })}
                >
                  Eilnachricht an alle Eltern
                </Button>
              </div>

              <Tabs defaultValue="kinder">
                <TabsList>
                  <TabsTrigger value="kinder">Anwesenheit</TabsTrigger>
                  <TabsTrigger value="zeitnahme">Zeitnahme</TabsTrigger>
                  <TabsTrigger value="trainer">Meine Anwesenheit</TabsTrigger>
                </TabsList>
                <TabsContent value="kinder" className="mt-3">
                  {kidsBoard}
                </TabsContent>
                <TabsContent value="zeitnahme" className="mt-3 space-y-2">
                  <p className="text-sm text-muted-foreground">
                    Die Zeitnahme ist jetzt unter „Abnahme“, zusammen mit den Prüfungsteilen. Die
                    Kinder dieses Kurses sind dort schon eingetragen.
                  </p>
                  <Button asChild className="min-h-11">
                    <Link to="/trainer/abnahme" search={{ kurs: c.id }}>
                      Zur Abnahme mit Zeitnahme
                    </Link>
                  </Button>
                </TabsContent>
                <TabsContent value="trainer" className="mt-3">
                  <p className="mb-2 text-xs text-muted-foreground">
                    Dein eigener Nachweis für die Übungsleiterpauschale.
                  </p>
                  <TrainerAttendancePanel courseId={c.id} />
                </TabsContent>
              </Tabs>
            </>
          )}

          {c.participants.some((p) => p.status === "cancelled") && (
            <details className="border-t pt-2">
              <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-muted-foreground">
                Stornierte Anmeldungen (
                {c.participants.filter((p) => p.status === "cancelled").length})
              </summary>
              {c.participants
                .filter((p) => p.status === "cancelled")
                .map((p) => (
                  <ParticipantCard key={p.id} p={p} no={beltNo.get(p.id) ?? null} />
                ))}
            </details>
          )}
        </CardContent>
      </Card>
    );
  }
}
