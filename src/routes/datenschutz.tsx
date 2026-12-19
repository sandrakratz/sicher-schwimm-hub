import { createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { LegalPage } from "@/components/LegalPage";
import { openConsentSettings } from "@/components/analytics/ConsentBanner";

export const Route = createFileRoute("/datenschutz")({
  head: () => ({
    meta: [{ title: "Datenschutz – Sicher Schwimmen e.V." }],
    links: [{ rel: "canonical", href: "https://sicher-schwimmen.com/datenschutz" }],
  }),
  component: Page,
});

function H2({ children }: { children: ReactNode }) {
  return <h2 className="font-display text-2xl font-bold text-primary-deep">{children}</h2>;
}

function Page() {
  return (
    <LegalPage title="Datenschutzerklärung">
      <p>
        Diese Datenschutzerklärung beruht auf der Datenschutzordnung des Vereins (Teil 5 des
        Vereinshandbuchs) und informiert über die Verarbeitung personenbezogener Daten gemäß der
        Datenschutz-Grundverordnung (DSGVO) sowie dem Bundesdatenschutzgesetz (BDSG).
      </p>

      <H2>1. Verantwortlicher</H2>
      <p>
        Sicher Schwimmen e.V., vertreten durch den Vorstand
        <br />
        c/o Michael Kratz, Bergstr. 67a
        <br />
        53773 Hennef (Rhein-Sieg-Kreis)
        <br />
        E-Mail: info@sicher-schwimmen.com
        <br />
        Telefon: 0178 / 1142945
      </p>

      <H2>2. Zwecke und Rechtsgrundlagen der Verarbeitung</H2>
      <p>
        Personenbezogene Daten werden ausschließlich zur Erfüllung der Vereinszwecke, zur
        Mitgliederverwaltung, Beitragsabrechnung und Kursorganisation verarbeitet. Rechtsgrundlagen
        sind:
      </p>
      <ul className="list-disc pl-5">
        <li>
          <strong>Art. 6 Abs. 1 lit. b DSGVO</strong> (Vertragserfüllung und vorvertragliche
          Maßnahmen): Mitgliedschaft, Kursbuchung, Warteliste, Beitragseinzug und Zahlungsabwicklung
          (einschließlich SEPA-Lastschrift).
        </li>
        <li>
          <strong>Art. 6 Abs. 1 lit. c DSGVO</strong> (rechtliche Verpflichtung): steuer- und
          handelsrechtliche Aufbewahrung von Belegen.
        </li>
        <li>
          <strong>Art. 6 Abs. 1 lit. f DSGVO</strong> (berechtigte Interessen): sicherer und
          störungsfreier Betrieb der Webseite, Abwehr von Missbrauch, Nachweis von Erklärungen (z.
          B. Widerruf), Pflege einer internen Sperrliste (siehe Ziffer 9), Beantwortung von Anfragen
          sowie Empfehlungen passender Folgekurse per E-Mail nach Kursende (siehe Ziffer 7).
        </li>
        <li>
          <strong>Art. 6 Abs. 1 lit. a DSGVO</strong> (Einwilligung): Push-Mitteilungen,
          Gesundheitsangaben (Art. 9 Abs. 2 lit. a DSGVO) und die Veröffentlichung von Fotos.
        </li>
      </ul>
      <p>
        <strong>Lernstand des Kindes:</strong> Die Trainerinnen und Trainer halten fest, wie viele
        Klötzchen am Schwimmgurt des Kindes zuletzt verblieben sind. Wir speichern diese Angabe bei
        der Buchung (Art. 6 Abs. 1 lit. b DSGVO) und übernehmen sie bei einer erneuten Buchung
        desselben Kindes (Abgleich über Name und Geburtsdatum) in die neue Buchung, damit das Kind
        auf dem bisherigen Stand weiterlernen kann. Sorgeberechtigte sehen den Stand im Portal unter
        „Meine Kurse“.
      </p>

      <H2>3. Besondere Kategorien (Gesundheitsdaten)</H2>
      <p>
        Gesundheitsdaten (z. B. Asthma, Epilepsie, Allergien) werden nur bei zwingender
        Erforderlichkeit für die sichere Kursdurchführung und ausschließlich mit ausdrücklicher
        Einwilligung der betroffenen Person bzw. der Sorgeberechtigten gemäß Art. 9 Abs. 2 lit. a
        DSGVO erhoben. Bei der Online-Buchung holen wir diese Einwilligung mit einem gesonderten
        Kästchen ein, sobald Sie im Feld „Gesundheitliche Hinweise“ etwas eintragen. Die Angaben
        sind <strong>freiwillig</strong>; die Einwilligung kann jederzeit mit Wirkung für die
        Zukunft widerrufen werden (info@sicher-schwimmen.com). Wir bitten, Gesundheitsangaben nicht
        in freien Textfeldern anderer Formulare (z. B. der Warteliste) zu machen.
      </p>

      <H2>4. Zugriff, Löschung und Aufbewahrung</H2>
      <p>
        Der Verein wendet den Grundsatz der Datenminimierung an. Daten, die nicht mehr gebraucht
        werden, löschen wir automatisch. Jahresfristen zählen ab dem Ende des Kalenderjahres, in dem
        der Anlass liegt. Es gelten folgende Löschfristen:
      </p>
      <ul className="list-disc pl-5">
        <li>
          <strong>Kursanfragen, Warteliste, Interessenbekundungen und Kontaktformular:</strong> 6
          Monate nach Abschluss (z. B. Absage, Abmeldung, Buchung oder Erledigung).
        </li>
        <li>
          <strong>Kursbuchungen ohne Zahlung</strong> (z. B. vor der Zahlung abgesagt): 6 Monate
          nach der Absage; nicht bezahlte Forderungen 3 Jahre nach Ablauf des Kursjahres.
        </li>
        <li>
          <strong>Anwesenheit im Kurs:</strong> 2 Jahre nach dem Termin (Nachweis gegenüber der
          Versicherung).
        </li>
        <li>
          <strong>Übrige Kursdaten</strong> (Kontaktdaten, Hinweise, Lernstand am Schwimmgurt): 3
          Jahre nach Ablauf des Kursjahres (regelmäßige zivilrechtliche Verjährungsfrist).
        </li>
        <li>
          <strong>Buchungs- und Zahlungsbelege</strong> (einschließlich Beitrags- und
          Übungsleiterabrechnung): 8 Jahre (§ 147 AO, § 257 HGB). Nach Ablauf der 3 Jahre bewahren
          wir von einer bezahlten Kursbuchung nur noch die für den Beleg nötigen Angaben auf (Name
          des Kindes, Rechnungsanschrift, Kurs, Betrag, Buchungs- und Zahlungsdatum,
          Buchungsnummer).
        </li>
        <li>
          <strong>Prüfungsprotokolle</strong> (Schwimmabzeichen, auch für Prüflinge anderer
          Schwimmschulen): 5 Jahre nach Ablauf des Prüfungsjahres.
        </li>
        <li>
          <strong>Mitgliedsdaten:</strong> 3 Jahre nach Ende der Mitgliedschaft, soweit keine
          längere gesetzliche Aufbewahrungspflicht besteht. Das Benutzerkonto für das
          Mitgliederportal wird 30 Tage nach Ende der Mitgliedschaft gelöscht.
        </li>
        <li>
          <strong>Gesundheits- und Notfalldaten:</strong> sichere Archivierung nach Kursende;
          Löschung nach Ablauf der regelmäßigen zivilrechtlichen Verjährungsfrist (i. d. R. 3 Jahre
          nach Ablauf des Kursjahres), bei Widerruf der Einwilligung früher.
        </li>
        <li>
          <strong>Widerrufe und Versandprotokolle:</strong> 3 Jahre.
        </li>
        <li>
          <strong>Änderungsprotokoll der Verwaltung:</strong> 24 Monate.
        </li>
        <li>
          <strong>Vorfallsdokumentation:</strong> Aufbewahrung gemäß Vorgaben der
          Berufsgenossenschaft bzw. Versicherung.
        </li>
      </ul>

      <H2>5. Empfänger, Auftragsverarbeiter und Drittländer</H2>
      <p>
        Für Betrieb und Verwaltung dieser Webseite setzen wir Dienstleister ein, mit denen wir –
        soweit erforderlich – Verträge zur Auftragsverarbeitung nach Art. 28 DSGVO geschlossen
        haben:
      </p>
      <ul className="list-disc pl-5">
        <li>
          <strong>Supabase, Inc.</strong> – Datenbank, Anmeldung und Dateispeicher. Die Daten liegen
          in Rechenzentren in Frankfurt am Main (EU).
        </li>
        <li>
          <strong>Cloudflare, Inc.</strong> – Auslieferung und Ausführung der Webseite,
          Domain-Namensdienst, Schutz vor Missbrauch.
        </li>
        <li>
          <strong>Resend</strong> (Resend, Inc.) – Versand von E-Mails. Empfängeradresse, Betreff
          und Inhalt der jeweiligen E-Mail werden dort verarbeitet.
        </li>
        <li>
          <strong>One.com A/S</strong> (Dänemark) – Domain und E-Mail-Postfächer des Vereins.
        </li>
        <li>
          <strong>WISO MeinVerein</strong> (Buhl Data Service GmbH, Deutschland) –
          Mitgliederverwaltung, Beitragseinzug und Buchhaltung des Vereins. Dort werden die Angaben
          aus dem Mitgliedsantrag (u. a. Name, Anschrift, Geburtsdatum, Kontaktdaten,
          Bankverbindung) sowie die Buchungen geführt.
        </li>
      </ul>
      <p>
        Supabase, Cloudflare und Resend haben ihren Sitz in den USA. Eine Übermittlung dorthin
        stützt sich auf den Angemessenheitsbeschluss der EU-Kommission zum EU-US-Datenschutzrahmen
        (Art. 45 DSGVO), soweit der Anbieter dort zertifiziert ist, und im Übrigen auf
        EU-Standardvertragsklauseln (Art. 46 DSGVO). Eine Kopie der Garantien erhalten Sie auf
        Anfrage.
      </p>
      <p>
        <strong>Bestandsmeldung an den Sportverband:</strong> Als Mitglied des Schwimmverbands NRW
        und damit des Landessportbunds NRW melden wir einmal jährlich die Zahl unserer Mitglieder
        (einschließlich der Familienmitglieder), aufgeteilt nach Altersgruppen und Geschlecht. Dafür
        fragen wir im Mitgliedsantrag das Geschlecht ab (weiblich, männlich, divers). Übermittelt
        werden dabei nur Zahlen, keine Namen. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO
        (berechtigtes Interesse an der Verbandsmitgliedschaft, über die u. a. der
        Sportversicherungsschutz besteht).
      </p>
      <p>
        Darüber hinaus geben wir Daten nur weiter, soweit dies zur Vertragserfüllung (z. B.
        Kreditinstitut für den Beitragseinzug), aufgrund einer gesetzlichen Pflicht oder mit Ihrer
        Einwilligung erfolgt.
      </p>

      <H2>6. Hosting, Server-Logfiles und Schriftarten</H2>
      <p>
        Beim Aufruf der Seiten verarbeitet Cloudflare automatisch technische Zugriffsdaten (u. a.
        IP-Adresse, Datum und Uhrzeit, abgerufene Seite, Browsertyp), die für den sicheren und
        störungsfreien Betrieb erforderlich sind. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO
        (berechtigtes Interesse an einem sicheren Betrieb). Die Übertragung erfolgt verschlüsselt
        (TLS/HTTPS). Die auf der Webseite verwendeten Schriftarten werden von unserem eigenen Server
        ausgeliefert; es findet dafür <strong>keine Verbindung zu Google</strong> statt.
      </p>

      <H2>7. Formulare, Benutzerkonto & E-Mail-Versand</H2>
      <p>
        Bei Kontakt-, Kursanfrage-, Kursbuchungs-, Mitgliedsantrags-, Warteliste- und
        Widerrufsformularen verarbeiten wir die von Ihnen eingegebenen Daten ausschließlich zur
        Bearbeitung Ihres Anliegens (Art. 6 Abs. 1 lit. b bzw. lit. f DSGVO). Beim Widerruf
        speichern wir zur Nachvollziehbarkeit zusätzlich Ihre IP-Adresse, die Browserkennung und den
        Zeitpunkt. Für den Mitglieder- und Kursbereich legen wir ein Benutzerkonto mit
        E-Mail-Adresse, Namen und Rolle an; unser Anmeldedienst (Supabase) protokolliert dabei
        technische Anmeldedaten einschließlich der IP-Adresse.
      </p>
      <p>
        Bei der unverbindlichen Interessenbekundung für den geplanten Erwachsenen-Schwimmkurs
        speichern wir Name, E-Mail-Adresse, optional Telefonnummer und Nachricht sowie Ihre Angaben
        zu Schwimmstand, Samstags-Verfügbarkeit und Preiseinschätzung. Zweck ist ausschließlich die
        Planung des Kurses und die Information über die spätere Anmeldung (Art. 6 Abs. 1 lit. a
        DSGVO, Ihre Einwilligung durch Absenden des Formulars). Es entsteht keine Anmeldung und
        keine Mitgliedschaft; die Angaben werden nicht für Werbung verwendet. Wir speichern sie nur
        so lange, wie es für diesen Zweck erforderlich ist, und löschen sie, sobald der Kurs
        begonnen hat oder abgesagt wurde, Sie nicht mehr interessiert sind oder Sie Ihre
        Einwilligung widerrufen. Melden Sie sich anschließend verbindlich an, gelten die Angaben zur
        Kursbuchung.
      </p>
      <p>
        Zur Bestätigung, Terminabstimmung, Zahlungserinnerung und Beantwortung Ihrer Anfragen
        versenden wir E-Mails über Resend. Versandzeitpunkt, Empfänger, Betreff, Zustellstatus und
        Inhalt werden zu Nachweiszwecken in unserer Datenbank protokolliert. Adressen, bei denen
        eine Zustellung dauerhaft scheitert oder die sich abgemeldet haben, setzen wir auf eine
        Sperrliste, damit keine weiteren E-Mails versandt werden. Informationsmails können jederzeit
        über den Abmeldelink abbestellt werden.
      </p>
      <p>
        <strong>E-Mail nach Kursende:</strong> Wenige Tage nach dem letzten Kurstermin schicken wir
        an die bei der Buchung angegebene E-Mail-Adresse einen Dank, Vorschläge für passende
        Folgekurse und die Bitte um eine Bewertung. Für die Vorschläge nutzen wir die vorhandenen
        Buchungsangaben (bisherige Kurse, Lernstand und Alter des Kindes). Rechtsgrundlage ist unser
        berechtigtes Interesse, Teilnehmende über eigene ähnliche Angebote zu informieren (Art. 6
        Abs. 1 lit. f DSGVO, § 7 Abs. 3 UWG). Über den Link in der E-Mail sehen Sie die Vorschläge
        mit Ihren bereits ausgefüllten Angaben und können buchen. Sie können diesen E-Mails
        jederzeit widersprechen, über den Link in jeder dieser E-Mails oder per E-Mail an
        info@sicher-schwimmen.com. Wir speichern Ihre E-Mail-Adresse dann auf einer
        Widerspruchsliste, damit wir Ihnen keine Kursempfehlungen mehr senden; Buchungs-, Termin-
        und Zahlungsmails erhalten Sie weiterhin.
      </p>
      <p>
        <strong>Rückmeldung zum Kurs:</strong> Über den Link „Wie war&apos;s?“ in dieser E-Mail
        können Sie den Kurs freiwillig mit 1 bis 5 Sternen bewerten und uns schreiben, was Ihnen
        gefallen hat und was wir besser machen können. Wir speichern Ihre Angaben zusammen mit der
        Buchung, damit wir sie dem Kurs zuordnen können; sehen kann sie nur der Vorstand
        (Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO, unser Interesse an der Verbesserung unserer
        Kurse). Bitte machen Sie dort keine Angaben zur Gesundheit. Die freien Texte löschen wir
        nach 6 Monaten, die Sternebewertung bleibt für die Statistik. Nur wenn Sie es ausdrücklich
        ankreuzen, zeigen wir Ihren Text „Was hat Ihnen besonders gefallen?“ mit Vorname und
        Anfangsbuchstabe des Nachnamens, Kursangebot, Monat und Ihrer Sternebewertung auf unserer
        Webseite (Art. 6 Abs. 1 lit. a DSGVO), nachdem der Vorstand ihn geprüft hat, und speichern
        ihn, bis Sie die Einwilligung per E-Mail an info@sicher-schwimmen.com widerrufen.
        Durchschnitt und Verteilung aller Sternebewertungen zeigen wir ohne Namen. Nach dem Absenden
        bitten wir Sie um eine Bewertung bei Google; erst wenn Sie den Link anklicken, gelten dort
        die Datenschutzbestimmungen von Google.
      </p>
      <p>
        Die Angabe der in den Formularen als Pflichtfelder gekennzeichneten Daten ist für Buchung
        bzw. Mitgliedschaft erforderlich; ohne diese Angaben können wir den Vertrag nicht schließen.
        Die Daten der Kinder erhalten wir von den Eltern bzw. Sorgeberechtigten.
      </p>

      <H2>8. Push-Mitteilungen</H2>
      <p>
        Wenn Sie über den Link in Ihrer Buchungsbestätigung „Mitteilungen aktivieren“, speichern wir
        die Adresse Ihres Geräts bei dem Push-Dienst Ihres Browsers (Google, Apple oder Mozilla),
        die dazugehörigen Schlüssel, die Browserkennung und die Zuordnung zu Ihrer Buchung. Wir
        senden darüber Eilnachrichten zu Ihrem Kurs (z. B. Ausfall). Rechtsgrundlage ist Ihre
        Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG). Der Inhalt der Mitteilungen
        wird verschlüsselt übertragen. Sie können die Mitteilungen jederzeit auf derselben Seite
        oder in den Einstellungen Ihres Browsers abschalten; wir löschen das Abonnement dann,
        spätestens aber einen Monat nach Kursende.
      </p>

      <H2>9. Interne Sperrliste</H2>
      <p>
        Zur Vermeidung wiederholter Fehlbuchungen und zum Schutz der Kursabläufe führen wir eine
        interne Sperrliste (Name und Geburtsdatum des Kindes, E-Mail-Adresse, Grund; Zugriff nur für
        den Vorstand). Eine Buchung trotz Eintrags ist nicht automatisch ausgeschlossen: Der
        Vorstand prüft solche Anfragen im Einzelfall. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f
        DSGVO. Einträge werden zwei Jahre nach dem Eintrag automatisch gelöscht, es sei denn, der
        Vorstand hält sie nach erneuter Prüfung weiter für erforderlich.
      </p>

      <H2>10. Trainer, Helfer und Ehrenamtliche</H2>
      <p>
        Für Trainer*innen, Helfer*innen und Ehrenamtliche verarbeiten wir Kontaktdaten, Konto und
        Rolle, Verfügbarkeiten, Dienstplan und Anwesenheit zur Organisation des Kursbetriebs (Art. 6
        Abs. 1 lit. b DSGVO, § 26 BDSG). Trainer*innen können zudem eine Bankverbindung (IBAN,
        Kontoinhaber*in) für die Auszahlung der Übungsleitergelder hinterlegen; diese ist nur für
        sie selbst und den Vorstand sichtbar. Erweiterte Führungszeugnisse werden ausschließlich zur
        Erfüllung der Pflichten nach § 72a SGB VIII im Rahmen unseres Kinderschutzkonzepts
        verarbeitet. Die Anwesenheit im Kursbetrieb halten wir mit Uhrzeit fest (wann eingetragen,
        ggf. später gekommen oder früher gegangen), als Nachweis gegenüber Versicherungen, etwa nach
        einem Unfall, und für die Abrechnung. Einteilung, Verfügbarkeit und Anwesenheit löschen wir
        2 Jahre nach dem Termin, Rückmeldungen zu Helferschichten 6 Monate nach der Veranstaltung;
        Abrechnungen der Übungsleitergelder bewahren wir als Buchungsbelege 8 Jahre auf. Vom
        erweiterten Führungszeugnis speichern wir nur, dass und wann wir Einsicht genommen haben und
        von wann das Zeugnis ist – nie das Zeugnis selbst. Ein neues Zeugnis ist spätestens alle 2
        Jahre vorzulegen. Diesen Nachweis bewahren wir für die Dauer der Tätigkeit und bis 2 Jahre
        nach dem Ausscheiden auf (Nachweis gegenüber der Versicherung) und löschen ihn dann.
      </p>

      <H2>10a. Mitgliederschwimmen (nur für Vereinsmitglieder)</H2>
      <p>
        Wenn Sie sich im Mitgliederbereich für das Mitgliederschwimmen anmelden, verarbeiten wir die
        Namen und Geburtsdaten der angemeldeten Familienmitglieder (aus Ihrem Mitgliedskonto), Ihre
        Kontaktdaten, die gewünschten Termine, gegebenenfalls den Namen einer Aufsichtsperson auf
        der Tribüne und Ihre Anmerkung. Zweck ist die Durchführung des Angebots und die faire
        Vergabe der begrenzten Plätze. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO
        (Mitgliedschaftsverhältnis).
      </p>
      <p>
        Für die faire Vergabe führen wir je Mitgliedskonto einen Zähler: Anzahl der tatsächlichen
        Teilnahmen, Anzahl der Strafpunkte durch kurzfristige Absagen oder Nichterscheinen und das
        Datum der letzten Teilnahme. Namen von Kindern werden dafür nicht gespeichert. Die Angaben
        sind nur für berechtigte Vorstandsmitglieder sichtbar und werden nicht an andere Mitglieder
        weitergegeben. Sechs Monate nach dem Termin löschen wir Namen, Geburtsdaten, Kontaktdaten,
        Aufsichtsperson und Anmerkungen. Der Zähler bleibt bis zum Ende der Mitgliedschaft
        gespeichert und wird danach gelöscht.
      </p>
      <p>
        Beim Termin hält die anwesende Übungsleitung fest, welche der angemeldeten Personen
        tatsächlich teilgenommen haben (Name, Kind oder Erwachsener, anwesend ja/nein, Datum). Dies
        ist unser Nachweis gegenüber der Versicherung und dient dem Versicherungsschutz bei Unfällen
        (Art. 6 Abs. 1 lit. f DSGVO). Diese Anwesenheitsangaben löschen wir zwei Jahre nach dem
        Termin; bis dahin sind sie nur für den Vorstand und die Übungsleitung vor Ort einsehbar.
      </p>

      <H2>11. Cookies, Browser-Speicher & Nutzungsmessung</H2>
      <p>
        Diese Webseite setzt <strong>keine Cookies</strong>. Beim Anmelden speichert Ihr Browser
        eine Sitzungskennung im lokalen Speicher; im Mitglieder- und Verwaltungsbereich merken wir
        uns außerdem Einstellungen der Oberfläche (z. B. aufgeklappte Bereiche). Beides ist für den
        Betrieb erforderlich und verlässt Ihr Gerät nicht (§ 25 Abs. 2 TDDDG). Tracking-, Werbe-
        oder Analysedienste Dritter werden nicht eingesetzt.
      </p>
      <p>
        <strong>Kind krank melden:</strong> Über den Knopf „Kind krank melden“ finden Sie die
        laufenden Kurse Ihres Kindes mit der E-Mail-Adresse der Buchung und dem Geburtsdatum des
        Kindes und können einzelne Termine abmelden (Art. 6 Abs. 1 lit. b DSGVO). Wenn Sie es
        wünschen, merkt sich Ihr Browser im lokalen Speicher einen zufälligen Schlüssel je Buchung,
        damit Sie die Termine beim nächsten Mal ohne erneute Eingabe sehen. Dieser Schlüssel
        verlässt Ihr Gerät nur beim Aufruf dieser Seite und lässt sich dort jederzeit mit „Auf
        diesem Gerät vergessen“ löschen (§ 25 Abs. 2 TDDDG). Zum Schutz vor dem Durchprobieren von
        Geburtsdaten zählen wir erfolglose Suchen. Dafür speichern wir nur eine nicht umkehrbare
        Prüfsumme (Hash) der eingegebenen E-Mail-Adresse und Ihrer IP-Adresse, keine Adresse im
        Klartext, und löschen sie nach 24 Stunden (Art. 6 Abs. 1 lit. f DSGVO).
      </p>
      <h3 id="messung" className="font-display text-xl font-bold text-primary-deep">
        Nutzungsmessung (nur mit Ihrer Einwilligung)
      </h3>
      <p>
        Wenn Sie im Banner zustimmen, messen wir auf den öffentlichen Seiten, wie die Webseite
        genutzt wird, um sie und unser Angebot zu verbessern. Dabei speichert Ihr Browser im lokalen
        Speicher eine zufällige Kennung (Gültigkeit 13 Monate, nicht mit Ihrem Namen, Konto oder
        Ihrer Buchung verknüpft) und eine Sitzungskennung (bis zum Schließen des Tabs). Erfasst
        werden: aufgerufene Seite (ohne Suchparameter), Zeitpunkt, sichtbare Verweildauer,
        Scrolltiefe, Herkunftsseite (nur Domain), Gerätekategorie (Handy, Tablet, PC), angeklickte
        Schaltflächen sowie bei Formularen, ob sie begonnen, abgesendet oder abgebrochen wurden und
        bei welchem Feld ein Fehler auftrat (nur Feldname und Fehlerart). <strong>Nicht</strong>{" "}
        erfasst werden Inhalte Ihrer Eingaben, IP-Adressen und der Browser-Typ. Für die Erkennung
        von Fehlern in Formularen zählen wir außerdem auf dem Server, wie viele Formulare
        eingegangen oder abgewiesen wurden. Das geschieht ohne Kennung und ohne Zugriff auf Ihr
        Gerät.
      </p>
      <p>
        Wir testen außerdem verschiedene Varianten einzelner Texte und Schaltflächen (A/B-Tests).
        Dazu speichern wir im lokalen Speicher, welche Variante Ihnen gezeigt wird. Die Auswertung
        erfolgt pro Testversion; Ergebnisse alter Versionen fließen nicht in neue Tests ein.
      </p>
      <p>
        <strong>Rechtsgrundlage</strong> ist Ihre Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 25
        Abs. 1 TDDDG). <strong>Speicherdauer:</strong> Einzelne Messdaten löschen wir nach 90 Tagen;
        danach bleiben nur zusammengefasste Zahlen ohne Personenbezug. Die Daten werden bei unserem
        Auftragsverarbeiter Supabase (Frankfurt) gespeichert, an Dritte zu Werbezwecken gelangen sie
        nicht. Ihre Einwilligung ist freiwillig und kann jederzeit mit Wirkung für die Zukunft
        widerrufen werden, ohne dass Nachteile entstehen: über{" "}
        <button type="button" onClick={openConsentSettings} className="underline font-medium">
          Messung &amp; Datenschutz-Einstellungen
        </button>{" "}
        (auch im Footer jeder Seite). Beim Widerruf werden Kennung und Testzuordnung in Ihrem
        Browser sofort gelöscht. Sendet Ihr Browser „Do Not Track“ oder „Global Privacy Control“,
        messen wir nicht.
      </p>

      <H2>12. Bildnutzung, Soziale Netzwerke & externe Links</H2>
      <p>
        Die Veröffentlichung von Fotos im Internet oder in Printmedien erfolgt nur nach vorheriger
        Einwilligung oder auf einer anderweitig tragfähigen Rechtsgrundlage. Einige Bilder dieser
        Webseite sind KI-generiert (siehe Impressum, Bildnachweise). Wir verlinken auf unsere Seiten
        bei Facebook und Instagram (Meta) sowie auf Seiten Dritter; beim bloßen Aufruf unserer
        Webseite werden dabei keine Daten an diese übertragen. Für den Betrieb unserer Seiten bei
        Meta besteht eine gemeinsame Verantwortlichkeit mit Meta; Näheres regeln die
        Datenschutzhinweise von Meta.
      </p>

      <H2>13. Ihre Rechte</H2>
      <p>
        Betroffene haben das Recht auf Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art.
        17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) sowie auf
        Widerruf erteilter Einwilligungen mit Wirkung für die Zukunft (Art. 7 Abs. 3 DSGVO).
      </p>
      <p>
        <strong>Widerspruchsrecht:</strong> Soweit wir Daten auf Grundlage berechtigter Interessen
        (Art. 6 Abs. 1 lit. f DSGVO) verarbeiten, können Sie aus Gründen, die sich aus Ihrer
        besonderen Situation ergeben, jederzeit Widerspruch einlegen (Art. 21 DSGVO).
      </p>
      <p>
        Es besteht ein Beschwerderecht bei der zuständigen Aufsichtsbehörde: Landesbeauftragte für
        Datenschutz und Informationsfreiheit Nordrhein-Westfalen (LDI NRW), Kavalleriestr. 2–4,
        40213 Düsseldorf.
      </p>
      <p>Eine automatisierte Entscheidungsfindung einschließlich Profiling findet nicht statt.</p>

      <H2>14. Technisch-organisatorische Maßnahmen (TOMs)</H2>
      <p>
        Der Verein schützt personenbezogene Daten durch angemessene technisch-organisatorische
        Maßnahmen: rollenbasierte Zugriffsberechtigungen, verschlüsselte Speicherung digitaler
        Unterlagen, sichere Übermittlungswege, abschließbare Aufbewahrung analoger Unterlagen sowie
        dokumentierte Berechtigungskonzepte.
      </p>

      <H2>15. Datenschutzkontakt</H2>
      <p>
        Datenschutzanfragen richten Sie bitte an den Vorstand unter info@sicher-schwimmen.com.
        Sollte gesetzlich die Pflicht zur Benennung eines Datenschutzbeauftragten bestehen, wird
        dieser gesondert benannt.
      </p>

      <p className="text-sm text-muted-foreground">Stand: Dezember 2026</p>
    </LegalPage>
  );
}
