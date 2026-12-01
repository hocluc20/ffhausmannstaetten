import { ExamSpec, Question, QuizMode, QuizResult, QuizRun, QuizSelection, RunItem, UserAnswer } from "./types";
import { isGradable } from "./catalog";

/** Fisher-Yates; `random` austauschbar für Tests. */
export const shuffle = <T,>(list: T[], random: () => number = Math.random): T[] => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
};

const answerIds = (q: Question): string[] | undefined =>
    q.type === "single" || q.type === "multiple" ? q.answers.map((a) => a.id) : undefined;

export interface BuildOptions {
    competitionId: string;
    subCompetitionId: string;
    mode: QuizMode;
    selection: QuizSelection;
    questions: Question[];
    /** Anzahl für Zufall/Prüfung; fehlt = alle. */
    count?: number;
    exam?: ExamSpec;
    random?: () => number;
}

let runCounter = 0;

/**
 * Stellt einen Durchgang zusammen.
 * - Prüfung: nur automatisch auswertbare Fragen, zufällige Auswahl und
 *   Reihenfolge, Antwortmöglichkeiten gemischt (Zuordnung bleibt über IDs).
 * - Gesamter Katalog im Lernmodus: Reihenfolge wie im Original.
 */
export const buildRun = ({ competitionId, subCompetitionId, mode, selection, questions, count, exam, random = Math.random }: BuildOptions): QuizRun => {
    let pool = mode === "exam" ? questions.filter(isGradable) : questions;
    const ordered = selection === "all" && mode === "learn";
    if (!ordered) pool = shuffle(pool, random);
    if (count && count < pool.length) pool = pool.slice(0, count);
    const items: RunItem[] = pool.map((question) => {
        const ids = answerIds(question);
        return { question, answerOrder: ids && mode === "exam" ? shuffle(ids, random) : ids };
    });
    runCounter += 1;
    return {
        id: `run-${Date.now().toString(36)}-${runCounter}`,
        competitionId,
        subCompetitionId,
        mode,
        selection,
        items,
        poolIds: questions.map((q) => q.id),
        count,
        index: 0,
        startedAt: Date.now(),
        exam,
    };
};

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Richtig nur, wenn alles stimmt (wie in der SAN-LP-Richtlinie: alle richtigen und keine falsche). */
export const evaluate = (question: Question, answer?: UserAnswer): boolean => {
    if (!answer) return false;
    switch (question.type) {
        case "single":
        case "multiple":
            return answer.kind === "choice" && sameSet(answer.selected, question.correct);
        case "order":
            return answer.kind === "order" && answer.order.length === question.correctOrder.length && answer.order.every((id, i) => id === question.correctOrder[i]);
        case "match":
            return answer.kind === "match" && Object.entries(question.correctPairs).every(([l, r]) => answer.pairs[l] === r);
        case "reveal":
            return answer.kind === "reveal" && answer.knewIt;
        case "open":
            return answer.kind === "open" && answer.knewIt === true;
    }
};

/** Freitext ohne Selbstbewertung (z. B. nach einer Prüfung). */
export const needsSelfCheck = (question: Question, answer?: UserAnswer): boolean => question.type === "open" && (answer?.kind !== "open" || answer.knewIt === undefined);

/** Ist die Antwort vollständig genug, um sie zu prüfen bzw. abzugeben? */
export const isComplete = (question: Question, answer?: UserAnswer): boolean => {
    if (!answer) return false;
    switch (question.type) {
        case "single":
        case "multiple":
            return answer.kind === "choice" && answer.selected.length > 0;
        case "order":
            return answer.kind === "order" && new Set(answer.order).size === question.items.length && answer.order.every(Boolean);
        case "match":
            return answer.kind === "match" && question.left.every((l) => answer.pairs[l.id]);
        case "reveal":
            return answer.kind === "reveal";
        case "open":
            // Prüfung: eigene Antwort notiert oder bereits bewertet; Lernmodus: bewertet.
            return answer.kind === "open" && (answer.knewIt !== undefined || answer.text.trim().length > 0);
    }
};

export const summarize = (run: QuizRun, finishedAt = Date.now()): QuizResult => {
    const graded = run.items.map((item) => ({
        answered: !!item.answer && isComplete(item.question, item.answer),
        correct: evaluate(item.question, item.answer),
        // Freitext wird nach der Prüfungsabgabe selbst bewertet - bis dahin ausstehend.
        pending: run.mode === "exam" && needsSelfCheck(item.question, item.answer),
    }));
    const correctAnswers = graded.filter((g) => g.correct).length;
    const pending = graded.filter((g) => g.pending).length;
    const unanswered = graded.filter((g) => !g.answered && !g.pending).length;
    const total = run.items.length;
    const passCount = run.mode === "exam" ? run.exam?.passCount : undefined;
    return {
        runId: run.id,
        competitionId: run.competitionId,
        subCompetitionId: run.subCompetitionId,
        mode: run.mode,
        selection: run.selection,
        totalQuestions: total,
        correctAnswers,
        wrongAnswers: total - correctAnswers - unanswered - pending,
        unanswered,
        pending,
        percentage: total ? Math.round((correctAnswers / total) * 100) : 0,
        duration: finishedAt - run.startedAt,
        finishedAt,
        // Bestanden-Wertung nur, wenn die volle Prüfungsanzahl laut Richtlinie gestellt wurde.
        passed: passCount !== undefined && total === run.exam?.questionCount && pending === 0 ? correctAnswers >= passCount : undefined,
    };
};

/** Bewertung für die Auswertung. Offizielle Wertung nur, wo die Richtlinie eine vorgibt. */
export const rating = (result: QuizResult): { label: string; tone: "success" | "info" | "warning" | "error"; text: string } => {
    if (result.pending > 0) return { label: "Selbstbewertung offen", tone: "info", text: `Vergleiche ${result.pending === 1 ? "deine freie Antwort" : `deine ${result.pending} freien Antworten`} unten mit der Musterlösung und bewerte dich selbst.` };
    if (result.passed === true) return { label: "Bestanden", tone: "success", text: "Mindestanzahl richtiger Antworten laut Richtlinie erreicht." };
    if (result.passed === false) return { label: "Nicht bestanden", tone: "error", text: "Die Mindestanzahl richtiger Antworten laut Richtlinie wurde nicht erreicht." };
    const p = result.percentage;
    if (p >= 90) return { label: "Ausgezeichnet", tone: "success", text: "Du beherrschst diese Fragen sehr sicher." };
    if (p >= 75) return { label: "Gut", tone: "success", text: "Solide Grundlage – die falschen Fragen noch einmal üben." };
    if (p >= 50) return { label: "Ausbaufähig", tone: "warning", text: "Übe die falsch beantworteten Fragen gezielt nach." };
    return { label: "Weiter üben", tone: "error", text: "Am besten im Lernmodus den Fragenkatalog Schritt für Schritt durchgehen." };
};

export const formatDuration = (ms: number) => {
    const s = Math.max(0, Math.round(ms / 1000));
    const m = Math.floor(s / 60);
    return m ? `${m} min ${String(s % 60).padStart(2, "0")} s` : `${s} s`;
};
