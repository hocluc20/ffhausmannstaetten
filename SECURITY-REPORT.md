# Sicherheitsbericht – Website FF Hausmannstätten

Stand: 28.12.2026 · Branch `security-hardening` · noch **nicht** nach `main` gemergt und **nicht** deployt.

Dieser Bericht enthält keine Schlüssel, Passwörter oder Tokens. Wo etwas gefunden
wurde, stehen nur Datei, Zeile und Art.

## Kurzfassung

Die Website war schon vorher solide gebaut: Passwörter als scrypt-Hash, SQL nur mit
gebundenen Parametern, HTML-Filter (sanitize-html), CSRF-Token, strenge Cookies,
HSTS und CSP. Es gab **keine kritische Lücke**. Die wichtigste Verbesserung ist die
echte Zwei-Faktor-Anmeldung mit Authenticator-App. Vorher war der „zweite Faktor“
ein für alle gleiches Sicherheitspasswort.

## Befunde und Behebung

| # | Befund | Schwere | Behebung | Commit |
|---|---|---|---|---|
| 1 | Zweiter Faktor war ein gemeinsames Passwort für alle Konten. Wer es kennt, braucht nur noch ein Kontopasswort. | **Hoch** | Pro Konto eine Authenticator-App (TOTP, RFC 6238) mit Replay-Schutz und 10 Backup-Codes (nur als Hash gespeichert, je einmal gültig). Das gemeinsame Passwort dient nur noch der einmaligen Einrichtung. | `63c81ec` |
| 2 | Keine Nachvollziehbarkeit von Anmeldungen, Fehlversuchen und Änderungen. | Mittel | Sicherheitsprotokoll mit IP gekürzt, 90 Tage Aufbewahrung, ohne Passwörter oder Codes. In der Redaktion unter „Konto“ einsehbar. Datenschutzerklärung ergänzt. | `cf6f25b` |
| 3 | Fehlkonfiguration (z. B. CORS `*`, HTTP-Adresse) wäre in Produktion stillschweigend durchgegangen. | Mittel | Prüfung der Umgebungsvariablen beim Start. In Produktion bricht der Server bei Fehlern ab und nennt nur den Variablennamen. | `79db62b` |
| 4 | `.gitignore` deckte `.env`-Dateien in Unterordnern (z. B. `server/.env`, `deploy/.env`) nicht ab. | Mittel | Regeln `**/.env` und `**/.env.*`, Beispiele bleiben erlaubt. Geprüft: keine echte `.env` war je im Git-Verlauf. | `79db62b` |
| 5 | Bekannte Schwachstellen in Unterpaketen (domutils, minimatch). | Niedrig–Mittel | `npm audit fix` (nur Patch/Minor). Jetzt 0 Meldungen in Frontend und Server. | `7ed5ce9` |
| 6 | HTTPS-Weiterleitung baute das Ziel aus dem Host-Header (offene Weiterleitung möglich, hinter Caddy kaum ausnutzbar). | Niedrig | Ziel kommt jetzt aus `FF_PUBLIC_URL`. | `b51b893` |
| 7 | Anmeldeschritte (ohne Sitzung) prüften die Herkunft nicht (Login-CSRF). | Niedrig | Anfragen von fremden Seiten an Login, 2FA und Einrichtung werden abgelehnt. | `4af1d48` |
| 8 | `server/SECURITY.md` beschrieb eine veraltete CSP (Google-Maps-iframe). | Info | An die aktuelle CSP mit OpenFreeMap angepasst. | `b51b893` |

**Korrektur zu meinem ersten Zwischenbericht:** Ich hatte geschrieben, `.gitignore`
widerspreche sich bei `.env.example` und `.env.production`. Das war falsch: Die
Zeilen stammten aus einer Dateiliste, nicht aus `.gitignore`.

## Geprüft ohne Änderungsbedarf

- **SQL-Injection:** Alle Abfragen nutzen gebundene Parameter. Tabellen- und Spaltennamen kommen nur aus festen Listen im Code. Getestet mit `' OR 1=1 --` (lokal und live): kein Effekt.
- **XSS:** Beitragstexte filtert der Server beim Speichern (sanitize-html, Test vorhanden). Das Frontend rendert kein fremdes HTML: Es zieht nur Text und Bildadressen heraus, und React maskiert sie. Einzige `dangerouslySetInnerHTML`-Stelle ist das fest eingebaute Logo-SVG. DOMPurify wäre deshalb ohne Nutzen und wurde nicht eingebaut.
- **Uploads:** Nur Bilder, sharp kodiert sie neu, Größen- und Pixelgrenzen, Metadaten (GPS) werden entfernt, Dateinamen vergibt der Server. Die Auslieferung läuft mit `CSP: sandbox` und `nosniff`.
- **Rechte:** Rollen und Rechte prüft jede schreibende Route serverseitig. Ohne Anmeldung sind keine Entwürfe, Konten, Mediathek-Verwaltung oder Protokolle abrufbar.
- **Fehlerseiten:** keine Stacktraces nach außen.
- **Live-Server (nur lesend geprüft):**
  - `/.env`, `/.git/config`, `/server/.env`, `/deploy/.env`, Backups, Datenbank und `package.json` liefern alle 404;
  - kein Verzeichnislisting;
  - HTTP leitet per 308 auf HTTPS um;
  - HSTS (2 Jahre), CSP, `X-Frame-Options`, `nosniff`, Referrer- und Permissions-Policy sind gesetzt;
  - CORS gibt fremden Herkünften keine Freigabe.
- **Build:** keine Source Maps (`.map`). gitleaks findet im Bundle keine Schlüssel.
- **Git-Verlauf (gitleaks, 40 Commits):** 3 Treffer, alle Typ „generic-api-key“ und alle feste Testwerte, keine echten Schlüssel:
  - `server/test/helpers.js:8`
  - `server/test/second-factor.test.js:144`
  - `server/test/api.test.js:22` (alter Testwert)

  Der Verlauf muss nicht umgeschrieben werden.
- **Passwort-Reset per E-Mail:** gibt es nicht und kommt auch nicht, wie besprochen. Zurücksetzen geht weiterhin nur über einen Master in der Redaktion oder die Kommandozeile am Server.

## Übergang der bestehenden Konten

Alle bestehenden Konten bleiben erhalten. Die Datenbank bekommt beim Start nur neue
Tabellen dazu, es wird nichts gelöscht oder umgebaut.

1. Nach dem Deploy sind alle bestehenden Sitzungen beendet. Jede Person meldet sich neu an.
2. Bei der ersten Anmeldung: Benutzername und Passwort, dann **einmalig** das bisherige gemeinsame Sicherheitspasswort. Danach erscheint die Einrichtung mit QR-Code.
3. QR-Code mit einer Authenticator-App scannen (z. B. Google Authenticator, Microsoft Authenticator, Aegis) und den 6-stelligen Code eingeben.
4. Es werden 10 Backup-Codes angezeigt. Erst nach dem Häkchen „sicher aufbewahrt“ geht es weiter.
5. Ab dann gilt: Passwort plus App-Code oder Backup-Code. Das gemeinsame Sicherheitspasswort allein reicht nicht mehr.

Handy verloren und keine Backup-Codes mehr: Ein Master setzt die App in der
Redaktion zurück („App zurücksetzen“), oder am Server mit
`npm run 2fa:reset -- <benutzername>`. Danach richtet die Person die App wie in
Schritt 2 neu ein.

## Was du tun musst

1. **Vor dem Deploy:** Am Server muss ein gemeinsames Sicherheitspasswort hinterlegt sein (`npm run 2fa:set` im API-Container, oder einmalig `FF_2FA_PASSWORD` mit mindestens 12 Zeichen). Sonst kann niemand die App einrichten. Gibt es schon eines, bleibt es gültig.
2. **Direkt nach dem Deploy:** Richte zuerst dein eigenes Master-Konto ein und bewahre die Backup-Codes getrennt vom Handy auf (Ausdruck oder Passwortmanager). Erst danach die anderen informieren.
3. Allen Konten den Ablauf oben schicken.
4. Datenbank und Backups (`/var/lib/ff-website/data`, `/var/backups/ff-website`) wie Zugangsdaten behandeln: Sie enthalten die App-Geheimnisse der Konten.
5. Optional vor dem Deploy ein lokales Backup ziehen: `deploy/pull-backup.sh`.
6. Entscheiden, ob das ungenutzte Entwicklungspaket `@testing-library/user-event` entfernt werden soll (siehe unten).

## Noch offen

- **Unbenutztes Paket:** Laut depcheck wird `@testing-library/user-event` (devDependency im Frontend) nicht verwendet. Es läuft nicht auf der Website und ist kein Risiko. Ich habe es auf deine Rückmeldung hin noch nicht entfernt.
- **Lint deckt `server/` nicht ab:** Die ESLint-Konfiguration schließt den Server-Ordner aus (war schon so). Der Server-Code wurde mit `node --check` und den Tests geprüft.
- **Domain:** `ff-hausmannstaetten.at` zeigt noch nicht auf den neuen Server. Erst nach dem Umzug `FF_PUBLIC_URL` und `FF_CORS_ORIGIN` darauf umstellen (über `DOMAIN` in `deploy/.env`).
- **`style-src 'unsafe-inline'`** bleibt in der CSP, weil MUI/Emotion es braucht. Alles andere ist strikt (keine Inline-Skripte, kein `eval`).
- **App-Geheimnisse liegen unverschlüsselt in der Datenbank.** Das ist üblich, siehe Punkt 4 oben. Eine Verschlüsselung mit einem Schlüssel außerhalb der DB wäre möglich, bringt aber auf demselben Server wenig.

## Testergebnisse

| Prüfung | Ergebnis |
|---|---|
| Server-Tests (`server`, `npm test`) | **129/129** bestanden: Login, Sperre, Cookies, CSRF, Login-CSRF, Rollen, XSS, SQL, Uploads, Header, CORS, Rate-Limit, TOTP, Backup-Codes, Protokoll, Start-Prüfung, Weiterleitung |
| Frontend-Tests (vitest) | **68/68** bestanden |
| TypeScript (`tsc --noEmit`) | ohne Fehler |
| ESLint | 0 Fehler (10 Warnungen, schon vorher vorhanden) |
| Build | erfolgreich, 0 Source Maps |
| `npm audit` Frontend / Server | 0 / 0 Schwachstellen |
| gitleaks Bundle / Verlauf | keine Schlüssel / 3 Testwerte (siehe oben) |
| Browser-Test Admin (lokal, eigene Test-DB, Chrome) | Altkonto ohne App → Sicherheitspasswort → QR-Einrichtung → 10 Backup-Codes → Redaktion. Danach: gemeinsames Passwort allein abgelehnt, App-Code ok, Backup-Code ok, derselbe Backup-Code beim zweiten Mal abgelehnt. Protokoll vollständig und ohne Codes oder Passwörter. Keine JS-Fehler. |
| Rate-Limit Login (lokal) | nach dem Limit `429` |
| Startseite und Kontaktseite mit Produktions-CSP (lokal, Chrome) | 0 CSP-Verstöße. Karte lädt nach Zustimmung Kacheln von OpenFreeMap, Marker und Adresskarte sichtbar. |
| Live, nur lesend | geschützte Routen `401`, keine offenen Dateien, Header vollständig, HTTP→HTTPS `308`, keine CORS-Freigabe für fremde Herkunft |
