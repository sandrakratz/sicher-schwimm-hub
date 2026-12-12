-- Täglich 07:00 UTC (08:00 Berlin im Winter, 09:00 im Sommer) Geburtstagsglückwünsche verschicken
-- (Endpunkt birthday-greeting). Befehl (URL + Header) wie bei den anderen Aufgaben von einer bestehenden übernehmen.
select cron.schedule('birthday-greeting-daily', '0 7 * * *', replace((select command from cron.job where jobname='course-start-reminder-daily'), '/hooks/course-start-reminder', '/hooks/birthday-greeting'));
