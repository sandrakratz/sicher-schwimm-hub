-- Abschlussmail nach Kursende (Endpunkt course-followup): täglich 08:00 und 09:00 UTC (09:00/10:00 Berlin
-- im Winter). Der zweite Aufruf holt nach, was wegen der Höchstzahl pro Aufruf liegen geblieben ist.
-- Befehl (URL + Header) wie bei den anderen Aufgaben von einer bestehenden übernehmen.
select cron.schedule('course-followup-daily', '0 8,9 * * *', replace((select command from cron.job where jobname='course-start-reminder-daily'), '/hooks/course-start-reminder', '/hooks/course-followup'));
