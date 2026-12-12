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
          Nutzerstatistik für die Bäder: je Tag und Stunde alle Anwesenden, getrennt nach Kindern
          und Erwachsenen. Kurse, Mitgliederschwimmen, Trainer:innen und Juniortrainer:innen sind
          schon enthalten, jede Person zählt einmal. Gezählt wird, wer als anwesend abgehakt ist.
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
        <div className="space-y-3">
          {groupByDay(data).map((g) => (
            <DayCard
              key={`${g.date}|${g.location}`}
              date={g.date}
              location={g.location}
              rows={g.rows}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** Ein Block je Tag und Bad; die Stunden darunter (Reihenfolge wie vom Server: neueste Tage zuerst). */
function groupByDay(rows: HourlyRow[]) {
  const map = new Map<string, { date: string; location: string; rows: HourlyRow[] }>();
  for (const r of rows) {
    const k = `${r.date}|${r.location}`;
    const g = map.get(k) ?? { date: r.date, location: r.location, rows: [] };
    g.rows.push(r);
    map.set(k, g);
  }
  // Neueste Tage zuerst, am Tag nach Bad; die Stunden aufsteigend
  return [...map.values()]
    .sort((a, b) => b.date.localeCompare(a.date) || a.location.localeCompare(b.location))
    .map((g) => ({
      ...g,
      rows: g.rows.sort((a, b) => (a.start ?? "99").localeCompare(b.start ?? "99")),
    }));
}

function DayCard({ date, location, rows }: { date: string; location: string; rows: HourlyRow[] }) {
  return (
    <Card className="border-0 shadow-soft">
      <CardContent className="p-0">
        <div className="border-b px-4 py-3">
          <div className="font-semibold">{formatWeekdayLong(date)}</div>
          <div className="text-sm text-muted-foreground">{location}</div>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="px-4 py-2 font-medium">Uhrzeit</th>
              <th className="px-4 py-2 text-right font-medium">Kinder</th>
              <th className="px-4 py-2 text-right font-medium">Erwachsene</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.start}-${r.labels.join()}`} className="border-t">
                <td className="px-4 py-3">
                  <div className="font-semibold">
                    {r.start ? `${r.start}–${r.end} Uhr` : "ohne Uhrzeit"}
                  </div>
                  {r.open > 0 && (
                    <div className="text-xs font-semibold text-amber-700">
                      noch nicht vollständig abgehakt ({r.open} offen)
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-right text-xl font-bold text-primary-deep">
                  {r.children}
                </td>
                <td className="px-4 py-3 text-right text-xl font-bold text-primary-deep">
                  {r.adults}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
