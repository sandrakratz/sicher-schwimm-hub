-- Verwaltung „Folgekurse“: eine Notiz je Kind (Vorstand 15.12.2026).
-- Lesen und Schreiben nur über den Server für Vorstand/Administration (keine Policies).
-- Das Kind wird über Name + Geburtsdatum erkannt (child_key = Name klein, ohne Akzente | Geburtsdatum).
-- Löschfrist: 6 Monate nach der letzten Änderung; das Löschen erledigt der tägliche Lauf
-- /api/public/hooks/course-followup. Keine Gesundheitsangaben (Hinweis an der Eingabe).

CREATE TABLE IF NOT EXISTS public.followup_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_key text NOT NULL UNIQUE CHECK (char_length(child_key) <= 200),
  child_name text NOT NULL CHECK (char_length(child_name) <= 160),
  child_dob date,
  note text NOT NULL CHECK (char_length(note) BETWEEN 1 AND 2000),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS followup_notes_updated_idx ON public.followup_notes (updated_at);

ALTER TABLE public.followup_notes ENABLE ROW LEVEL SECURITY;
-- Keine Policies: anon/authenticated haben keinen Zugriff, der Server prüft die Rolle.
REVOKE ALL ON public.followup_notes FROM anon, authenticated;

COMMENT ON TABLE public.followup_notes IS
  'Notiz des Vorstands je Kind in der Verwaltung „Folgekurse“. Gelöscht 6 Monate nach der letzten Änderung.';
