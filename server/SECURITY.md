# Sicherheit – Backend der FF Hausmannstätten

Stand: November 2026. Dieses Dokument beschreibt die umgesetzten Maßnahmen,
die gefundenen Schwachstellen und die verbleibenden Risiken. Kein System ist
vollständig sicher – Ziel ist eine nachvollziehbar abgesicherte Architektur.

## Gefundene Schwachstellen (vor der Überarbeitung)

| # | Schwachstelle | Schwere |
|---|---|---|
| 1 | Ein gemeinsamer API-Schlüssel für alle Schreibzugriffe, im Browser in `localStorage` gespeichert (per XSS auslesbar), keine Konten, keine Rollen | hoch |
| 2 | Kein Brute-Force-Schutz, kein Rate-Limiting | hoch |
| 3 | Uploads wurden ungeprüft gespeichert: Dateityp aus dem `Content-Type` des Browsers, Endung aus dem Dateinamen, Originaldatei öffentlich unter `/uploads` (HTML/SVG mit Skript möglich) | hoch |
| 4 | Beitragstexte (HTML) ohne Bereinigung gespeichert und ausgeliefert | mittel |
| 5 | `status=any` lieferte Entwürfe ohne Anmeldung; Mediathek und ausgetretene Mitglieder öffentlich abrufbar | mittel |
| 6 | CORS `*` als Standard | mittel |
| 7 | Keine Sicherheitsheader (CSP, nosniff, Frame-Schutz) | mittel |
| 8 | Keine Eingabevalidierung (Längen, Typen, Formate) | mittel |
| 9 | `/health` gab interne Kennzahlen und Konfiguration preis | gering |
| 10 | 69 bekannte Sicherheitslücken in Frontend-Abhängigkeiten (Create React App, u. a. 4 kritisch) | hoch |

## Umgesetzte Maßnahmen

**Authentifizierung**
- Persönliche Konten statt Gemeinschaftsschlüssel; Passwörter mit scrypt
  (N=2¹⁷, r=8, p=1, eigenes Salt je Konto), Mindestlänge 12 Zeichen.
- Sitzung als zufälliges 256-Bit-Token im Cookie `HttpOnly; SameSite=Strict`
  (in Produktion `Secure` und `__Host-`-Präfix). In der Datenbank liegt nur
  der SHA-256 des Tokens. Ablauf nach 2 h Inaktivität bzw. 12 h (oder 14 Tage
  mit „Angemeldet bleiben“). Passwort- oder Rollenänderung beendet alle
  Sitzungen des Kontos.
- Gleiche Fehlermeldung und gleiche Rechenzeit für falschen Namen und falsches
  Passwort (keine Kontenaufzählung).
- Kontosperre für 15 Minuten nach 5 Fehlversuchen, zusätzlich 10 Fehlversuche
  pro IP und 15 Minuten.
- Das erste Konto (Master-Administrator) lässt sich nur auf dem Server per
  Kommandozeile anlegen, nie über das Web. Kein Passwort im Code.

**Zweite Anmeldestufe („2FA“, `src/second-factor.js`)**
- Nach korrektem Benutzerpasswort gibt es noch keine Sitzung. Es entsteht nur
  eine Anmelde-Herausforderung: Cookie `ffh_2fa` (HttpOnly, SameSite=Strict,
  in Produktion Secure), 5 Minuten gültig, höchstens 5 Versuche. In der
  Datenbank liegt nur der SHA-256 des Tokens. Dieses Cookie öffnet keinen
  geschützten Endpunkt.
- Erst das zusätzliche Sicherheitspasswort erzeugt die Sitzung. Die Prüfung
  erfolgt nur auf dem Server; eine manipulierte Oberfläche bekommt ohne
  Sitzung keine Daten.
- Das Sicherheitspasswort wird nur als Argon2id-Hash gespeichert
  (m=64 MiB, t=3, p=1, in Node eingebaut). Es steht nie im Code, im Frontend,
  in Logs oder Antworten.
- Einrichten: `npm run 2fa:set` (verdeckte Eingabe) oder einmalig über die
  Umgebungsvariable `FF_2FA_PASSWORD`. Sie wird beim Start gehasht
  übernommen und danach aus der Prozessumgebung entfernt.
- Ändern: nur der Master, mit dem bisherigen Passwort als Bestätigung
  (Redaktion → Konten). Laufende Anmeldungen werden dann abgebrochen.
- Ohne eingerichtete zweite Stufe ist keine Anmeldung möglich (sicherer
  Standard).
- Fehlversuche der zweiten Stufe zählen für die Kontosperre (5 Versuche →
  15 Minuten) und für das IP-Limit.
- Abmelden oder Ablauf der Sitzung erfordert wieder beide Stufen.
- **Einschränkung:** Das ist eine zweite Passwortabfrage, keine echte
  Zwei-Faktor-Authentifizierung (zweimal Wissen statt Wissen + Besitz). Für
  TOTP ist die Methodenstruktur vorbereitet: `methodsFor(user)` und
  `METHODS` in `second-factor.js`; Routen und Ablauf bleiben gleich.

**Autorisierung (rollenbasiert, nur serverseitig geprüft)**

| Rolle | Rechte |
|---|---|
| `editor` | Inhalte, Medien, Einstellungen |
| `admin` | zusätzlich Redaktionskonten (nur Rolle `editor`) |
| `master` | alles, inkl. Admin- und Master-Konten |

Der letzte aktive Master bzw. Admin kann nicht entfernt oder herabgestuft
werden. Die Oberfläche blendet Bereiche nur zur Bedienbarkeit aus – jede
Entscheidung fällt auf dem Server.

**CSRF**: SameSite=Strict, CSRF-Token je Sitzung im Header `X-CSRF-Token`,
Prüfung von `Origin`/`Referer`. CORS erlaubt fremden Seiten nur `GET`/`HEAD`
ohne Zugangsdaten.

**Eingaben**: Whitelist je Endpunkt (Typ, Länge, Format), unbekannte Felder
werden verworfen. Beitragstexte laufen durch `sanitize-html` (keine Skripte,
Event-Handler, Styles, `javascript:`-Links). Bildadressen nur eigene Uploads
oder `https`. Alle SQL-Abfragen sind Prepared Statements.

**Uploads** (`src/images.js`): nur angemeldet mit Medienrecht; Format über
die Dateisignatur (JPEG, PNG, WebP, AVIF); höchstens 25 MB, 60 Megapixel und
12 000 px Kantenlänge; vollständiges Dekodieren und Neukodieren; alle
Metadaten (EXIF inkl. GPS) entfernt; zufällige Ordnernamen; das Original wird
nie öffentlich gespeichert. Ausgelieferte Dateien tragen
`Content-Security-Policy: sandbox` und `nosniff`.

**Transport und Header**: Helmet mit strikter CSP (`script-src 'self'`,
`frame-ancestors 'none'`), `nosniff`, Referrer-Policy. In Produktion
(`NODE_ENV=production` oder `FF_FORCE_HTTPS=1`) Umleitung auf HTTPS und HSTS.

**Fehler**: Bekannte Fehler mit verständlicher Meldung, alles andere als
generischer 500er. Stacktraces gibt es nur im Serverlog.

**Daten**: Datenbank und Masterbilder liegen in `data/` (Rechte 700 bzw. 600),
`data/` ist nicht im Repository. `npm run backup` legt konsistente Sicherungen
an und behält die letzten 30.

**Abhängigkeiten**: `npm audit` meldet für Frontend und Backend 0 bekannte
Lücken (Stand der Aktualisierung).

## Prüfung

`npm test` im Ordner `server` führt 97 Tests aus. `test/security.test.js`,
`test/second-factor.test.js` und `test/collections.test.js` greifen jede Maßnahme gezielt an:
- Brute-Force und Sperre
- CSRF ohne Token und von fremder Herkunft
- Rechte und Rangfolge der Rollen
- XSS im Beitragstext
- SQL-Sonderzeichen
- als Bild getarntes HTML
- korrupte und übergroße Bilder
- Entfernen der EXIF-Daten
- Dateinamen mit `../`
- CORS
- Sicherheitsheader
- Rate-Limits

## Verbleibende Risiken

- **Die zweite Stufe ist ein gemeinsames Passwort für alle Konten**, keine
  echte Zwei-Faktor-Authentifizierung. Empfohlen: TOTP je Konto ergänzen
  (vorbereitet) und den Admin-Zugang zusätzlich per VPN bzw. IP-Freigabe am
  Reverse Proxy beschränken.
- **Rate-Limits liegen im Arbeitsspeicher.** Nach einem Neustart sind sie
  zurückgesetzt, bei mehreren Instanzen gelten sie je Instanz. Für eine
  Instanz ausreichend.
- **HTTPS muss vor dem Server terminiert werden** (Reverse Proxy). Dann
  `FF_TRUST_PROXY=1` setzen, sonst greifen IP-Limits und der HTTPS-Zwang
  falsch.
- **SQLite bietet keine Datenbank-Benutzerrechte.** Der Schutz ergibt sich aus
  den Dateirechten und daraus, dass nur der Serverprozess zugreift.
- **Die alte Datenquelle (bplaced, nur HTTP) ist unverschlüsselt.** Solange
  das Frontend sie nutzt, sind die Inhalte unterwegs nicht geschützt.
- **Sicherungen werden lokal abgelegt.** Sie gehören zusätzlich auf einen
  zweiten Rechner (z. B. rsync/restic per Zeitplan).

## Empfehlungen für den Betrieb

1. `NODE_ENV=production`, `FF_TRUST_PROXY=1`, `FF_CORS_ORIGIN=https://<domain>`.
2. Sicherheitspasswort einrichten: `npm run 2fa:set`. Dann das Master-Konto
   anlegen: `npm run user:add -- --master <name>`. Danach im
   Admin unter „Konten“ ein starkes, eigenes Passwort setzen.
3. `npm run backup` täglich per cron oder systemd-Timer.
4. `npm audit` regelmäßig ausführen (z. B. monatlich oder per Dependabot).
