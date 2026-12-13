import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";
import { PublicLayout } from "@/components/PublicLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { findAbsenceBookings, getAbsenceInfo, setAbsence } from "@/lib/absence.functions";

export const Route = createFileRoute("/abmelden")({
  validateSearch: (s) => z.object({ token: z.string().optional() }).parse(s),
  head: () => ({
    meta: [
      { title: "Kind krank melden – Sicher Schwimmen e.V." },
      {
        name: "description",
        content: "Melden Sie Ihr Kind für einzelne Kurstermine ab, zum Beispiel bei Krankheit.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Page,
});

type Info = Awaited<ReturnType<typeof getAbsenceInfo>>;

const TOKEN_RE = /^[a-f0-9]{20,80}$/;
/** Abmelde-Schlüssel der eigenen Kinder, nur auf diesem Gerät (siehe Datenschutzerklärung Nr. 11). */
const STORAGE_KEY = "ss-krankmeldung";

function readStored(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((t) => typeof t === "string" && TOKEN_RE.test(t)) : [];
  } catch {
    return [];
  }
}

function writeStored(tokens: string[]) {
  try {
    if (tokens.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Speicher gesperrt (z. B. privater Modus): dann eben ohne Merken.
  }
}

function dateLabel(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("de-DE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Berlin",
  });
}

const CONTACT_HINT = (
  <>
    Sie erreichen uns auch per Mail an{" "}
    <a href="mailto:kurse@sicher-schwimmen.com" className="text-primary underline">
      kurse@sicher-schwimmen.com
    </a>
    .
  </>
);

function Page() {
  const { token: urlToken } = Route.useSearch();
  const [tokens, setTokens] = useState<string[] | null>(null);
  const [remember, setRemember] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [urlInvalid, setUrlInvalid] = useState(false);

  useEffect(() => {
    const stored = readStored();
    const valid = urlToken && TOKEN_RE.test(urlToken) ? urlToken : null;
    if (urlToken && !valid) setUrlInvalid(true);
    const next = valid && !stored.includes(valid) ? [...stored, valid] : stored;
    if (next !== stored) writeStored(next);
    setTokens(next);
  }, [urlToken]);

  function addTokens(found: string[]) {
    const next = Array.from(new Set([...(tokens ?? []), ...found]));
    setTokens(next);
    if (remember) writeStored(next);
    setShowForm(false);
  }

  function dropToken(t: string) {
    if (t === urlToken) setUrlInvalid(true);
    setTokens((cur) => {
      const next = (cur ?? []).filter((x) => x !== t);
      writeStored(readStored().filter((x) => x !== t));
      return next;
    });
  }

  function forget() {
    writeStored([]);
    setTokens([]);
    toast.success("Auf diesem Gerät ist nichts mehr gespeichert.");
  }

  return (
    <PublicLayout>
      <div className="container mx-auto max-w-xl px-4 py-10 space-y-6">
        <h1 className="font-display text-3xl font-bold text-primary-deep">Kind krank melden</h1>
        {tokens === null && <p className="text-muted-foreground">Wird geladen …</p>}

        {urlInvalid && (
          <Card>
            <CardContent className="p-6">
              Der Link aus der Mail ist ungültig oder die Buchung wurde storniert. Suchen Sie Ihr
              Kind unten mit E-Mail-Adresse und Geburtsdatum.
            </CardContent>
          </Card>
        )}

        {tokens && tokens.length > 0 && (
          <>
            <p className="text-muted-foreground">
              Tippen Sie bei dem Termin auf „Abmelden“, an dem Ihr Kind nicht teilnehmen kann. Die
              Trainer sehen die Abmeldung sofort. Ein Grund ist nicht nötig.
            </p>
            {tokens.map((t) => (
              <ChildAbsence key={t} token={t} onInvalid={() => dropToken(t)} />
            ))}
            <div className="flex flex-wrap gap-3">
              {!showForm && (
                <Button variant="outline" onClick={() => setShowForm(true)}>
                  Weiteres Kind suchen
                </Button>
              )}
              <Button variant="ghost" onClick={forget}>
                Auf diesem Gerät vergessen
              </Button>
            </div>
          </>
        )}

        {tokens && (tokens.length === 0 || showForm) && (
          <LookupForm remember={remember} setRemember={setRemember} onFound={addTokens} />
        )}
      </div>
    </PublicLayout>
  );
}

function LookupForm({
  remember,
  setRemember,
  onFound,
}: {
  remember: boolean;
  setRemember: (v: boolean) => void;
  onFound: (tokens: string[]) => void;
}) {
  const find = useServerFn(findAbsenceBookings);
  const [email, setEmail] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const r = await find({ data: { email, birthDate } });
      if (r.status === "found") onFound(r.tokens);
      else if (r.status === "locked")
        setMessage(
          "Zu viele Versuche. Bitte versuchen Sie es in einer Stunde erneut oder melden Sie Ihr Kind telefonisch ab.",
        );
      else
        setMessage(
          "Wir haben keinen laufenden Kurs gefunden. Bitte prüfen Sie, ob Sie die E-Mail-Adresse angegeben haben, mit der Sie gebucht haben, und das Geburtsdatum Ihres Kindes.",
        );
    } catch {
      setMessage("Bitte prüfen Sie Ihre Eingaben.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardContent className="p-6">
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Geben Sie die E-Mail-Adresse an, mit der Sie gebucht haben, und das Geburtsdatum Ihres
            Kindes. Danach sehen Sie sofort die nächsten Termine.
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="absence-email">E-Mail-Adresse der Buchung</Label>
            <Input
              id="absence-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="absence-birth">Geburtsdatum des Kindes</Label>
            <Input
              id="absence-birth"
              type="date"
              required
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
            />
          </div>
          <div className="flex items-start gap-2">
            <Checkbox
              id="absence-remember"
              checked={remember}
              onCheckedChange={(v) => setRemember(v === true)}
            />
            <Label htmlFor="absence-remember" className="text-sm font-normal leading-snug">
              Auf diesem Gerät merken. Beim nächsten Mal sehen Sie die Termine sofort.
            </Label>
          </div>
          {message && (
            <p className="text-sm text-destructive" role="alert">
              {message} {CONTACT_HINT}
            </p>
          )}
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Wird gesucht …" : "Termine anzeigen"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function ChildAbsence({ token, onInvalid }: { token: string; onInvalid: () => void }) {
  const load = useServerFn(getAbsenceInfo);
  const save = useServerFn(setAbsence);
  const [info, setInfo] = useState<Info | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    load({ data: { token } })
      .then((r) => {
        if (r.found) setInfo(r);
        else onInvalid();
      })
      .catch(() => setInfo({ found: false }));
  }, [token]);

  async function toggle(sessionId: string, absent: boolean) {
    setBusyId(sessionId);
    try {
      await save({ data: { token, sessionIds: [sessionId], absent } });
      setInfo((cur) =>
        cur && cur.found
          ? {
              ...cur,
              sessions: cur.sessions.map((s) => (s.id === sessionId ? { ...s, absent } : s)),
            }
          : cur,
      );
      toast.success(
        absent ? "Abgemeldet. Die Trainer sehen es sofort." : "Abmeldung zurückgenommen.",
      );
    } catch (err: any) {
      toast.error(err?.message || "Speichern fehlgeschlagen. Bitte versuchen Sie es erneut.");
    } finally {
      setBusyId(null);
    }
  }

  if (!info) return <p className="text-muted-foreground">Wird geladen …</p>;
  if (!info.found)
    return (
      <Card>
        <CardContent className="p-6">
          Die Termine konnten nicht geladen werden. Bitte versuchen Sie es später erneut.{" "}
          {CONTACT_HINT}
        </CardContent>
      </Card>
    );

  return (
    <section className="space-y-3">
      <h2 className="font-display text-lg font-bold text-primary-deep">
        {info.childName ?? "Ihr Kind"}
        {info.courseName ? (
          <span className="font-normal text-muted-foreground"> · {info.courseName}</span>
        ) : null}
      </h2>
      {info.sessions.length === 0 ? (
        <Card>
          <CardContent className="p-4">Es stehen keine weiteren Termine an.</CardContent>
        </Card>
      ) : (
        info.sessions.map((s) => (
          <Card key={s.id}>
            <CardContent className="p-4 flex items-center justify-between gap-3">
              <div>
                <div className="font-medium">{dateLabel(s.date)}</div>
                {s.absent && (
                  <div className="flex items-center gap-1 text-sm text-green-700">
                    <CheckCircle2 className="h-4 w-4" /> Abgemeldet
                  </div>
                )}
              </div>
              <Button
                variant={s.absent ? "outline" : "default"}
                disabled={busyId === s.id}
                onClick={() => toggle(s.id, !s.absent)}
              >
                {s.absent ? "Zurücknehmen" : "Abmelden"}
              </Button>
            </CardContent>
          </Card>
        ))
      )}
    </section>
  );
}
