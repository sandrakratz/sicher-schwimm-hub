import { loadInfo, type CourseLoad } from "@/lib/follow-up-candidates";

/** Kurzer Text zur Auslastung, z. B. „5 gebucht · 1 reserviert · 2 von 8 frei“. */
function loadText(l: CourseLoad): string {
  const { free, over } = loadInfo(l);
  const base = `${l.booked} gebucht · ${l.reserved} reserviert`;
  if (l.capacity == null) return `${base} · ohne Platzgrenze`;
  if (over > 0) return `${base} · überbucht um ${over}`;
  if (free === 0) return `${base} · voll (${l.capacity} Plätze)`;
  return `${base} · ${free} von ${l.capacity} frei`;
}

/**
 * Balken: blau = gebucht, gelb = reserviert durch ein laufendes Angebot, Strich = Kontingent.
 * Ist der Kurs überbucht, reicht der Balken über den Strich hinaus und der Text wird rot.
 */
export function CourseLoadBar({ load, className = "" }: { load: CourseLoad; className?: string }) {
  const { free, over } = loadInfo(load);
  const taken = load.booked + load.reserved;
  const scale = Math.max(load.capacity ?? taken, taken, 1);
  const pct = (n: number) => `${(n / scale) * 100}%`;
  return (
    <div className={`min-w-40 space-y-1 ${className}`}>
      <div
        className="relative h-2.5 w-full overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label={loadText(load)}
      >
        <div className="absolute inset-y-0 left-0 bg-primary" style={{ width: pct(load.booked) }} />
        <div
          className="absolute inset-y-0 bg-warning"
          style={{ left: pct(load.booked), width: pct(load.reserved) }}
        />
        {load.capacity != null && (
          <div
            className="absolute inset-y-0 w-0.5 bg-foreground"
            style={{ left: `calc(${pct(load.capacity)} - 2px)` }}
          />
        )}
      </div>
      <div
        className={`text-xs ${
          over > 0
            ? "font-semibold text-destructive"
            : free === 0
              ? "font-semibold text-foreground"
              : "text-muted-foreground"
        }`}
      >
        {loadText(load)}
      </div>
    </div>
  );
}
