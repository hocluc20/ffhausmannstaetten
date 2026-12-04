/**
 * Versionierte Datenmigrationen.
 *
 * Schemaänderungen erledigt db.js beim Start (addColumn). Hier stehen
 * Änderungen an Inhalten, die bestehende Installationen genau einmal
 * erhalten sollen. Jede Migration wird in schema_migrations vermerkt und
 * läuft danach nie wieder - löscht die Redaktion z. B. ein so angelegtes
 * Fahrzeug, kommt es nicht zurück.
 */
const { db } = require("./db");
// Tabellen der Sammlungen muessen existieren, bevor Migrationen sie fuellen.
require("./collections");

db.exec(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    id         TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now'))
  );
`);

const MIGRATIONS = [
  {
    id: "2026-11-22-fahrzeug-mtfa-2",
    /** MTFA 2 zwischen MTF und TSA einreihen (noch ohne Fotos). */
    up: () => {
      if (db.prepare("SELECT 1 FROM vehicles WHERE slug = 'mtfa-2'").get()) return;
      const vehicles = db.prepare("SELECT COUNT(*) AS n FROM vehicles").get().n;
      // Leere Datenbank: der Seed legt den Fuhrpark samt MTFA 2 an.
      if (vehicles === 0) return;

      const mtf = db.prepare("SELECT sort_order FROM vehicles WHERE slug = 'mtf'").get();
      const position = mtf ? mtf.sort_order + 1 : vehicles;
      db.prepare("UPDATE vehicles SET sort_order = sort_order + 1 WHERE sort_order >= ?").run(position);
      db.prepare(`
        INSERT INTO vehicles (slug, short, name, description, specs, tasks, photos, sort_order, active)
        VALUES ('mtfa-2', 'MTFA 2', @name, @description, '[]', '[]', '[]', @position, 1)
      `).run({
        name: "Mannschaftstransportfahrzeug mit Allradantrieb",
        description:
          "Das Fahrzeug wird voraussichtlich in Kürze angeschafft. Fotos und technische Daten folgen.",
        position,
      });
    },
  },
  {
    id: "2026-11-23-kontakt-und-social",
    /**
     * Startwerte fuer die neuen Einstellungen - aus den Kontaktdaten, die
     * bisher fest auf der Kontaktseite standen. Social-Media-Adressen sind
     * nicht bekannt und bleiben leer (dann werden keine Links angezeigt).
     */
    up: () => {
      const set = db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)");
      set.run("contact.commanderName", "HBI Thomas Molidor");
      set.run("contact.commanderRole", "Feuerwehrkommandant");
      set.run("contact.commanderPhone", "+43 664 75058043");
      set.run("contact.commanderEmail", "");
      set.run("social.facebook", "");
      set.run("social.instagram", "");
      set.run("history.order", "year");
    },
  },
  {
    id: "2026-11-23-geschichte-grundstruktur",
    /**
     * Erste Grundstruktur der Chronik. Nur das Gruendungsjahr stammt aus
     * vorhandenen Daten (Kennzahl "Gegruendet"); alle anderen Eintraege sind
     * als Platzhalter markiert und muessen von der Feuerwehr mit echten
     * Angaben ersetzt oder geloescht werden.
     */
    up: () => {
      if (db.prepare("SELECT COUNT(*) AS n FROM history_events").get().n > 0) return;
      const founded = db.prepare("SELECT value FROM settings WHERE key = 'stats.foundedYear'").get()?.value || "";
      const insert = db.prepare(`
        INSERT INTO history_events (year, title, body, image_url, image_caption, placeholder, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      const photo = (name) => db.prepare("SELECT source_url FROM media WHERE filename = ?").get(name)?.source_url || "";
      const rows = [
        [founded, "Gründung der Freiwilligen Feuerwehr Hausmannstätten",
          "Platzhalter: Hier stehen später die Umstände der Gründung, die Gründungsmitglieder und der erste Kommandant.", "", "", 1],
        ["", "Erste Ausrüstung und erstes Gerätehaus",
          "Platzhalter: Jahreszahl und Beschreibung bitte im Adminbereich ergänzen.", "", "", 1],
        ["", "Erstes motorisiertes Einsatzfahrzeug",
          "Platzhalter: Jahreszahl, Fahrzeugtyp und ein historisches Foto bitte im Adminbereich ergänzen.", "", "", 1],
        ["", "Bau des heutigen Rüsthauses",
          "Platzhalter: Baujahr und Hintergründe bitte im Adminbereich ergänzen.", photo("FFHausSeitlich.jpg"),
          "Das heutige Rüsthaus in der Dorfstraße 15", 1],
        ["Heute", "Ehrenamtlich im Einsatz für Hausmannstätten",
          "Heute stehen die Mitglieder der Freiwilligen Feuerwehr Hausmannstätten ehrenamtlich rund um die Uhr für die Sicherheit der Bevölkerung bereit.",
          photo("FFHausMitAutos.jpg"), "", 0],
      ];
      rows.forEach((row, index) => insert.run(...row, index));
    },
  },
  {
    id: "2026-11-23-feuerwehrhaus-grundstruktur",
    /**
     * Bereiche des Feuerwehrhauses. Aussenansicht und Fahrzeughalle zeigen
     * vorhandene echte Fotos; fuer die uebrigen Raeume gibt es noch keine
     * Bilder - sie sind als Platzhalter markiert.
     */
    up: () => {
      if (db.prepare("SELECT COUNT(*) AS n FROM house_sections").get().n > 0) return;
      const photo = (name, caption) => {
        const url = db.prepare("SELECT source_url FROM media WHERE filename = ?").get(name)?.source_url;
        return url ? [{ url, caption }] : [];
      };
      const insert = db.prepare(
        "INSERT INTO house_sections (title, body, images, placeholder, sort_order) VALUES (?, ?, ?, ?, ?)"
      );
      const rows = [
        ["Außenansicht",
          "Das Rüsthaus der Freiwilligen Feuerwehr Hausmannstätten steht in der Dorfstraße 15 - der Ausgangspunkt für jeden Einsatz.",
          [...photo("FFHausVorne.jpg", "Vorderansicht des Rüsthauses"), ...photo("FFHausSeitlich.jpg", "Seitenansicht des Rüsthauses")], 0],
        ["Fahrzeughalle",
          "In der Fahrzeughalle stehen die Einsatzfahrzeuge bereit, damit die Mannschaft im Alarmfall rasch ausrücken kann.",
          photo("FFHausMitAutos.jpg", "Rüsthaus mit geöffneten Toren und Fahrzeugen"), 0],
        // Räume laut Kommando (Stand 12/2026)
        ["Kommandoraum",
          "Platzhalter: Beschreibung und Fotos folgen.", [], 1],
        ["Schulungs- und Aufenthaltsraum",
          "Platzhalter: Beschreibung und Fotos folgen.", [], 1],
        ["Umkleiden Herren",
          "Platzhalter: Beschreibung und Fotos folgen.", [], 1],
        ["Umkleiden Damen",
          "Platzhalter: Beschreibung und Fotos folgen.", [], 1],
      ];
      rows.forEach(([title, body, images, placeholder], index) =>
        insert.run(title, body, JSON.stringify(images), placeholder, index)
      );
    },
  },
  {
    id: "2026-11-23-social-media-urls",
    /**
     * Offizielle Profile der FF Hausmannstaetten (geprueft am 23.11.2026:
     * Instagram "FF Hausmannstaetten (@ff_hausmannstaetten)", Facebook
     * "Freiwillige Feuerwehr Hausmannstaetten", Dorfstrasse 15). Nur setzen,
     * wenn die Redaktion noch nichts eingetragen hat.
     */
    up: () => {
      const fill = db.prepare(`
        INSERT INTO settings (key, value) VALUES (?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value WHERE settings.value = ''
      `);
      fill.run("social.instagram", "https://www.instagram.com/ff_hausmannstaetten/");
      fill.run("social.facebook", "https://www.facebook.com/ffhausmannstaetten/");
    },
  },
  {
    id: "2026-12-03-mitglieder-in-datenbank",
    /**
     * Alle Mitglieder der Standesliste (Stand 02.12.2026, ohne Feuerwehrjugend)
     * in die Datenbank - bisher standen sie fest im Website-Code und waren in
     * der Redaktion nicht pflegbar. Datenschutz: ausschliesslich Dienstgrad,
     * Vor- und Nachname. Wer schon als Funktionstraeger eingetragen ist
     * (Kommando, Zugs-/Gruppenkommandanten, Beauftragte), wird nicht doppelt
     * angelegt. Bereich "Mitglieder", Reihung ab 1000 (nach den Funktionen).
     */
    up: () => {
      const MEMBERS = [
      ["EHLM d.F.", "Johann", "Absenger"],
      ["FM", "Andras", "Barabas"],
      ["FF", "Lea Fiona", "Barrett"],
      ["LM", "Lukas", "Barrett"],
      ["PFM", "Fabian", "Beresch"],
      ["FM", "Josef", "Blass"],
      ["BM d.F.", "Peter", "Böhler"],
      ["PFM", "Marc", "Bunderla"],
      ["FM", "Daniel", "Dapunt"],
      ["OLM d.F.", "Patrick", "Dorner"],
      ["HFM", "Manfred", "Fruhmann"],
      ["HLM d.F.", "Ernst", "Gangl"],
      ["ELM", "Gottfried", "Geissler"],
      ["LM d.S.", "Matthias", "Gfall"],
      ["FM", "Markus", "Gößl"],
      ["EHLM", "Josef", "Greiner"],
      ["EHLM", "Peter", "Greiner"],
      ["HBM", "Ewald", "Gross"],
      ["HFM", "Rene", "Happich"],
      ["FM", "Werner", "Haring"],
      ["HLM", "Roland", "Helm"],
      ["OFF", "Hanna", "Hochfellner"],
      ["LM d.V.", "Lukas", "Hochfellner"],
      ["HFM", "Franz", "Kefer"],
      ["FM", "Florentina", "Kiesler"],
      ["FM", "Valerie", "Kiesler"],
      ["HFM", "Franz", "Klambauer"],
      ["HFM", "Maximilian", "Konrad"],
      ["EHLM d.V.", "August", "Krivec"],
      ["OFM", "Clara", "Krois"],
      ["OLM d.F.", "Harald", "Krois"],
      ["OFM", "Raphael", "Krois"],
      ["OFM", "Valentina", "Krois"],
      ["HFM", "Heimo", "Kump"],
      ["LM", "Christian", "Kurzmann"],
      ["OFM", "Cornelia", "Kurzmann"],
      ["OFM", "Florian", "Kurzmann"],
      ["HFM", "Gerlinde", "Kurzmann"],
      ["OFF", "Katharina", "Kurzmann"],
      ["OLM d.F.", "Clemens", "Lafer"],
      ["OBI", "Johannes", "Lafer"],
      ["OLM d.F.", "Daniel", "Laipold"],
      ["LM", "Thomas", "Lechner"],
      ["FM", "Oliver", "Leiner"],
      ["EHLM d.F.", "Johann", "Lendl"],
      ["BM", "Gernot", "Lukas"],
      ["BM", "Peter", "Lukas"],
      ["OLM d.V.", "Gerhard", "Maier"],
      ["OBI a.D.", "Thomas", "Maier-Pongratz"],
      ["PFM", "Albert", "Malutan"],
      ["PFM", "Robert", "Malutan"],
      ["EHBM", "Franz", "Matzer"],
      ["HFM", "Manfred", "Matzer"],
      ["BM", "Robert", "Matzer"],
      ["HBM", "Werner", "Matzer"],
      ["EOBI", "Franz", "Molidor"],
      ["HBI a.D.", "Robert", "Molidor"],
      ["HBI", "Thomas", "Molidor"],
      ["EHLM", "Herbert", "Muhry"],
      ["HFM", "Alois", "Neuhold"],
      ["PFM", "Clemens", "Neuhold"],
      ["FM", "Georg", "Neuhold"],
      ["HFM", "Rudolf", "Neuwirth"],
      ["HFM", "Helmut", "Ovcak"],
      ["OLM", "Martin", "Pechmann"],
      ["EHLM", "Johann", "Pock"],
      ["HLM", "Johann", "Posch"],
      ["LM d.F.", "Fabian", "Pusswald"],
      ["LM d.F.", "Jakob", "Pusswald"],
      ["OFM", "Dominic", "Reinbacher"],
      ["FM", "Helmut", "Reitbauer"],
      ["PFM", "Jonas", "Reitbauer"],
      ["EHBI", "Georg", "Reiter"],
      ["FM", "Marcus", "Roth"],
      ["HFM", "Franz", "Salmhofer"],
      ["PFM", "Johann", "Schögler"],
      ["EBM", "Karl", "Sebernegg"],
      ["HFM", "Patrick", "Sebernegg"],
      ["HFM", "Johann", "Senemann"],
      ["FA", "Christian", "Sohnle"],
      ["OFM", "David", "Sohnle"],
      ["HLM d.F.", "Franz", "Sturm"],
      ["LM", "Harald", "Suppan"],
      ["FM", "Lukas", "Tantscher"],
      ["LM d.F.", "Simon", "Tantscher"],
      ["ELM", "Josef", "Wagner"],
      ["PFF", "Lisa", "Werzer"],
      ["FKUR", "Josef", "Wilfing"],
      ["LM d.V.", "Christoph", "Winkler"],
      ["BM d.S.", "Wolfgang", "Wruss"],
      ["LM", "Johannes", "Zaunschirm"],
      ["BI", "Robert", "Zaunschirm"],
      ["PFF", "Sophie", "Zaunschirm"],
      ["PFM", "Stefanie", "Zaunschirm"],
      ["HFM", "Herbert", "Zeck"],
      ["FM", "Franz", "Zehentner"]
      ];
      const norm = (s) => s.toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
      const existing = db.prepare("SELECT name FROM members").all().map((r) => norm(r.name));
      const insert = db.prepare(`
        INSERT INTO members (name, rank, function, team, sort_order, portrait_media, active)
        VALUES (?, '', '', 'Mitglieder', ?, 0, 1)
      `);
      MEMBERS.forEach(([dienstgrad, vorname, nachname], i) => {
        const full = norm(`${vorname} ${nachname}`);
        if (existing.some((name) => name === full || name.endsWith(` ${full}`))) return;
        insert.run(`${dienstgrad} ${vorname} ${nachname}`, 1000 + i);
      });
    },
  },
  {
    id: "2026-12-03-kontaktpersonen",
    /**
     * Kontaktseite „Direkter Draht“: Stellvertreter und weiterer Ansprechpartner
     * sowie die allgemeine E-Mail-Adresse - bisher fest im Code, jetzt in der
     * Redaktion (Reiter „Kontakt“) pflegbar. Startwerte = bisherige Angaben;
     * die Nummer des Stellvertreters war ein Platzhalter und bleibt leer.
     */
    up: () => {
      const set = db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)");
      set.run("contact.deputyName", "OBI Johannes Lafer");
      set.run("contact.deputyRole", "Feuerwehrkommandant-Stellvertreter");
      set.run("contact.deputyPhone", "");
      set.run("contact.deputyEmail", "");
      set.run("contact.extraName", "LM d.V. Lukas Hochfellner");
      set.run("contact.extraRole", "EDV-Beauftragter");
      set.run("contact.extraPhone", "+43 664 1822812");
      set.run("contact.extraEmail", "");
      set.run("contact.email", "ff.hausmannstaetten@bfvgu.at");
    },
  },
  {
    id: "2026-12-04-geschichte-bildunterschrift",
    /**
     * Unsere Geschichte: Bildunterschrift „Rüsthaus mit ausgerückten
     * Fahrzeugen“ beim letzten Bild entfernen (auf Wunsch). Nur genau dieser
     * Text wird geleert - das Bild und andere Unterschriften bleiben.
     */
    up: () => {
      db.prepare("UPDATE history_events SET image_caption = '' WHERE image_caption = ?")
        .run("Rüsthaus mit ausgerückten Fahrzeugen");
    },
  },
];

const runMigrations = () => {
  const done = new Set(db.prepare("SELECT id FROM schema_migrations").all().map((row) => row.id));
  const mark = db.prepare("INSERT INTO schema_migrations (id) VALUES (?)");
  for (const migration of MIGRATIONS) {
    if (done.has(migration.id)) continue;
    db.transaction(() => {
      migration.up();
      mark.run(migration.id);
    })();
    console.log(`Migration angewendet: ${migration.id}`);
  }
};

module.exports = { runMigrations };
