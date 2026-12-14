import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, Star, XCircle } from "lucide-react";
import { PublicLayout } from "@/components/PublicLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getFeedbackForm, submitFeedback } from "@/lib/course-feedback.functions";
import { FEEDBACK_TEXT_MAX } from "@/lib/course-feedback";
import { ORG } from "@/lib/billing-config";

export const Route = createFileRoute("/rueckmeldung")({
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search["token"] === "string" ? (search["token"] as string) : "",
  }),
  head: () => ({
    meta: [
      { title: "Wie war's? | Sicher Schwimmen e.V." },
      { name: "description", content: "Ihre Rückmeldung zum Schwimmkurs." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: FeedbackPage,
});

const STAR_LABEL = ["", "gar nicht", "eher nicht", "teils, teils", "gut", "sehr gut"];

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <PublicLayout>
      <section className="container mx-auto max-w-2xl px-4 py-12">{children}</section>
    </PublicLayout>
  );
}

function GoogleCard() {
  return (
    <Card className="mt-8">
      <CardContent className="space-y-3 pt-6">
        <h2 className="font-display text-xl font-bold text-primary-deep">
          Helfen Sie auch anderen Familien
        </h2>
        <p>
          Eine Bewertung bei Google hilft Familien in Hennef und Umgebung, einen Schwimmkurs zu
          finden. Das dauert nur eine Minute.
        </p>
        <Button variant="accent" asChild>
          <a href={ORG.googleReviewUrl} target="_blank" rel="noopener noreferrer">
            Bei Google bewerten
          </a>
        </Button>
      </CardContent>
    </Card>
  );
}

function FeedbackPage() {
  const { token } = useSearch({ from: "/rueckmeldung" });
  const { data, isLoading } = useQuery({
    queryKey: ["feedback-form", token],
    enabled: token.length >= 20,
    retry: 1,
    queryFn: () => getFeedbackForm({ data: { token } }),
  });
  const [rating, setRating] = useState(0);
  const [liked, setLiked] = useState("");
  const [improve, setImprove] = useState("");
  const [publicOk, setPublicOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  // Bereits abgegebene Rückmeldung zum Ändern vorbelegen
  useEffect(() => {
    if (!data?.found || !data.existing) return;
    setRating(data.existing.rating);
    setLiked(data.existing.liked);
    setImprove(data.existing.improve);
    setPublicOk(data.existing.publicOk);
  }, [data]);

  if (token.length < 20) {
    return (
      <Frame>
        <h1 className="font-display text-3xl font-bold text-primary-deep">Ungültiger Link</h1>
        <p className="mt-3 text-muted-foreground">Bitte nutzen Sie den Link aus unserer E-Mail.</p>
      </Frame>
    );
  }
  if (isLoading) {
    return (
      <Frame>
        <p className="text-muted-foreground">Wird geladen…</p>
      </Frame>
    );
  }
  if (!data?.found) {
    return (
      <Frame>
        <XCircle className="mb-4 h-12 w-12 text-destructive" />
        <h1 className="font-display text-3xl font-bold text-primary-deep">Link nicht gültig</h1>
        <p className="mt-3 text-muted-foreground">
          Zu diesem Link finden wir keine Buchung mehr. Ihre Meinung interessiert uns trotzdem:
          schreiben Sie uns gern an {ORG.email}.
        </p>
      </Frame>
    );
  }

  if (sent) {
    return (
      <Frame>
        <CheckCircle2 className="mb-4 h-12 w-12 text-success" />
        <h1 className="font-display text-3xl font-bold text-primary-deep">
          Vielen Dank für Ihre Rückmeldung!
        </h1>
        {rating <= 3 ? (
          <>
            <p className="mt-3 text-muted-foreground">
              Danke für Ihre ehrliche Rückmeldung. Wir nehmen sie ernst und besprechen sie im
              Vorstand. Wenn Sie möchten, dass wir uns bei Ihnen melden, schreiben Sie uns gern an{" "}
              {ORG.email}.
            </p>
            {/* Google-Bitte geht an alle (keine Auswahl nach Sternen), hier nur als kleine Zeile. */}
            <p className="mt-6 text-sm text-muted-foreground">
              Sie können uns auch{" "}
              <a
                href={ORG.googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                bei Google bewerten
              </a>
              .
            </p>
          </>
        ) : (
          <>
            <p className="mt-3 text-muted-foreground">
              Wir lesen jede Rückmeldung und nehmen sie in unsere Besprechungen mit.
            </p>
            <GoogleCard />
          </>
        )}
        <p className="mt-8 text-sm">
          Wie geht es weiter?{" "}
          <Link
            to="/folgekurs"
            search={{ token, abbestellen: undefined }}
            className="text-primary underline"
          >
            Passende Folgekurse ansehen
          </Link>
        </p>
      </Frame>
    );
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) return toast.error("Bitte vergeben Sie 1 bis 5 Sterne.");
    setBusy(true);
    try {
      const r = await submitFeedback({
        data: { token, rating, liked, improve, publicOk: publicOk && !!liked.trim() },
      });
      if (r.ok) setSent(true);
      else toast.error("Zu diesem Link finden wir keine Buchung mehr.");
    } catch {
      toast.error("Das hat nicht geklappt. Bitte versuchen Sie es später erneut.");
    } finally {
      setBusy(false);
    }
  }

  const who = data.adult ? "Ihnen" : "Ihnen und Ihrem Kind";
  return (
    <Frame>
      <h1 className="font-display text-3xl font-bold text-primary-deep">Wie war&apos;s?</h1>
      <p className="mt-2 text-muted-foreground">
        {data.courseName ? `Kurs: ${data.courseName}` : ""}
        {!data.adult && data.childName ? ` · ${data.childName}` : ""}
      </p>
      {data.existing && (
        <p className="mt-2 text-sm text-muted-foreground">
          Sie haben uns schon geantwortet. Hier können Sie Ihre Rückmeldung ändern.
        </p>
      )}

      <form className="mt-8 space-y-7" onSubmit={send}>
        <fieldset>
          <legend className="font-semibold">Wie hat {who} der Kurs gefallen? *</legend>
          <div role="radiogroup" aria-label="Sterne" className="mt-3 flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} von 5 Sternen (${STAR_LABEL[n]})`}
                onClick={() => setRating(n)}
                className="rounded-md p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Star
                  className={`h-10 w-10 ${n <= rating ? "fill-accent text-accent" : "text-muted-foreground"}`}
                />
              </button>
            ))}
          </div>
          <p className="mt-1 h-5 text-sm text-muted-foreground">
            {rating ? STAR_LABEL[rating] : ""}
          </p>
        </fieldset>

        <div className="space-y-2">
          <Label htmlFor="fb-liked">Was hat Ihnen besonders gefallen?</Label>
          <Textarea
            id="fb-liked"
            rows={3}
            maxLength={FEEDBACK_TEXT_MAX}
            value={liked}
            onChange={(e) => setLiked(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="fb-improve">Was können wir besser machen?</Label>
          <Textarea
            id="fb-improve"
            rows={3}
            maxLength={FEEDBACK_TEXT_MAX}
            value={improve}
            onChange={(e) => setImprove(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Bitte keine Angaben zur Gesundheit. Ihre Antworten sieht nur der Vorstand.
          </p>
        </div>

        <div className="flex items-start gap-2">
          <Checkbox
            id="fb-public"
            checked={publicOk}
            disabled={!liked.trim()}
            onCheckedChange={(v) => setPublicOk(!!v)}
          />
          <Label htmlFor="fb-public" className="text-sm font-normal leading-snug">
            Ihr Text unter „Was hat Ihnen besonders gefallen?“ darf auf unserer Webseite erscheinen,
            nur mit Vorname und Anfangsbuchstabe des Nachnamens (z. B. „Erika B.“). Sie können das
            jederzeit per E-Mail an {ORG.email} zurücknehmen.
          </Label>
        </div>

        <Button type="submit" variant="accent" disabled={busy}>
          {busy ? "Wird gesendet…" : "Rückmeldung senden"}
        </Button>
        <p className="text-xs text-muted-foreground">
          Mehr dazu in unserer{" "}
          <Link to="/datenschutz" className="underline">
            Datenschutzerklärung
          </Link>{" "}
          (Ziffer 7).
        </p>
      </form>
    </Frame>
  );
}
