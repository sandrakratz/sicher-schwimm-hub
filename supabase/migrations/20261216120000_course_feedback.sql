-- Rückmeldung nach Kursende (Link aus der Abschlussmail, ohne Konto): Sterne 1–5, zwei freie Texte und
-- die Erlaubnis, den Text auf der Webseite zu zeigen (nur Vorname + Anfangsbuchstabe).
-- Eine Rückmeldung je Buchung (änderbar). Lesen nur über den Server für Vorstand/Administration.
-- Löschfrist (Vorstand 14.12.2026): freie Texte nach 6 Monaten leeren, Sterne bleiben; Texte mit
-- Freigabe für die Webseite bleiben bis zum Widerruf. Das Leeren erledigt der tägliche Versand
-- (/api/public/hooks/course-followup).

CREATE TABLE IF NOT EXISTS public.course_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL UNIQUE REFERENCES public.course_participants(id) ON DELETE CASCADE,
  course_id uuid REFERENCES public.courses(id) ON DELETE SET NULL,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  liked text CHECK (char_length(liked) <= 2000),
  improve text CHECK (char_length(improve) <= 2000),
  public_ok boolean NOT NULL DEFAULT false,
  public_name text CHECK (char_length(public_name) <= 80),
  texts_cleared_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS course_feedback_course_idx ON public.course_feedback (course_id);
CREATE INDEX IF NOT EXISTS course_feedback_created_idx ON public.course_feedback (created_at);

ALTER TABLE public.course_feedback ENABLE ROW LEVEL SECURITY;
-- Keine Policies: anon/authenticated haben keinen Zugriff, der Server prüft die Rolle.
REVOKE ALL ON public.course_feedback FROM anon, authenticated;

COMMENT ON TABLE public.course_feedback IS
  'Rückmeldung der Familien nach Kursende (Sterne, Texte, Freigabe für die Webseite). Texte ohne Freigabe nach 6 Monaten geleert.';
