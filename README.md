# Website der Freiwilligen Feuerwehr Hausmannstätten

React-Website (Vite) mit eigenem Backend (Node.js, Express, SQLite) und
Redaktionsoberfläche. Voraussetzung: Node.js 24.7 oder neuer (für das
eingebaute Argon2id).

## Schnellstart (lokal)

```bash
# Backend
cd server
npm install
npm run seed                                 # nur bei leerer Datenbank: Beispieldaten
npm run 2fa:set                              # zusätzliches Sicherheitspasswort (2FA)
npm run user:add -- --master <benutzername>  # erstes Konto, Passwort wird abgefragt
npm start                                    # http://localhost:4000, Redaktion unter /admin

# Website (zweites Terminal, im Hauptverzeichnis)
npm install
REACT_APP_API_BASE=http://localhost:4000/wp-json/wp/v2 npm start   # http://localhost:3000
```

Die Adresse der API kann statt auf der Kommandozeile auch in `.env.local`
stehen (`REACT_APP_API_BASE=...`).

## Befehle

| Befehl | Zweck |
|---|---|
| `npm start` / `npm run dev` | Entwicklungsserver (Port 3000) |
| `npm run build` | Typprüfung und Produktions-Build nach `build/` |
| `npm run preview` | Produktions-Build lokal ansehen |
| `npm test` | Tests (Vitest) |
| `npm run typecheck` / `npm run lint` | TypeScript bzw. ESLint |
| `npm run audit` | Bekannte Sicherheitslücken der Abhängigkeiten |
| `npm run images:trim` | Freigestellte Fahrzeugbilder auf das Fahrzeug zuschneiden |

Backend (`server/`): `npm start`, `npm test`, `npm run backup`, `npm run 2fa:set`,
`npm run images:migrate`, `npm run user:add|list|passwd|disable`.
Details: [server/README.md](server/README.md), Sicherheit:
[server/SECURITY.md](server/SECURITY.md).

## Redaktion (`/admin`)

Mit Anmeldung pflegbar:
- Einsätze und Tätigkeiten mit Fotos, Kategorien, Mediathek
- Mannschaft, Fuhrpark
- Geschichte (Chronik), Feuerwehrhaus (Bereiche mit Bildern)
- Veranstaltungen (Flyer-Popup)
- Kennzahlen, Kontakt zum Kommandanten, Social-Media-Links
- Konten

Die Oberfläche ist für Smartphone und Tablet ausgelegt.

Hochgeladene Bilder werden auf dem Server geprüft, neu kodiert, von
Metadaten befreit und als AVIF, WebP und JPEG/PNG in mehreren Breiten
abgelegt. Die Website lädt per `srcset` jeweils die passende Größe.

Anmeldung in zwei Stufen: Benutzername + Passwort, danach das zusätzliche
Sicherheitspasswort (2FA). Erst dann besteht eine Sitzung.

Rollen: Redaktion (Inhalte), Admin (zusätzlich Redaktionskonten),
Master-Administrator (alle Konten und Rechte). Das Master-Konto wird nur auf
dem Server per `npm run user:add -- --master <name>` angelegt.

## Projektstruktur (Frontend)

```
src/
  App.tsx            Routen (je Seite lazy geladen)
  theme.ts           Farben (#b32b2b und Abstufungen), Typografie, Navbar-Verlauf
  config/            navigation.ts (Menüpunkte, Leistenhöhe), planspiel.ts (Ziel-URL)
  common/            API-Anbindung, DataContext, Modelle
  hooks/             useResource, useRichMotion, useScrollLock
  data/              Rückfalldaten (Fuhrpark, Mannschaft), falls das Backend nichts liefert
  components/
    header/          Kopfleiste und ausklappbares Menü (eine gemeinsame Fläche)
    fahrzeuge/       Scrollbühne (Desktop), statische Liste (Touch), Szenengeometrie
    media/           ResponsiveImage, Lightbox, Bildplatzhalter
    popups/          Veranstaltungs-Popup, Cookie-Hinweis
    home/, footer/, social/, motion/, ...
  views/             Eine Datei pro Seite (inkl. geschichte/, feuerwehrhaus/, planspiel/)
```

Animationen laufen ausschließlich über `motion`. Aufwendige Scrollanimationen
(Fahrzeugbühne, Chronik, Parallax) gibt es nur am Desktop mit Maus.
Smartphones und Tablets bekommen statische Darstellungen. Bei „Bewegung
reduzieren“ wird nur überblendet.

**Fuhrpark:** Alle Fahrzeuge stehen auf einer gemeinsamen Bodenlinie im
Vorplatz-Foto (`components/fahrzeuge/scene.ts`). Ein Fahrzeug ohne Fotos (z. B.
MTFA 2) zeigt automatisch einen Platzhalter. Fotos im Adminbereich ergänzen
genügt, Code muss dafür nicht geändert werden.

**Planspiel:** Offizielle Adresse https://planspiel.ff-hausmannstaetten.at, zentral
in `src/config/planspiel.ts`. Sobald die Plattform in Betrieb ist, dort `status`
auf `"live"` setzen.

## SEO

Jede Seite bekommt eigenen Titel, Beschreibung, Canonical und strukturierte
Daten; `npm run build` rendert alle Seiten vor und erzeugt `sitemap.xml`,
`robots.txt` und `404.html`. Aufbau, Pflege und die Schritte für Google
(Search Console, HTTPS, Unternehmensprofil) stehen in [SEO.md](SEO.md).

## Veröffentlichen

Website und Backend laufen gemeinsam auf einem eigenen Server (netcup, Docker,
Caddy mit automatischem HTTPS). Ersteinrichtung, Updates (`deploy/deploy.sh`),
Sicherungen und das Einbinden des Planspiels: [DEPLOY.md](DEPLOY.md).

## Technik und Paketstand (November 2026)

| Bereich | Paket | Version |
|---|---|---|
| UI | react, react-dom | 19.3 |
| | @mui/material, @mui/icons-material | 9.5 |
| | @emotion/react, @emotion/styled | 11.14 |
| Routing | react-router | 8.5 (ersetzt react-router-dom) |
| Animation | motion | 14.14 |
| Karussell | react-slick, slick-carousel | 0.31, 2.0 |
| Markenlogos | simple-icons (CC0) | 16.38 |
| Build | vite, @vitejs/plugin-react | 8.3, 6.3 (ersetzt Create React App) |
| Sprache | typescript | 6.0 (7.0 noch nicht von typescript-eslint unterstützt) |
| Tests | vitest, @testing-library/react, jsdom | 5.1, 16.3, 31 |
| Lint | eslint, typescript-eslint | 10.15, 8.73 |
| Backend | express, better-sqlite3, sharp | 5.3, 13.2, 0.35 |
| Sicherheit | helmet, express-rate-limit, sanitize-html | 8.3, 8.7, 2.18 |

Entfernt: `react-scripts` (Create React App, nicht mehr gepflegt, Quelle von
69 bekannten Lücken), `react-router-dom`, `react-countup`, `@mui/system`,
`@mui/styled-engine`, Jest samt `@types/jest`. Das Backend hat `cors` behalten und um `sharp`, `helmet`,
`express-rate-limit` und `sanitize-html` erweitert.

Angepasste Breaking Changes:
- MUI 9: `Grid` mit `size` statt `item`/`xs`, `slotProps` statt `InputProps`,
  Typografie- und Layout-Props ins `sx`, Theme-`variants`.
- React Router 8: Import aus `react-router`.
- Vite: `import.meta.env`, `index.html` im Hauptverzeichnis; Präfix
  `REACT_APP_` bleibt gültig.
- Express 5.

`npm audit`: Frontend und Backend 0 bekannte Lücken.
