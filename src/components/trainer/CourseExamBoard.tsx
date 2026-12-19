import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MultiWatch } from "@/components/trainer/MultiWatch";
import type { ParticipantResult } from "@/components/trainer/ParticipantResultEditor";
import {
  EXAM_LEVELS,
  allCriteriaDone,
  countCriteriaDone,
  findExamLevel,
  guessExamLevel,
  withCriterion,
} from "@/lib/swim-exams";
import {
  exportExamProtocol,
  updateParticipantResult,
  type TrainerCourse,
  type TrainerParticipant,
} from "@/lib/trainer-courses.functions";
import { buildBeltNumbers } from "@/lib/trainer-belt-no";
import { cn } from "@/lib/utils";

const resultOf = (p: TrainerParticipant): ParticipantResult => ({
  goal_reached: p.goal_reached,
  badge: p.badge,
  achievement: p.achievement,
  exam_level: p.exam_level,
  exam_criteria: p.exam_criteria,
  exam_date: p.exam_date,
  exam_pass_no: p.exam_pass_no,
});

/**
 * Abnahme für einen Kurs: die Kinder kommen aus der Teilnehmerliste. Prüfungsteil wählen und alle
 * Kinder antippen, die ihn geschafft haben (Teil für Teil statt Kind für Kind), dazu die Zeitnahme
 * und das Prüfungsprotokoll.
 */
export function CourseExamBoard({
  course,
  onSaved,
}: {
  course: TrainerCourse;
  onSaved: (participantId: string, result: ParticipantResult) => void;
}) {
  const kids = useMemo(
    () => course.participants.filter((p) => p.status !== "cancelled"),
    [course.participants],
  );
  const [levelKey, setLevelKey] = useState(() =>
    guessExamLevel(
      course.name,
      kids.map((k) => k.exam_level),
    ),
  );
  const level = findExamLevel(levelKey)!;
  const [criterionKey, setCriterionKey] = useState(level.criteria[0]!.key);
  const criterion = level.criteria.find((c) => c.key === criterionKey) ?? level.criteria[0]!;
  const [savingId, setSavingId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const save = useServerFn(updateParticipantResult);
  const exportProtocol = useServerFn(exportExamProtocol);
  const beltNo = buildBeltNumbers(course.participants);

  function chooseLevel(key: string) {
    setLevelKey(key);
    setCriterionKey(findExamLevel(key)!.criteria[0]!.key);
  }

  async function toggle(p: TrainerParticipant) {
    if (
      p.exam_level &&
      p.exam_level !== levelKey &&
      countCriteriaDone(p.exam_level, p.exam_criteria) > 0
    ) {
      toast.info(
        `${p.name} hat schon Prüfungsteile für ${findExamLevel(p.exam_level)?.label ?? "eine andere Stufe"}. ${
          course.exam_only
            ? "Ändern kann das die Kursleitung oder der Vorstand."
            : "Ändern bitte unter Kurse › Name antippen."
        }`,
      );
      return;
    }
    const criteria = p.exam_level === levelKey ? p.exam_criteria : {};
    const done = !(criteria?.[criterion.key]?.done === true);
    setSavingId(p.id);
    try {
      const res = await save({
        data: {
          participantId: p.id,
          goalReached: p.goal_reached ?? null,
          badge: p.badge || level.label,
          achievement: p.achievement || "",
          examLevel: levelKey,
          examCriteria: withCriterion(criteria, criterion.key, done),
          examDate: p.exam_date || null,
          examPassNo: p.exam_pass_no || null,
        },
      });
      onSaved(p.id, res);
      toast.success(`${p.name}: ${criterion.label} ${done ? "geschafft" : "zurückgenommen"}`);
    } catch (e: unknown) {
      toast.error((e as Error)?.message || "Speichern fehlgeschlagen");
    } finally {
      setSavingId(null);
    }
  }

  async function downloadProtocol() {
    setExporting(true);
    try {
      const res = await exportProtocol({ data: { courseId: course.id } });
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
      setExporting(false);
    }
  }

  const ofLevel = (p: TrainerParticipant) => (p.exam_level === levelKey ? p.exam_criteria : {});
  const passed = kids.filter((p) => allCriteriaDone(levelKey, ofLevel(p))).length;

  if (kids.length === 0)
    return (
      <p className="text-sm text-muted-foreground">In diesem Kurs sind keine Kinder angemeldet.</p>
    );

  return (
    <div className="space-y-4">
      <div className="max-w-xs">
        <Label className="text-xs">Abzeichen</Label>
        <Select value={levelKey} onValueChange={chooseLevel}>
          <SelectTrigger className="h-11">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {EXAM_LEVELS.map((l) => (
              <SelectItem key={l.key} value={l.key}>
                {l.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="teile">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="teile">Prüfungsteile</TabsTrigger>
          <TabsTrigger value="zeit">Zeitnahme</TabsTrigger>
        </TabsList>

        <TabsContent value="teile" className="mt-3 space-y-3">
          <p className="text-xs text-muted-foreground">
            Prüfungsteil wählen, dann die Kinder antippen, die ihn geschafft haben. Jeder Tipp wird
            sofort gespeichert, mit Datum und deinem Namen.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {level.criteria.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setCriterionKey(c.key)}
                aria-pressed={c.key === criterion.key}
                className={cn(
                  "min-h-12 rounded-lg border-2 px-3 py-2 text-left text-sm font-semibold",
                  c.key === criterion.key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card",
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
          <Card className="border-0 shadow-soft">
            <CardContent className="divide-y p-0">
              {kids.map((p) => {
                const state = ofLevel(p);
                const yes = state?.[criterion.key]?.done === true;
                const n = countCriteriaDone(levelKey, state);
                const all = n === level.criteria.length;
                return (
                  <div
                    key={p.id}
                    className="flex min-h-14 items-center justify-between gap-3 px-4 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium">{p.name || "—"}</div>
                      <div
                        className={cn(
                          "text-xs font-semibold",
                          all ? "text-green-700" : "text-muted-foreground",
                        )}
                      >
                        {all ? "alle Teile geschafft" : `${n} von ${level.criteria.length} Teilen`}
                        {state?.[criterion.key]?.value ? ` · ${state[criterion.key]!.value}` : ""}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggle(p)}
                      disabled={savingId === p.id}
                      aria-pressed={yes}
                      className={cn(
                        "min-h-11 min-w-28 shrink-0 rounded-full px-3 text-sm font-semibold disabled:opacity-60",
                        yes ? "bg-green-100 text-green-800" : "bg-muted text-muted-foreground",
                      )}
                    >
                      {savingId === p.id ? "Speichert…" : yes ? "geschafft" : "noch nicht"}
                    </button>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="zeit" className="mt-3">
          <p className="mb-2 text-xs text-muted-foreground">
            Bis zu 4 Kinder gleichzeitig stoppen und die Bahnen je Lage zählen. Das Ergebnis geht
            direkt in den Prüfungsnachweis.
          </p>
          <MultiWatch
            location={course.location}
            participants={kids.map((p) => ({
              id: p.id,
              name: p.name || "—",
              no: beltNo.get(p.id) ?? null,
              result: resultOf(p),
            }))}
            onSaved={onSaved}
          />
        </TabsContent>
      </Tabs>

      <Card className="border-0 shadow-soft">
        <CardContent className="space-y-3 p-4">
          <p className="text-sm">
            <strong>{passed}</strong> von {kids.length} Kindern haben alle Teile für {level.label}.
          </p>
          <div className="grid gap-2 sm:flex">
            <Button className="min-h-11" onClick={downloadProtocol} disabled={exporting}>
              {exporting ? "Erstellt…" : "Prüfungsprotokoll (PDF)"}
            </Button>
            <Button asChild variant="outline" className="min-h-11">
              <Link to="/trainer/abzeichen/$courseId" params={{ courseId: course.id }}>
                Abzeichen vorbereiten
              </Link>
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {course.exam_only
              ? "Du bist in diesem Kurs nicht eingeteilt. Teilleistungsnachweis, Ergebnis und Anmerkung je Kind trägt die Kursleitung oder der Vorstand ein."
              : "Teilleistungsnachweis, Ergebnis und Anmerkung je Kind: unter Kurse › Name antippen."}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
