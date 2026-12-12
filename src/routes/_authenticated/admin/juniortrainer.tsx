import { createFileRoute } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MoreMenu } from "@/components/admin/MoreMenu";
import { ConfirmActionDialog } from "@/components/admin/ConfirmActionDialog";
import { formatDateBerlin, todayBerlinIso } from "@/lib/format";
import { ageOn } from "@/lib/reports";
import {
  deleteJuniorTrainer,
  listJuniorTrainers,
  saveJuniorTrainer,
  setJuniorTrainerEnded,
  type JuniorTrainer,
} from "@/lib/team-attendance.functions";

export const Route = createFileRoute("/_authenticated/admin/juniortrainer")({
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
      { title: "Juniortrainer – Verwaltung | Sicher Schwimmen e.V." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

const KEY = ["junior-trainers"] as const;
type Form = { id?: string; first_name: string; last_name: string; date_of_birth: string };
type Confirm = { kind: "end" | "delete"; junior: JuniorTrainer };

function Page() {
  const qc = useQueryClient();
  const list = useServerFn(listJuniorTrainers);
  const save = useServerFn(saveJuniorTrainer);
  const setEnded = useServerFn(setJuniorTrainerEnded);
  const remove = useServerFn(deleteJuniorTrainer);
  const { data, isLoading, error } = useQuery({ queryKey: KEY, queryFn: () => list() });
  const [form, setForm] = useState<Form | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [busy, setBusy] = useState(false);
  const today = todayBerlinIso();
  const refresh = () => qc.invalidateQueries({ queryKey: KEY });

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await fn();
      toast.success(done);
      await refresh();
      setForm(null);
      setConfirm(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Speichern fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  const active = (data ?? []).filter((j) => !j.ended_at);
  const ended = (data ?? []).filter((j) => j.ended_at);

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary-deep">Juniortrainer</h1>
          <p className="text-sm text-muted-foreground">
            Nachwuchs, der in Kursen und beim Mitgliederschwimmen hilft. Kein Konto, keine
            Abrechnung. Die Trainer:innen haken sie beim Termin als anwesend ab; sie zählen in der
            Statistik „Pro Stunde“ mit. Das Geburtsdatum entscheidet, ob sie als Kind oder
            Erwachsene:r zählen.
          </p>
        </div>
        <Button onClick={() => setForm({ first_name: "", last_name: "", date_of_birth: "" })}>
          <Plus className="h-4 w-4" /> Juniortrainer anlegen
        </Button>
      </div>

      {error ? (
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "Liste konnte nicht geladen werden."}
        </p>
      ) : isLoading ? (
        <p className="text-sm text-muted-foreground">Lädt …</p>
      ) : (
        <>
          <Section title={`Aktiv (${active.length})`}>
            {active.length === 0 && (
              <p className="px-4 py-3 text-sm text-muted-foreground">Noch niemand eingetragen.</p>
            )}
            {active.map((j) => (
              <Row key={j.id} j={j} today={today}>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setForm({
                      id: j.id,
                      first_name: j.first_name,
                      last_name: j.last_name,
                      date_of_birth: j.date_of_birth,
                    })
                  }
                >
                  Bearbeiten
                </Button>
                <MoreMenu
                  items={[
                    {
                      label: "Mithilfe beenden",
                      hint: "Erscheint nicht mehr zum Abhaken; bisherige Anwesenheiten bleiben.",
                      onSelect: () => setConfirm({ kind: "end", junior: j }),
                    },
                    {
                      label: "Löschen",
                      hint: "Nur für Fehleinträge: löscht die Person samt ihrer Anwesenheiten.",
                      destructive: true,
                      onSelect: () => setConfirm({ kind: "delete", junior: j }),
                    },
                  ]}
                />
              </Row>
            ))}
          </Section>
          {ended.length > 0 && (
            <Section title={`Beendet (${ended.length})`}>
              {ended.map((j) => (
                <Row key={j.id} j={j} today={today}>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => setEnded({ data: { id: j.id, reason: null } }),
                        `${j.first_name} wieder aufgenommen`,
                      )
                    }
                  >
                    Wieder aufnehmen
                  </Button>
                </Row>
              ))}
            </Section>
          )}
        </>
      )}

      {form && (
        <Dialog open onOpenChange={(o) => !o && setForm(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {form.id ? "Juniortrainer bearbeiten" : "Juniortrainer anlegen"}
              </DialogTitle>
            </DialogHeader>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="jt-first">Vorname</Label>
                <Input
                  id="jt-first"
                  value={form.first_name}
                  onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="jt-last">Nachname</Label>
                <Input
                  id="jt-last"
                  value={form.last_name}
                  onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="jt-dob">Geburtsdatum</Label>
                <Input
                  id="jt-dob"
                  type="date"
                  max={today}
                  value={form.date_of_birth}
                  onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setForm(null)}>
                Abbrechen
              </Button>
              <Button
                disabled={
                  busy || !form.first_name.trim() || !form.last_name.trim() || !form.date_of_birth
                }
                title={
                  !form.first_name.trim() || !form.last_name.trim() || !form.date_of_birth
                    ? "Vorname, Nachname und Geburtsdatum fehlen noch."
                    : undefined
                }
                onClick={() =>
                  void run(
                    () => save({ data: form }),
                    `${form.first_name.trim()} ${form.id ? "gespeichert" : "angelegt"}`,
                  )
                }
              >
                Speichern
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {confirm?.kind === "end" && (
        <ConfirmActionDialog
          title={`Mithilfe von ${confirm.junior.first_name} beenden`}
          consequence={
            <>
              {confirm.junior.first_name} erscheint ab morgen nicht mehr zum Abhaken. Die bisherigen
              Anwesenheiten bleiben in der Statistik. Es geht keine Mail raus. Rückgängig über
              „Wieder aufnehmen“. Die Person wird 2 Jahre nach dem Ende gelöscht.
            </>
          }
          confirmLabel="Mithilfe beenden"
          reason={{ label: "Grund", placeholder: "z. B. Studium, Umzug", required: true }}
          busy={busy}
          onClose={() => setConfirm(null)}
          onConfirm={(reason) =>
            void run(
              () => setEnded({ data: { id: confirm.junior.id, reason } }),
              `Mithilfe von ${confirm.junior.first_name} beendet`,
            )
          }
        />
      )}
      {confirm?.kind === "delete" && (
        <ConfirmActionDialog
          title={`${confirm.junior.first_name} ${confirm.junior.last_name} löschen`}
          consequence={
            <>
              Nur für Fehleinträge. Die Person und alle {confirm.junior.attendance_count}{" "}
              eingetragenen Anwesenheiten werden endgültig gelöscht; die Statistik zählt sie danach
              nicht mehr. Es geht keine Mail raus. Nicht rückgängig zu machen. Hat die Person
              wirklich mitgeholfen, nimm lieber „Mithilfe beenden“.
            </>
          }
          confirmLabel="Endgültig löschen"
          destructive
          busy={busy}
          onClose={() => setConfirm(null)}
          onConfirm={() =>
            void run(
              () => remove({ data: { id: confirm.junior.id } }),
              `${confirm.junior.first_name} gelöscht`,
            )
          }
        />
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="border-0 shadow-soft">
      <CardContent className="p-0">
        <div className="border-b px-4 py-2 text-sm font-semibold">{title}</div>
        <ul className="divide-y">{children}</ul>
      </CardContent>
    </Card>
  );
}

function Row({ j, today, children }: { j: JuniorTrainer; today: string; children: ReactNode }) {
  const age = ageOn(j.date_of_birth, today);
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <div className="font-semibold">
          {j.first_name} {j.last_name}{" "}
          <Badge variant="secondary">
            {age != null && age >= 18 ? "zählt als Erwachsene:r" : "zählt als Kind"}
          </Badge>
        </div>
        <div className="text-sm text-muted-foreground">
          geb. {formatDateBerlin(j.date_of_birth)} · {j.attendance_count}× anwesend
          {j.ended_at
            ? ` · beendet am ${formatDateBerlin(j.ended_at)}${j.end_reason ? ` (${j.end_reason})` : ""}`
            : ""}
        </div>
      </div>
      <div className="flex items-center gap-2">{children}</div>
    </li>
  );
}
