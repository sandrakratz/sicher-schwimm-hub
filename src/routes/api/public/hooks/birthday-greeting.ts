import { createFileRoute } from "@tanstack/react-router";

/**
 * Cron-Hook (täglich morgens): gratuliert allen aktiven Mitgliedern einschließlich Partner:in und
 * Kindern, die heute Geburtstag haben. Bei Kindern geht die Mail an die Eltern. Pro Person und Jahr
 * höchstens eine Mail; was schon (von Hand oder automatisch) verschickt wurde, wird übersprungen.
 */
export const Route = createFileRoute("/api/public/hooks/birthday-greeting")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { cronUnauthorized, isCronAuthorized } = await import("@/lib/cron-auth.server");
        if (!isCronAuthorized(request)) return cronUnauthorized();

        try {
          const { sendTodaysBirthdayGreetings } = await import("@/lib/reports.server");
          const result = await sendTodaysBirthdayGreetings();
          return Response.json({ ok: true, ...result });
        } catch (err) {
          console.error("birthday greeting failed", err);
          return new Response(JSON.stringify({ ok: false }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
