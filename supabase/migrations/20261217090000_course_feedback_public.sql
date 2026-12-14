-- Bewertungen auf der Webseite: Ein freigegebener Lob-Text erscheint erst, wenn der Vorstand ihn geprüft hat
-- (nur auf Kindernamen und unpassende Inhalte, nicht nach Sternen). Ändert die Familie ihren Text,
-- muss erneut geprüft werden.

ALTER TABLE public.course_feedback ADD COLUMN IF NOT EXISTS public_approved_at timestamptz;

COMMENT ON COLUMN public.course_feedback.public_approved_at IS
  'Vom Vorstand für die Webseite geprüft (null = nicht auf der Webseite). Nur zusammen mit public_ok.';
