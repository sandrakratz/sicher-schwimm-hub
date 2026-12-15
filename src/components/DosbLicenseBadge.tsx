import dosbSignet from "@/assets/dosb-lizenz-michael-kratz.webp";

/**
 * Persönliches DOSB-Lizenzsignet von Michael Kratz (DOSB-Trainer C Breitensport Schwimmen).
 * Die Lizenz gehört ihm persönlich, nicht dem Verein: Text immer auf ihn beziehen.
 *
 * Nutzungshinweise des DOSB (Stand 08/2023):
 * - nur mit gültiger Lizenz verwenden → nach LICENSE_VALID_UNTIL verschwinden Bild und Text;
 *   bei Verlängerung neues Signet einsetzen und Datum anpassen
 * - Bild nicht verändern (nur Farbversion, nicht verzerren/umfärben/neu anordnen)
 * - Mindesthöhe 81 px, weißer Schutzrand, deutlicher Kontrast zum Hintergrund
 * Die Urkunde selbst (mit Geburtsdatum/Adresse) wird nie veröffentlicht.
 */
const LICENSE_VALID_UNTIL = "2030-12-05";

function isDosbLicenseValid(today: Date = new Date()): boolean {
  // Gültig bis einschließlich des Ablaufdatums (Ortszeit).
  return today.getTime() <= new Date(`${LICENSE_VALID_UNTIL}T23:59:59`).getTime();
}

/** Signet (mind. 160 px breit ≈ 118 px hoch, über der DOSB-Mindesthöhe) mit kurzem Hinweis darunter. */
export function DosbLicenseBadge({ className = "" }: { className?: string }) {
  if (!isDosbLicenseValid()) return null;
  return (
    <figure className={`flex flex-wrap items-center gap-4 ${className}`}>
      <div className="w-full min-w-[160px] max-w-[220px] shrink-0 rounded-2xl bg-white p-3 shadow-soft">
        <img
          src={dosbSignet}
          alt="DOSB-Lizenzsignet: Michael Kratz, DOSB-Trainer C Breitensport, Schwimmsport, Schwimmen, Lizenz-Nr. DSwV-T-C-1539536, gültig bis 05.12.2030"
          width={640}
          height={472}
          loading="lazy"
          className="block h-auto w-full"
        />
      </div>
      <figcaption className="min-w-[16rem] flex-1 text-sm leading-relaxed text-muted-foreground">
        Unser 1. Vorsitzender Michael Kratz ist lizenzierter{" "}
        <strong>DOSB-Trainer C Breitensport</strong> im Schwimmen mit Schwerpunkt Kinder und
        Jugendliche, ausgebildet beim Deutschen Schwimm-Verband.
      </figcaption>
    </figure>
  );
}
