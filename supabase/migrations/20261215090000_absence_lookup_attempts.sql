-- „Kind krank melden“ ohne Mail-Link: Eltern finden ihre Buchung über E-Mail-Adresse + Geburtsdatum des Kindes.
--
-- Gegen Durchprobieren von Geburtsdaten zählt der Server Fehlversuche je E-Mail-Adresse und je Anschluss (IP).
-- Gespeichert wird nur ein SHA-256-Hash des Schlüssels, keine Adresse im Klartext. Einträge älter als
-- 24 Stunden löscht der Server selbst bei der nächsten Suche. Nur der Server (service_role) greift zu.

CREATE TABLE IF NOT EXISTS public.absence_lookup_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  key_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS absence_lookup_attempts_key_time_idx
  ON public.absence_lookup_attempts (key_hash, created_at);

ALTER TABLE public.absence_lookup_attempts ENABLE ROW LEVEL SECURITY;
-- Keine Policies: anon/authenticated haben keinen Zugriff.
REVOKE ALL ON public.absence_lookup_attempts FROM anon, authenticated;

COMMENT ON TABLE public.absence_lookup_attempts IS
  'Fehlversuche bei „Kind krank melden“ (Hash von E-Mail bzw. IP), Sperre nach zu vielen Versuchen, Aufbewahrung 24 h.';
