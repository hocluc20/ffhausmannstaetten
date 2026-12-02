/**
 * Mitglieder der FF Hausmannstätten für die Seite „Mannschaft“.
 *
 * Quelle: Standesliste vom 02.12.2026. Datenschutz: Übernommen werden
 * ausschließlich Dienstgrad, Vorname und Nachname - keine weiteren Angaben
 * (auch keine akademischen Titel). Mitglieder der Feuerwehrjugend (JFM)
 * werden auf der Website nicht genannt.
 *
 * Wer zusätzlich im Kommando, bei den Zugs-/Gruppenkommandanten oder den
 * Beauftragten steht (Adminbereich → Mannschaft), wird auf der Seite nur dort
 * gezeigt, nicht doppelt - siehe `withoutFunctionHolders`.
 */
export interface Mitglied {
    dienstgrad: string;
    vorname: string;
    nachname: string;
}

const m = (dienstgrad: string, vorname: string, nachname: string): Mitglied => ({ dienstgrad, vorname, nachname });

export const MITGLIEDER: readonly Mitglied[] = [
    m("EHLM d.F.", "Johann", "Absenger"),
    m("FM", "Andras", "Barabas"),
    m("FF", "Lea Fiona", "Barrett"),
    m("LM", "Lukas", "Barrett"),
    m("PFM", "Fabian", "Beresch"),
    m("FM", "Josef", "Blass"),
    m("BM d.F.", "Peter", "Böhler"),
    m("PFM", "Marc", "Bunderla"),
    m("FM", "Daniel", "Dapunt"),
    m("OLM d.F.", "Patrick", "Dorner"),
    m("HFM", "Manfred", "Fruhmann"),
    m("HLM d.F.", "Ernst", "Gangl"),
    m("ELM", "Gottfried", "Geissler"),
    m("LM d.S.", "Matthias", "Gfall"),
    m("FM", "Markus", "Gößl"),
    m("EHLM", "Josef", "Greiner"),
    m("EHLM", "Peter", "Greiner"),
    m("HBM", "Ewald", "Gross"),
    m("HFM", "Rene", "Happich"),
    m("FM", "Werner", "Haring"),
    m("HLM", "Roland", "Helm"),
    m("OFF", "Hanna", "Hochfellner"),
    m("LM d.V.", "Lukas", "Hochfellner"),
    m("HFM", "Franz", "Kefer"),
    m("FM", "Florentina", "Kiesler"),
    m("FM", "Valerie", "Kiesler"),
    m("HFM", "Franz", "Klambauer"),
    m("HFM", "Maximilian", "Konrad"),
    m("EHLM d.V.", "August", "Krivec"),
    m("OFM", "Clara", "Krois"),
    m("OLM d.F.", "Harald", "Krois"),
    m("OFM", "Raphael", "Krois"),
    m("OFM", "Valentina", "Krois"),
    m("HFM", "Heimo", "Kump"),
    m("LM", "Christian", "Kurzmann"),
    m("OFM", "Cornelia", "Kurzmann"),
    m("OFM", "Florian", "Kurzmann"),
    m("HFM", "Gerlinde", "Kurzmann"),
    m("OFF", "Katharina", "Kurzmann"),
    m("OLM d.F.", "Clemens", "Lafer"),
    m("OBI", "Johannes", "Lafer"),
    m("OLM d.F.", "Daniel", "Laipold"),
    m("LM", "Thomas", "Lechner"),
    m("FM", "Oliver", "Leiner"),
    m("EHLM d.F.", "Johann", "Lendl"),
    m("BM", "Gernot", "Lukas"),
    m("BM", "Peter", "Lukas"),
    m("OLM d.V.", "Gerhard", "Maier"),
    m("OBI a.D.", "Thomas", "Maier-Pongratz"),
    m("PFM", "Albert", "Malutan"),
    m("PFM", "Robert", "Malutan"),
    m("EHBM", "Franz", "Matzer"),
    m("HFM", "Manfred", "Matzer"),
    m("BM", "Robert", "Matzer"),
    m("HBM", "Werner", "Matzer"),
    m("EOBI", "Franz", "Molidor"),
    m("HBI a.D.", "Robert", "Molidor"),
    m("HBI", "Thomas", "Molidor"),
    m("EHLM", "Herbert", "Muhry"),
    m("HFM", "Alois", "Neuhold"),
    m("PFM", "Clemens", "Neuhold"),
    m("FM", "Georg", "Neuhold"),
    m("HFM", "Rudolf", "Neuwirth"),
    m("HFM", "Helmut", "Ovcak"),
    m("OLM", "Martin", "Pechmann"),
    m("EHLM", "Johann", "Pock"),
    m("HLM", "Johann", "Posch"),
    m("LM d.F.", "Fabian", "Pusswald"),
    m("LM d.F.", "Jakob", "Pusswald"),
    m("OFM", "Dominic", "Reinbacher"),
    m("FM", "Helmut", "Reitbauer"),
    m("PFM", "Jonas", "Reitbauer"),
    m("EHBI", "Georg", "Reiter"),
    m("FM", "Marcus", "Roth"),
    m("HFM", "Franz", "Salmhofer"),
    m("PFM", "Johann", "Schögler"),
    m("EBM", "Karl", "Sebernegg"),
    m("HFM", "Patrick", "Sebernegg"),
    m("HFM", "Johann", "Senemann"),
    m("FA", "Christian", "Sohnle"),
    m("OFM", "David", "Sohnle"),
    m("HLM d.F.", "Franz", "Sturm"),
    m("LM", "Harald", "Suppan"),
    m("FM", "Lukas", "Tantscher"),
    m("LM d.F.", "Simon", "Tantscher"),
    m("ELM", "Josef", "Wagner"),
    m("PFF", "Lisa", "Werzer"),
    m("FKUR", "Josef", "Wilfing"),
    m("LM d.V.", "Christoph", "Winkler"),
    m("BM d.S.", "Wolfgang", "Wruss"),
    m("LM", "Johannes", "Zaunschirm"),
    m("BI", "Robert", "Zaunschirm"),
    m("PFF", "Sophie", "Zaunschirm"),
    m("PFM", "Stefanie", "Zaunschirm"),
    m("HFM", "Herbert", "Zeck"),
    m("FM", "Franz", "Zehentner"),
];

/** Für Vergleiche: Groß-/Kleinschreibung, Umlaute und ß egal. */
export const normalizeName = (s: string) =>
    s
        .toLocaleLowerCase("de")
        .replace(/ß/g, "ss")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/\s+/g, " ")
        .trim();

const collator = new Intl.Collator("de", { sensitivity: "base" });

/** Alphabetisch nach Nachname, dann Vorname. */
export const byNachname = (a: Mitglied, b: Mitglied) =>
    collator.compare(a.nachname, b.nachname) || collator.compare(a.vorname, b.vorname);

/**
 * Personen, die schon in einer Funktionsgruppe stehen, nicht noch einmal
 * zeigen. Dort steht der Name als „<Dienstgrad> Vorname Nachname“.
 */
export const withoutFunctionHolders = (list: readonly Mitglied[], functionNames: string[]): Mitglied[] => {
    const shown = functionNames.map(normalizeName);
    return list.filter((p) => {
        const full = normalizeName(`${p.vorname} ${p.nachname}`);
        return !shown.some((name) => name === full || name.endsWith(` ${full}`));
    });
};
