import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicLayout } from "@/components/PublicLayout";
import { QuoteCard, ReviewSourceNote, ReviewSummary } from "@/components/public/Reviews";
import { getPublicReviews } from "@/lib/course-feedback.functions";

export const Route = createFileRoute("/bewertungen")({
  loader: async () => await getPublicReviews(),
  head: ({ loaderData }) => ({
    meta: [
      { title: "Bewertungen unserer Schwimmkurse | Sicher Schwimmen e.V." },
      {
        name: "description",
        content:
          "Wie Familien unsere Schwimmkurse in Hennef bewerten: Durchschnitt aller Rückmeldungen nach Kursende und Erfahrungsberichte.",
      },
      // Ohne genügend Rückmeldungen nicht in Suchmaschinen aufnehmen
      ...(loaderData ? [] : [{ name: "robots", content: "noindex, follow" }]),
    ],
    links: [{ rel: "canonical", href: "https://sicher-schwimmen.com/bewertungen" }],
  }),
  component: ReviewsPage,
});

function ReviewsPage() {
  const reviews = Route.useLoaderData();
  return (
    <PublicLayout>
      <section className="container mx-auto max-w-5xl space-y-10 px-4 py-12">
        <div>
          <h1 className="font-display text-4xl font-bold text-primary-deep">Bewertungen</h1>
          <p className="mt-2 text-muted-foreground">
            Was Familien nach dem Ende ihres Schwimmkurses bei uns sagen.
          </p>
        </div>

        {reviews ? (
          <>
            <ReviewSummary reviews={reviews} />
            {reviews.quotes.length > 0 && (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {reviews.quotes.map((q, i) => (
                  <QuoteCard key={i} q={q} />
                ))}
              </div>
            )}
          </>
        ) : (
          <p>
            Wir sammeln gerade die ersten Rückmeldungen. Sobald genug zusammengekommen sind, finden
            Sie hier eine ehrliche Auswertung.{" "}
            <Link to="/kurse" className="text-primary underline">
              Zu unseren Kursen
            </Link>
          </p>
        )}

        <ReviewSourceNote />
      </section>
    </PublicLayout>
  );
}
