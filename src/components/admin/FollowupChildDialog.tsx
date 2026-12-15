import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { FamilyTimeline } from "@/components/admin/FamilyTimeline";
import { getFamilyOverview } from "@/lib/family.functions";
import { placeFollowupChild } from "@/lib/followup-booking.functions";
import { formatDateBerlin } from "@/lib/format";
import { beltLabel } from "@/lib/belt";
import {
  LEVEL_LABEL,
  loadInfo,
  MEMBER_LABEL,
  NEXT_PROGRAM,
  type Candidate,
  type CourseLoad,
} from "@/lib/follow-up-candidates";
import { CourseLoadBar } from "@/components/admin/CourseLoadBar";
import { FollowupNoteEditor } from "@/components/admin/FollowupNoteEditor";
import type { FollowupNote } from "@/lib/followup-notes.functions";

export type CourseOption = CourseLoad & {
  id: string;
  name: string;
  starts_on: string;
  ends_on: string | null;
  schedule: string | null;
  /** Kursname plus Name und Kurzname des Kursangebots, zum Abgleich mit `NEXT_PROGRAM` */
  matchText: string;
};

type Pending = { mode: "offer" | "book"; course: CourseOption };

/** Kein freier Platz mehr (bestätigt + reserviert ≥ Kontingent): Anbieten/Buchen nur als Überbuchung. */
const isFull = (c: CourseOption) => loadInfo(c).free === 0;

/**
 * Kind aus „Folgekurse“: Verlauf der Familie einsehen und – nach dem Gespräch mit den Eltern –
 * einen Kursplatz anbieten oder direkt zubuchen.
 */
export function FollowupChildDialog({
  candidate,
  courses,
  note,
  onNoteSaved,
  onClose,
  onDone,
}: {
  candidate: Candidate | null;
  courses: CourseOption[];
  /** Notiz zu diesem Kind (null = keine) */
  note: FollowupNote | null;
  onNoteSaved: (note: FollowupNote | null) => void;
  onClose: () => void;
  /** Nach erfolgreichem Anbieten/Buchen: Liste neu laden */
  onDone: () => void;
}) {
  const [showOthers, setShowOthers] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);

  const overview = useQuery({
    queryKey: ["followup-family", candidate?.email, candidate?.name],
    queryFn: () =>
      getFamilyOverview({
        data: { email: candidate!.email || null, childName: candidate!.name },
      }),
    enabled: !!candidate,
  });

  const place = useMutation({
    mutationFn: (v: Pending) =>
      placeFollowupChild({
        data: {
          mode: v.mode,
          courseId: v.course.id,
          childName: candidate!.name,
          childDob: candidate!.dob,
          parentName: candidate!.parent,
          parentEmail: candidate!.email,
          parentPhone: candidate!.phone || null,
          fromCourse: candidate!.lastCourse,
          overbook: isFull(v.course),
        },
      }),
    onSuccess: (res) => {
      const over = res.overbooked ? " Der Kurs ist jetzt überbucht." : "";
      toast.success(
        res.mode === "offer"
          ? `Platzangebot für „${res.courseName}“ verschickt.${over}`
          : `Verbindlich gebucht: ${res.courseName}. Zahlung bis ${formatDateBerlin(res.paymentDueDate)}${
              res.immediatePayment ? " (Sofortüberweisung)" : ""
            }. ${res.addressFrom ? "Rechnungsadresse aus den vorhandenen Daten übernommen." : "Achtung: keine Rechnungsadresse hinterlegt."}${over}`,
      );
      setPending(null);
      onDone();
      onClose();
    },
    onError: (e: Error) => {
      setPending(null);
      toast.error(e.message || "Aktion fehlgeschlagen");
    },
  });

  if (!candidate) return null;
  const fit = NEXT_PROGRAM[candidate.group];
  const fits = courses.filter((c) => fit.test(c.matchText));
  const others = courses.filter((c) => !fit.test(c.matchText));

  const courseRow = (c: CourseOption) => {
    const full = isFull(c);
    const canAct = !!candidate.email && !place.isPending;
    return (
      <li
        key={c.id}
        className="grid grid-cols-[minmax(0,1fr)_12rem_auto] items-center gap-3 border-t border-border py-2"
      >
        <div>
          <Link
            to="/admin/kurs/$courseId"
            params={{ courseId: c.id }}
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            {c.name}
          </Link>
          <div className="text-xs text-muted-foreground">
            ab {formatDateBerlin(c.starts_on)}
            {c.schedule ? ` · ${c.schedule}` : ""}
          </div>
        </div>
        <CourseLoadBar load={c} />
        <div className="flex flex-col items-end gap-1">
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={!canAct}
              onClick={() => setPending({ mode: "offer", course: c })}
            >
              {full ? "Anbieten, überbuchen" : "Platz anbieten"}
            </Button>
            <Button
              size="sm"
              variant={full ? "destructive" : "default"}
              disabled={!canAct}
              onClick={() => setPending({ mode: "book", course: c })}
            >
              {full ? "Zubuchen, überbuchen" : "Direkt zubuchen"}
            </Button>
          </div>
          {full && (
            <span className="text-xs text-muted-foreground">Kurs ist voll, nur mit Rückfrage.</span>
          )}
        </div>
      </li>
    );
  };

  return (
    <>
      <Dialog open onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {candidate.name}
              {candidate.age != null && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  {candidate.age} Jahre
                </span>
              )}
            </DialogTitle>
            <DialogDescription>
              {candidate.parent || "Eltern unbekannt"} · {candidate.email || "keine E-Mail"}
              {candidate.phone ? ` · ${candidate.phone}` : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{LEVEL_LABEL[candidate.level]}</Badge>
              <Badge variant="outline">Gurt: {beltLabel(candidate.belt)}</Badge>
              <MemberBadge candidate={candidate} />
              {candidate.contactOk === true && <Badge>Kontakt erlaubt</Badge>}
              {candidate.contactOk === false && (
                <Badge variant="destructive">Kontakt nicht erlaubt</Badge>
              )}
              {candidate.contactOk == null && <Badge variant="outline">Kontakt unbekannt</Badge>}
              {candidate.onWaitlist && <Badge variant="outline">auf Warteliste</Badge>}
              <FollowupStatusBadge candidate={candidate} />
              {overview.data?.blocked && <Badge variant="destructive">Auf der Sperrliste</Badge>}
            </div>

            <FollowupNoteEditor
              key={candidate.key}
              candidate={candidate}
              note={note}
              onSaved={onNoteSaved}
            />

            <section className="space-y-1">
              <h3 className="font-semibold">Kurse bei uns</h3>
              <ul className="list-disc pl-5">
                {candidate.history.map((h) => (
                  <li key={h.id}>
                    {h.course} ({formatDateBerlin(h.starts_on)} – {formatDateBerlin(h.ends_on)})
                    {h.belt != null && ` · Gurt: ${beltLabel(h.belt)}`}
                  </li>
                ))}
              </ul>
            </section>

            <section className="space-y-2 rounded-lg border border-border p-3">
              <h3 className="font-semibold">Kursplatz für den Folgekurs</h3>
              <p className="text-muted-foreground">
                Erst mit den Eltern sprechen. „Platz anbieten“ schickt ihnen die übliche E-Mail mit
                Zusage-Link und hält den Platz bis zum Ende der Frist frei (gelb im Balken). „Direkt
                zubuchen“ bucht verbindlich und verschickt sofort die Buchungsbestätigung mit
                Zahlungsfrist. Die Rechnungsadresse wird aus der früheren Buchung (sonst der
                Mitgliedschaft) übernommen.
              </p>
              <FollowupStatusText candidate={candidate} />
              {!candidate.email && (
                <p className="text-destructive">
                  Ohne E-Mail-Adresse der Eltern ist weder Angebot noch Buchung möglich.
                </p>
              )}
              <div>
                <h4 className="text-xs font-semibold uppercase text-muted-foreground">
                  Passend zum Stand des Kindes
                </h4>
                {fits.length ? (
                  <ul>{fits.map(courseRow)}</ul>
                ) : (
                  <p className="py-2 text-muted-foreground">Keine passenden kommenden Kurse.</p>
                )}
              </div>
              {others.length > 0 && (
                <div>
                  <Button
                    variant="link"
                    className="h-auto p-0"
                    onClick={() => setShowOthers((v) => !v)}
                  >
                    {showOthers
                      ? "Weitere kommende Kurse ausblenden"
                      : `Weitere kommende Kurse anzeigen (${others.length})`}
                  </Button>
                  {showOthers && <ul>{others.map(courseRow)}</ul>}
                </div>
              )}
            </section>

            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Verlauf der Familie</h3>
                {candidate.email && (
                  <Link
                    to="/admin/familie"
                    search={{ email: candidate.email }}
                    className="text-xs text-primary underline"
                  >
                    Familie, Verlauf (eigene Seite)
                  </Link>
                )}
              </div>
              {overview.isLoading ? (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Verlauf wird geladen …
                </p>
              ) : overview.error ? (
                <p className="text-destructive">Verlauf konnte nicht geladen werden.</p>
              ) : (
                <FamilyTimeline events={overview.data?.events ?? []} />
              )}
            </section>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!pending}
        onOpenChange={(o) => !o && !place.isPending && setPending(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pending && isFull(pending.course)
                ? "Kurs ist voll. Trotzdem überbuchen?"
                : pending?.mode === "offer"
                  ? "Platz anbieten?"
                  : "Verbindlich zubuchen?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pending &&
                (pending.mode === "offer"
                  ? `${candidate.name} bekommt einen Platz in „${pending.course.name}“ (ab ${formatDateBerlin(pending.course.starts_on)}) angeboten. Die Eltern (${candidate.email}) erhalten eine E-Mail mit Zusage-Link. Der Platz ist bis zum Ende der Frist reserviert.`
                  : `${candidate.name} wird sofort verbindlich in „${pending.course.name}“ (ab ${formatDateBerlin(pending.course.starts_on)}) gebucht. Die Eltern (${candidate.email}) erhalten die Buchungsbestätigung mit Zahlungsfrist.`)}
            </AlertDialogDescription>
            {pending && isFull(pending.course) && (
              <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                {pending.course.booked} gebucht und {pending.course.reserved} reserviert bei{" "}
                {pending.course.capacity} Plätzen. Danach ist der Kurs um{" "}
                {loadInfo(pending.course).over + 1} überbucht.
                {pending.mode === "offer"
                  ? " Sagen die Eltern rechtzeitig zu, bekommen sie den Platz sicher. Rückgängig: Angebot in der Warteliste zurückziehen."
                  : " Rückgängig: das Kind in der Kursliste aus dem Kurs nehmen."}
              </p>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={place.isPending}>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              disabled={place.isPending}
              className={
                pending && isFull(pending.course)
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  : undefined
              }
              onClick={(e) => {
                e.preventDefault();
                if (pending) place.mutate(pending);
              }}
            >
              {place.isPending
                ? "Bitte warten …"
                : pending?.mode === "offer"
                  ? isFull(pending.course)
                    ? "Angebot senden, überbuchen"
                    : "Angebot senden"
                  : pending && isFull(pending.course)
                    ? "Jetzt buchen, überbuchen"
                    : "Jetzt buchen"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** Folgekurs-Status als Abzeichen (Liste und Fenster). */
export function FollowupStatusBadge({ candidate }: { candidate: Candidate }) {
  if (candidate.status === "gebucht")
    return <Badge className="bg-primary/15 text-primary hover:bg-primary/15">Gebucht</Badge>;
  if (candidate.status === "angebot")
    return (
      <Badge className="bg-warning/30 text-warning-foreground hover:bg-warning/30">
        Angebot gesendet
      </Badge>
    );
  return <Badge variant="outline">Noch offen</Badge>;
}

/** Mitgliedschaft als Abzeichen (Liste und Fenster), Farben wie in der Teilnehmerliste des Kurses. */
export function MemberBadge({ candidate }: { candidate: Candidate }) {
  const label = MEMBER_LABEL[candidate.member];
  if (candidate.member === "bestätigt")
    return <Badge className="bg-green-600 hover:bg-green-700">{label}</Badge>;
  if (candidate.member === "angegeben") return <Badge variant="outline">{label}</Badge>;
  if (candidate.member === "nein") return <Badge variant="secondary">{label}</Badge>;
  return <span className="text-xs text-muted-foreground">{label}</span>;
}

/** Ein Satz zum Folgekurs-Status, z. B. „Angebot läuft: …, Antwort bis 22.12.2026“. */
export function FollowupStatusText({ candidate }: { candidate: Candidate }) {
  if (candidate.nextCourse)
    return (
      <p>
        Schon gebucht: {candidate.nextCourse.name} ab{" "}
        {formatDateBerlin(candidate.nextCourse.starts_on)}
      </p>
    );
  if (candidate.offer)
    return (
      <p>
        Angebot läuft: {candidate.offer.course}, Antwort bis{" "}
        {formatDateBerlin(candidate.offer.expiresAt)}
      </p>
    );
  return null;
}
