import { parseQuizText } from "./parser";
import { Competition, CompetitionCatalog, ParsedFile } from "./types";

/**
 * Lädt die TXT-Fragenkataloge aus src/data/quizzes/ (Vite bündelt jede
 * Datei als eigenen, erst bei Bedarf geladenen Baustein). Die Quiz-
 * Komponenten greifen nie direkt auf Dateien zu, sondern nur über
 * loadCompetition / useCatalog.
 *
 * Geladene Kataloge sind öffentliche Daten (keine Lerndaten) und bleiben
 * nur im Arbeitsspeicher.
 */
const FILES = import.meta.glob("../data/quizzes/*.txt", { query: "?raw", import: "default" }) as Record<string, () => Promise<string>>;

const fileCache = new Map<string, Promise<ParsedFile>>();
const competitionCache = new Map<string, Promise<CompetitionCatalog>>();

export const loadFile = (file: string): Promise<ParsedFile> => {
    let promise = fileCache.get(file);
    if (!promise) {
        const loader = FILES[`../data/quizzes/${file}`];
        promise = loader
            ? loader().then((text) => parseQuizText(text, file))
            : Promise.resolve({ file, questions: [], issues: [{ file, line: 0, message: "Datei nicht gefunden (Eintrag in bewerbe.ts prüfen)." }], deferred: 0 });
        fileCache.set(file, promise);
        promise.catch(() => fileCache.delete(file));
    }
    return promise;
};

export const loadCompetition = (competition: Competition): Promise<CompetitionCatalog> => {
    let promise = competitionCache.get(competition.id);
    if (!promise) {
        promise = Promise.all(competition.subCompetitions.map((sub) => loadFile(sub.file))).then((files) => {
            const catalog: CompetitionCatalog = { levels: {}, issues: [] };
            competition.subCompetitions.forEach((sub, i) => {
                catalog.levels[sub.id] = files[i].questions;
                catalog.issues.push(...files[i].issues);
            });
            if (catalog.issues.length) {
                // Fehlerhafte Einträge werden übersprungen; in der Entwicklung deutlich melden.
                const text = catalog.issues.map((x) => `${x.file}${x.line ? `:${x.line}` : ""} – ${x.message}`).join("\n");
                if (import.meta.env.DEV) console.error(`Fehler in den Quiz-Fragendateien:\n${text}`);
                else console.warn(`Quiz: ${catalog.issues.length} fehlerhafte Einträge übersprungen.`);
            }
            return catalog;
        });
        competitionCache.set(competition.id, promise);
        promise.catch(() => competitionCache.delete(competition.id));
    }
    return promise;
};
