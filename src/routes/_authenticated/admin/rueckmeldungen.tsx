import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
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
import { listFeedback, type FeedbackListItem } from "@/lib/course-feedback.functions";
import { averageRating, FEEDBACK_TEXT_MONTHS } from "@/lib/course-feedback";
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

type Tab = "alle" | "kritik" | "webseite";
const TABS: { key: Tab; label: string; help: string }[] = [
  { key: "alle", label: "Alle", help: "Alle Rückmeldungen, neueste zuerst." },
  {
    key: "kritik",
    label: "Mit Verbesserungsvorschlag",
    help: "Rückmeldungen mit Text unter „Was können wir besser machen?“ oder mit 1–3 Sternen.",
  },
  {
    key: "webseite",
    label: "Für die Webseite freigegeben",
    help: "Die Familie erlaubt, den Text „Was hat besonders gefallen?“ mit Vorname und Anfangsbuchstabe auf der Webseite zu zeigen.",
  },
];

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
    webseite: inCourse.filter((r) => r.publicOk).length,
  };
  const q = search.trim().toLowerCase();
  const shown = inCourse
    .filter((r) => (tab === "kritik" ? isCritical(r) : tab === "webseite" ? r.publicOk : true))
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
            <div className="text-sm text-muted-foreground">für die Webseite freigegeben</div>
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
                      <div className="mt-1">
                        <Badge variant="outline">Webseite: {r.publicName ?? "ohne Namen"}</Badge>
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
    </div>
  );
}
