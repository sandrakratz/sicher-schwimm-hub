import { Link } from "@tanstack/react-router";
import { Award, CalendarDays, Users, Waves } from "lucide-react";
import type { ReactNode } from "react";

// Werbende Zusatzinhalte je Kursangebot (Slug), die nicht in der Datenbank gepflegt werden:
// „Darum bei uns“-Kacheln oben auf der Kursseite und kursbezogene Fragen im Akkordeon.
// Keine Lernerfolgsgarantie, Betreuung nur „in der Regel“ zusagen (Vorstand, Dez. 2026).

type Highlight = { icon: typeof Users; title: string; text: string };
type Faq = { question: string; answer: ReactNode };
type ProgramExtras = { highlights: Highlight[]; faqs: Faq[] };

const EXTRAS: Record<string, ProgramExtras> = {
  seepferdchen: {
    highlights: [
      {
        icon: Users,
        title: "Viel Betreuung",
        text: "In der Regel betreuen zwei ausgebildete Trainerinnen oder Trainer und zwei Juniortrainer die Gruppe – also etwa drei Kinder pro Betreuungsperson.",
      },
      {
        icon: CalendarDays,
        title: "Jede Woche üben",
        text: "Kurze, regelmäßige Einheiten helfen Kindern, Bewegungen zu festigen und Schritt für Schritt Sicherheit aufzubauen.",
      },
      {
        icon: Waves,
        title: "Im Sportbecken",
        text: "Das Wasser ist kühler als in einem Lehrschwimmbecken. Im Training ist deshalb ein Neoprenanzug (Shorty) erlaubt.",
      },
      {
        icon: Award,
        title: "Abnahme am Kursende",
        text: "Zum Schluss bieten wir die Prüfung zum Seepferdchen an. Wann ein Kind so weit ist, hängt von seinem eigenen Tempo ab.",
      },
    ],
    faqs: [
      {
        question: "Muss mein Kind schon schwimmen können?",
        answer: (
          <>
            Ein wenig: Ihr Kind sollte sich etwa 1–3 Meter selbstständig schwimmend fortbewegen
            können. Ein sauberer Schwimmstil ist dafür noch nicht nötig. Es sollte wassergewöhnt
            sein und ohne Elternteil mitmachen. Ist Ihr Kind noch nicht so weit, passt unser{" "}
            <Link
              to="/kurse/$slug"
              params={{ slug: "schwimmstarter" }}
              className="text-primary underline font-semibold"
            >
              Schwimmstarter-Kurs
            </Link>
            .
          </>
        ),
      },
      {
        question: "Was passiert, wenn mein Kind Angst bekommt oder friert?",
        answer:
          "Kein Kind wird zu etwas gedrängt. Es darf kurz pausieren, und unsere Trainerinnen und Trainer holen es behutsam wieder dazu. Gegen Kälte hilft ein Neoprenanzug (Shorty), der im Training erlaubt ist.",
      },
    ],
  },
};

export function programExtras(slug: string): ProgramExtras | undefined {
  return EXTRAS[slug];
}

/** Kacheln „Darum bei uns“ – nur für Angebote mit gepflegten Zusatzinhalten. */
export function ProgramHighlights({ highlights }: { highlights: Highlight[] }) {
  return (
    <section aria-labelledby="darum-bei-uns" className="space-y-3">
      <h2 id="darum-bei-uns" className="font-display text-2xl font-bold text-primary-deep">
        Darum bei uns
      </h2>
      <ul className="grid sm:grid-cols-2 gap-3">
        {highlights.map((h) => (
          <li key={h.title} className="rounded-xl bg-card shadow-soft p-4 flex items-start gap-3">
            <span className="rounded-full bg-secondary p-2.5 shrink-0">
              <h.icon className="h-5 w-5 text-primary" aria-hidden />
            </span>
            <span>
              <span className="block font-display font-bold text-primary-deep">{h.title}</span>
              <span className="block text-sm text-muted-foreground">{h.text}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
