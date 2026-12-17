import { Link } from "@tanstack/react-router";
import { Star } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ORG } from "@/lib/billing-config";
import type { PublicQuote, PublicReviews } from "@/lib/course-feedback";

const MONTHS = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
];
const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const fmt = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });

export function StarRow({ value, size = "h-5 w-5" }: { value: number; size?: string }) {
  return (
    <span className="inline-flex" aria-label={`${fmt(value)} von 5 Sternen`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className={`relative ${size}`} aria-hidden>
            <Star className={`absolute inset-0 ${size} text-muted-foreground/30`} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className={`${size} fill-accent text-accent`} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** Schnitt, Anzahl und Verteilung aller Sterne. */
export function ReviewSummary({ reviews }: { reviews: PublicReviews }) {
  return (
    <div className="flex flex-wrap items-center gap-8">
      <div>
        <div className="font-display text-5xl font-bold text-primary-deep">
          {fmt(reviews.average)}
        </div>
        <StarRow value={reviews.average} />
        <div className="mt-1 text-sm text-muted-foreground">
          aus {reviews.count} {reviews.count === 1 ? "Rückmeldung" : "Rückmeldungen"} seit{" "}
          {monthLabel(reviews.since.slice(0, 7))}
        </div>
      </div>
      <div className="min-w-56 flex-1 space-y-1" aria-label="Verteilung der Sterne">
        {[5, 4, 3, 2, 1].map((n) => {
          const c = reviews.distribution[n - 1];
          return (
            <div key={n} className="flex items-center gap-2 text-sm">
              <span className="w-14">{n} Sterne</span>
              <span className="h-2 flex-1 overflow-hidden rounded bg-muted">
                <span
                  className="block h-full bg-accent"
                  style={{ width: `${(c / reviews.count) * 100}%` }}
                />
              </span>
              <span className="w-8 text-right text-muted-foreground">{c}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function QuoteCard({ q }: { q: PublicQuote }) {
  return (
    <Card className="h-full">
      <CardContent className="flex h-full flex-col gap-3 pt-6">
        <StarRow value={q.rating} size="h-4 w-4" />
        <blockquote className="flex-1 whitespace-pre-line">„{q.text}“</blockquote>
        <div className="text-sm text-muted-foreground">
          {q.name ?? "Eine Familie"}
          {q.program ? ` · ${q.program}` : ""} · {monthLabel(q.month)}
        </div>
      </CardContent>
    </Card>
  );
}

/** Erklärung, woher die Bewertungen stammen (§ 5b Abs. 3 UWG). */
export function ReviewSourceNote() {
  return (
    <div className="space-y-2 text-sm text-muted-foreground">
      <p>
        <strong>Woher stammen die Bewertungen?</strong> Nach Kursende schicken wir jeder Familie,
        die bei uns einen Kurs gebucht hat, eine E-Mail mit einem persönlichen Link zur Rückmeldung.
        Nur über diesen Link kann bewertet werden, je Buchung einmal. So stellen wir sicher, dass
        alle Bewertungen von Familien stammen, die unsere Kurse tatsächlich besucht haben.
      </p>
      <p>
        Der Durchschnitt enthält alle abgegebenen Sternebewertungen, auch die kritischen. Texte
        zeigen wir nur, wenn die Familie das ausdrücklich erlaubt hat; veröffentlicht wird die
        Antwort auf die Frage „Was hat Ihnen besonders gefallen?“, Verbesserungsvorschläge gehen
        direkt an den Vorstand. Vor der Veröffentlichung prüfen wir die Texte nur auf Namen von
        Kindern und unpassende Inhalte, nicht nach der Zahl der Sterne.
      </p>
    </div>
  );
}

/** Abschnitt für die Startseite: erscheint erst ab der Mindestzahl an Rückmeldungen. */
export function ReviewsTeaser({ reviews }: { reviews: PublicReviews | null | undefined }) {
  if (!reviews) return null;
  return (
    <section className="container mx-auto px-4 pb-20" aria-labelledby="reviews-teaser">
      <div className="mb-3 text-sm font-semibold uppercase tracking-wider text-accent">
        Erfahrungen
      </div>
      <h2 id="reviews-teaser" className="mb-8 text-4xl font-bold text-primary-deep md:text-5xl">
        Das sagen Familien nach dem Kurs
      </h2>
      <ReviewSummary reviews={reviews} />
      {reviews.quotes.length > 0 && (
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {reviews.quotes.slice(0, 3).map((q, i) => (
            <QuoteCard key={i} q={q} />
          ))}
        </div>
      )}
      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild variant="default">
          <Link to="/bewertungen">Alle Bewertungen und wie sie entstehen</Link>
        </Button>
        <Button asChild variant="outline">
          <a href={ORG.googleReviewUrl} target="_blank" rel="noopener noreferrer">
            Uns bei Google bewerten
          </a>
        </Button>
      </div>
    </section>
  );
}
