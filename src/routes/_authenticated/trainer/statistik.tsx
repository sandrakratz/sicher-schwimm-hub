import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getHourlyStats } from "@/lib/team-attendance.functions";
import type { HourlyRow } from "@/lib/hourly-stats";
import { formatMonthYear, formatWeekdayLong, todayBerlinIso } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/trainer/statistik")({
  beforeLoad: async () => {
    const { assertHasAnyRole } = await import("@/lib/role-guard");
    const { redirect } = await import("@tanstack/react-router");
    try {
      await assertHasAnyRole({ data: { roles: ["admin", "board", "trainer"] } });
    } catch {
      throw redirect({ to: "/portal" });
    }
  },
  head: () => ({
    meta: [
      { title: "Statistik – Trainerbereich | Sicher Schwimmen e.V." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Page,
});

function shiftMonth(month: string, by: number) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function Page() {
  const current = todayBerlinIso().slice(0, 7);
  const [month, setMonth] = useState(current);
  const load = useServerFn(getHourlyStats);
  const { data, isLoading, error } = useQuery({
    queryKey: ["hourly-stats", month],
    queryFn: () => load({ data: { month } }),
  });
  const [y, m] = month.split("-").map(Number) as [number, number];

  return (
    <div className="max-w-4xl space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-primary-deep sm:text-3xl">Statistik</h1>
        <p className="text-sm text-muted-foreground">
          Wie viele Kinder und Erwachsene pro Stunde im Bad waren: alle parallelen Kurse und das
          Mitgliederschwimmen zusammen, mit Trainer:innen und Juniortrainer:innen. Gezählt wird, wer
          als anwesend abgehakt ist.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          className="min-h-11"
          onClick={() => setMonth(shiftMonth(month, -1))}
        >
          ← Vormonat
        </Button>
        <span className="min-w-36 text-center font-semibold">{formatMonthYear(month)}</span>
        <Button
          variant="outline"
          className="min-h-11"
          disabled={month >= current}
          onClick={() => setMonth(shiftMonth(month, 1))}
        >
          Nächster Monat →
        </Button>
      </div>

      {error ? (
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "Statistik konnte nicht geladen werden."}
        </p>
      ) : isLoading || !data ? (
        <p className="text-sm text-muted-foreground">Lädt …</p>
      ) : data.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          In diesem Monat gab es bisher keine Termine.
        </p>
      ) : (
        <div className="space-y-2">
          {data.map((r) => (
            <StatRow key={`${r.date}-${r.location}-${r.start}-${r.labels.join()}`} row={r} />
          ))}
        </div>
      )}
    </div>
  );
}

function StatRow({ row }: { row: HourlyRow }) {
  return (
    <Card className="border-0 shadow-soft">
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <div className="font-semibold">
            {formatWeekdayLong(row.date)}
            {row.start ? ` · ${row.start}–${row.end} Uhr` : ""}
          </div>
          <div className="text-sm text-muted-foreground">
            {row.location} · {row.labels.join(", ")}
          </div>
          {row.open > 0 && (
            <div className="mt-1 text-xs font-semibold text-amber-700">
              Noch nicht vollständig: bei {row.open} Teilnehmer:innen fehlt das Abhaken.
            </div>
          )}
        </div>
        <div className="flex gap-4 text-center">
          <div>
            <div className="text-2xl font-bold text-primary-deep">{row.children}</div>
            <div className="text-xs text-muted-foreground">Kinder</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-primary-deep">{row.adults}</div>
            <div className="text-xs text-muted-foreground">Erwachsene</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
