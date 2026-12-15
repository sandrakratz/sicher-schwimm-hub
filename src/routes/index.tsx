import { createFileRoute, Link } from "@tanstack/react-router";
import { AiImageNotice } from "@/components/AiImageNotice";
import { ReweSfvBanner } from "@/components/ReweSfvBanner";
import { LABELS } from "@/lib/labels";
import { PublicLayout } from "@/components/PublicLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Shield,
  Users,
  Heart,
  Waves,
  GraduationCap,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  MapPin,
} from "lucide-react";
import heroPool from "@/assets/hero-pool.jpg";
import kids from "@/assets/kids-swimming.jpg";
import beaver from "@/assets/sicher-schwimmen-rund-gross.webp";
import { COURSE_LOCATION } from "@/lib/billing-config";
import { listCoursePrograms, type CourseProgram } from "@/lib/courses-public.functions";
import { getPublicReviews } from "@/lib/course-feedback.functions";
import { ReviewsTeaser } from "@/components/public/Reviews";
import { DosbLicenseBadge } from "@/components/DosbLicenseBadge";
import {
  ADULT_COURSE_PRICE_MEMBER,
  ADULT_COURSE_PRICE_NON_MEMBER,
  ADULT_COURSE_SLUG,
  ADULT_COURSE_START_LABEL,
} from "@/lib/adult-course";

const CARD_ICONS = [Waves, Heart, GraduationCap, Sparkles];

export const Route = createFileRoute("/")({
  loader: async () => {
    const [programs, reviews] = await Promise.all([
      listCoursePrograms(),
      // Bewertungen sind optional: ein Fehler darf die Startseite nicht verhindern
      getPublicReviews().catch(() => null),
    ]);
    return { programs, reviews };
  },
  head: () => ({
    meta: [
      {
        title: "Schwimmkurse Hennef – Seepferdchen, Wassergewöhnung & mehr | Sicher Schwimmen e.V.",
      },
      {
        name: "description",
        content:
          "Schwimmen lernen in Hennef und im Rhein-Sieg-Kreis: Seepferdchen-Kurse, Wassergewöhnung, Bronze/Silber/Gold für Kinder, Familien und Erwachsene. Kleine Gruppen, qualifizierte Trainer*innen.",
      },
      {
        name: "keywords",
        content:
          "Schwimmkurs Hennef, Schwimmen lernen Hennef, Seepferdchen Hennef, Wassergewöhnung, Schwimmkurs Kinder Rhein-Sieg-Kreis, Schwimmverein Hennef",
      },
      { property: "og:title", content: "Schwimmkurse in Hennef – Sicher Schwimmen e.V." },
      {
        property: "og:description",
        content:
          "Sichere Schwimmausbildung für Kinder, Familien und Erwachsene in Hennef und im Rhein-Sieg-Kreis.",
      },
      { property: "og:url", content: "https://sicher-schwimmen.com/" },
      { property: "og:image", content: "https://sicher-schwimmen.com/og-image.jpg" },
      { name: "twitter:image", content: "https://sicher-schwimmen.com/og-image.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://sicher-schwimmen.com/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Sicher Schwimmen e.V.",
          url: "https://sicher-schwimmen.com",
          inLanguage: "de-DE",
          publisher: {
            "@type": "SportsClub",
            name: "Sicher Schwimmen e.V.",
            url: "https://sicher-schwimmen.com",
          },
        }),
      },
    ],
  }),
  component: Home,
});

function Home() {
  const { programs: loaded, reviews } = Route.useLoaderData();
  const programs = (loaded ?? []) as Array<CourseProgram>;
  // Das Erwachsenen-Angebot hat einen eigenen Teaser und erscheint nicht zusätzlich in den Kurskarten
  const adult = programs.find((p) => p.slug === ADULT_COURSE_SLUG);
  const featured = programs.filter((p) => p.slug !== ADULT_COURSE_SLUG).slice(0, 4);
  return (
    <PublicLayout>
      {/* Hero */}
      <section className="relative overflow-hidden bg-hero text-white">
        <img
          src={heroPool}
          alt="Ruhiges Schwimmbecken eines Hallenbads mit klarem blauem Wasser und Bahnenmarkierungen"
          className="absolute inset-0 h-full w-full object-cover opacity-25"
          width={1920}
          height={1280}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-primary-deep/60 via-primary-deep/40 to-primary-deep/80" />
        <div className="relative container mx-auto px-4 py-24 md:py-32 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur px-4 py-1.5 text-sm font-semibold">
              <Waves className="h-4 w-4 text-accent" /> Schwimmverein in Hennef · Rhein-Sieg-Kreis
            </div>
            <h1 className="font-display text-5xl md:text-6xl lg:text-7xl font-bold leading-[1.05] text-balance">
              Sicher Schwimmen lernen in&nbsp;<span className="text-accent">Hennef</span>
            </h1>
            <p className="text-lg md:text-xl text-white/85 max-w-2xl leading-relaxed text-balance">
              Sicher Schwimmen e.V. bietet Schwimmkurse, Wassergewöhnung und Vereinsaktivitäten für
              Kinder, Familien und Erwachsene im Rhein-Sieg-Kreis – mit Herz, Geduld und höchsten
              Sicherheitsstandards.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              {/* Ein Einstieg für Eltern: der Kursfinder führt zum passenden Kurs – frei → buchen, voll → Warteliste */}
              <Button asChild variant="accent" size="xl">
                <Link to="/kursfinder">
                  Passenden Kurs finden <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="hero" size="xl">
                <Link to="/kurse">Kurse ansehen</Link>
              </Button>
              <Button asChild variant="heroOutline" size="xl">
                <Link to="/mitgliedschaft">Mitglied werden</Link>
              </Button>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-4 text-sm text-white/85">
              {[
                "Qualifizierte Übungsleiter",
                "Kinderschutzkonzept",
                "Kleine Gruppen",
                "Sicherheitsfokus",
                "Lokaler Verein",
              ].map((t) => (
                <span key={t} className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-accent" />
                  {t}
                </span>
              ))}
            </div>
          </div>
          <div className="lg:col-span-5 relative hidden lg:block">
            <div className="absolute -inset-4 bg-accent/20 rounded-3xl blur-3xl" />
            <img
              src={beaver}
              alt="Maskottchen Sicher Schwimmen"
              className="relative w-full max-w-md mx-auto drop-shadow-2xl"
              width={512}
              height={512}
            />
          </div>
        </div>
      </section>

      {/* REWE Scheine für Vereine */}
      <section className="container mx-auto px-4 pt-10">
        <ReweSfvBanner />
      </section>

      {/* Why */}
      <section className="container mx-auto px-4 py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="text-accent font-semibold uppercase tracking-wider text-sm mb-3">
            Warum wir?
          </div>
          <h2 className="text-4xl md:text-5xl font-bold text-primary-deep">
            Schwimmen lernen mit Herz
          </h2>
          <p className="mt-4 text-muted-foreground text-lg">
            Wir verbinden professionelle Schwimmausbildung mit familiärer Atmosphäre und höchstem
            Anspruch an Sicherheit.
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              icon: Shield,
              title: "Sicherheit zuerst",
              text: "Geschultes Personal mit Rettungsschwimmer- und Erste-Hilfe-Qualifikation, klares Vier-Augen-Prinzip.",
            },
            {
              icon: Users,
              title: "Kleine Gruppen",
              text: "Individuelle Förderung in kleinen Lerngruppen – jedes Kind wird gesehen.",
            },
            {
              icon: Heart,
              title: "Familienorientiert",
              text: "Vom Eltern-Kind-Kurs über Seepferdchen und Bronze bis zum Erwachsenen- und Mitgliederschwimmen – wir begleiten alle Altersgruppen.",
            },
          ].map((f) => (
            <Card
              key={f.title}
              className="shadow-card border-0 bg-card hover:-translate-y-1 transition-transform"
            >
              <CardContent className="p-8">
                <div className="h-14 w-14 rounded-2xl bg-secondary text-primary flex items-center justify-center mb-5">
                  <f.icon className="h-7 w-7" />
                </div>
                <h3 className="text-xl font-bold text-primary-deep mb-2">{f.title}</h3>
                <p className="text-muted-foreground leading-relaxed">{f.text}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Featured courses */}
      <section className="bg-wave py-20">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row justify-between md:items-end gap-4 mb-10">
            <div>
              <div className="text-accent font-semibold uppercase tracking-wider text-sm mb-3">
                Unsere Kurse
              </div>
              <h2 className="text-4xl md:text-5xl font-bold text-primary-deep">
                Für jedes Alter passend
              </h2>
            </div>
            <Button asChild variant="outline">
              <Link to="/kurse">
                Alle Kurse ansehen <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
          {featured.length === 0 ? (
            <p className="text-muted-foreground">Aktuell sind keine Kursangebote veröffentlicht.</p>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
              {featured.map((c, i) => {
                const Icon = CARD_ICONS[i % CARD_ICONS.length];
                return (
                  <Link
                    key={c.id}
                    to="/kurse/$slug"
                    params={{ slug: c.slug }}
                    className="block rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    aria-label={`Kurs ansehen: ${c.name}`}
                  >
                    <Card className="shadow-soft border-0 hover:shadow-card transition-shadow h-full">
                      <CardContent className="p-6">
                        <Icon className="h-10 w-10 text-accent mb-4" />
                        <h3 className="font-bold text-lg text-primary-deep">{c.name}</h3>
                        <div className="text-xs font-semibold text-primary uppercase tracking-wider mb-2">
                          {c.age_range || c.target_group || "Alle Altersgruppen"}
                        </div>
                        {c.description && (
                          <p className="text-sm text-muted-foreground line-clamp-3">
                            {c.description}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
          <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 text-accent shrink-0" aria-hidden="true" />
            {COURSE_LOCATION} – der genaue Kursort wird rechtzeitig bekannt gegeben.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Sie fragen sich, was Ihr Kind für das Seepferdchen können muss?{" "}
            <Link
              to="/ratgeber/seepferdchen-anforderungen"
              className="text-primary-deep underline underline-offset-4"
            >
              Alle Seepferdchen-Anforderungen im Überblick
            </Link>
          </p>
        </div>
      </section>

      {/* Erwachsenenschwimmen (geplant, unverbindliche Interessenabfrage) */}
      {adult && (
        <section className="container mx-auto px-4 pt-20" aria-labelledby="adult-teaser">
          <div className="rounded-3xl border bg-card p-8 shadow-soft md:p-12">
            <div className="text-accent font-semibold uppercase tracking-wider text-sm mb-3">
              Neu · geplant
            </div>
            <h2 id="adult-teaser" className="text-3xl md:text-4xl font-bold text-primary-deep">
              Schwimmen lernen kennt kein Alter.
            </h2>
            <p className="mt-4 max-w-3xl text-muted-foreground text-lg leading-relaxed">
              Du bist erwachsen und kannst noch nicht richtig schwimmen? Oder du fühlst dich im
              Wasser unsicher? Bei Sicher Schwimmen e. V. begleiten wir dich Schritt für Schritt zu
              mehr Sicherheit im Wasser – individuell, wertschätzend und ohne Leistungsdruck.
            </p>
            <ul className="mt-6 grid gap-2 text-sm sm:grid-cols-2">
              {[
                `Geplanter Start: ${ADULT_COURSE_START_LABEL}`,
                "Samstags in der Sportschule Hennef",
                "10 Termine mit jeweils 45 Minuten Wasserzeit",
                `${adult.price_member ?? ADULT_COURSE_PRICE_MEMBER} € für Mitglieder / ${adult.price_non_member ?? ADULT_COURSE_PRICE_NON_MEMBER} € für Nichtmitglieder`,
              ].map((t) => (
                <li key={t} className="flex gap-2">
                  <CheckCircle2 className="h-5 w-5 text-success shrink-0" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Button asChild variant="accent" size="lg">
                <Link to="/kurse/$slug" params={{ slug: ADULT_COURSE_SLUG }}>
                  Erwachsenenschwimmen entdecken <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
              <span className="text-sm text-muted-foreground">
                Unverbindliche Interessenbekundung – die Anmeldung ist noch nicht geöffnet.
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Safety section */}
      <section className="container mx-auto px-4 py-20 grid lg:grid-cols-2 gap-12 items-center">
        <div className="relative">
          <img
            src={kids}
            alt="Kinder im Schwimmkurs (KI-generierte Illustration)"
            className="rounded-3xl shadow-card"
            width={1280}
            height={896}
            loading="lazy"
          />
          <div className="absolute -bottom-6 -right-6 bg-accent text-accent-foreground rounded-2xl p-5 shadow-glow hidden md:block">
            <div className="font-display font-bold text-3xl">100%</div>
            <div className="text-xs font-semibold">Kinderschutzkonzept</div>
          </div>
          <AiImageNotice className="mt-4" />
        </div>

        <div>
          <div className="text-accent font-semibold uppercase tracking-wider text-sm mb-3">
            Sicherheit & Schutz
          </div>
          <h2 className="text-4xl md:text-5xl font-bold text-primary-deep mb-6">
            Vertrauen ist unsere Grundlage
          </h2>
          <p className="text-muted-foreground text-lg leading-relaxed mb-6">
            Unsere Übungsleiter*innen verfügen über erweiterte Führungszeugnisse,
            Rettungsschwimmer-Qualifikation und werden regelmäßig zum Kinderschutz geschult. Klare
            Verhaltensregeln und das Vier-Augen-Prinzip sind für uns selbstverständlich.
          </p>
          <ul className="space-y-3 mb-8">
            {[
              "Erweitertes Führungszeugnis aller Trainer*innen",
              "Rettungsschwimmer- und Erste-Hilfe-Pflicht",
              "Vier-Augen-Prinzip & klares Verhaltensregelwerk",
              "Fotografie-/Filmverbot ohne ausdrückliche Einwilligung",
            ].map((i) => (
              <li key={i} className="flex gap-3">
                <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
                <span>{i}</span>
              </li>
            ))}
          </ul>
          <DosbLicenseBadge className="mb-8" />
          <Button asChild variant="default" size="lg">
            <Link to="/sicherheit">Mehr zum Kinderschutz</Link>
          </Button>
        </div>
      </section>

      <ReviewsTeaser reviews={reviews} />

      {/* CTA */}
      <section className="container mx-auto px-4 pb-20">
        <div className="bg-hero rounded-3xl p-10 md:p-16 text-white text-center shadow-card relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-64 h-64 bg-accent/20 rounded-full blur-3xl" />
          <Waves className="h-12 w-12 mx-auto text-accent mb-4 relative" />
          <h2 className="font-display text-3xl md:text-5xl font-bold mb-4 relative text-balance">
            Bereit, sicher schwimmen zu lernen?
          </h2>
          <p className="text-white/85 text-lg max-w-2xl mx-auto mb-8 relative">
            Setzen Sie Ihr Kind auf die Warteliste oder werden Sie Mitglied im Verein.
          </p>
          <div className="flex flex-wrap gap-3 justify-center relative">
            <Button asChild variant="accent" size="xl">
              <Link to="/warteliste" search={{ programm: undefined }}>
                {LABELS.waitlistCta}
              </Link>
            </Button>
            <Button asChild variant="heroOutline" size="xl">
              <Link to="/kontakt">
                <MapPin className="mr-1 h-4 w-4" />
                Kontakt aufnehmen
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
