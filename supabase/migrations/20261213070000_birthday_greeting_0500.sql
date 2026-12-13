-- Geburtstagsglückwünsche früher verschicken: 05:00 UTC (06:00 Berlin im Winter, 07:00 im Sommer),
-- damit die Mail morgens vor dem Aus-dem-Haus-Gehen im Postfach liegt.
select cron.alter_job((select jobid from cron.job where jobname = 'birthday-greeting-daily'), schedule := '0 5 * * *');
