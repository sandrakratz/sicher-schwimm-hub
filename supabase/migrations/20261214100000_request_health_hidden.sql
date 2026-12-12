-- Hinweis aus der Anmeldung beim Kind ausblenden.
--
-- Trainer und Vorstand sehen beim Kind den gepflegten Hinweis (course_participants.notes) plus den Text,
-- den die Eltern in der Anmeldung ins Feld „Gesundheitshinweise“ geschrieben haben
-- (course_requests.health_info). Steht dort etwas, das beim Training nicht gebraucht wird (z. B. eine
-- Nachricht an den Verein), ließ es sich bisher nicht entfernen. Mit diesem Schalter blendet der Vorstand
-- den Anmeldetext beim Kind aus; ab dann gilt nur noch der Hinweis zum Kind. Die Anfrage selbst bleibt
-- unverändert. Wird auch gesetzt, wenn der Text in den Hinweis übernommen wurde.

ALTER TABLE public.course_participants
  ADD COLUMN IF NOT EXISTS request_health_hidden boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.course_participants.request_health_hidden IS
  'Vorstand hat den Text aus course_requests.health_info beim Kind ausgeblendet oder in notes übernommen.';
