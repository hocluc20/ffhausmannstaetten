/**
 * Datenmodell der Lernplattform (Bewerbsfragen-Quiz).
 *
 * Die Fragen stehen in TXT-Dateien unter src/data/quizzes/ (eine Datei je
 * Bewerb bzw. Leistungsstufe, Format siehe README dort). Der Parser
 * (parser.ts) macht daraus diese Typen; die Oberfläche kennt nur sie.
 * Welche Datei zu welcher Stufe gehört, steht zentral in
 * src/data/quizzes/bewerbe.ts.
 *
 * Persönliche Lerndaten (QuizRun, QuizResult) existieren
 * ausschließlich im Arbeitsspeicher - siehe session.tsx.
 */

export interface QuizImage {
    /** Pfad unter /public, z. B. "/quiz/ga1/k3-17-2.webp". */
    src: string;
    width?: number;
    height?: number;
}

interface QuestionBase {
    id: string;
    question: string;
    /** Zusätzlicher Bedienhinweis zur Frage. */
    instruction?: string;
    /** Abbildung zur Frage (verrät die Lösung nicht). */
    image?: QuizImage;
    /** Erklärung - nur wenn sie im Quelldokument steht. */
    explanation?: string;
    /** Abschnitt in der TXT-Datei (Kapitel, Station, Fachgebiet …). */
    chapter?: string;
    /** Interne Herkunftsangabe (Seite/Nummer) - wird nicht angezeigt. */
    ref?: string;
}

export interface ChoiceAnswer {
    id: string;
    text: string;
    image?: QuizImage;
}

/** Genau eine Antwort ist richtig (Optionsfelder). */
export interface SingleChoiceQuestion extends QuestionBase {
    type: "single";
    answers: ChoiceAnswer[];
    correct: string[];
}

/** Eine, mehrere oder alle Antworten können richtig sein (Kontrollkästchen). */
export interface MultipleChoiceQuestion extends QuestionBase {
    type: "multiple";
    answers: ChoiceAnswer[];
    correct: string[];
}

/** Begriffe in die richtige Reihenfolge bringen. */
export interface OrderQuestion extends QuestionBase {
    type: "order";
    items: { id: string; text: string }[];
    correctOrder: string[];
}

/** Begriffe einander zuordnen. */
export interface MatchQuestion extends QuestionBase {
    type: "match";
    left: { id: string; text: string }[];
    right: { id: string; text: string }[];
    correctPairs: Record<string, string>;
}

/**
 * Lösung liegt im Original nur als Bild vor (Lageskizzen). Selbstkontrolle:
 * Antwort überlegen, Lösung aufdecken, selbst bewerten. Nicht Teil der
 * Prüfungssimulation, weil dort eine Skizze gezeichnet werden müsste.
 */
export interface RevealQuestion extends QuestionBase {
    type: "reveal";
    solutionImage: QuizImage;
}

/**
 * Offene Frage mit Musterantwort aus der Unterlage (Text und/oder Bild).
 * Selbstkontrolle: eigene Antwort überlegen oder notieren, mit der
 * Musterantwort vergleichen und selbst bewerten. In der Prüfung bleibt die
 * Musterantwort bis zur Abgabe verborgen.
 */
export interface OpenQuestion extends QuestionBase {
    type: "open";
    answer?: string;
    answerImages?: QuizImage[];
}

export type Question = SingleChoiceQuestion | MultipleChoiceQuestion | OrderQuestion | MatchQuestion | RevealQuestion | OpenQuestion;
export type QuestionType = Question["type"];

/** Fehler in einer TXT-Datei (für die Entwicklungsumgebung). */
export interface CatalogIssue {
    file: string;
    line: number;
    message: string;
}

/** Inhalt einer TXT-Datei nach dem Einlesen. */
export interface ParsedFile {
    file: string;
    questions: Question[];
    issues: CatalogIssue[];
    /** Als „ungeklärt“ markierte und daher nicht übernommene Einträge. */
    deferred: number;
}

/** Alle Stufen eines Bewerbs, geladen. */
export interface CompetitionCatalog {
    /** Fragen je Stufe (Schlüssel: SubCompetition.id). */
    levels: Record<string, Question[]>;
    issues: CatalogIssue[];
}

export interface ExamSpec {
    questionCount: number;
    /** Mindestanzahl richtiger Antworten laut Richtlinie (fehlt = keine Vorgabe). */
    passCount?: number;
    /** Sollzeit in Minuten laut Richtlinie. */
    minutes?: number;
    /** Kurzer Hinweis zur Herkunft der Vorgabe. */
    note?: string;
}

export interface SubCompetition {
    id: string;
    name: string;
    /** "bronze" | "silber" | "gold" | "gesamt" - für Farbe. */
    level: "bronze" | "silber" | "gold" | "gesamt";
    /** TXT-Datei mit den Fragen dieser Stufe (in src/data/quizzes/). */
    file: string;
    description?: string;
    exam?: ExamSpec;
    /** Hinweis, solange die Datei keine Fragen enthält. */
    emptyNote?: string;
}

export interface Competition {
    id: string;
    name: string;
    short: string;
    description: string;
    subCompetitions: SubCompetition[];
}

/* ------------------------------------------------------------- Durchgänge */

export type QuizMode = "learn" | "exam";
export type QuizSelection = "all" | "random" | "exam";

/** Antwort des Benutzers je Fragetyp. */
export type UserAnswer =
    | { kind: "choice"; selected: string[] }
    | { kind: "order"; order: string[] }
    | { kind: "match"; pairs: Record<string, string> }
    | { kind: "reveal"; knewIt: boolean }
    /** Freitext: eigene Notiz (nur im Arbeitsspeicher) und Selbstbewertung. */
    | { kind: "open"; text: string; knewIt?: boolean };

export interface RunItem {
    question: Question;
    /** Anzeigereihenfolge der Antworten (im Prüfungsmodus gemischt). */
    answerOrder?: string[];
    answer?: UserAnswer;
    /** Lernmodus: Antwort wurde geprüft und ist nicht mehr änderbar. */
    checked?: boolean;
    correct?: boolean;
}

export interface QuizRun {
    id: string;
    competitionId: string;
    subCompetitionId: string;
    mode: QuizMode;
    selection: QuizSelection;
    items: RunItem[];
    /** IDs aller Fragen, aus denen gezogen wurde (für „Erneut starten“). */
    poolIds: string[];
    /** Gewünschte Anzahl (fehlt = alle aus dem Pool). */
    count?: number;
    index: number;
    startedAt: number;
    finishedAt?: number;
    exam?: ExamSpec;
}

export interface QuizResult {
    runId: string;
    competitionId: string;
    subCompetitionId: string;
    mode: QuizMode;
    selection: QuizSelection;
    totalQuestions: number;
    correctAnswers: number;
    wrongAnswers: number;
    unanswered: number;
    /** Freitext-Antworten, die noch selbst bewertet werden müssen. */
    pending: number;
    percentage: number;
    /** Dauer in Millisekunden. */
    duration: number;
    finishedAt: number;
    passed?: boolean;
}
