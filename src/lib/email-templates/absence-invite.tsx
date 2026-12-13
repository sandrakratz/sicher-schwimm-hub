import * as React from "react";
import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { TemplateEntry } from "./registry";
import { ORG } from "@/lib/billing-config";
import { KRANK_MELDEN_URL } from "./course-blocks";

interface Child {
  name?: string | null;
  course?: string | null;
  url: string;
}

interface Props {
  children_links?: Child[];
}

const Email = (p: Props) => {
  const list = p.children_links ?? [];
  return (
    <Html lang="de">
      <Head />
      <Preview>Neu: Kind krank melden mit einem Klick auf unserer Webseite</Preview>
      <Body
        style={{ backgroundColor: "#ffffff", fontFamily: "Arial, sans-serif", color: "#0f172a" }}
      >
        <Container style={{ padding: "24px", maxWidth: "600px" }}>
          <Text style={{ margin: "3px 0", fontWeight: "bold", fontSize: "16px" }}>{ORG.name}</Text>
          <Heading style={{ color: "#0c4a6e", fontSize: "20px", marginTop: "18px" }}>
            Neu: Kind krank melden auf unserer Webseite
          </Heading>
          <Text>Liebe Eltern,</Text>
          <Text>
            wenn Ihr Kind an einem Kurstermin nicht teilnehmen kann, zum Beispiel wegen Krankheit,
            melden Sie es ab sofort ganz einfach selbst ab: Auf{" "}
            <Link href={KRANK_MELDEN_URL} style={{ color: "#0c4a6e" }}>
              sicher-schwimmen.com
            </Link>{" "}
            steht oben auf jeder Seite der Knopf <strong>„Kind krank melden“</strong> (am Handy
            „Krank melden“).
          </Text>
          <Text>
            Beim ersten Mal geben Sie die E-Mail-Adresse ein, an die diese Mail ging, und das
            Geburtsdatum Ihres Kindes. Danach sehen Sie sofort die nächsten Termine und tippen auf
            „Abmelden“. Ihr Handy kann sich das merken, dann genügt beim nächsten Mal ein Klick. Die
            Trainer sehen die Abmeldung sofort. Sie brauchen kein Konto und müssen keinen Grund
            angeben.
          </Text>
          {list.length > 0 && (
            <>
              <Text style={{ marginBottom: "4px" }}>
                Oder Sie nutzen direkt Ihren persönlichen Link:
              </Text>
              <Section
                style={{
                  padding: "12px 16px",
                  backgroundColor: "#f0f9ff",
                  borderRadius: "8px",
                  border: "1px solid #bae6fd",
                }}
              >
                {list.map((c, i) => (
                  <Text key={`${c.url}-${i}`} style={{ margin: "6px 0" }}>
                    <Link href={c.url} style={{ color: "#0c4a6e", fontWeight: "bold" }}>
                      {c.name ? `${c.name} abmelden` : "Kind abmelden"}
                    </Link>
                    {c.course ? <span style={{ color: "#475569" }}> · {c.course}</span> : null}
                  </Text>
                ))}
              </Section>
            </>
          )}
          <Text style={{ fontSize: "13px", color: "#475569" }}>
            Die Links gehören nur zu Ihrer Buchung – bitte nicht weitergeben. Eine Abmeldung ändert
            nichts an der Kursgebühr.
          </Text>
          <Text style={{ marginTop: "16px" }}>Herzliche Grüße</Text>
          <Text style={{ margin: "3px 0" }}>{ORG.signatory}</Text>
          <Text style={{ margin: "3px 0", fontSize: "12px", color: "#475569" }}>{ORG.name}</Text>
        </Container>
      </Body>
    </Html>
  );
};

export const template = {
  component: Email,
  displayName: "Info: Kind krank melden (Eltern)",
  subject: "Neu: Kind krank melden mit einem Klick",
  previewData: {
    children_links: [
      {
        name: "Mia",
        course: "Seepferdchen Kurhaus",
        url: "https://sicher-schwimmen.com/abmelden?token=abc",
      },
    ],
  },
} satisfies TemplateEntry;
