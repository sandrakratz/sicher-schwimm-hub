import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDateBerlin } from "@/lib/format";
import type { Candidate } from "@/lib/follow-up-candidates";
import {
  FOLLOWUP_NOTE_MAX,
  FOLLOWUP_NOTE_MONTHS,
  saveFollowupNote,
  type FollowupNote,
} from "@/lib/followup-notes.functions";

/**
 * Notiz zum Kind (nur Vorstand/Administration). Speichern per Knopf; leerer Text löscht die Notiz.
 * Im Fenster mit `key={candidate.key}` einbinden, damit beim Kindwechsel der Text neu startet.
 */
export function FollowupNoteEditor({
  candidate,
  note,
  onSaved,
}: {
  candidate: Candidate;
  note: FollowupNote | null;
  /** Nach dem Speichern: gespeicherte Notiz, null = gelöscht */
  onSaved: (note: FollowupNote | null) => void;
}) {
  const [text, setText] = useState(note?.note ?? "");
  const changed = text.trim() !== (note?.note ?? "");
  const firstName = candidate.name.split(" ")[0];

  const save = useMutation({
    mutationFn: () =>
      saveFollowupNote({
        data: {
          childKey: candidate.key,
          aliases: candidate.aliases,
          childName: candidate.name,
          childDob: candidate.dob ? candidate.dob.slice(0, 10) : null,
          note: text.trim(),
        },
      }),
    onSuccess: (saved) => {
      toast.success(saved ? `Notiz zu ${firstName} gespeichert` : `Notiz zu ${firstName} gelöscht`);
      onSaved(saved);
    },
    onError: (e: Error) => toast.error(e.message || "Notiz konnte nicht gespeichert werden"),
  });

  const id = `note-${candidate.key}`;
  return (
    <section className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id} className="font-semibold">
          Notiz
        </Label>
        {note && (
          <span className="text-xs text-muted-foreground">
            zuletzt geändert am {formatDateBerlin(note.updatedAt)}
          </span>
        )}
      </div>
      <Textarea
        id={id}
        value={text}
        maxLength={FOLLOWUP_NOTE_MAX}
        rows={3}
        placeholder="z. B. Eltern möchten lieber samstags, Rückruf vereinbart am …"
        onChange={(e) => setText(e.target.value)}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Nur für den Vorstand sichtbar. Bitte keine Gesundheitsangaben. Wird {FOLLOWUP_NOTE_MONTHS}{" "}
          Monate nach der letzten Änderung gelöscht. Leeren und speichern löscht die Notiz.
        </p>
        <Button size="sm" disabled={!changed || save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? "Speichert …" : "Notiz speichern"}
        </Button>
      </div>
    </section>
  );
}
