# Quiz – Fragenkataloge als TXT-Dateien

Alle Fragen des Quiz (`/quiz`) stehen in diesem Ordner, **eine TXT-Datei je
Bewerb bzw. Leistungsstufe**. Die React-Komponenten enthalten keine Fragen;
sie bekommen sie über den Parser (`src/quiz/parser.ts`) und den Loader
(`src/quiz/loader.ts`).

- **Neue Frage:** in der passenden TXT-Datei ergänzen – fertig.
- **Neuer Bewerb / neue Stufe:** TXT-Datei anlegen und in `bewerbe.ts` einen
  Eintrag hinzufügen (Name, Stufen, Dateiname). Sonst ist nichts zu ändern.
- **Datei ohne Fragen:** Das Quiz zeigt die Stufe als „In Vorbereitung“ (Text
  aus `emptyNote` in `bewerbe.ts`). Sobald Fragen eingetragen sind, ist sie
  automatisch freigeschaltet.

Dateien als **UTF-8** speichern (Umlaute, „Anführungszeichen“, ß, – usw.
funktionieren dann direkt).

## Format

```text
# Zeilen mit # am Anfang sind Kommentare und werden ignoriert.

## Abschnitt: Station 1 – Organisation der Feuerwehr

ID: wt-b-1-01
Typ: Freitext
Frage: Nenne die wichtigsten Funktionen in deiner Feuerwehr:
Antwort:
  • der Feuerwehrkommandant
  • der Feuerwehrkommandant–Stellvertreter
Quelle: S. 5, Station 1, Nr. 1

ID: aslp-03
Typ: Einfachauswahl
Frage: Wie lange kann ein Mensch ohne Sauerstoff (Atmung), ohne Schäden zu bekommen, auskommen?
A: ca. 3 Minuten
B: ca. 5 Minuten
C: ca. 1,5 Minuten
Richtig: A
```

Regeln:

- Jede Frage beginnt mit `ID:`; **eine Leerzeile beendet die Frage**.
- Jede Zeile hat die Form `Feld: Wert`.
- Ein Wert über mehrere Zeilen: die Folgezeilen **einrücken** (mindestens ein
  Leerzeichen). Jede eingerückte Zeile wird im Quiz als eigene Zeile gezeigt.
- `## Abschnitt: …` gilt für alle folgenden Fragen bis zum nächsten Abschnitt.
  Abschnitte erscheinen im Quiz unter „Gezielt üben“.
- Die ID muss innerhalb der Datei eindeutig sein (Buchstaben, Ziffern, `-`,
  `_`, `.`). Dieselbe Frage darf in mehreren Stufen-Dateien mit derselben ID
  stehen.

### Felder

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `ID` | ja | Eindeutige Kennung |
| `Typ` | ja | siehe Fragetypen unten |
| `Frage` | ja | Fragetext |
| `A:` … `J:` | je nach Typ | Antwortmöglichkeiten / Begriffe |
| `1:` … `9:` | nur Zuordnung | linke Begriffe |
| `Richtig` | je nach Typ | richtige Lösung (siehe unten) |
| `Antwort` | Freitext | Musterantwort (mehrzeilig möglich) |
| `Lösungsbild` | Lageskizze, optional bei Freitext | Bild der Lösung, darf mehrfach vorkommen |
| `Bild` | nein | Abbildung zur Frage (darf die Lösung nicht verraten) |
| `A-Bild` … | nein | Bild zu einer Antwortmöglichkeit |
| `Hinweis` | nein | Bedienhinweis unter der Frage |
| `Erklärung` | nein | nur, wenn sie in der Unterlage steht |
| `Quelle` | nein | **intern**: Seite/Nummer im Original – wird im Quiz nicht angezeigt |
| `Status` | nein | `ungeklärt` – die Frage wird **nicht** ins Quiz übernommen |
| `Grund` | nein | interne Begründung zu `Status: ungeklärt` |

Bilder: Pfad unter `public/`, optional mit Pixelgröße, z. B.
`Bild: /quiz/wissenstest-silber/geraet-3-01.webp 262x353`.

### Fragetypen

| `Typ:` | Antwortmöglichkeiten | `Richtig:` |
|---|---|---|
| `Einfachauswahl` | `A:`, `B:`, … (mind. 2) | **genau ein** Buchstabe, z. B. `Richtig: B` |
| `Mehrfachauswahl` | `A:`, `B:`, … | **alle** richtigen Buchstaben, z. B. `Richtig: A, C` – Anzahl und Auswahl sind damit eindeutig |
| `Reihenfolge` | `A:`, `B:`, … | alle Buchstaben in der richtigen Reihenfolge, z. B. `Richtig: D, A, C, B` |
| `Zuordnung` | links `1:`, `2:`, …; rechts `A:`, `B:`, … | Paare, z. B. `Richtig: 1-C, 2-A, 3-B` |
| `Freitext` | – | – (statt dessen `Antwort:` und/oder `Lösungsbild:`) |
| `Lageskizze` | – | – (genau ein `Lösungsbild:`; nur im Lernmodus) |

Bei Mehrfachauswahl gilt eine Frage nur dann als richtig beantwortet, wenn
alle richtigen und keine falsche Antwort gewählt sind. Freitext-Fragen
bewerten die Lernenden selbst (Lösung aufdecken, „Gewusst“ / „Nicht
gewusst“); in der Prüfungssimulation erst nach der Abgabe.

### Prüfung beim Einlesen

Der Parser prüft jede Datei: fehlende Pflichtfelder, fehlende oder unbekannte
Lösungen, falsche Anzahl richtiger Antworten bei Einfachauswahl, doppelte IDs,
unbekannte Felder und Typen, ungültige Bildangaben. Fehlerhafte Fragen werden
übersprungen. In der Entwicklungsumgebung (`npm run dev`) erscheint eine
Fehlermeldung mit Datei und Zeilennummer im Quiz und in der Browser-Konsole;
`npm test` schlägt fehl, solange eine Datei Fehler enthält.

## Dateien

| Datei | Bewerb / Stufe | Fragen | Hinweise |
|---|---|---|---|
| `GAB1.txt` | GAB1 | 197 | 9 Kapitel; Lösung im Original: X bzw. Reihenfolge-Zahl |
| `BDLP_Bronze/Silber/Gold.txt` | Branddienstleistungsprüfung | 20 / 30 / 40 | eigene Kataloge je Stufe; Lösung im Original unterstrichen |
| `FULA_Bronze.txt` | Funkleistungsabzeichen Bronze | 59 | Station 6 „Fragen“; Nr. 10 ungeklärt (Wort wird bei der Prüfung vorgegeben) |
| `FULA_Silber.txt` | Funkleistungsabzeichen Silber | 40 | Station 2, Aufgabe 3 „Fragen“; Kartenzeichen 21–40 als Lösungsbild |
| `FULA_Gold.txt` | Funkleistungsabzeichen Gold | 37 | allgemeiner Fragenkatalog; 14 Symbole als Lösungsbild; 35 planbezogene Fragen ungeklärt |
| `ASLP_Bronze/Silber/Gold.txt` | Atemschutzleistungsprüfung | 30 / 60 / 100 | Fragen 1–30 / 1–60 / 1–100; Lösung im Original unterstrichen |
| `SANLP_Bronze/Silber/Gold.txt` | Sanitätsleistungsprüfung | 40 / 50 / 60 | Lösung im Original fett |
| `THLP_Bronze.txt` | THLP Bronze | 0 | laut Richtlinie keine Fragen (Gerätekunde) |
| `THLP_Silber/Gold.txt` | Technische Hilfeleistungsprüfung | 60 / 90 | Lösung im Original unterstrichen |
| `FLA_Gold.txt` | Feuerwehrleistungsabzeichen Gold | 292 | Station 5 „Fragen aus dem Feuerwehrwesen“ (1–245 allgemein, 246–300 Steiermark); 8 Tafel-Aufgaben (Dienstgrade zeigen) ungeklärt; Gefahrzettel/Brandklassen als Bild |
| `WWLB_Gold.txt` | Wasserwehrleistungsbewerb Gold | 146 | je 50 Organisation/Taktik/Technik; 4 ungeklärt |
| `Wissenstestspiel_Bronze/Silber.txt` | Wissenstestspiel | 41 / 49 | 9 ungeklärt in Bronze |
| `Wissenstest_Bronze/Silber/Gold.txt` | Wissenstest | 53 / 70 / 63 | inkl. Dienstgrade und Gerätekunde mit Bildern; 5 / 9 / 6 ungeklärt |
| `FJLA_Gold.txt` | Feuerwehrjugend-Leistungsabzeichen Gold | 107 | Erste Hilfe 20 (Lösung unterstrichen, Mehrfachauswahl), Planspiel 6 Beispiele × 7 (Bild als Lösungsbild), Theorie 45; 2 Lückentexte ohne Lösung ungeklärt |

## Interne Hinweise zur Übernahme (nicht im Quiz sichtbar)

- Übernommen wurde nur, was in den Unterlagen steht – Wortlaut, Zahlen und
  Schreibweisen (auch offensichtliche Tippfehler) wie im Original.
- **Ungeklärt** (`Status: ungeklärt` mit `Grund:` in der Datei) sind Fragen,
  deren Antwort nicht in der Unterlage steht: Antworten, die von der eigenen
  Feuerwehr/dem eigenen Bereich abhängen („Wie heißt dein Kommandant?“),
  praktische Aufgaben (Formalexerzieren, Knoten, Vorzeigen an einer Tafel),
  bei der Prüfung vorgegebene Inhalte (zu buchstabierendes Wort) und die
  planbezogenen FULA-Gold-Fragen.
- Wissenstest, Dienstgrade: Laut Station 4 „zieht der Teilnehmer
  Dienstgrade und muss diese benennen“. Je Abzeichen gibt es daher eine Frage
  „Benenne den abgebildeten Dienstgrad.“ mit Bild, Gruppe als Hinweis und
  Bezeichnung/Beschreibung aus der Tabelle als Antwort.
- Wissenstest, Gerätekunde: Laut Station 3 sind die Geräte „zu erkennen und
  Verwendung und Funktion zu erklären“ – Frage mit Gerätebild, Antwort mit
  Gerätename und Text aus der Unterlage.
- Wissenstest-Unterlagen: Die angegebenen Links waren vertauscht. Laut
  Titelseite enthielt der Link „Bronze“ den Wissenstest SILBER und „Silber“
  den Wissenstest BRONZE; der Link „Gold“ war identisch mit dem
  Wissenstestspiel BRONZE. Die „zusätzliche Unterlage“ ist das
  **Wissenstestspiel SILBER** (eigene Stufe). Wissenstest GOLD stammt aus der
  LFV-Ausbildungsunterlage „Wissenstest GOLD“ (Version 2024), die der
  BFV Leibnitz bereitstellt – dieselbe Reihe wie Bronze und Silber.
- ASLP Silber: Laut Richtlinie ziehen die Truppmitglieder aus einem
  30-Fragen-Katalog, der GK aus 60 Fragen. Die Stufe enthält die Fragen 1–60
  (Stufe I und Ergänzungen Stufe II).
- Datenschutz: Lerndaten (Antworten, eigene Notizen, Ergebnisse) liegen nur im
  React-State (`src/quiz/session.tsx`) – kein localStorage, sessionStorage,
  IndexedDB, Cookie oder Server. Ein Test in `src/quiz/quiz.test.ts` prüft das.

### Quellen (intern, für die Pflege)

| Datei | Unterlage |
|---|---|
| GAB1 | Fragenkatalog mit Antworten, LFV Stmk, Rev. 4 (26.02.2015) |
| BDLP | Richtlinie BDLP, Stand 17.09.2020 |
| FULA | Richtlinien FULA Bronze (RL-5.3/61-2023, Stand 25.01.2024), Silber (RL-5.3/14-2023, Stand 13.08.2026), Gold (Stand 24.09.2026) |
| ASLP | Richtlinie ASLP 2019 |
| SANLP | Richtlinie SAN-LP, Stand 01.07.2024, Kap. 7 |
| THLP | Richtlinie THLP 2024, Anhang 1 |
| WWLB | Richtlinie WWLB in Gold (2013, aktuell) |
| Wissenstestspiel | Ausbildungsunterlagen Wissenstestspiel BRONZE (V24.00) und SILBER |
| Wissenstest | Ausbildungsunterlagen Wissenstest BRONZE, SILBER, GOLD (2024) |

Im Quiz selbst erscheint nur der allgemeine Hinweis „Alle Fragen stammen aus
Unterlagen des Landesfeuerwehrverbandes Steiermark (LFV Stmk.).“
