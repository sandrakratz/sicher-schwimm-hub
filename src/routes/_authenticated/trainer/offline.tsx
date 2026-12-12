import { createFileRoute, redirect } from "@tanstack/react-router";

// Die eigene Offline-Seite ist in „Heute“ aufgegangen: ohne Netz zeigt „Heute“ die gespeicherten
// Einsätze. Alte Lesezeichen führen dorthin.
export const Route = createFileRoute("/_authenticated/trainer/offline")({
  beforeLoad: () => {
    throw redirect({ to: "/trainer" });
  },
});
