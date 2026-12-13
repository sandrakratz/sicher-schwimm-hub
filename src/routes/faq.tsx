import { createFileRoute } from "@tanstack/react-router";
import { PublicLayout } from "@/components/PublicLayout";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { EXAM_AIDS_FORBIDDEN, TRAINING_AIDS_ALLOWED } from "@/lib/training-aids";

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: "FAQ – Häufige Fragen zu Schwimmkursen | Sicher Schwimmen e.V." },
      {
        name: "description",
        content:
          "Antworten auf häufige Fragen rund um Schwimmkurse, Mitgliedschaft, Sicherheit und unseren Schwimmverein in Hennef.",
      },
      { property: "og:title", content: "FAQ – Sicher Schwimmen e.V." },
      {
        property: "og:description",
        content: "Antworten auf häufige Fragen rund um Schwimmkurse und Mitgliedschaft.",
      },
      { property: "og:url", content: "https://sicher-schwimmen.com/faq" },
    ],
    links: [{ rel: "canonical", href: "https://sicher-schwimmen.com/faq" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }),
      },
    ],
  }),
  component: Page,
});

const faqs = [
  {
    q: "Ab welchem Alter können Kinder teilnehmen?",
    a: "Eltern-Kind-Kurse ab 1 Jahr, Wassergewöhnung ab 3 Jahren, Schwimmkurse in der Regel ab 5 Jahren.",
  },
  {
    q: "Muss mein Kind schon schwimmen können?",
    a: "Nein. Wir starten je nach Kurs bei der ersten Wassergewöhnung.",
  },
  {
    q: "Wie funktioniert die Warteliste?",
    a: "Über das Anfrageformular landen Sie auf der Warteliste. Wir melden uns, sobald ein Platz frei wird.",
  },
  {
    q: "Was kostet die Mitgliedschaft?",
    a: "Einzelmitgliedschaft (Kinder, Jugendliche, Erwachsene) 60 €/Jahr, Familienmitgliedschaft (ab 3 Personen, max. 2 Erwachsene + Kinder unter 18 im selben Haushalt) 96 €/Jahr, Fördermitgliedschaft ab 60 €/Jahr ohne Stimmrecht.",
  },
  {
    q: "Wann ist der Beitrag fällig?",
    a: "Der Jahresbeitrag wird ausschließlich per SEPA-Basislastschrift eingezogen: bei laufenden Mitgliedschaften jeweils zum 1. März, bei Neueintritt innerhalb von 4 Wochen nach der Aufnahmebestätigung. Bei Eintritt nach dem 1. Juli wird im Beitrittsjahr nur der halbe Jahresbeitrag (50 %) berechnet.",
  },
  {
    q: "Bedeutet Mitgliedschaft automatisch einen Kursplatz?",
    a: "Nein. Die Mitgliedschaft garantiert keinen sofortigen Kursplatz – Kapazitäten werden nach Verfügbarkeit und Warteliste vergeben. Zusätzliche Kursgebühren werden separat in Rechnung gestellt.",
  },
  {
    q: "Gibt es eine Härtefallregelung?",
    a: "Ja. In begründeten sozialen Härtefällen kann der Vorstand auf schriftlichen Antrag den Mitgliedsbeitrag ganz oder teilweise stunden oder erlassen. Die Prüfung erfolgt vertraulich.",
  },
  {
    q: "Was passiert, wenn mein Kind krank ist?",
    a: "Kranke Kinder können nicht am Kurs teilnehmen. Bitte melden Sie Ihr Kind über den Knopf „Kind krank melden“ oben auf jeder Seite ab (am Handy „Krank melden“): E-Mail-Adresse der Buchung und Geburtsdatum des Kindes eingeben, Termin antippen, fertig. Ihr Gerät kann sich das merken, dann genügt beim nächsten Mal ein Klick. Ein Grund ist nicht nötig.",
  },
  {
    q: "Dürfen Eltern beim Unterricht zusehen?",
    a: "Entscheiden die Trainer*innen je nach Gruppe und Gegebenheiten. In der Regel sind Eltern nicht anwesend.",
  },
  {
    q: "Wie wird die Sicherheit gewährleistet?",
    a: "Durch kleine Gruppen, qualifizierte Übungsleiter*innen, Rettungsschwimmer-Pflicht (DRSA Silber oder äquivalent) und unser Kinderschutzkonzept.",
  },
  {
    q: "Welche Schwimmabzeichen kann mein Kind erwerben?",
    a: "Seepferdchen, Bronze, Silber und Gold.",
  },
  {
    q: "Darf mein Kind mit Schwimmbrille oder Neoprenanzug teilnehmen?",
    a: `Im Training ja: ${TRAINING_AIDS_ALLOWED} ${EXAM_AIDS_FORBIDDEN}`,
  },
  {
    q: "Wie funktioniert das Mitgliederportal?",
    a: "Nach Aufnahme erhalten Sie einen Zugang zum Portal mit Kursinfos, Dokumenten und Vereinsnews.",
  },
];

function Page() {
  return (
    <PublicLayout>
      <section className="bg-hero text-white py-20">
        <div className="container mx-auto px-4 text-center">
          <h1 className="font-display text-5xl font-bold mb-3">Häufige Fragen</h1>
          <p className="text-white/85 text-lg">
            Antworten auf die wichtigsten Fragen rund um unseren Verein.
          </p>
        </div>
      </section>
      <section className="container mx-auto px-4 py-16 max-w-3xl">
        <Accordion type="single" collapsible className="space-y-3">
          {faqs.map((f, i) => (
            <AccordionItem
              key={i}
              value={`i${i}`}
              className="border bg-card rounded-2xl px-6 shadow-soft"
            >
              <AccordionTrigger className="text-left font-display font-bold text-primary-deep">
                {f.q}
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </PublicLayout>
  );
}
