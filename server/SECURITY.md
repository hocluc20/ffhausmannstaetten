# Sicherheit – Backend der FF Hausmannstätten

Stand: Dezember 2026. Dieses Dokument beschreibt die umgesetzten Maßnahmen,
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

**Zweite Anmeldestufe: Authenticator-App (TOTP), `src/second-factor.js`**
- Nach korrektem Benutzerpasswort gibt es noch keine Sitzung, nur eine
  Anmelde-Herausforderung: Cookie `ffh_2fa` (HttpOnly, SameSite=Strict, in
  Produktion Secure), 5 Minuten gültig (Einrichtung 10 Minuten), höchstens
  5 Versuche. In der Datenbank liegt nur der SHA-256 des Tokens. Dieses
  Cookie öffnet keinen geschützten Endpunkt.
- **Konten mit App:** 6-stelliger Code nach RFC 6238 (SHA-1, 30 s, mit allen
  gängigen Apps kompatibel), gültig ±30 s, jeder Code nur einmal (der letzte
  verwendete Zeitschritt wird gespeichert). Das gemeinsame
  Sicherheitspasswort wird für diese Konten nicht mehr akzeptiert.
- **Backup-Codes:** 10 Stück je Konto, je 80 Bit Zufall, nur als SHA-256
  gespeichert, jeder genau einmal verwendbar. Sie werden nur bei der
  Einrichtung bzw. beim Neu-Erzeugen (verlangt einen gültigen App-Code)
  einmal angezeigt; neue Codes machen die alten ungültig.
- **Übergang / Konten ohne App** (bestehende, neu angelegte oder
  zurückgesetzte): Konto und Passwort bleiben unverändert. Beim nächsten
  Login wird nach dem Benutzerpasswort das gemeinsame Sicherheitspasswort
  verlangt, danach ist die Einrichtung der App Pflicht (QR-Code bzw.
  Schlüssel, erster Code bestätigt). Erst dann entstehen Sitzung und
  Backup-Codes. Wer nur das Benutzerpasswort kennt, kann so keine eigene App
  hinterlegen. Sitzungen von Konten ohne App gelten nicht (auch solche aus
  der Zeit vor dem Update): sie werden beim nächsten Aufruf beendet.
- **Notzugang:** Admins setzen die App von Redaktionskonten zurück, der
  Master alle (Redaktion → Konten → „App zurücksetzen“). Für das eigene
  Master-Konto auf dem Server: `npm run 2fa:reset -- <benutzername>`.
  Danach beim Login mit dem Sicherheitspasswort neu einrichten.
- Fehlversuche (Sicherheitspasswort, App-Code, Backup-Code) zählen für die
  Kontosperre (5 Versuche → 15 Minuten) und für das IP-Limit.
- Das gemeinsame Sicherheitspasswort liegt nur als Argon2id-Hash vor
  (m=64 MiB, t=3, p=1). Einrichten: `npm run 2fa:set` oder einmalig über
  `FF_2FA_PASSWORD` (wird beim Start gehasht und aus der Umgebung entfernt).
  Ändern: nur der Master, mit dem bisherigen als Bestätigung.
- **Einschränkung:** Die TOTP-Geheimnisse liegen unverschlüsselt in der
  Datenbank (sie müssen zum Prüfen lesbar sein). Datenbank und Sicherungen
  sind daher wie Zugangsdaten zu behandeln (Rechte 600, nicht weitergeben).

**Sicherheitsprotokoll (`src/audit.js`)**
- Tabelle `security_log`: fehlgeschlagene Logins und Codes der zweiten
  Stufe, Sperren, Anmeldungen (auch mit Backup-Code), Einrichtung und
  Zurücksetzen der App, verweigerte Zugriffe (401/403), abgewehrte
  CSRF-Anfragen, Rate-Limit-Treffer (je Limit und IP höchstens einmal pro
  Minute) und jede schreibende Anfrage der Redaktion (Methode, Pfad,
  Ergebnis) - jeweils mit Zeit, Konto und gekürzter IP.
- Nie Passwörter, Codes, Tokens oder Inhalte; unbekannte Benutzernamen
  werden nicht gespeichert. Einträge werden nach 90 Tagen gelöscht.
- Lesen nur der Master: Redaktion → Konten → Sicherheitsprotokoll.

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

**Transport und Header**: Die API und die Redaktion setzen ihre Header selbst:
Helmet mit strikter CSP (`script-src 'self'`, `frame-ancestors 'none'`),
`nosniff`, Referrer-Policy. In Produktion (`NODE_ENV=production` oder
`FF_FORCE_HTTPS=1`) gibt es eine Umleitung auf HTTPS und HSTS.

Die öffentlichen Seiten liefert Caddy aus. Dort setzt
`deploy/caddy/site.caddy` HSTS, `nosniff`, `X-Frame-Options: SAMEORIGIN`,
Referrer- und Permissions-Policy sowie diese Content-Security-Policy:

```
default-src 'self'; script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' data: https:; font-src 'self' data:;
connect-src 'self' https://tiles.openfreemap.org;
worker-src 'self' blob:; child-src blob:; object-src 'none';
base-uri 'self'; form-action 'self'; frame-ancestors 'self';
upgrade-insecure-requests
```

Skripte und Schriften kommen nur von der eigenen Domain (Barlow über `@fontsource`): kein Inline-Skript, kein `eval`.
Die JSON-LD-Blöcke sind Daten und werden nicht ausgeführt. Jede Ausnahme
vom strengen Grundgerüst hat einen konkreten Grund:

| Ausnahme | Grund |
|---|---|
| `style-src 'unsafe-inline'` | MUI/Emotion schreibt Styles zur Laufzeit in `<style>`-Elemente, dazu der `<noscript>`-Style in `index.html`. |
| `font-src data:` | Icon-Schrift des Karussells, eingebettet ins CSS. |
| `connect-src https://tiles.openfreemap.org`, `worker-src`/`child-src blob:` | Karte auf der Kontaktseite (MapLibre lädt Kacheln von OpenFreeMap und rechnet in einem Worker). |
| `img-src https:` | In der Redaktion sind auch externe `https`-Bildadressen erlaubt. |

**Fehler**: Bekannte Fehler mit verständlicher Meldung, alles andere als
generischer 500er. Stacktraces gibt es nur im Serverlog.

**Daten**: Datenbank und Masterbilder liegen in `data/` (Rechte 700 bzw. 600),
`data/` ist nicht im Repository. `npm run backup` legt konsistente Sicherungen
an und behält die letzten 30.

**Abhängigkeiten**: `npm audit` meldet am 3. Dezember 2026 für Frontend und
Backend 0 bekannte Lücken. `cross-spawn` (nur über eslint, ein
Entwicklungswerkzeug) wurde dafür auf 7.1.2 angehoben.

## Prüfung

`npm test` im Ordner `server` führt 103 Tests aus. `test/security.test.js`,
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
- **Die CSP der Seiten erlaubt Inline-Styles** (`style-src 'unsafe-inline'`,
  wegen MUI/Emotion). Gelänge eine HTML-Einschleusung, wären damit
  CSS-Tricks möglich, etwa Inhalte überdecken oder Werte über Bildadressen
  ableiten. Skripte bleiben blockiert. Abhilfe wäre eine Nonce je Auslieferung.
  Dafür müsste ein Server die Seiten ausliefern statt statischer Dateien.
- **`img-src https:` erlaubt Bilder von jedem HTTPS-Server.** Ein externes
  Bild in einem Beitrag verrät dem fremden Server die IP-Adresse der Besucher.
  Nur Redakteure können solche Adressen eintragen.
- **Die CSP gilt nur hinter Caddy.** `public/.htaccess` für Apache setzt
  keine. Wird die Seite wieder über Apache betrieben, dort ergänzen.
- **Rate-Limits liegen im Arbeitsspeicher.** Nach einem Neustart sind sie
  zurückgesetzt, bei mehreren Instanzen gelten sie je Instanz. Für eine
  Instanz ausreichend. Die Kontosperre steht in der Datenbank und übersteht
  Neustarts.
- **SQLite bietet keine Datenbank-Benutzerrechte.** Der Schutz ergibt sich aus
  den Dateirechten und daraus, dass nur der Serverprozess zugreift.
- **Die alte Datenquelle (bplaced, nur HTTP) steht noch als Rückfallwert im
  Code** (`src/common/API/BASER_API.tsx`). Der Server-Build setzt die eigene
  API-Adresse (`deploy/docker-compose.yml`). Ein Build ohne diese Einstellung
  würde wieder unverschlüsselt laden, und die CSP würde das blockieren.
- **Sicherungen liegen auf demselben Server.** Der systemd-Timer legt sie
  täglich lokal ab. Sie gehören zusätzlich auf einen zweiten Rechner
  (`deploy/pull-backup.sh`) bzw. in netcup-Snapshots.

## Einrichtung

Die vollständige Anleitung für den Server steht in [DEPLOY.md](../DEPLOY.md).
Sicherheitsrelevant sind diese Schritte:

1. **Server härten:** `deploy/setup-server.sh` richtet den Benutzer `deploy`
   ein. Er meldet sich nur per Schlüssel an, `root` hat keinen SSH-Zugang.
   Das Skript richtet außerdem die Firewall ein (nur 22, 80, 443), dazu
   fail2ban und automatische Sicherheitsupdates.
2. **Konfiguration** in `deploy/.env` auf dem Server (Vorlage
   `deploy/.env.example`): `DOMAIN`, `ACME_EMAIL`, solange die vorläufige
   Domain gilt `X_ROBOTS_TAG=noindex, nofollow`. `NODE_ENV=production`,
   `FF_TRUST_PROXY=1` und `FF_CORS_ORIGIN=https://<domain>` setzt
   `deploy/docker-compose.yml` selbst. HTTPS übernimmt Caddy mit Let's
   Encrypt.
3. **Zugänge anlegen** (auf dem Server in `/opt/ff-website/deploy`):
   ```bash
   docker compose exec api npm run 2fa:set                    # Sicherheitspasswort
   docker compose exec api npm run user:add -- --master <name>
   ```
   Danach in der Redaktion unter „Konten“ ein starkes, eigenes Passwort
   setzen. Weitere Konten bekommen nur die Rolle, die sie brauchen.
4. **Sicherungen:** Der Timer `ff-backup` läuft täglich um 03:30. Die
   Sicherungen regelmäßig mit `deploy/pull-backup.sh` auf einen zweiten
   Rechner holen.
5. **Nach jeder Änderung an der CSP** (`deploy/caddy/site.caddy`): `npm run
   build` ausführen. Dann alle Seiten mit geöffneter Browser-Konsole durchgehen.
   Kontaktseite mit Karte und Events-Popup gehören dazu. Es darf keine
   Meldung „Refused to …“ erscheinen. Den Header prüfen mit
   `curl -sI https://<domain>/ | grep -i content-security`. Neue externe
   Quellen (Schriften, Einbettungen, Analyse) nur gezielt freigeben.
   `frame-ancestors` bleibt bei `'self'`.
6. **`npm audit`** im Hauptordner und in `server/` regelmäßig ausführen
   (z. B. monatlich oder per Dependabot). Major-Updates erst nach Test.
