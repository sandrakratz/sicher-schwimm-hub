-- Belegnummern nur über den Server vergeben (Fund 15.12.2026).
-- generate_course_document_no war für alle Rollen ausführbar (EXECUTE an PUBLIC, dazu anon/authenticated).
-- Jeder Aufruf verbraucht eine Belegnummer; ein Aufruf von außen hätte Lücken in der Nummernfolge erzeugt.
-- Aufrufer: Server (service_role) und book_course_seat (security definer, läuft als Eigentümer).
-- Am 15.12.2026 bereits im SQL-Editor eingespielt; diese Datei hält es im Code fest.
revoke execute on function public.generate_course_document_no() from public, anon, authenticated;
grant execute on function public.generate_course_document_no() to service_role;
