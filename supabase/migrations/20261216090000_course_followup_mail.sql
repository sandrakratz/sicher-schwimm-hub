-- Abschlussmail nach Kursende: Dank, passender Folgekurs (direkt buchen oder Warteliste), Bitte um Bewertung.
--
-- 1) Je Kurs abschaltbar (z. B. wenn ein Kurs schlecht lief). Standard: Mail geht raus.
-- 2) Widerspruch gegen Kursempfehlungen per E-Mail (§ 7 Abs. 3 UWG). Gilt nur für diese Werbemails,
--    nicht für Buchungsbestätigungen, Zahlungs- oder Terminmails (dafür gibt es suppressed_emails).
--    Nur der Server (service_role) greift zu. Aufbewahrung: solange wir die Adresse für Kursmails nutzen,
--    damit der Widerspruch beachtet wird.

ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS followup_mail_off boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.courses.followup_mail_off IS
  'true = nach Kursende keine Abschlussmail (Folgekurs-Empfehlung) an die Familien dieses Kurses.';

CREATE TABLE IF NOT EXISTS public.marketing_optouts (
  email text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.marketing_optouts ENABLE ROW LEVEL SECURITY;
-- Keine Policies: anon/authenticated haben keinen Zugriff.
REVOKE ALL ON public.marketing_optouts FROM anon, authenticated;

COMMENT ON TABLE public.marketing_optouts IS
  'Widerspruch gegen Kursempfehlungen per E-Mail (Abschlussmail nach Kursende). E-Mail klein geschrieben.';
