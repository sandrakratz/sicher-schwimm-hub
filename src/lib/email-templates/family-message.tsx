import * as React from "react";
import { Body, Container, Head, Hr, Html, Link, Preview, Text } from "@react-email/components";
import type { TemplateEntry } from "./registry";
import { ORG } from "@/lib/billing-config";

interface Props {
  subject?: string;
  /** Vollständiger Text inkl. Anrede, so wie die Verwaltung ihn geschrieben hat */
  message?: string;
  /** Name der Person aus der Verwaltung, die schreibt */
  sender_name?: string | null;
}

// Einzelne Mail aus der Familienakte an eine Familie (freier Text).
const Email = (p: Props) => (
  <Html lang="de">
    <Head />
    <Preview>{p.subject ?? `Nachricht von ${ORG.name}`}</Preview>
    <Body style={{ backgroundColor: "#ffffff", fontFamily: "Arial, sans-serif", color: "#0f172a" }}>
      <Container style={{ padding: "24px", maxWidth: "600px" }}>
        <Text style={{ margin: "3px 0", fontWeight: "bold", fontSize: "16px" }}>{ORG.name}</Text>
        <Text style={{ whiteSpace: "pre-wrap", lineHeight: "1.5", marginTop: "18px" }}>
          {p.message ?? ""}
        </Text>
        <Text style={{ marginTop: "16px" }}>Herzliche Grüße</Text>
        <Text style={{ margin: "3px 0" }}>{p.sender_name || "Der Vorstand"}</Text>
        <Text style={{ margin: "3px 0" }}>{ORG.name}</Text>
        <Hr />
        <Text style={{ fontSize: "13px", color: "#475569" }}>
          Fragen? Antworten Sie einfach auf diese Mail oder schreiben Sie an{" "}
          <Link href={`mailto:${ORG.email}`}>{ORG.email}</Link>.
        </Text>
      </Container>
    </Body>
  </Html>
);

export const template = {
  component: Email,
  displayName: "Nachricht an eine Familie (aus der Familienakte)",
  subject: (d: Record<string, unknown>) =>
    (typeof d.subject === "string" && d.subject) || `Nachricht von ${ORG.name}`,
  previewData: {
    subject: "Rückfrage zur Anmeldung",
    message: "Guten Tag Frau Muster,\n\nkurze Rückfrage zur Anmeldung von Lina: …",
    sender_name: "Erika Beispiel",
  },
} satisfies TemplateEntry;
