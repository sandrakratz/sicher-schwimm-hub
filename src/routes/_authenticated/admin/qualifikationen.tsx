import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateBerlin, todayBerlinIso } from "@/lib/format";
import { FzHistoryCard } from "@/components/admin/FzHistoryCard";
import {
  listQualificationOverview,
  saveQualificationForTrainer,
  setQualificationChecked,
  type QualificationOverviewRow,
} from "@/lib/trainer-extras.functions";
import {
  QUALIFICATION_BOARD_WARN_DAYS,
  QUALIFICATION_KINDS,
  MULTI_KINDS,
  daysUntil,
  expiryFrom,
  kindInfo,
  qualificationLabel,
} from "@/lib/trainer-qualifications";

export const Route = createFileRoute("/_authenticated/admin/qualifikationen")({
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
      { title: "Trainer-Qualifikationen – Verwaltung | Sicher Schwimmen e.V." },
      {
        name: "description",
        content: "Nachweise der Trainer:innen mit Ablaufdatum und Prüfstatus.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

type Status = "missing" | "expired" | "soon" | "ok" | "none";
type EntryForm = {
  row: QualificationOverviewRow;
  kind: string;
  issuedOn: string;
  validUntil: string;
  note: string;
  inspectedOn: string;
};

function Page() {
  const load = useServerFn(listQualificationOverview);
  const setChecked = useServerFn(setQualificationChecked);
  const saveForTrainer = useServerFn(saveQualificationForTrainer);
  const [form, setForm] = useState<EntryForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [rows, setRows] = useState<QualificationOverviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [onlyTodo, setOnlyTodo] = useState(false);
  // Nachweis-Liste nach jedem Abhaken neu laden
  const [historyKey, setHistoryKey] = useState(0);
  const today = todayBerlinIso();

  async function reload() {
    try {
      setRows(await load());
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void reload();
  }, []);

  type Q = QualificationOverviewRow["qualifications"][number];

  function statusOfQ(q: Q): { status: Status; q: Q; days: number | null } {
    const days = daysUntil(q.valid_until, today);
    if (days === null) return { status: "ok", q, days };
    if (days < 0) return { status: "expired", q, days };
    if (days <= QUALIFICATION_BOARD_WARN_DAYS) return { status: "soon", q, days };
    return { status: "ok", q, days };
  }

  /** Alle Einträge dieser Art (bei „Sonstiges“ können es mehrere sein); ohne Eintrag ein Platzhalter. */
  function statusesOf(
    row: QualificationOverviewRow,
    kind: (typeof QUALIFICATION_KINDS)[number],
  ): { status: Status; q?: Q; days: number | null }[] {
    const qs = row.qualifications.filter((x) => x.kind === kind.value);
    if (qs.length === 0) return [{ status: kind.required ? "missing" : "none", days: null }];
    return qs.map(statusOfQ);
  }

  const needsAction = (row: QualificationOverviewRow) =>
    QUALIFICATION_KINDS.some((k) =>
      statusesOf(row, k).some(
        (s) => s.status === "missing" || s.status === "expired" || s.status === "soon",
      ),
    );

  const shown = useMemo(
    () =>
      rows.filter(
        (r) =>
          r.name.toLowerCase().includes(query.trim().toLowerCase()) &&
          (!onlyTodo || needsAction(r)),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, query, onlyTodo],
  );
  const todoCount = rows.filter(needsAction).length;

  async function toggle(trainerId: string, qualificationId: string, checked: boolean) {
    try {
      await setChecked({ data: { trainerId, qualificationId, checked } });
      await reload();
      setHistoryKey((k) => k + 1);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Konnte nicht gespeichert werden");
    }
  }

  async function submit(f: EntryForm) {
    setSaving(true);
    try {
      await saveForTrainer({
        data: {
          trainerId: f.row.trainerId,
          kind: f.kind,
          issuedOn: f.issuedOn,
          validUntil: f.validUntil || null,
          note: f.note.trim() || null,
          inspectedOn: f.kind === "fuehrungszeugnis" ? f.inspectedOn || null : null,
        },
      });
      toast.success(
        `${qualificationLabel(f.kind)} für ${f.row.name} eingetragen und als geprüft markiert. Keine Mail verschickt.`,
      );
      setForm(null);
      await reload();
      setHistoryKey((k) => k + 1);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Konnte nicht gespeichert werden");
    } finally {
      setSaving(false);
    }
  }

  const cell = (row: QualificationOverviewRow, kind: (typeof QUALIFICATION_KINDS)[number]) => (
    <div className="space-y-3">
      {statusesOf(row, kind).map((s, i) => (
        <div key={s.q?.id ?? i}>{entry(row, s)}</div>
      ))}
    </div>
  );

  const entry = (
    row: QualificationOverviewRow,
    { status, q, days }: { status: Status; q?: Q; days: number | null },
  ) => {
    if (status === "none") return <span className="text-xs text-muted-foreground">–</span>;
    if (status === "missing")
      return (
        <Badge variant="outline" className="border-destructive text-destructive">
          fehlt
        </Badge>
      );
    const tone =
      status === "expired"
        ? "border-destructive text-destructive"
        : status === "soon"
          ? "border-amber-500 text-amber-700"
          : "text-success";
    return (
      <div className="space-y-1">
        <Badge variant="outline" className={tone}>
          {status === "expired"
            ? "abgelaufen"
            : status === "soon"
              ? `in ${days} Tagen`
              : q?.valid_until
                ? "gültig"
                : "vorhanden"}
        </Badge>
        <div className="text-xs text-muted-foreground">
          {q?.valid_until
            ? `bis ${formatDateBerlin(q.valid_until)}`
            : q?.issued_on
              ? `seit ${formatDateBerlin(q.issued_on)}`
              : ""}
          {q?.note ? ` · ${q.note}` : ""}
        </div>
        <label className="flex cursor-pointer items-center gap-1.5 text-xs">
          <Checkbox
            checked={!!q?.checked}
            onCheckedChange={(v) => void toggle(row.trainerId, q!.id, !!v)}
          />
          Nachweis geprüft
        </label>
      </div>
    );
  };

  return (
    <div className="max-w-6xl space-y-4">
      <div>
        <h1 className="font-display text-3xl font-bold text-primary-deep">
          Trainer-Qualifikationen
        </h1>
        <p className="text-sm text-muted-foreground">
          Erste Hilfe und erweitertes Führungszeugnis gelten 2 Jahre ab Ausstellung. Trainer tragen
          ihre Nachweise selbst ein und werden 30 Tage vor Ablauf per E-Mail erinnert. Hier
          kontrollierst du, was vorliegt, und hakst die Prüfung ab. Kommt ein Nachweis auf Papier,
          trägst du ihn mit „Nachweis eintragen“ selbst ein. Fehlende oder abgelaufene Nachweise
          sperren die Einteilung nicht.
        </p>
      </div>

      {error ? (
        <Card className="border-0 shadow-soft">
          <CardContent className="py-8 text-center text-muted-foreground">
            Die Übersicht konnte nicht geladen werden. Bitte die Seite neu laden; klappt es dann
            noch nicht, Claude Bescheid geben (technischer Hinweis: Datenbankstand
            „trainer_qualification_proof“ prüfen).
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="w-64 pl-8"
                placeholder="Name suchen …"
                aria-label="Trainer suchen"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox checked={onlyTodo} onCheckedChange={(v) => setOnlyTodo(!!v)} />
              Nur mit Handlungsbedarf
            </label>
            <span className="ml-auto flex items-center gap-1.5 text-sm">
              {todoCount > 0 ? (
                <>
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                  {todoCount} von {rows.length} Trainern mit Handlungsbedarf
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 text-success" />
                  {loading ? "Wird geladen …" : "Alles in Ordnung"}
                </>
              )}
            </span>
          </div>

          <Card className="border-0 shadow-soft">
            <CardContent className="overflow-x-auto p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    {QUALIFICATION_KINDS.map((k) => (
                      <TableHead key={k.value}>{k.label}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.map((r) => (
                    <TableRow key={r.trainerId} className="align-top">
                      <TableCell className="whitespace-nowrap">
                        <div className="font-medium">{r.name}</div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="mt-2"
                          onClick={() =>
                            setForm({
                              row: r,
                              kind: QUALIFICATION_KINDS[0].value,
                              issuedOn: "",
                              validUntil: "",
                              note: "",
                              inspectedOn: today,
                            })
                          }
                        >
                          <Plus className="h-4 w-4" /> Nachweis eintragen
                        </Button>
                      </TableCell>
                      {QUALIFICATION_KINDS.map((k) => (
                        <TableCell key={k.value}>{cell(r, k)}</TableCell>
                      ))}
                    </TableRow>
                  ))}
                  {!loading && shown.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={QUALIFICATION_KINDS.length + 1}
                        className="py-8 text-center text-muted-foreground"
                      >
                        Keine Trainer gefunden.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <p className="text-xs text-muted-foreground">
            „In x Tagen“ erscheint ab {QUALIFICATION_BOARD_WARN_DAYS} Tagen vor Ablauf. Ändert eine
            Trainerin den Nachweis, gilt er wieder als ungeprüft.
          </p>
          <FzHistoryCard key={historyKey} />
        </>
      )}

      {form && (
        <EntryDialog
          form={form}
          today={today}
          saving={saving}
          onChange={setForm}
          onClose={() => setForm(null)}
          onSubmit={() => void submit(form)}
        />
      )}
    </div>
  );
}

function EntryDialog({
  form,
  today,
  saving,
  onChange,
  onClose,
  onSubmit,
}: {
  form: EntryForm;
  today: string;
  saving: boolean;
  onChange: (f: EntryForm) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  const info = kindInfo(form.kind);
  const isFz = form.kind === "fuehrungszeugnis";
  const computed = info?.years && form.issuedOn ? expiryFrom(form.kind, form.issuedOn) : null;
  const replaces =
    !MULTI_KINDS.includes(form.kind) && form.row.qualifications.some((q) => q.kind === form.kind);
  const missing = [
    !form.issuedOn && "Ausstellungsdatum",
    isFz && !form.inspectedOn && "Datum der Einsicht",
    form.kind === "sonstiges" && !form.note.trim() && "Bezeichnung",
  ].filter(Boolean) as string[];
  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Nachweis für {form.row.name} eintragen</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="qe-kind">Nachweis</Label>
            <select
              id="qe-kind"
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={form.kind}
              onChange={(e) => onChange({ ...form, kind: e.target.value })}
            >
              {QUALIFICATION_KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="qe-issued">Ausgestellt am</Label>
              <Input
                id="qe-issued"
                type="date"
                max={today}
                value={form.issuedOn}
                onChange={(e) => onChange({ ...form, issuedOn: e.target.value })}
              />
            </div>
            {isFz && (
              <div className="space-y-1">
                <Label htmlFor="qe-inspected">Einsicht genommen am</Label>
                <Input
                  id="qe-inspected"
                  type="date"
                  max={today}
                  value={form.inspectedOn}
                  onChange={(e) => onChange({ ...form, inspectedOn: e.target.value })}
                />
              </div>
            )}
            {!info?.years && (
              <div className="space-y-1">
                <Label htmlFor="qe-until">Gültig bis (falls befristet)</Label>
                <Input
                  id="qe-until"
                  type="date"
                  value={form.validUntil}
                  onChange={(e) => onChange({ ...form, validUntil: e.target.value })}
                />
              </div>
            )}
          </div>
          {info?.years ? (
            <p className="text-xs text-muted-foreground">
              Gilt {info.years} Jahre
              {computed ? ` – läuft ab am ${formatDateBerlin(computed)}.` : " ab Ausstellung."}
            </p>
          ) : null}
          <div className="space-y-1">
            <Label htmlFor="qe-note">
              {form.kind === "sonstiges" ? "Bezeichnung" : "Notiz (optional)"}
            </Label>
            <Input
              id="qe-note"
              maxLength={120}
              placeholder={
                form.kind === "sonstiges"
                  ? "z. B. Fachkraft für Kleinkindpädagogik"
                  : form.kind === "rettungsschwimmer"
                    ? "z. B. Bronze"
                    : ""
              }
              value={form.note}
              onChange={(e) => onChange({ ...form, note: e.target.value })}
            />
          </div>
          <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
            <span className="font-semibold">Das passiert: </span>
            Der Nachweis erscheint bei {form.row.name} unter „Meine Nachweise“ und gilt sofort als
            geprüft{isFz ? "; die Einsicht kommt mit Datum in den Nachweis Führungszeugnisse" : ""}.
            {replaces ? " Der bisherige Eintrag dieser Art wird ersetzt." : ""} Es geht keine Mail
            raus. Das Zeugnis selbst wird nicht gespeichert, nur die Daten.
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" disabled={saving} onClick={onClose}>
            Abbrechen
          </Button>
          <Button
            disabled={saving || missing.length > 0}
            title={missing.length > 0 ? `Es fehlt noch: ${missing.join(", ")}.` : undefined}
            onClick={onSubmit}
          >
            Eintragen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
