import type { Dispatch, SetStateAction } from "react";
import { combineChildHint } from "@/lib/child-hint";
import { Award, Euro, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ParticipantResultEditor } from "@/components/trainer/ParticipantResultEditor";
import {
  ENROLL_STATUS,
  ageAt,
  courseLabel,
  fmtDate,
  type Course,
  type Participant,
} from "@/components/admin/kurse/shared";

/** Teilnehmer einer Buchung bearbeiten (Stammdaten, Zahlung, Mitgliedschaft, Preis). */
export function EditParticipantDialog({
  editPart,
  setEditPart,
  course,
  canManage,
  requestHealth,
  requestParent,
  onSave,
}: {
  editPart: Participant | null;
  setEditPart: Dispatch<SetStateAction<Participant | null>>;
  course: Course | null;
  canManage: boolean;
  requestHealth: Record<string, string | null>;
  requestParent: Record<string, string | null>;
  onSave: () => void;
}) {
  return (
    <Dialog open={!!editPart} onOpenChange={(v) => !v && setEditPart(null)}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Teilnehmer bearbeiten</DialogTitle>
          {course && (
            <div className="text-sm font-medium text-muted-foreground">
              Kurs: {courseLabel(course)}
            </div>
          )}
        </DialogHeader>
        {editPart && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Name *</Label>
                <Input
                  value={editPart.participant_name || ""}
                  onChange={(e) =>
                    setEditPart((p) => p && { ...p, participant_name: e.target.value })
                  }
                />
              </div>
              <div>
                <Label>Geburtsdatum</Label>
                <Input
                  type="date"
                  value={editPart.date_of_birth || ""}
                  onChange={(e) => setEditPart((p) => p && { ...p, date_of_birth: e.target.value })}
                />
                {editPart.date_of_birth &&
                  (() => {
                    const a = ageAt(editPart.date_of_birth, course?.starts_on);
                    return a != null ? (
                      <div className="text-xs text-muted-foreground mt-1">
                        {a} Jahre {course?.starts_on ? "bei Kursbeginn" : "(heute)"}
                      </div>
                    ) : null;
                  })()}
              </div>
              <div>
                <Label>E-Mail</Label>
                <Input
                  type="email"
                  value={editPart.participant_email || ""}
                  onChange={(e) =>
                    setEditPart((p) => p && { ...p, participant_email: e.target.value })
                  }
                />
              </div>
              <div>
                <Label>Telefon</Label>
                <Input
                  value={editPart.participant_phone || ""}
                  onChange={(e) =>
                    setEditPart((p) => p && { ...p, participant_phone: e.target.value })
                  }
                />
              </div>
              <div>
                <Label>Status</Label>
                <Select
                  value={editPart.status}
                  onValueChange={(v: any) => setEditPart((p) => p && { ...p, status: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  {/* „Warteliste“ gibt es nur über die Wartelisten-Funktionen (Status-Auswahl in der Teilnehmerliste) */}
                  <SelectContent>
                    {ENROLL_STATUS.filter(
                      (o) => o.value !== "waiting" || editPart.status === "waiting",
                    ).map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {(() => {
              const fromRequest = (
                editPart.request_id ? (requestHealth[editPart.request_id] ?? "") : ""
              ).trim();
              if (!fromRequest) return null;
              // Ausgeblendet: Trainer sehen nur noch den Hinweis zum Kind; die Anfrage bleibt unverändert.
              if (editPart.request_health_hidden)
                return (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    Der Text der Eltern aus dem Feld „Gesundheitshinweise“ der Anmeldung wird beim
                    Kind nicht angezeigt.
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="h-auto p-0 text-xs"
                      onClick={() =>
                        setEditPart((p) => p && { ...p, request_health_hidden: false })
                      }
                    >
                      Wieder anzeigen
                    </Button>
                  </div>
                );
              if ((editPart.notes ?? "").includes(fromRequest)) return null;
              return (
                <div className="rounded-md border border-amber-300 bg-amber-50 p-2 text-sm">
                  <div className="text-xs font-medium text-amber-900">
                    Aus der Anmeldung, Feld „Gesundheitshinweise“ (sehen Trainer beim Kind)
                  </div>
                  <div className="whitespace-pre-wrap">{fromRequest}</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      title="Kopiert den Text in den Hinweis zum Kind. Dort kannst du ihn kürzen oder löschen."
                      onClick={() =>
                        setEditPart(
                          (p) =>
                            p && {
                              ...p,
                              notes: combineChildHint(p.notes, fromRequest) ?? p.notes,
                              request_health_hidden: true,
                            },
                        )
                      }
                    >
                      In den Hinweis zum Kind übernehmen
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      title="Trainer sehen diesen Text nicht mehr. Die Anfrage der Eltern bleibt unverändert."
                      onClick={() => setEditPart((p) => p && { ...p, request_health_hidden: true })}
                    >
                      Beim Kind nicht anzeigen
                    </Button>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Wirkt nach „Speichern“. Die Anfrage der Eltern bleibt unverändert.
                  </div>
                </div>
              );
            })()}
            <div className="rounded-md border border-amber-300 bg-amber-50 p-2">
              <Label>Wichtiger Hinweis zum Kind (für Trainer sichtbar)</Label>
              <Textarea
                rows={2}
                placeholder="Gesundheit, Ängste, Besonderheiten …"
                value={editPart.notes || ""}
                onChange={(e) => setEditPart((p) => p && { ...p, notes: e.target.value })}
              />
            </div>
            {canManage && (
              <div className="rounded-md border bg-muted/40 p-2">
                <Label className="flex items-center gap-1">
                  <Lock className="h-3 w-3" />
                  Interne Notiz (nur Vorstand – Trainer sehen das nicht)
                </Label>
                <Textarea
                  rows={2}
                  placeholder="Zahlungsabsprache, Geschwisterkind, Umbuchung …"
                  value={editPart.internal_notes || ""}
                  onChange={(e) =>
                    setEditPart((p) => p && { ...p, internal_notes: e.target.value })
                  }
                />
              </div>
            )}

            {canManage && (
              <div className="border-t pt-3 mt-2">
                <div className="font-semibold text-sm mb-2">Rechnungsanschrift</div>
                <div className="text-sm mb-2">
                  <span className="text-muted-foreground">Erziehungsberechtigte:r: </span>
                  {(editPart.request_id && requestParent[editPart.request_id]) || "—"}
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-3">
                    <Label>Straße und Hausnummer</Label>
                    <Input
                      value={editPart.payer_street || ""}
                      onChange={(e) =>
                        setEditPart((p) => p && { ...p, payer_street: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <Label>PLZ</Label>
                    <Input
                      value={editPart.payer_zip || ""}
                      onChange={(e) => setEditPart((p) => p && { ...p, payer_zip: e.target.value })}
                    />
                  </div>
                  <div className="col-span-2">
                    <Label>Ort</Label>
                    <Input
                      value={editPart.payer_city || ""}
                      onChange={(e) =>
                        setEditPart((p) => p && { ...p, payer_city: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {canManage && (
              <div className="border-t pt-3 mt-2">
                <div className="font-semibold text-sm mb-2">Mitgliedschaft & Preis</div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <Label>Mitglied?</Label>
                    <Select
                      value={
                        editPart.is_member == null ? "unset" : editPart.is_member ? "yes" : "no"
                      }
                      onValueChange={(v) =>
                        setEditPart((p) => {
                          if (!p) return p;
                          const next = v === "unset" ? null : v === "yes";
                          // Preis mitziehen, solange er noch dem Standardpreis der bisherigen Stufe entspricht (oder leer ist)
                          const memberPrice = course?.price_member ?? null;
                          const nonMemberPrice = course?.price_non_member ?? null;
                          const cur = p.price_amount == null ? null : Number(p.price_amount);
                          const isStandard =
                            cur == null || cur === memberPrice || cur === nonMemberPrice;
                          let price = p.price_amount;
                          if (isStandard && next === true && memberPrice != null)
                            price = memberPrice;
                          if (isStandard && next === false && nonMemberPrice != null)
                            price = nonMemberPrice;
                          return { ...p, is_member: next, price_amount: price };
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unset">— Unklar —</SelectItem>
                        <SelectItem value="yes">Ja</SelectItem>
                        <SelectItem value="no">Nein</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Kursgebühr (€)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={editPart.price_amount ?? ""}
                      onChange={(e) =>
                        setEditPart(
                          (p) =>
                            p && {
                              ...p,
                              price_amount: e.target.value ? Number(e.target.value) : null,
                            },
                        )
                      }
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox
                        checked={editPart.member_confirmed}
                        onCheckedChange={(v) =>
                          setEditPart((p) => p && { ...p, member_confirmed: !!v })
                        }
                      />
                      Mitgliedschaft bestätigt (Buchhaltung)
                    </label>
                  </div>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  Elternkonto-Verknüpfung:{" "}
                  {editPart.parent_user_id ? (
                    <span className="font-mono">{editPart.parent_user_id}</span>
                  ) : (
                    "noch nicht verknüpft (wird automatisch bei Registrierung der Eltern-E-Mail gesetzt)"
                  )}
                </div>
              </div>
            )}

            <div className="border-t pt-3 mt-2">
              <div className="font-semibold text-sm mb-2 flex items-center gap-2">
                <Award className="h-4 w-4" /> Kursergebnis
              </div>
              <p className="text-xs text-muted-foreground mb-2">
                Normalerweise erfassen die Trainer:innen das Ergebnis vor Ort. Hier kannst du es
                korrigieren. „Speichern“ im Ergebnis-Block gilt sofort und ist unabhängig vom
                Speichern der übrigen Angaben. Die Änderung wird mit deinem Namen protokolliert.
              </p>
              <ParticipantResultEditor
                key={editPart.id}
                participantId={editPart.id}
                value={{
                  goal_reached: editPart.goal_reached,
                  badge: editPart.badge,
                  achievement: editPart.achievement,
                  exam_level: editPart.exam_level,
                  exam_criteria: editPart.exam_criteria ?? {},
                  exam_date: editPart.exam_date,
                  exam_pass_no: editPart.exam_pass_no,
                }}
                onSaved={(_id, r) => setEditPart((p) => p && { ...p, ...r })}
              />
            </div>

            {canManage && (
              <div className="border-t pt-3 mt-2">
                <div className="font-semibold text-sm mb-2 flex items-center gap-2">
                  <Euro className="h-4 w-4" /> Zahlung (Buchhaltung)
                </div>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <Checkbox
                    checked={editPart.paid}
                    onCheckedChange={(v) =>
                      setEditPart(
                        (p) =>
                          p && {
                            ...p,
                            paid: !!v,
                            paid_at: v ? p.paid_at || new Date().toISOString() : null,
                          },
                      )
                    }
                  />
                  Kursgebühr bezahlt
                </label>
                {editPart.paid && editPart.paid_at && (
                  <div className="text-xs text-muted-foreground mt-1">
                    Bestätigt am {fmtDate(editPart.paid_at)}
                  </div>
                )}
                <div className="mt-3">
                  <Label>Zahlungsnotiz</Label>
                  <Textarea
                    rows={2}
                    placeholder="z.B. Überweisung, Bar, Rechnungsnr. …"
                    value={editPart.payment_note || ""}
                    onChange={(e) =>
                      setEditPart((p) => p && { ...p, payment_note: e.target.value })
                    }
                  />
                </div>
              </div>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setEditPart(null)}>
            Abbrechen
          </Button>
          <Button onClick={onSave}>Speichern</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
