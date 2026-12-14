import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarDays, CheckCircle2, MapPin, XCircle } from "lucide-react";
import { PublicLayout } from "@/components/PublicLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AdultBookingDialog,
  type BookingPrefill,
  type BookingSuccess,
} from "@/components/AdultBookingDialog";
import { ChildBookingDialog } from "@/components/public/ChildBookingDialog";
import {
  BlockedBookingDialog,
  BookingResultDialog,
} from "@/components/public/BookingOutcomeDialogs";
import { formatTermRange, MEMBER_DISCOUNT_NOTE } from "@/components/public/course-page-helpers";
import { getFollowupOffer, stopFollowupMails } from "@/lib/course-followup.functions";
import { joinWaitlist } from "@/lib/waitlist.functions";
import type { CourseProgram, CourseTerm } from "@/lib/courses-public.functions";
import { formatPrice, todayBerlinIso } from "@/lib/format";

export const Route = createFileRoute("/folgekurs")({
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search["token"] === "string" ? (search["token"] as string) : "",
    abbestellen: search["abbestellen"] === 1 || search["abbestellen"] === "1" ? 1 : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Wie geht es weiter? | Sicher Schwimmen e.V." },
      {
        name: "description",
        content: "Passende Folgekurse nach Ihrem Schwimmkurs, direkt buchen.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: FollowupPage,
});

type Offer = Extract<Awaited<ReturnType<typeof getFollowupOffer>>, { found: true }>;

/** „Anna Maria Beispiel“ → Vorname „Anna Maria“, Nachname „Beispiel“ */
function splitName(full: string): { first: string; last: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return { first: parts[0] ?? "", last: "" };
  return { first: parts.slice(0, -1).join(" "), last: parts[parts.length - 1]! };
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <PublicLayout>
      <section className="container mx-auto max-w-2xl px-4 py-12">{children}</section>
    </PublicLayout>
  );
}

function FollowupPage() {
  const { token, abbestellen } = useSearch({ from: "/folgekurs" });
  const { data, isLoading } = useQuery({
    queryKey: ["followup-offer", token],
    enabled: token.length >= 20,
    retry: 1,
    queryFn: () => getFollowupOffer({ data: { token } }),
  });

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
          Zu diesem Link finden wir keine Buchung mehr. Alle Kurse finden Sie unter{" "}
          <Link to="/kurse" className="text-primary underline">
            Kurse
          </Link>
          . Bei Fragen erreichen Sie uns unter info@sicher-schwimmen.com.
        </p>
      </Frame>
    );
  }
  if (abbestellen) return <OptOut token={token} already={data.optedOut} />;
  return <Offers token={token} offer={data} />;
}

function OptOut({ token, already }: { token: string; already: boolean }) {
  const [done, setDone] = useState(already);
  const [busy, setBusy] = useState(false);
  // Erst per Knopf, nicht schon beim Öffnen: Virenscanner öffnen Links in Mails automatisch.
  async function stop() {
    setBusy(true);
    try {
      const r = await stopFollowupMails({ data: { token } });
      if (r.ok) setDone(true);
      else
        toast.error(
          "Das hat nicht geklappt. Bitte schreiben Sie uns an info@sicher-schwimmen.com.",
        );
    } catch {
      toast.error("Das hat nicht geklappt. Bitte versuchen Sie es später erneut.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Frame>
      <h1 className="font-display text-3xl font-bold text-primary-deep">
        Kursempfehlungen abbestellen
      </h1>
      {done ? (
        <p className="mt-4 flex items-start gap-2 text-muted-foreground">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
          Erledigt: Wir schicken Ihnen keine Kursempfehlungen mehr per E-Mail. Buchungs-, Termin-
          und Zahlungsmails erhalten Sie weiterhin.
        </p>
      ) : (
        <>
          <p className="mt-3 text-muted-foreground">
            Nach Kursende empfehlen wir per E-Mail passende Folgekurse. Möchten Sie das nicht mehr?
            Buchungs-, Termin- und Zahlungsmails erhalten Sie weiterhin.
          </p>
          <Button className="mt-6" disabled={busy} onClick={stop}>
            Keine Kursempfehlungen mehr senden
          </Button>
        </>
      )}
    </Frame>
  );
}

function Offers({ token, offer }: { token: string; offer: Offer }) {
  const [booking, setBooking] = useState<{ program: CourseProgram; term: CourseTerm } | null>(null);
  const [result, setResult] = useState<BookingSuccess | null>(null);
  const [blocked, setBlocked] = useState(false);

  const parent = splitName(offer.parentName);
  const child = splitName(offer.childName);
  const prefill: BookingPrefill = {
    parentFirstName: parent.first,
    parentLastName: parent.last,
    email: offer.email,
    phone: offer.phone,
    street: offer.street,
    zip: offer.zip,
    city: offer.city,
    isMember: offer.isMember,
    childFirstName: child.first,
    childLastName: child.last,
    childDob: offer.childDob ?? "",
  };
  const who = offer.adult ? "Sie" : child.first || offer.childName;
  const bookable = offer.suggestions.filter((s) => s.terms.length);
  const waitlist = offer.suggestions.filter((s) => s.waitlist);
  const Dialog = offer.adult ? AdultBookingDialog : ChildBookingDialog;

  return (
    <Frame>
      <h1 className="font-display text-3xl font-bold text-primary-deep">
        Wie geht es für {who} weiter?
      </h1>
      {offer.lastCourse && (
        <p className="mt-2 text-muted-foreground">Zuletzt bei uns: {offer.lastCourse}</p>
      )}

      {offer.alreadyBooked && (
        <Card className="mt-6">
          <CardContent className="flex items-start gap-2 pt-6">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
            <p>
              {offer.adult ? "Sie sind" : `${who} ist`} schon für den nächsten Kurs angemeldet. Wir
              freuen uns auf das Wiedersehen!
            </p>
          </CardContent>
        </Card>
      )}

      {bookable.map((s) => (
        <Card key={s.program.id} className="mt-6">
          <CardContent className="space-y-4 pt-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-primary-deep">
                {s.program.name}
              </h2>
              {s.program.age_range && (
                <p className="text-sm text-muted-foreground">{s.program.age_range}</p>
              )}
            </div>
            <ul className="space-y-3">
              {s.terms.map((t) => {
                const price = t.price_non_member ?? s.program.price_non_member;
                const member = t.price_member ?? s.program.price_member;
                return (
                  <li
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
                  >
                    <div className="space-y-0.5 text-sm">
                      <p className="flex items-center gap-1.5 font-semibold">
                        <CalendarDays className="h-4 w-4" />
                        {formatTermRange(t.starts_on, t.ends_on)}
                      </p>
                      {t.schedule && <p>{t.schedule}</p>}
                      {t.location && (
                        <p className="flex items-center gap-1.5 text-muted-foreground">
                          <MapPin className="h-4 w-4" />
                          {t.location}
                        </p>
                      )}
                      {price != null && (
                        <p className="text-muted-foreground">
                          {formatPrice(price)}
                          {member != null && member !== price
                            ? ` · Mitglieder ${formatPrice(member)}`
                            : ""}
                        </p>
                      )}
                    </div>
                    <Button
                      variant="accent"
                      onClick={() => setBooking({ program: s.program, term: t })}
                    >
                      Diesen Termin buchen
                    </Button>
                  </li>
                );
              })}
            </ul>
            <p className="text-xs text-muted-foreground">
              Ihre Angaben sind schon ausgefüllt. Sie prüfen sie im nächsten Schritt und bestätigen
              die Buchung. {MEMBER_DISCOUNT_NOTE}
            </p>
          </CardContent>
        </Card>
      ))}

      {!bookable.length && waitlist.length > 0 && (
        <WaitlistCard offer={offer} programs={waitlist.map((s) => s.program)} childFirst={who} />
      )}

      {!offer.alreadyBooked && !offer.suggestions.length && (
        <Card className="mt-6">
          <CardContent className="pt-6">
            <p>
              Gerade haben wir keinen passenden Folgekurs mit freien Plätzen. Alle Kurse finden Sie
              unter{" "}
              <Link to="/kurse" className="text-primary underline">
                Kurse
              </Link>
              , den passenden Kurs zeigt Ihnen der{" "}
              <Link to="/kursfinder" className="text-primary underline">
                Kursfinder
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      )}

      <p className="mt-10 text-xs text-muted-foreground">
        Keine Kursempfehlungen mehr per E-Mail?{" "}
        <Link to="/folgekurs" search={{ token, abbestellen: 1 }} className="underline">
          Hier abbestellen
        </Link>
      </p>

      {booking && (
        <Dialog
          program={booking.program}
          term={booking.term}
          initial={prefill}
          origin="folgekurs"
          onClose={() => setBooking(null)}
          onSuccess={(r) => {
            setBooking(null);
            setResult(r);
          }}
          onBlocked={() => {
            setBooking(null);
            setBlocked(true);
          }}
        />
      )}
      <BlockedBookingDialog open={blocked} onClose={() => setBlocked(false)} />
      <BookingResultDialog result={result} onClose={() => setResult(null)} />
    </Frame>
  );
}

/** Kein freier Platz: mit einem Klick auf die Warteliste (Angaben aus der letzten Buchung). */
function WaitlistCard({
  offer,
  programs,
  childFirst,
}: {
  offer: Offer;
  programs: CourseProgram[];
  childFirst: string;
}) {
  const [programId, setProgramId] = useState(programs[0]!.id);
  const [parentName, setParentName] = useState(offer.parentName);
  const [phone, setPhone] = useState(offer.phone);
  const [dob, setDob] = useState(offer.childDob ?? "");
  const [privacy, setPrivacy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const names = programs.map((p) => p.name).join(" oder ");

  if (offer.adult) {
    return (
      <Card className="mt-6">
        <CardContent className="pt-6">
          <p>
            Passend wäre als Nächstes {names}. Zurzeit sind dort alle Plätze belegt. Schreiben Sie
            uns gern an info@sicher-schwimmen.com, dann melden wir uns, sobald ein Platz frei wird.
          </p>
        </CardContent>
      </Card>
    );
  }

  async function join() {
    if (!privacy) return toast.error("Bitte bestätigen Sie die Datenschutzhinweise.");
    setBusy(true);
    try {
      const r = (await joinWaitlist({
        data: {
          programId,
          parentName,
          parentEmail: offer.email,
          parentPhone: phone,
          childName: offer.childName,
          childDob: dob,
          swimmingLevel: `Zuletzt bei uns: ${offer.lastCourse || "Kurs"}`,
          isMember: offer.isMember,
          notes: "",
          gdprConsent: true,
          contactPermission: true,
          origin: "folgekurs",
        },
      })) as { ok: boolean; blocked?: boolean; duplicate?: boolean; freeTerms?: unknown };
      if (r.ok) {
        setDone(
          r.duplicate
            ? `${childFirst} steht bereits auf unserer Warteliste. Wir melden uns, sobald ein Platz frei wird.`
            : `${childFirst} steht jetzt auf der Warteliste. Eine Bestätigung ist per E-Mail unterwegs.`,
        );
      } else if (r.blocked) {
        setDone("Bitte melden Sie sich bei uns unter info@sicher-schwimmen.com.");
      } else if (r.freeTerms) {
        // Inzwischen ist ein Platz frei geworden: Seite neu laden, dann erscheint der Termin zum Buchen
        toast.info("Inzwischen ist ein Platz frei. Die Seite wird neu geladen.");
        window.location.reload();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Das hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="mt-6">
      <CardContent className="space-y-4 pt-6">
        <h2 className="font-display text-2xl font-bold text-primary-deep">{names}</h2>
        {done ? (
          <p className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
            {done}
          </p>
        ) : (
          <>
            <p>
              Zurzeit sind alle Plätze belegt. Gern setzen wir {childFirst} auf die Warteliste; wir
              melden uns, sobald ein Platz frei wird.
            </p>
            {programs.length > 1 && (
              <div className="space-y-2">
                {programs.map((p) => (
                  <label key={p.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="program"
                      checked={programId === p.id}
                      onChange={() => setProgramId(p.id)}
                    />
                    {p.name}
                  </label>
                ))}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="fk-parent">Ihr Vor- und Nachname *</Label>
                <Input
                  id="fk-parent"
                  value={parentName}
                  maxLength={120}
                  onChange={(e) => setParentName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fk-phone">Telefon *</Label>
                <Input
                  id="fk-phone"
                  type="tel"
                  value={phone}
                  maxLength={60}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              {!offer.childDob && (
                <div className="space-y-1.5">
                  <Label htmlFor="fk-dob">Geburtsdatum von {childFirst} *</Label>
                  <Input
                    id="fk-dob"
                    type="date"
                    value={dob}
                    max={todayBerlinIso()}
                    onChange={(e) => setDob(e.target.value)}
                  />
                </div>
              )}
            </div>
            <div className="flex items-start gap-2">
              <Checkbox
                id="fk-privacy"
                checked={privacy}
                onCheckedChange={(v) => setPrivacy(!!v)}
              />
              <Label htmlFor="fk-privacy" className="text-sm font-normal leading-snug">
                Ich habe die{" "}
                <Link to="/datenschutz" className="text-primary underline" target="_blank">
                  Datenschutzhinweise
                </Link>{" "}
                gelesen und bin einverstanden, dass Sie mich zu einem freien Platz per E-Mail oder
                Telefon kontaktieren. *
              </Label>
            </div>
            <Button variant="accent" disabled={busy} onClick={join}>
              Auf die Warteliste setzen
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
