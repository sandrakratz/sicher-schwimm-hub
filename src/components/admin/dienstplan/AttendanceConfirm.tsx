import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  listOpenTrainerAttendance,
  confirmTrainerAttendance,
  correctTrainerAttendance,
  type OpenAttendanceRow,
} from "@/lib/trainer-attendance.functions";
import { formatDateBerlin } from "@/lib/format";
import { DEVIATION_MINUTES } from "@/lib/team-presence";
import { MoreMenu, type MoreMenuItem } from "@/components/admin/MoreMenu";
import { AttendanceCorrectDialog } from "./AttendanceCorrectDialog";

/** Alle noch nicht bestätigten Trainer-Anwesenheiten auf einen Blick – direkt bestätigen. */
export function AttendanceConfirm({ onChanged }: { onChanged?: () => void }) {
  const load = useServerFn(listOpenTrainerAttendance);
  const confirmFn = useServerFn(confirmTrainerAttendance);
  const correctFn = useServerFn(correctTrainerAttendance);
  const [rows, setRows] = useState<OpenAttendanceRow[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  /** Zeile, für die gerade gekürzte Stunden eingegeben werden */
  const [shortFor, setShortFor] = useState<string | null>(null);
  const [shortHours, setShortHours] = useState("");

  const refresh = useCallback(async () => {
    try {
      setRows(await load());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Konnte nicht geladen werden");
      setRows([]);
    }
  }, [load]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  /** Bestätigen; Backup ohne Abrechnung, volle Stunden – außer der Vorstand wählt es anders. */
  async function confirm(
    items: OpenAttendanceRow[],
    key: string,
    opts: { billUnassigned?: boolean; billedHours?: number | null; done?: string } = {},
  ) {
    setBusy(key);
    try {
      for (const r of items) {
        await confirmFn({
          data: {
            sessionId: r.session_id,
            trainerId: r.trainer_id,
            confirm: true,
            billUnassigned: opts.billUnassigned ?? false,
            billedHours: opts.billedHours ?? null,
          },
        });
      }
      toast.success(
        opts.done ?? (items.length === 1 ? "Bestätigt" : `${items.length} Einträge bestätigt`),
      );
      setShortFor(null);
      await refresh();
      onChanged?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Bestätigen fehlgeschlagen");
    } finally {
      setBusy(null);
    }
  }

  /** Eintrag ablehnen (→ „nicht anwesend“) bzw. umgekehrt; gilt sofort als bestätigt. */
  const [correctFor, setCorrectFor] = useState<OpenAttendanceRow | null>(null);
  async function correct(r: OpenAttendanceRow, reason: string) {
    const toPresent = !r.present;
    setBusy(`${r.session_id}:${r.trainer_id}`);
    try {
      await correctFn({
        data: {
          sessionId: r.session_id,
          trainerId: r.trainer_id,
          present: toPresent,
          note: reason,
        },
      });
      toast.success(toPresent ? "Auf „anwesend“ korrigiert" : "Eintrag abgelehnt: nicht anwesend");
      setCorrectFor(null);
      await refresh();
      onChanged?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Korrigieren fehlgeschlagen");
    } finally {
      setBusy(null);
    }
  }

  if (!rows) return <p className="text-sm text-muted-foreground">Wird geladen…</p>;
  if (rows.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        Alles bestätigt – keine offenen Trainer-Einträge.
      </p>
    );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Hier stehen alle Anwesenheiten, die Trainer:innen eingetragen haben und die du noch nicht
          bestätigt hast (Steuernachweis). „Backup“ heißt: da, aber nicht eingeteilt – wird nur auf
          deinen Wunsch abgerechnet. Bei verpassten Minuten entscheidest du, ob volle Stunden
          zählen. „Alle bestätigen“ rechnet kein Backup ab und kürzt nichts.
        </p>
        <Button size="sm" disabled={busy !== null} onClick={() => confirm(rows, "all")}>
          Alle {rows.length} bestätigen
        </Button>
      </div>
      <div className="divide-y rounded-lg border">
        {rows.map((r) => {
          const key = `${r.session_id}:${r.trainer_id}`;
          const backup = r.present && !r.planned;
          const missed = r.present && r.missed_minutes >= DEVIATION_MINUTES;
          const more: MoreMenuItem[] = [
            ...(backup
              ? [
                  {
                    label: "Bestätigen und abrechnen",
                    hint: "Die Backup-Zeit wird wie ein Einsatz abgerechnet.",
                    onSelect: () =>
                      void confirm([r], key, {
                        billUnassigned: true,
                        done: `${r.trainer_name}: Backup bestätigt, wird abgerechnet`,
                      }),
                  },
                ]
              : []),
            ...(missed
              ? [
                  {
                    label: "Gekürzt bestätigen …",
                    hint: "Du gibst ein, wie viele Stunden abgerechnet werden.",
                    onSelect: () => {
                      setShortHours("");
                      setShortFor(key);
                    },
                  },
                ]
              : []),
            {
              label: r.present ? "Ablehnen" : "Doch anwesend",
              hint: r.present
                ? "Eintrag wird auf „nicht anwesend“ gesetzt, mit Grund."
                : "Eintrag wird auf „anwesend“ gesetzt, mit Grund.",
              onSelect: () => setCorrectFor(r),
            },
          ];
          return (
            <div key={key} className="space-y-2 p-3 text-sm">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{r.trainer_name}</div>
                  <div className="text-xs text-muted-foreground">
                    {r.course_name} · {r.session_index}. Termin – {formatDateBerlin(r.session_date)}
                    {r.start_time ? ` · ${r.start_time.slice(0, 5)} Uhr` : ""}
                  </div>
                </div>
                {backup && (
                  <Badge
                    className="border-transparent bg-amber-100 text-amber-900"
                    title="Da, aber für diesen Termin nicht eingeteilt"
                  >
                    Backup
                  </Badge>
                )}
                {missed && (
                  <Badge
                    className="border-transparent bg-amber-100 text-amber-900"
                    title="Später gekommen oder früher gegangen"
                  >
                    {r.missed_minutes} Min. verpasst
                  </Badge>
                )}
                <Badge
                  className={
                    r.present
                      ? "border-transparent bg-green-600 text-white"
                      : "border-transparent bg-red-100 text-red-900"
                  }
                >
                  {r.present ? "anwesend" : "nicht anwesend"}
                </Badge>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy !== null}
                  onClick={() =>
                    confirm([r], key, {
                      done: backup
                        ? `${r.trainer_name}: als Nachweis bestätigt, wird nicht abgerechnet`
                        : missed
                          ? `${r.trainer_name}: mit vollen Stunden bestätigt`
                          : undefined,
                    })
                  }
                >
                  {backup
                    ? "Als Nachweis bestätigen"
                    : missed
                      ? "Volle Stunden bestätigen"
                      : "Bestätigen"}
                </Button>
                <MoreMenu items={more} />
              </div>
              {shortFor === key && (
                <form
                  className="flex flex-wrap items-end gap-2 rounded-md bg-muted/50 p-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const h = Number(shortHours.replace(",", "."));
                    if (!Number.isFinite(h) || h <= 0 || h > 12) {
                      toast.error(
                        "Bitte Stunden über 0 und bis 12 angeben, z. B. 0,5. Gar nicht abrechnen: „Ablehnen“.",
                      );
                      return;
                    }
                    void confirm([r], key, {
                      billedHours: h,
                      done: `${r.trainer_name}: mit ${shortHours} Std. bestätigt`,
                    });
                  }}
                >
                  <label className="space-y-1 text-xs">
                    <span>Abzurechnende Stunden</span>
                    <input
                      inputMode="decimal"
                      autoFocus
                      className="h-9 w-28 rounded-md border bg-background px-2 text-sm"
                      value={shortHours}
                      onChange={(e) => setShortHours(e.target.value)}
                      placeholder="z. B. 0,5"
                    />
                  </label>
                  <Button size="sm" type="submit" disabled={busy !== null || !shortHours.trim()}>
                    Gekürzt bestätigen
                  </Button>
                  <Button size="sm" type="button" variant="ghost" onClick={() => setShortFor(null)}>
                    Abbrechen
                  </Button>
                </form>
              )}
            </div>
          );
        })}
      </div>
      {correctFor && (
        <AttendanceCorrectDialog
          trainerName={correctFor.trainer_name}
          present={!correctFor.present}
          busy={busy !== null}
          onClose={() => setCorrectFor(null)}
          onConfirm={(note) => void correct(correctFor, note)}
        />
      )}
    </div>
  );
}
