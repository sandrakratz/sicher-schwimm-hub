import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useFormTracking } from "@/lib/analytics/forms";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PublicLayout } from "@/components/PublicLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { HoneypotField, SubmitButton } from "@/components/form-support";
import { toast } from "sonner";
import { CalendarDays, CheckCircle2, ChevronRight, ListOrdered } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { joinWaitlist } from "@/lib/waitlist.functions";
import { listCoursePrograms } from "@/lib/courses-public.functions";
import { formatTermRange, freeSlotsText } from "@/components/public/course-page-helpers";
import { addDaysIso, formatDateBerlin } from "@/lib/format";
import { useContactDefaults } from "@/hooks/use-contact-defaults";

export const Route = createFileRoute("/warteliste")({
  validateSearch: (search: Record<string, unknown>) => ({
    programm: typeof search["programm"] === "string" ? (search["programm"] as string) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Warteliste Schwimmkurs Hennef | Sicher Schwimmen e.V." },
      {
        name: "description",
        content:
          "Tragen Sie Ihr Kind unverbindlich auf die Warteliste für unsere Schwimmkurse in Hennef und im Rhein-Sieg-Kreis ein – wir melden uns automatisch, sobald ein Platz frei wird.",
      },
      { property: "og:title", content: "Warteliste für Schwimmkurse – Sicher Schwimmen e.V." },
      {
        property: "og:description",
        content:
          "Automatische Platzvergabe: Sobald ein Kursplatz frei wird, erhalten Sie ein Angebot per E-Mail.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: "https://sicher-schwimmen.com/warteliste" },
    ],
    links: [{ rel: "canonical", href: "https://sicher-schwimmen.com/warteliste" }],
  }),
  component: WaitlistPage,
});

type FreeTerms = {
  programName: string;
  slug: string;
  /** Warteliste nur für Kurse mit Beginn ab diesem Tag (Tag nach dem letzten freien Termin). */
  availableFrom: string | null;
  terms: Array<{
    id: string;
    startsOn: string | null;
    endsOn: string | null;
    schedule: string | null;
    freeSlots: number | null;
  }>;
};

/**
 * Hinweis bei freien Plätzen: Erst direkt buchen. Die Warteliste gilt dann nur für Kurse, die nach
 * dem letzten freien Termin beginnen, nicht als Reserve für schon ausgebuchte Termine.
 */
function FreeTermsNotice({ free, checked }: { free: FreeTerms; checked: boolean }) {
  return (
    <div className="mb-6 rounded-xl border-2 border-accent bg-accent/10 p-5" role="status">
      <p className="font-display text-lg font-bold text-primary-deep">
        Für „{free.programName}“ sind noch Plätze frei
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {checked
          ? "Für Ihr Kind gibt es einen passenden Termin mit freien Plätzen. Bitte buchen Sie direkt:"
          : "Bitte buchen Sie einen freien Termin direkt:"}
      </p>
      <ul className="mt-3 space-y-2">
        {free.terms.map((t) => (
          <li key={t.id} className="flex items-start gap-2 text-sm">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>
              <span className="font-semibold">{formatTermRange(t.startsOn, t.endsOn)}</span>
              {t.schedule ? ` · ${t.schedule}` : ""}
              {t.freeSlots != null ? ` · noch ${freeSlotsText(t.freeSlots)}` : ""}
            </span>
          </li>
        ))}
      </ul>
      <Button asChild variant="accent" className="mt-4">
        <Link to="/kurse/$slug" params={{ slug: free.slug }}>
          Termin wählen &amp; buchen <ChevronRight className="h-4 w-4" />
        </Link>
      </Button>
      {free.availableFrom && (
        <p className="mt-4 text-sm text-muted-foreground">
          Passt Ihnen keiner dieser Termine? Dann können Sie Ihr Kind unten auf die Warteliste für
          Kurse mit Beginn <strong>ab {formatDateBerlin(free.availableFrom)}</strong> setzen. Für
          frühere, bereits ausgebuchte Termine führen wir keine Warteliste.
        </p>
      )}
    </div>
  );
}

function WaitlistPage() {
  const search = useSearch({ from: "/warteliste" });
  const ft = useFormTracking("warteliste");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Vom Server bestätigt: Für dieses Kind gibt es einen buchbaren Termin (Alter geprüft)
  const [serverFree, setServerFree] = useState<FreeTerms | null>(null);
  // Eingetragen nur für spätere Kurse (für die Bestätigungsseite)
  const [doneFrom, setDoneFrom] = useState<string | null>(null);

  const { data: programs } = useQuery({
    queryKey: ["public-programs"],
    queryFn: async () => {
      const { data } = await supabase
        .from("course_programs")
        .select("id,name,slug")
        .eq("is_public", true)
        .eq("waitlist_open", true)
        .order("sort_order");
      return data ?? [];
    },
  });

  // Freie Plätze je Angebot (gleiche Berechnung wie auf den Kursseiten)
  const { data: offers } = useQuery({
    queryKey: ["public-course-programs"],
    queryFn: () => listCoursePrograms(),
  });

  const preselected = programs?.find((p) => p.slug === search.programm)?.id;
  const currentId = selectedId ?? preselected ?? null;
  const currentOffer = offers?.find((o) => o.id === currentId);
  const openTerms = currentOffer?.terms.filter((t) => !t.is_full) ?? [];
  const lastFreeStart = openTerms
    .map((t) => t.starts_on)
    .filter((d): d is string => !!d)
    .sort()
    .at(-1);
  const openFree: FreeTerms | null =
    currentOffer && currentOffer.bookable && openTerms.length > 0
      ? {
          programName: currentOffer.name,
          slug: currentOffer.slug,
          availableFrom: lastFreeStart ? addDaysIso(lastFreeStart, 1) : null,
          terms: openTerms.map((t) => ({
            id: t.id,
            startsOn: t.starts_on,
            endsOn: t.ends_on,
            schedule: t.schedule,
            freeSlots: t.free_slots,
          })),
        }
      : null;
  const notice = serverFree ?? openFree;
  const { defaults, ready } = useContactDefaults();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (String(fd.get("website") || "").trim() !== "") {
      setDone(true);
      return;
    }
    if (!String(fd.get("program_id") || "").trim()) {
      ft.invalid(["program_id"]);
      toast.error("Bitte wählen Sie den gewünschten Kurs aus.");
      return;
    }
    if (!String(fd.get("swimming_level") || "").trim()) {
      ft.invalid(["swimming_level"]);
      toast.error("Bitte geben Sie das Schwimmlevel des Kindes an.");
      return;
    }
    const memberValue = String(fd.get("is_member") || "");
    if (memberValue !== "ja" && memberValue !== "nein") {
      ft.invalid(["is_member"]);
      toast.error("Bitte geben Sie an, ob Ihr Kind bereits Vereinsmitglied ist.");
      return;
    }
    if (fd.get("gdpr_consent") !== "on") {
      ft.invalid(["gdpr_consent"]);
      toast.error("Bitte bestätigen Sie die Datenschutzhinweise.");
      return;
    }
    if (fd.get("contact_permission") !== "on") {
      ft.invalid(["contact_permission"]);
      toast.error("Bitte stimmen Sie der Kontaktaufnahme zu.");
      return;
    }
    ft.attempt();
    setLoading(true);
    try {
      const res = await joinWaitlist({
        data: {
          programId: (String(fd.get("program_id") || "") || null) as string | null,
          parentName:
            `${String(fd.get("parent_first_name") || "").trim()} ${String(fd.get("parent_last_name") || "").trim()}`.trim(),
          parentEmail: String(fd.get("parent_email") || ""),
          parentPhone: String(fd.get("parent_phone") || ""),
          childName:
            `${String(fd.get("child_first_name") || "").trim()} ${String(fd.get("child_last_name") || "").trim()}`.trim(),
          childDob: String(fd.get("child_dob") || ""),
          swimmingLevel: String(fd.get("swimming_level") || ""),
          isMember: memberValue === "ja",
          notes: String(fd.get("notes") || ""),
          gdprConsent: true,
          contactPermission: true,
          laterOnly: Boolean(notice?.availableFrom),
        },
      });
      if (!res.ok && "freeTerms" in res && res.freeTerms) {
        ft.failed("freie_plaetze");
        setServerFree(res.freeTerms);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (!res.ok) {
        ft.failed("abgelehnt");
        toast.error("Eintrag nicht möglich. Bitte wenden Sie sich an info@sicher-schwimmen.com.");
        return;
      }
      ft.succeeded();
      setDoneFrom(notice?.availableFrom ?? null);
      setDone(true);
    } catch (err) {
      console.error(err);
      ft.failed("speichern_fehlgeschlagen");
      toast.error("Eintrag konnte nicht gespeichert werden. Bitte später erneut versuchen.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <PublicLayout>
        <section className="container mx-auto max-w-xl px-4 py-24 text-center">
          <CheckCircle2 className="mx-auto mb-6 h-16 w-16 text-success" />
          <h1 className="mb-4 font-display text-4xl font-bold text-primary-deep">
            Sie stehen auf der Warteliste
          </h1>
          <p className="text-lg text-muted-foreground">
            Wir haben Ihnen eine Bestätigung per E-Mail geschickt.
            {doneFrom
              ? ` Sie warten auf Kurse mit Beginn ab ${formatDateBerlin(doneFrom)}.`
              : ""}{" "}
            Sobald ein Platz frei wird, erhalten Sie automatisch ein Platzangebot mit Zusage-Link.
          </p>
          <p className="mt-6 text-sm text-muted-foreground">
            <Link to="/kurse" className="underline">
              Zurück zur Kursübersicht
            </Link>
          </p>
        </section>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <section className="container mx-auto max-w-3xl px-4 py-12 md:py-16">
        <div className="mb-8 text-center">
          <ListOrdered className="mx-auto mb-4 h-10 w-10 text-primary" />
          <h1 className="font-display text-3xl font-bold text-primary-deep md:text-4xl">
            Warteliste
          </h1>
          <p className="mt-3 text-muted-foreground">
            Tragen Sie Ihr Kind unverbindlich ein. Sobald in einem passenden Kurs ein Platz frei
            wird, erhalten Sie automatisch ein Platzangebot per E-Mail. Aktive Vereinsmitglieder
            werden bevorzugt berücksichtigt, danach gilt die Reihenfolge des Eingangs.
          </p>
        </div>

        {notice && <FreeTermsNotice free={notice} checked={Boolean(serverFree)} />}

        <Card>
          <CardContent className="pt-6">
            {!ready ? (
              <p className="py-6 text-center text-muted-foreground">Formular wird vorbereitet…</p>
            ) : (
              <form onSubmit={onSubmit} {...ft.formProps} className="space-y-5">
                <HoneypotField />

                {defaults.signedIn && (
                  <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">
                    Ihre bekannten Kontaktdaten sind bereits eingetragen – bitte nur noch prüfen und
                    ergänzen.
                  </p>
                )}

                <div className="space-y-2">
                  <Label htmlFor="program_id">Gewünschter Kurs *</Label>
                  <select
                    id="program_id"
                    name="program_id"
                    required
                    value={currentId ?? ""}
                    onChange={(e) => {
                      setSelectedId(e.target.value || null);
                      setServerFree(null);
                    }}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="" disabled>
                      Bitte Kurs auswählen
                    </option>
                    {(programs ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="child_first_name">Vorname des Kindes *</Label>
                    <Input id="child_first_name" name="child_first_name" required maxLength={60} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="child_last_name">Nachname des Kindes *</Label>
                    <Input id="child_last_name" name="child_last_name" required maxLength={60} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="child_dob">Geburtsdatum des Kindes *</Label>
                    <Input id="child_dob" name="child_dob" type="date" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="parent_first_name">Vorname Elternteil *</Label>
                    <Input
                      id="parent_first_name"
                      name="parent_first_name"
                      required
                      maxLength={60}
                      defaultValue={defaults.firstName}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="parent_last_name">Nachname Elternteil *</Label>
                    <Input
                      id="parent_last_name"
                      name="parent_last_name"
                      required
                      maxLength={60}
                      defaultValue={defaults.lastName}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="parent_email">E-Mail *</Label>
                    <Input
                      id="parent_email"
                      name="parent_email"
                      type="email"
                      required
                      maxLength={200}
                      defaultValue={defaults.email}
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="parent_phone">Telefon *</Label>
                    <Input
                      id="parent_phone"
                      name="parent_phone"
                      required
                      minLength={5}
                      maxLength={60}
                      defaultValue={defaults.phone}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="swimming_level">Schwimmlevel des Kindes *</Label>
                    <select
                      id="swimming_level"
                      name="swimming_level"
                      required
                      defaultValue=""
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="" disabled>
                        Bitte auswählen
                      </option>
                      <option value="Keine Wassererfahrung">Keine Wassererfahrung</option>
                      <option value="Wassergewöhnt, kann nicht schwimmen">
                        Wassergewöhnt, kann nicht schwimmen
                      </option>
                      <option value="Erste Schwimmversuche">Erste Schwimmversuche</option>
                      <option value="Seepferdchen">Seepferdchen vorhanden</option>
                      <option value="Sicherer Schwimmer">Sicherer Schwimmer</option>
                      <option value="Bronze">Schwimmabzeichen Bronze vorhanden</option>
                      <option value="Silber">Schwimmabzeichen Silber vorhanden</option>
                      <option value="Gold">Schwimmabzeichen Gold vorhanden</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="is_member">Vereinsmitglied? *</Label>
                    <select
                      id="is_member"
                      name="is_member"
                      required
                      defaultValue={
                        defaults.isMember === null ? "" : defaults.isMember ? "ja" : "nein"
                      }
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="" disabled>
                        Bitte auswählen
                      </option>
                      <option value="ja">Ja, wir sind Mitglied</option>
                      <option value="nein">Nein</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="notes">Anmerkungen (optional)</Label>
                  <Textarea id="notes" name="notes" rows={4} maxLength={2000} />
                  <p className="text-xs text-muted-foreground">
                    Bitte machen Sie hier keine Gesundheitsangaben. Diese erfragen wir erst bei der
                    Buchung, mit Ihrer gesonderten Einwilligung.
                  </p>
                </div>

                <div className="flex items-start gap-3">
                  <Checkbox id="gdpr_consent" name="gdpr_consent" />
                  <Label htmlFor="gdpr_consent" className="text-sm font-normal leading-relaxed">
                    Ich habe die{" "}
                    <Link to="/datenschutz" className="underline">
                      Datenschutzhinweise
                    </Link>{" "}
                    gelesen und bin mit der Speicherung meiner Daten zur Bearbeitung der Warteliste
                    einverstanden. *
                  </Label>
                </div>

                <div className="flex items-start gap-3">
                  <Checkbox id="contact_permission" name="contact_permission" />
                  <Label
                    htmlFor="contact_permission"
                    className="text-sm font-normal leading-relaxed"
                  >
                    Ich bin damit einverstanden, dass der Verein mich per E-Mail oder Telefon zu
                    Kursplätzen kontaktiert. *
                  </Label>
                </div>

                <SubmitButton loading={loading}>
                  {notice?.availableFrom
                    ? `Auf die Warteliste für Kurse ab ${formatDateBerlin(notice.availableFrom)}`
                    : "Auf die Warteliste setzen"}
                </SubmitButton>
              </form>
            )}
          </CardContent>
        </Card>
      </section>
    </PublicLayout>
  );
}
