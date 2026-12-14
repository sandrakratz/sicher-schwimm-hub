import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/admin/ConfirmActionDialog";
import { Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  listFeedback,
  setFeedbackPublication,
  type FeedbackListItem,
} from "@/lib/course-feedback.functions";
import { averageRating, FEEDBACK_TEXT_MONTHS, MIN_PUBLIC_REVIEWS } from "@/lib/course-feedback";
import { formatDateBerlin } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/rueckmeldungen")({
  ssr: false,
  beforeLoad: async () => {
    const { assertHasAnyRole } = await import("@/lib/role-guard");
    const { redirect } = await import("@tanstack/react-router");
    try {
      await assertHasAnyRole({ data: { roles: ["admin", "board"] } });
    } catch {
      throw redirect({ to: "/portal" });
    }
  },
  component: Page,
  head: () => ({
    meta: [
      { title: "Rückmeldungen – Verwaltung | Sicher Schwimmen e.V." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

type Tab = "alle" | "kritik" | "pruefen" | "webseite";
const TABS: { key: Tab; label: string; help: string }[] = [
  { key: "alle", label: "Alle", help: "Alle Rückmeldungen, neueste zuerst." },
  {
    key: "kritik",
    label: "Mit Verbesserungsvorschlag",
    help: "Rückmeldungen mit Text unter „Was können wir besser machen?“ oder mit 1–3 Sternen.",
  },
  {
    key: "pruefen",
    label: "Webseite: zu prüfen",
    help: "Die Familie erlaubt, den Text „Was hat besonders gefallen?“ mit Vorname und Anfangsbuchstabe auf der Webseite zu zeigen. Prüfe nur auf Kindernamen und unpassende Inhalte, nicht nach Sternen: Auf der Webseite steht, dass wir nicht nach Sternen auswählen.",
  },
  {
    key: "webseite",
    label: "Auf der Webseite",
    help: `Diese Texte stehen auf der Startseite und unter /bewertungen, sobald es mindestens ${MIN_PUBLIC_REVIEWS} Rückmeldungen gibt (der Durchschnitt zählt immer alle Sterne).`,
  },
];

const inTab = (r: FeedbackListItem, tab: Tab) =>
  tab === "kritik"
    ? isCritical(r)
    : tab === "pruefen"
      ? r.publicOk && !r.publicApproved && !r.textsCleared
      : tab === "webseite"
        ? r.publicApproved
        : true;

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex" aria-label={`${n} von 5 Sternen`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`h-4 w-4 ${i <= n ? "fill-accent text-accent" : "text-muted-foreground/40"}`}
        />
      ))}
    </span>
  );
}

const isCritical = (r: FeedbackListItem) => !!r.improve || r.rating <= 3;

function Page() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-feedback"],
    queryFn: () => listFeedback(),
  });
  const rows = useMemo(() => data ?? [], [data]);
  const [tab, setTab] = useState<Tab>("alle");
  const [courseId, setCourseId] = useState("");
  const [search, setSearch] = useState("");
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<{ r: FeedbackListItem; action: "approve" | "withdraw" } | null>(
    null,
  );

  async function act(r: FeedbackListItem, action: "approve" | "unapprove" | "withdraw") {
    setBusy(true);
    try {
      await setFeedbackPublication({ data: { id: r.id, action } });
      const who = r.publicName ?? r.childName;
      toast.success(
        action === "approve"
          ? `Text von ${who} steht jetzt auf der Webseite, keine Mail verschickt.`
          : action === "unapprove"
            ? `Text von ${who} von der Webseite genommen.`
            : `Widerruf von ${who} eingetragen, Text von der Webseite entfernt.`,
      );
      setAsk(null);
      await queryClient.invalidateQueries({ queryKey: ["admin-feedback"] });
    } catch (e) {
      toast.error((e as Error).message || "Das hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  const courses = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; start: string | null; ratings: number[] }
    >();
    for (const r of rows) {
      const id = r.courseId ?? "—";
      const c = map.get(id) ?? { id, name: r.courseName, start: r.courseStart, ratings: [] };
      c.ratings.push(r.rating);
      map.set(id, c);
    }
    return [...map.values()].sort((a, b) => (b.start ?? "").localeCompare(a.start ?? ""));
  }, [rows]);

  const inCourse = rows.filter((r) => !courseId || (r.courseId ?? "—") === courseId);
  const counts: Record<Tab, number> = {
    alle: inCourse.length,
    kritik: inCourse.filter(isCritical).length,
    pruefen: inCourse.filter((r) => inTab(r, "pruefen")).length,
    webseite: inCourse.filter((r) => r.publicApproved).length,
  };
  const q = search.trim().toLowerCase();
  const shown = inCourse
    .filter((r) => inTab(r, tab))
    .filter(
      (r) =>
        !q ||
        [r.childName, r.courseName, r.liked ?? "", r.improve ?? ""].some((s) =>
          s.toLowerCase().includes(q),
        ),
    );
  const avg = averageRating(inCourse.map((r) => r.rating));

  return (
    <div className="max-w-6xl space-y-4">
      <h1 className="font-display text-3xl font-bold text-primary-deep">Rückmeldungen</h1>
      <p className="max-w-3xl text-sm text-muted-foreground">
        Was Familien nach Kursende über den Link in der Abschlussmail zurückmelden. Nur für den
        Vorstand sichtbar; für Gespräche mit Trainer:innen bitte nur Auszüge weitergeben. Freie
        Texte ohne Freigabe für die Webseite werden nach {FEEDBACK_TEXT_MONTHS} Monaten automatisch
        gelöscht, die Sterne bleiben.
      </p>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-primary-deep">
              {avg == null ? "–" : avg.toLocaleString("de-DE")}
            </div>
            <div className="text-sm text-muted-foreground">
              Durchschnitt Sterne{courseId ? " (dieser Kurs)" : ""}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-primary-deep">{inCourse.length}</div>
            <div className="text-sm text-muted-foreground">Rückmeldungen</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-primary-deep">{counts.webseite}</div>
            <div className="text-sm text-muted-foreground">Texte auf der Webseite</div>
          </CardContent>
        </Card>
      </div>

      <div role="tablist" className="flex flex-wrap gap-2 border-b">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${
              tab === t.key
                ? "border-accent text-primary-deep"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label} <Badge variant="secondary">{counts[t.key]}</Badge>
          </button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{TABS.find((t) => t.key === tab)?.help}</p>

      <div className="flex flex-wrap items-center gap-4">
        <NativeSelect
          aria-label="Kurs"
          className="max-w-sm"
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
        >
          <option value="">Alle Kurse</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.start ? ` (ab ${formatDateBerlin(c.start)})` : ""} · Ø{" "}
              {averageRating(c.ratings)?.toLocaleString("de-DE")} · {c.ratings.length}
            </option>
          ))}
        </NativeSelect>
        <Input
          className="max-w-xs"
          placeholder="Suche nach Kind, Kurs, Text …"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error ? (
        <p className="text-sm text-destructive">
          Rückmeldungen konnten nicht geladen werden: {(error as Error).message}
        </p>
      ) : isLoading ? (
        <p className="text-sm text-muted-foreground">Wird geladen…</p>
      ) : !shown.length ? (
        <p className="text-sm text-muted-foreground">
          {rows.length
            ? "Keine Rückmeldungen für diese Auswahl."
            : "Noch keine Rückmeldungen. Sie kommen über die Abschlussmail nach Kursende."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Datum</TableHead>
                <TableHead>Kurs / Kind</TableHead>
                <TableHead>Sterne</TableHead>
                <TableHead>Besonders gefallen</TableHead>
                <TableHead>Besser machen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((r) => (
                <TableRow key={r.id} className="align-top">
                  <TableCell className="whitespace-nowrap">
                    {formatDateBerlin(r.createdAt)}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{r.courseName}</div>
                    <Link
                      to="/admin/suche"
                      search={{ q: r.childName }}
                      className="text-sm text-primary underline"
                    >
                      {r.childName}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Stars n={r.rating} />
                  </TableCell>
                  <TableCell className="max-w-sm whitespace-pre-wrap text-sm">
                    {r.textsCleared ? (
                      <span className="text-muted-foreground">Text nach Frist gelöscht</span>
                    ) : (
                      (r.liked ?? <span className="text-muted-foreground">–</span>)
                    )}
                    {r.publicOk && (
                      <div className="mt-2 space-y-2">
                        <Badge variant={r.publicApproved ? "default" : "outline"}>
                          {r.publicApproved
                            ? "Auf der Webseite"
                            : "Freigegeben, noch nicht geprüft"}
                          : {r.publicName ?? "ohne Namen"}
                        </Badge>
                        <div className="flex flex-wrap gap-2">
                          {r.publicApproved ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => act(r, "unapprove")}
                            >
                              Von der Webseite nehmen
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() => setAsk({ r, action: "approve" })}
                            >
                              Auf der Webseite zeigen
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() => setAsk({ r, action: "withdraw" })}
                          >
                            Widerruf eintragen
                          </Button>
                        </div>
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="max-w-sm whitespace-pre-wrap text-sm">
                    {r.textsCleared ? (
                      <span className="text-muted-foreground">Text nach Frist gelöscht</span>
                    ) : (
                      (r.improve ?? <span className="text-muted-foreground">–</span>)
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {ask && (
        <ConfirmActionDialog
          title={ask.action === "approve" ? "Text auf der Webseite zeigen" : "Widerruf eintragen"}
          confirmLabel={ask.action === "approve" ? "Auf der Webseite zeigen" : "Widerruf eintragen"}
          destructive={ask.action === "withdraw"}
          busy={busy}
          onClose={() => setAsk(null)}
          onConfirm={() => act(ask.r, ask.action)}
          consequence={
            ask.action === "approve" ? (
              <>
                <p>
                  Dieser Text erscheint mit dem Namen{" "}
                  <strong>{ask.r.publicName ?? "Eine Familie"}</strong> auf der Startseite und unter
                  /bewertungen, sobald es mindestens {MIN_PUBLIC_REVIEWS} Rückmeldungen gibt:
                </p>
                <blockquote className="my-2 border-l-2 pl-3 italic">„{ask.r.liked}“</blockquote>
                <p>
                  Bitte vorher prüfen: keine Namen von Kindern oder Trainer:innen, nichts
                  Unpassendes. Es geht keine Mail raus. Rückgängig mit „Von der Webseite nehmen“.
                </p>
              </>
            ) : (
              <p>
                Die Familie hat ihre Erlaubnis zurückgenommen. Der Text verschwindet von der
                Webseite, Name und Erlaubnis werden entfernt; die Sterne zählen weiter im
                Durchschnitt. Es geht keine Mail raus. Rückgängig machen kann das nur die Familie
                über ihren Link.
              </p>
            )
          }
        />
      )}
    </div>
  );
}
