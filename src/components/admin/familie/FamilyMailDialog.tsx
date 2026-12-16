import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { sendFamilyMail } from "@/lib/family.functions";

/**
 * E-Mail an eine Familie direkt aus der Familienakte. Das Fenster zeigt vor dem Senden,
 * was passiert (Bedienregel 5); eine zweite Rückfrage gibt es nicht.
 * Nur rendern, solange es offen ist – dann startet es jedes Mal leer.
 */
export function FamilyMailDialog({
  email,
  parentName,
  onClose,
  onSent,
}: {
  email: string;
  parentName: string | null;
  onClose: () => void;
  onSent: () => void;
}) {
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState(`Guten Tag${parentName ? ` ${parentName}` : ""},\n\n`);
  const send = useMutation({
    mutationFn: () => sendFamilyMail({ data: { email, subject, message } }),
    onSuccess: () => {
      toast.success(`E-Mail an ${email} gesendet. Sie steht jetzt im Verlauf.`);
      onSent();
      onClose();
    },
    onError: (e: Error) => toast.error(e.message || "Senden fehlgeschlagen"),
  });

  const missing =
    subject.trim().length < 3
      ? "Bitte einen Betreff eingeben."
      : message.trim().length < 5
        ? "Bitte eine Nachricht schreiben."
        : null;

  return (
    <Dialog open onOpenChange={(o) => !o && !send.isPending && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>E-Mail an die Familie</DialogTitle>
          <DialogDescription>An: {email}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="family-mail-subject">Betreff</Label>
            <Input
              id="family-mail-subject"
              value={subject}
              maxLength={200}
              autoFocus
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="family-mail-message">Nachricht (Eltern mit „Sie“ ansprechen)</Label>
            <Textarea
              id="family-mail-message"
              rows={10}
              value={message}
              maxLength={10000}
              onChange={(e) => setMessage(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Gruß mit deinem Namen und die Kontaktadresse des Vereins werden automatisch angehängt.
            </p>
          </div>
          <div className="rounded-md border bg-muted/40 p-3 text-sm">
            <div className="font-semibold">Das passiert</div>
            Die E-Mail geht sofort an {email} und lässt sich nicht zurückholen. Antworten der
            Familie landen bei info@sicher-schwimmen.com. Die Mail steht danach im Verlauf dieser
            Akte.
          </div>
        </div>
        <DialogFooter className="items-center gap-2">
          {missing && <span className="mr-auto text-xs text-muted-foreground">{missing}</span>}
          <Button variant="outline" onClick={onClose} disabled={send.isPending}>
            Abbrechen
          </Button>
          <Button disabled={!!missing || send.isPending} onClick={() => send.mutate()}>
            {send.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Mail className="h-4 w-4" aria-hidden="true" />
            )}
            E-Mail senden
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
