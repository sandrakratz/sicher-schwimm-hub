import * as React from "react";
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { TemplateEntry } from "./registry";
import { formatDateBerlin } from "@/lib/format";
import { ORG } from "@/lib/billing-config";

type Suggestion = {
  program_name: string;
  waitlist: boolean;
  terms: Array<{ starts_on: string | null; schedule: string | null; location: string | null }>;
};

/** Nur der Vorname (alles ohne das letzte Wort), z. B. „Anna Lena Beispiel“ → „Anna Lena“. */
export function childFirstName(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Ihr Kind";
  return parts.length > 1 ? parts.slice(0, -1).join(" ") : parts[0];
}

interface Props {
  parent_name?: string | null;
  child_name?: string | null;
  course_name?: string | null;
  /** Erwachsenenkurs: Ansprache an die Teilnehmerin/den Teilnehmer selbst */
  adult?: boolean;
  is_member?: boolean;
  already_booked?: boolean;
  suggestions?: Suggestion[];
  offer_url?: string;
  /** Seite /rueckmeldung (Sterne und zwei Fragen, danach Bitte um Google-Bewertung) */
  feedback_url?: string;
  optout_url?: string;
  site_base_url?: string;
}

const row = { margin: "4px 0" } as const;
const button = {
  backgroundColor: "#0c4a6e",
  color: "#ffffff",
  padding: "12px 20px",
  borderRadius: "8px",
  fontWeight: "bold",
  textDecoration: "none",
} as const;
const buttonOutline = {
  ...button,
  backgroundColor: "#ffffff",
  color: "#0c4a6e",
  border: "2px solid #0c4a6e",
} as const;

const Email = (p: Props) => {
  const base = p.site_base_url || "https://sicher-schwimmen.com";
  const child = childFirstName(p.child_name);
  const suggestions = p.suggestions ?? [];
  const bookable = suggestions.filter((s) => s.terms.length);
  const waitlistOnly = !bookable.length && suggestions.some((s) => s.waitlist);
  return (
    <Html lang="de">
      <Head />
      <Preview>
        {p.adult ? "Danke für Ihre Teilnahme" : `Danke, dass ${child} dabei war`} – so geht es
        weiter
      </Preview>
      <Body
        style={{ backgroundColor: "#ffffff", fontFamily: "Arial, sans-serif", color: "#0f172a" }}
      >
        <Container style={{ padding: "24px", maxWidth: "600px" }}>
          <Heading style={{ color: "#0c4a6e" }}>
            {p.adult ? "Schön, dass Sie dabei waren!" : `Schön, dass ${child} dabei war!`}
          </Heading>
          <Text>{p.parent_name ? `Guten Tag ${p.parent_name},` : "Liebe Eltern,"}</Text>
          <Text>
            der Kurs{p.course_name ? ` „${p.course_name}“` : ""} ist zu Ende.{" "}
            {p.adult
              ? "Vielen Dank für Ihre Teilnahme, wir hoffen, es hat Ihnen Freude gemacht!"
              : `Vielen Dank, dass Sie uns ${child} anvertraut haben. Wir hoffen, es hat viel Spaß gemacht!`}
          </Text>

          {p.already_booked ? (
            <Text>
              {p.adult
                ? "Schön, dass Sie schon für den nächsten Kurs angemeldet sind. Wir freuen uns auf das Wiedersehen!"
                : `Schön, dass ${child} schon für den nächsten Kurs angemeldet ist. Wir freuen uns auf das Wiedersehen!`}
            </Text>
          ) : bookable.length ? (
            <Section style={{ backgroundColor: "#f0f9ff", padding: "16px", borderRadius: "8px" }}>
              <Heading as="h2" style={{ color: "#0c4a6e", fontSize: "18px", margin: "0 0 8px 0" }}>
                So kann es weitergehen
              </Heading>
              {bookable.map((s) => (
                <React.Fragment key={s.program_name}>
                  <Text style={{ ...row, marginTop: "10px" }}>
                    <strong>{s.program_name}</strong>
                  </Text>
                  {s.terms.map((t, i) => (
                    <Text key={i} style={row}>
                      ab {formatDateBerlin(t.starts_on)}
                      {t.schedule ? ` · ${t.schedule}` : ""}
                      {t.location ? ` · ${t.location}` : ""}
                    </Text>
                  ))}
                </React.Fragment>
              ))}
              <Text style={{ ...row, marginTop: "12px" }}>
                Ihre Angaben sind schon ausgefüllt, Sie müssen nur noch den Termin wählen und die
                Buchung bestätigen.
              </Text>
              {p.offer_url && (
                <Section style={{ marginTop: "14px" }}>
                  <Button href={p.offer_url} style={button}>
                    Folgekurs ansehen und buchen
                  </Button>
                </Section>
              )}
            </Section>
          ) : waitlistOnly ? (
            <Section style={{ backgroundColor: "#f0f9ff", padding: "16px", borderRadius: "8px" }}>
              <Heading as="h2" style={{ color: "#0c4a6e", fontSize: "18px", margin: "0 0 8px 0" }}>
                So kann es weitergehen
              </Heading>
              <Text style={row}>
                Passend wäre als Nächstes:{" "}
                <strong>{suggestions.map((s) => s.program_name).join(" oder ")}</strong>. Zurzeit
                sind dort alle Plätze belegt. Gern setzen wir {p.adult ? "Sie" : child} auf die
                Warteliste und melden uns, sobald ein Platz frei wird.
              </Text>
              {p.offer_url && (
                <Section style={{ marginTop: "14px" }}>
                  <Button href={p.offer_url} style={button}>
                    Auf die Warteliste
                  </Button>
                </Section>
              )}
            </Section>
          ) : (
            <Text>
              Alle aktuellen Kurse finden Sie unter{" "}
              <Link href={`${base}/kurse`} style={{ color: "#0c4a6e" }}>
                sicher-schwimmen.com/kurse
              </Link>
              .
            </Text>
          )}

          {!p.is_member && (
            <Text>
              Übrigens: Als Vereinsmitglied zahlen Sie günstigere Kursgebühren und können beim
              Mitgliederschwimmen mitmachen.{" "}
              <Link href={`${base}/mitgliedschaft`} style={{ color: "#0c4a6e" }}>
                Mehr zur Mitgliedschaft
              </Link>
            </Text>
          )}

          {p.feedback_url && (
            <>
              <Hr />
              <Text style={{ marginTop: "16px" }}>
                <strong>Wie hat es Ihnen gefallen?</strong>
              </Text>
              <Text style={row}>
                Ihre Meinung hilft uns, unsere Kurse noch besser zu machen: eine Bewertung mit
                Sternen und zwei kurze Fragen, das dauert etwa eine Minute.
              </Text>
              <Section style={{ marginTop: "12px" }}>
                <Button href={p.feedback_url} style={buttonOutline}>
                  Wie war&apos;s? (1 Minute)
                </Button>
              </Section>
            </>
          )}

          <Hr />
          <Text style={{ marginTop: "16px" }}>Herzliche Grüße</Text>
          <Text style={{ margin: "3px 0" }}>{ORG.signatory}</Text>
          <Text style={{ margin: "3px 0", fontSize: "12px", color: "#475569" }}>{ORG.name}</Text>

          {p.optout_url && (
            <Text style={{ fontSize: "12px", color: "#475569", marginTop: "20px" }}>
              Sie erhalten diese E-Mail, weil Sie bei uns einen Kurs gebucht haben. Möchten Sie
              keine Kursempfehlungen mehr von uns bekommen?{" "}
              <Link href={p.optout_url} style={{ color: "#475569" }}>
                Hier abbestellen
              </Link>
              . Buchungs-, Termin- und Zahlungsmails erhalten Sie weiterhin.
            </Text>
          )}
        </Container>
      </Body>
    </Html>
  );
};

export const template = {
  component: Email,
  subject: (d: Record<string, any>) =>
    d.adult
      ? "Danke für Ihre Teilnahme – wie geht es weiter?"
      : `Danke für den Kurs – wie geht es für ${childFirstName(d.child_name)} weiter?`,
  displayName: "Abschlussmail nach Kursende (Folgekurs)",
  previewData: {
    parent_name: "Erika Beispiel",
    child_name: "Max",
    course_name: "Wasserzeit im Kurhaus",
    is_member: false,
    suggestions: [
      {
        program_name: "Schwimmstarter",
        waitlist: false,
        terms: [
          { starts_on: "2027-02-06", schedule: "Sa 10:00–10:45 Uhr", location: "Kurhaus Hennef" },
          { starts_on: "2027-04-17", schedule: "Sa 10:00–10:45 Uhr", location: "Kurhaus Hennef" },
        ],
      },
    ],
    offer_url: "https://sicher-schwimmen.com/folgekurs?token=beispiel",
    feedback_url: "https://sicher-schwimmen.com/rueckmeldung?token=beispiel",
    optout_url: "https://sicher-schwimmen.com/folgekurs?token=beispiel&abbestellen=1",
  },
} satisfies TemplateEntry;
