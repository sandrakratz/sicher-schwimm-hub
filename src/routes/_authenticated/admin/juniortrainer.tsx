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
  JUNIOR_TRAINER_MIN_AGE,
  listJuniorAttendance,
  listJuniorTrainers,
  promoteJuniorTrainer,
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
type Promote = { junior: JuniorTrainer; email: string; bronze: boolean };

function Page() {
  const qc = useQueryClient();
  const list = useServerFn(listJuniorTrainers);
  const save = useServerFn(saveJuniorTrainer);
  const setEnded = useServerFn(setJuniorTrainerEnded);
  const remove = useServerFn(deleteJuniorTrainer);
  const promote = useServerFn(promoteJuniorTrainer);
  const { data, isLoading, error } = useQuery({ queryKey: KEY, queryFn: () => list() });
  const [form, setForm] = useState<Form | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [promoting, setPromoting] = useState<Promote | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const toggle = (id: string) => setOpenId((o) => (o === id ? null : id));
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
      setPromoting(null);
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
            Erwachsene:r zählen. Ab {JUNIOR_TRAINER_MIN_AGE} Jahren mit
            Bronze-Rettungsschwimmabzeichen werden sie als Trainer:in bezahlt: dann unter „Weitere“
            „Als Trainer:in übernehmen“.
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
              <Row key={j.id} j={j} today={today} open={openId === j.id} onToggle={toggle}>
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
                      label: "Als Trainer:in übernehmen",
                      hint: canPromote(j, today)
                        ? "Bekommt im eigenen Konto die Rolle Trainer/in und erscheint in der Abrechnung."
                        : `Erst ab ${JUNIOR_TRAINER_MIN_AGE} Jahren möglich.`,
                      disabled: !canPromote(j, today),
                      onSelect: () => setPromoting({ junior: j, email: "", bronze: false }),
                    },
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
                <Row key={j.id} j={j} today={today} open={openId === j.id} onToggle={toggle}>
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

      {promoting && (
        <Dialog open onOpenChange={(o) => !o && !busy && setPromoting(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                {promoting.junior.first_name} {promoting.junior.last_name} als Trainer:in übernehmen
              </DialogTitle>
            </DialogHeader>
            <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
              <span className="font-semibold">Das passiert: </span>
              Das Konto mit dieser E-Mail-Adresse bekommt die Rolle „Trainer/in“.{" "}
              {promoting.junior.first_name} erscheint dann bei den Trainer:innen (Dienstplan,
              Qualifikationen, Übungsleitergelder) und hakt sich künftig selbst ab; bezahlt werden
              nur Termine ab jetzt. Bronze wird als Rettungsschwimmer-Nachweis eingetragen. Die
              Mithilfe als Juniortrainer endet, die bisherigen {promoting.junior.attendance_count}{" "}
              Anwesenheiten bleiben in der Statistik. Es geht keine Mail raus. Rückgängig: Rolle
              unter Verein → Benutzer entziehen und hier „Wieder aufnehmen“.
            </div>
            <div className="space-y-1">
              <Label htmlFor="jt-email">E-Mail-Adresse des Kontos</Label>
              <Input
                id="jt-email"
                type="email"
                value={promoting.email}
                onChange={(e) => setPromoting({ ...promoting, email: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                {promoting.junior.first_name} muss sich vorher selbst auf der Webseite registriert
                haben.
              </p>
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={promoting.bronze}
                onChange={(e) => setPromoting({ ...promoting, bronze: e.target.checked })}
              />
              <span>
                Das Deutsche Rettungsschwimmabzeichen Bronze liegt vor (Nachweis gesehen).
              </span>
            </label>
            <DialogFooter>
              <Button variant="ghost" disabled={busy} onClick={() => setPromoting(null)}>
                Abbrechen
              </Button>
              <Button
                disabled={busy || !promoting.email.trim() || !promoting.bronze}
                title={
                  !promoting.email.trim() || !promoting.bronze
                    ? "E-Mail-Adresse und Bestätigung des Bronze-Abzeichens fehlen noch."
                    : undefined
                }
                onClick={() =>
                  void run(
                    () =>
                      promote({
                        data: {
                          id: promoting.junior.id,
                          email: promoting.email.trim(),
                          bronzeConfirmed: true,
                        },
                      }),
                    `${promoting.junior.first_name} ist jetzt Trainer:in, keine Mail verschickt. Stundensatz unter Übungsleitergelder anlegen.`,
                  )
                }
              >
                Als Trainer:in übernehmen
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

const canPromote = (j: JuniorTrainer, today: string) =>
  (ageOn(j.date_of_birth, today) ?? 0) >= JUNIOR_TRAINER_MIN_AGE;

function Row({
  j,
  today,
  open,
  onToggle,
  children,
}: {
  j: JuniorTrainer;
  today: string;
  open: boolean;
  onToggle: (id: string) => void;
  children: ReactNode;
}) {
  const age = ageOn(j.date_of_birth, today);
  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-semibold">
            {j.first_name} {j.last_name}{" "}
            <Badge variant="secondary">
              {age != null && age >= 18 ? "zählt als Erwachsene:r" : "zählt als Kind"}
            </Badge>{" "}
            {!j.ended_at && canPromote(j, today) && (
              <Badge
                variant="outline"
                title="Mit Bronze-Rettungsschwimmabzeichen als Trainer:in bezahlen"
              >
                ab {JUNIOR_TRAINER_MIN_AGE}: kann Trainer:in werden
              </Badge>
            )}
          </div>
          <div className="text-sm text-muted-foreground">
            geb. {formatDateBerlin(j.date_of_birth)} · {j.attendance_count}× anwesend
            {j.ended_at
              ? ` · beendet am ${formatDateBerlin(j.ended_at)}${j.end_reason ? ` (${j.end_reason})` : ""}`
              : ""}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={j.attendance_count === 0}
            title={
              j.attendance_count === 0 ? "Noch an keinem Termin als anwesend abgehakt." : undefined
            }
            onClick={() => onToggle(j.id)}
          >
            {open ? "Termine ausblenden" : `Termine (${j.attendance_count})`}
          </Button>
          {children}
        </div>
      </div>
      {open && <AttendanceList id={j.id} />}
    </li>
  );
}

/** Termine, an denen die Person als anwesend abgehakt wurde, nach Jahr gruppiert. */
function AttendanceList({ id }: { id: string }) {
  const list = useServerFn(listJuniorAttendance);
  const { data, isLoading, error } = useQuery({
    queryKey: [...KEY, "attendance", id],
    queryFn: () => list({ data: { id } }),
  });
  if (error)
    return (
      <p className="mt-2 text-sm text-destructive">
        {error instanceof Error ? error.message : "Termine konnten nicht geladen werden."}
      </p>
    );
  if (isLoading || !data) return <p className="mt-2 text-sm text-muted-foreground">Lädt …</p>;
  const years = new Map<string, typeof data>();
  for (const e of data) {
    const y = e.date.slice(0, 4);
    years.set(y, [...(years.get(y) ?? []), e]);
  }
  return (
    <div className="mt-3 space-y-3 rounded-md bg-muted/40 p-3">
      {[...years].map(([year, entries]) => {
        const courses = entries.filter((e) => e.kind === "kurs").length;
        return (
          <div key={year}>
            <div className="text-sm font-semibold">
              {year}: {entries.length} {entries.length === 1 ? "Termin" : "Termine"} ({courses}{" "}
              Kurs, {entries.length - courses} Mitgliederschwimmen)
            </div>
            <table className="mt-1 w-full text-sm">
              <tbody>
                {entries.map((e, i) => (
                  <tr key={i} className="border-t border-border/50">
                    <td className="w-28 py-1 pr-3">{formatDateBerlin(e.date)}</td>
                    <td className="w-28 py-1 pr-3 text-muted-foreground">
                      {e.start ? `${e.start}${e.end ? `–${e.end}` : ""}` : ""}
                    </td>
                    <td className="py-1">{e.label}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
