import { BEWERBE } from "../data/quizzes/bewerbe";
import { Competition, CompetitionCatalog, Question, SubCompetition } from "./types";

/**
 * Zugriff auf die zentrale Bewerbsübersicht (src/data/quizzes/bewerbe.ts)
 * und Hilfsfunktionen. Die Fragen selbst stehen in den TXT-Dateien.
 */
export const COMPETITIONS: Competition[] = BEWERBE;

/** Link auf die Seite einer Stufe (Modusauswahl). */
export const subLink = (competitionId: string, subId: string) => `/quiz/${competitionId}/${subId}`;

export const findCompetition = (id?: string) => COMPETITIONS.find((c) => c.id === id);
export const findSub = (competition?: Competition, id?: string) => competition?.subCompetitions.find((s) => s.id === id);

/** Fragen einer Stufe aus dem geladenen Katalog. */
export const questionsFor = (catalog: CompetitionCatalog, sub: SubCompetition): Question[] => catalog.levels[sub.id] ?? [];

/** Hinweis für eine Stufe ohne Fragen. */
export const emptyNote = (sub: SubCompetition) => sub.emptyNote ?? "Für diese Stufe sind noch keine Fragen hinterlegt.";

/**
 * Kann die Frage in der Prüfungssimulation vorkommen? Lageskizzen nicht
 * (dort müsste gezeichnet werden); Freitext ja - die Selbstbewertung folgt
 * nach der Abgabe.
 */
export const isGradable = (question: Question) => question.type !== "reveal";

/** Wird die Frage selbst bewertet (Musterlösung vergleichen)? */
export const isSelfAssessed = (question: Question) => question.type === "reveal" || question.type === "open";

export const LEVEL_COLORS: Record<SubCompetition["level"], { bg: string; fg: string; ring: string }> = {
    bronze: { bg: "#f6e7dc", fg: "#7a4a24", ring: "#b8734a" },
    silber: { bg: "#eceff1", fg: "#3e4a52", ring: "#8f9ba3" },
    gold: { bg: "#fbf1d0", fg: "#6b5208", ring: "#c9a227" },
    gesamt: { bg: "#fdeaea", fg: "#731c1c", ring: "#b32b2b" },
};
