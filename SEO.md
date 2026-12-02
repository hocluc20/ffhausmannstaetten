# SEO – Suchmaschinenoptimierung

Ziel: gute Auffindbarkeit bei Google für **Feuerwehr Hausmannstätten**, das
**Feuerwehr-Quiz** (Bewerbsfragen FULA, FLA, FJLA, SANLP, THLP, BDLP, ASLP, WWLB,
Wissenstest, GAB1 …) und das **Feuerwehr-Planspiel**. Eine bestimmte
Platzierung kann niemand garantieren – die Website ist aber technisch und
inhaltlich so vorbereitet, dass Google jede Seite eindeutig versteht.

## Wie es funktioniert

| Baustein | Datei | Aufgabe |
|---|---|---|
| Regeln je Seite | `src/seo/pages.ts` | Titel, Beschreibung, Canonical, Indexierung, Breadcrumbs, strukturierte Daten, Inhalt ohne JavaScript |
| Grunddaten | `src/seo/config.ts` | Name, Adresse, E-Mail, Social-Media, Suchbegriffe je Quiz-Bewerb |
| Im Browser | `src/seo/SeoManager.tsx`, `src/seo/head.ts` | setzt bei jedem Seitenwechsel die Angaben im `<head>` |
| Beim Build | `scripts/seo-build.ts` (Vite-Plugin) | rendert jede Seite als eigene HTML-Datei vor, erzeugt `sitemap.xml`, `robots.txt`, `404.html` |
| Server | `public/.htaccess` (Apache), `public/_redirects` (Netlify) | saubere Adressen, 301-Weiterleitungen, echte 404-Fehler |

- **Jede Seite hat eine eigene Adresse und eigene Angaben**, auch jeder
  Quiz-Bewerb und jede Stufe (z. B. `/quiz/fula/bronze` → „FULA Bronze Fragen
  online üben – Funkleistungsabzeichen“). Die Anzahl der Fragen kommt
  automatisch aus den TXT-Dateien.
- **Vorgerendert:** Die HTML-Datei jeder Seite enthält bereits Titel,
  Beschreibung, Canonical, Open Graph (Vorschau in WhatsApp/Facebook) und
  strukturierte Daten – Suchmaschinen und Link-Vorschauen brauchen dafür kein
  JavaScript. Für Besucher ohne JavaScript steht der Seiteninhalt (Überschrift,
  Beschreibung, Links) in einem `<noscript>`-Bereich; mit JavaScript ist er
  unsichtbar und es gibt keine zusätzlichen sichtbaren SEO-Texte.
- **Nicht indexiert** (`noindex`): persönliche Quiz-Durchgänge und
  Auswertungen, Quiz-Stufen ohne Fragen („In Vorbereitung“) und die 404-Seite.
  Sobald eine Stufe Fragen hat, wird sie beim nächsten Build automatisch
  indexierbar und erscheint in der Sitemap.
- **Strukturierte Daten (schema.org):** Feuerwehr (`FireStation`) mit Adresse,
  E-Mail und Social-Media-Profilen; `WebSite`; `BreadcrumbList` auf allen
  Unterseiten; `LearningResource` (Quiz) für jede Quiz-Stufe. Bewusst ohne
  Telefonnummer, Öffnungszeiten und Gründungsjahr (keine einheitlichen bzw.
  allgemeinen Angaben vorhanden).

### Neue Seite oder neuer Bewerb

- **Neuer Quiz-Bewerb / neue Stufe:** wie gewohnt TXT-Datei + Eintrag in
  `src/data/quizzes/bewerbe.ts`. Titel, Beschreibung, Sitemap und Vorrendern
  passieren automatisch. Optional bessere Suchbegriffe in `QUIZ_SEO`
  (`src/seo/config.ts`).
- **Neue Seite der Website:** Route in `src/App.tsx` und Eintrag in `STATIC`
  (`src/seo/pages.ts`) mit Titel, Überschrift und Beschreibung.
- **Fahrzeuge und Einsatzberichte** werden beim Build aus der API gelesen
  (`REACT_APP_API_BASE`). Ist die API beim Build nicht erreichbar, werden die
  mitgelieferten Fahrzeuge verwendet; Einsatzberichte bekommen ihre Angaben
  dann nur im Browser. Neue Einträge im Adminbereich sind sofort erreichbar,
  für die Sitemap genügt ein neuer Build.

## Prüfen

- `npm test` – u. a. eindeutige Titel/Beschreibungen, Canonicals, Noindex-Regeln.
- `npm run build` – meldet die Anzahl vorgerenderter Seiten und Sitemap-Einträge.
- Nach dem Upload: <https://search.google.com/test/rich-results> (strukturierte
  Daten) und <https://pagespeed.web.dev> (Ladezeit, Core Web Vitals).

## Offene Schritte außerhalb des Codes

1. **Website veröffentlichen.** Unter `ff-hausmannstaetten.at` liefert der
   Hoster derzeit nur eine 404-Seite – Google kann noch nichts finden. Inhalt
   des Ordners `build/` (inkl. `.htaccess`) in das **Wurzelverzeichnis** der
   Domain hochladen. (Liegt die Seite in einem Unterordner, müssen die
   Regeln in `.htaccess` angepasst werden.)
2. **HTTPS einrichten** (bei bplaced: kostenloses Let's-Encrypt-Zertifikat
   für `ff-hausmannstaetten.at` und `www.ff-hausmannstaetten.at`). Google
   bevorzugt HTTPS; Canonical, Sitemap und Open Graph verwenden bereits
   `https://ff-hausmannstaetten.at`. Danach in `public/.htaccess` die
   auskommentierte Weiterleitung auf HTTPS ohne www aktivieren.
   Wichtig: Auch die Daten-API muss dann per HTTPS erreichbar sein (sonst
   blockiert der Browser sie als „Mixed Content“) – `REACT_APP_API_BASE` in
   `.env.production` anpassen. Muss die Website vorerst ohne HTTPS laufen,
   `VITE_SITE_URL=http://ff-hausmannstaetten.at` setzen und neu bauen.
3. **Daten-API reparieren / umstellen.** Die in `.env.production`
   eingetragene alte WordPress-Instanz (`ff-hausmann.bplaced.net`) liefert
   derzeit nur eine PHP-Fehlermeldung (Datei `wp-includes/version.php`
   fehlt). Dadurch zeigen Einsätze, Mannschaft usw. keine aktuellen Daten.
   Entweder die WordPress-Installation reparieren oder auf das neue Backend
   (`server/`) umstellen.
4. **Google Search Console** (<https://search.google.com/search-console>):
   1. Mit dem Google-Konto der Feuerwehr anmelden → „Property hinzufügen“.
   2. Empfohlen: **Domain-Property** `ff-hausmannstaetten.at` – Google zeigt
      einen TXT-Eintrag (`google-site-verification=…`), der beim
      Domain-Anbieter in den DNS-Einstellungen eingetragen wird.
      Alternativ **URL-Präfix** `https://ff-hausmannstaetten.at/` mit der
      Methode „HTML-Tag“: nur den Code aus `content="…"` in
      `.env.production` bei `VITE_GOOGLE_SITE_VERIFICATION=` eintragen, neu
      bauen und hochladen – das Tag erscheint dann auf der Startseite.
   3. Nach der Bestätigung: links „Sitemaps“ → `sitemap.xml` eingeben →
      „Senden“ (vollständige Adresse: `https://ff-hausmannstaetten.at/sitemap.xml`;
      sie steht auch in `robots.txt`).
   4. Mit der „URL-Prüfung“ die wichtigsten Seiten einzeln zur Indexierung
      anmelden: Startseite, `/quiz`, `/planspiel`, die Quiz-Bewerbe.
   5. In den folgenden Wochen unter „Seiten“ und „Leistung“ prüfen, welche
      Seiten indexiert sind und bei welchen Suchbegriffen sie erscheinen.
5. **Google-Unternehmensprofil** (<https://business.google.com>) für die
   Feuerwehr anlegen bzw. übernehmen – das ist für die Suche nach
   „Feuerwehr Hausmannstätten“ (Karte, Kontaktbox) der wichtigste lokale
   Faktor. Adresse genau wie auf der Website angeben (Dorfstraße 15,
   8071 Hausmannstätten) und die Website `https://ff-hausmannstaetten.at`
   eintragen. Optional auch bei Bing Webmaster Tools die Sitemap einreichen.
6. **Verlinkungen von außen:** Link auf die Website von der Gemeinde
   Hausmannstätten, vom Bereichsfeuerwehrverband Graz-Umgebung, von
   Facebook und Instagram (Profil-Link) – das stärkt die lokale Sichtbarkeit.
7. **Planspiel-Plattform:** `planspiel.ff-hausmannstaetten.at` ist ein
   eigenes Projekt und braucht dort eigene Titel, Beschreibungen und eine
   eigene Sitemap; diese Website verlinkt bereits darauf.
8. **Gründungsjahr vereinheitlichen** (Einstellungen: 1886, Chronik: 1876,
   Standardwert: 1889). Danach kann es in die strukturierten Daten
   (`foundingDate`) aufgenommen werden.
