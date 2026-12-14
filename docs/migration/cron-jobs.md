# Geplante Aufgaben (Datenbank-Cron)

> **Archiv – Zustand vor dem Umzug.** Diese Datei beschreibt die Lage auf Lovable Cloud (Stand 30.09.2026). Der Umzug auf Cloudflare + Supabase + Resend ist seit 01.10.2026 abgeschlossen (siehe `neue-einrichtung.md`); Aussagen zu Lovable gelten nur für den alten Zustand. Die Zeitpläne zeigen heute auf `https://sicher-schwimmen.com/api/public/hooks/…` (Einrichtung: `neue-einrichtung.md`, Abschnitt 4); die unten genannte `lovable.app`-Adresse ist die alte.

Stand: 30.09.2026. Quelle: direkte Abfrage der Tabelle `cron.job`. Zeitpläne in UTC (06:00 UTC = 08:00 Berlin Sommerzeit).
Alle Aufgaben sind aktiv und rufen per `net.http_post` einen öffentlichen Endpunkt der App auf.

Hinweis: Der `apikey`-Header wurde bereits von der Datenbankschnittstelle geschwärzt und hier durch PLATZHALTER ersetzt (es handelt sich um den öffentlichen Publishable/Anon-Key des Projekts). Beim Umzug muss die URL `project--1e2b8058-...lovable.app` durch die neue Domain ersetzt werden.

| Name | Zeitplan (cron) | Bedeutung |
|---|---|---|
| course-start-reminder-daily | `0 6 * * *` | täglich 06:00 UTC |
| majority-notice-daily | `0 6 * * *` | täglich 06:00 UTC |
| partial-certificate-daily | `30 14 * * *` | täglich 14:30 UTC (16:30 Berlin) |
| course-followup-daily | `0 8,9 * * *` | täglich 08:00 und 09:00 UTC – Abschlussmail 3 Tage nach dem letzten Kurstermin (Dank, Folgekurs, Google-Bewertung), Nachholen bis Tag 10 (Migration `20261216090100_course_followup_cron.sql`, Endpunkt `/api/public/hooks/course-followup`) |
| payment-check-reminder-daily | `0 6 * * *` | täglich 06:00 UTC |
| waitlist-sweep-hourly | `0 * * * *` | stündlich |
| member-account-cleanup-daily | `0 3 * * *` | täglich 03:00 UTC – löscht Logins gekündigter Mitglieder 30 Tage nach „gültig bis“ (Migration `20261121130000_member_account_cleanup_cron.sql`, Endpunkt `/api/public/hooks/member-account-cleanup`) |
| transfer-consent-reminder-daily | `0 6 * * *` | täglich 06:00 UTC – Erinnerung an Eltern, die einer Kursumbuchung nach 3 Tagen noch nicht zugestimmt haben (Migration `20261002120000_transfer_consent_reminder.sql`, Endpunkt `/api/public/hooks/transfer-consent-reminder`) |
| birthday-greeting-daily | `0 5 * * *` | täglich 05:00 UTC (06:00 Berlin Winter, 07:00 Sommer) – Geburtstagsglückwunsch an Mitglieder inkl. Partner:in und Kinder (bei Kindern an die Eltern), höchstens einmal pro Person und Jahr (Migrationen `20261212100000_birthday_greeting_cron.sql`, `20261213070000_birthday_greeting_0500.sql`, Endpunkt `/api/public/hooks/birthday-greeting`) |

## Vollständige Befehle

### course-start-reminder-daily
```sql
select net.http_post(
  url:='https://project--1e2b8058-d61e-414e-897d-1568fa6d56b3.lovable.app/api/public/hooks/course-start-reminder',
  headers:='{"Content-Type": "application/json", "apikey": "PLATZHALTER"}'::jsonb,
  body:='{}'::jsonb, timeout_milliseconds:=30000
) as request_id;
```

### majority-notice-daily
```sql
select net.http_post(
  url:='https://project--1e2b8058-d61e-414e-897d-1568fa6d56b3.lovable.app/api/public/hooks/majority-notice',
  headers:='{"Content-Type": "application/json", "apikey": "PLATZHALTER"}'::jsonb,
  body:='{}'::jsonb, timeout_milliseconds:=30000
) as request_id;
```

### partial-certificate-daily
```sql
select net.http_post(
  url:='https://project--1e2b8058-d61e-414e-897d-1568fa6d56b3.lovable.app/api/public/hooks/partial-certificate',
  headers:='{"Content-Type": "application/json", "apikey": "PLATZHALTER"}'::jsonb,
  body:='{}'::jsonb, timeout_milliseconds:=30000
) as request_id;
```

### payment-check-reminder-daily
```sql
select net.http_post(
  url:='https://project--1e2b8058-d61e-414e-897d-1568fa6d56b3.lovable.app/api/public/hooks/payment-check-reminder',
  headers:='{"Content-Type": "application/json", "apikey": "PLATZHALTER"}'::jsonb,
  body:='{}'::jsonb, timeout_milliseconds:=30000
) as request_id;
```

### waitlist-sweep-hourly
```sql
select net.http_post(
  url:='https://project--1e2b8058-d61e-414e-897d-1568fa6d56b3.lovable.app/api/public/hooks/waitlist-sweep',
  headers:='{"Content-Type": "application/json", "apikey": "PLATZHALTER"}'::jsonb,
  body:='{}'::jsonb, timeout_milliseconds:=30000
) as request_id;
```

Die zugehörigen Endpunkte liegen im Code unter `src/routes/api/public/hooks/`.

## Eigenes Cron-Geheimnis (`CRON_SECRET`)

Bisher prüften die Endpunkte nur den `apikey`-Header gegen den **öffentlichen** Supabase-Publishable-Key – der steht im Browser-Code, jeder konnte die Jobs auslösen. Jetzt gilt ein eigenes Geheimnis im Header `x-cron-secret` (Code: `src/lib/cron-auth.server.ts`). Solange `CRON_SECRET` in Cloudflare **nicht** gesetzt ist, gilt übergangsweise noch die alte Prüfung (Warnung im Log).

**Umstellung in dieser Reihenfolge (kein Ausfall):**

1. Code mit `cron-auth.server.ts` deployen (alter Schlüssel funktioniert noch).
2. Ein langes Zufallsgeheimnis erzeugen (z. B. 48 Zeichen) – nirgends committen.
3. Im Supabase-SQL-Editor **alle sechs Jobs** auf beide Header umstellen (`SECRET` ersetzen, `apikey` bleibt unverändert). Beispiel für einen Job, die anderen analog mit ihrem Endpunkt:
   ```sql
   select cron.alter_job(
     job_id := (select jobid from cron.job where jobname = 'waitlist-sweep-hourly'),
     command := $$select net.http_post(
       url:='https://sicher-schwimmen.com/api/public/hooks/waitlist-sweep',
       headers:='{"Content-Type": "application/json", "x-cron-secret": "SECRET"}'::jsonb,
       body:='{}'::jsonb, timeout_milliseconds:=30000
     ) as request_id;$$
   );
   ```
   Die Jobnamen stehen in der Tabelle oben. Den bestehenden `apikey`-Header kannst du im Befehl lassen oder weglassen.
4. In Cloudflare (Worker → Einstellungen → Variablen und Secrets) das Secret `CRON_SECRET` mit demselben Wert anlegen. Ab jetzt wird nur noch `x-cron-secret` akzeptiert.
5. Prüfen: In Supabase unter `cron.job_run_details` bzw. `net._http_response` sollte nach dem nächsten Lauf Status 200 stehen (401 = Geheimnis stimmt nicht).

Der Wert gehört wie die anderen Geheimnisse nur in Cloudflare und die Cron-Jobs (siehe `docs/migration/secrets.md`).
