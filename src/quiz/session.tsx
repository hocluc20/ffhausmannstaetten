import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { QuizResult, QuizRun, UserAnswer } from "./types";
import { evaluate, needsSelfCheck, summarize } from "./engine";

/**
 * Lerndaten der aktuellen Sitzung - AUSSCHLIESSLICH im Arbeitsspeicher.
 *
 * Bewusst kein localStorage, sessionStorage, IndexedDB, Cookie oder
 * Server-Aufruf: Nach dem Neuladen oder Schließen der Seite ist alles weg.
 * Es gibt kein Konto, keine Übertragung und keine Rangliste.
 */

/** Eine beantwortete Frage (für das Dashboard). */
export interface AnswerLog {
    competitionId: string;
    subCompetitionId: string;
    questionId: string;
    correct: boolean;
    at: number;
}

interface QuizSessionValue {
    run: QuizRun | null;
    results: QuizResult[];
    answers: AnswerLog[];
    startRun: (run: QuizRun) => void;
    setAnswer: (index: number, answer: UserAnswer) => void;
    /** Lernmodus: Antwort prüfen und festschreiben (optional mit neuer Antwort in einem Schritt). */
    checkAnswer: (index: number, answer?: UserAnswer) => void;
    goTo: (index: number) => void;
    finishRun: () => QuizResult | null;
    /** Nach der Prüfung: Freitext-Antwort selbst bewerten (einmalig). */
    rateOpen: (index: number, knewIt: boolean) => void;
    discardRun: () => void;
}

const QuizSessionContext = createContext<QuizSessionValue | null>(null);

export const QuizSessionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [run, setRun] = useState<QuizRun | null>(null);
    const [results, setResults] = useState<QuizResult[]>([]);
    const [answers, setAnswers] = useState<AnswerLog[]>([]);

    const startRun = useCallback((next: QuizRun) => setRun(next), []);

    const setAnswer = useCallback((index: number, answer: UserAnswer) => {
        setRun((current) => {
            if (!current) return current;
            const item = current.items[index];
            if (!item || item.checked) return current;
            const items = [...current.items];
            items[index] = { ...item, answer };
            return { ...current, items };
        });
    }, []);

    // Ohne Seiteneffekte in Update-Funktionen: im StrictMode würden sie doppelt laufen.
    const checkAnswer = useCallback((index: number, answer?: UserAnswer) => {
        if (!run) return;
        const item = run.items[index];
        if (!item || item.checked) return;
        const given = answer ?? item.answer;
        const correct = evaluate(item.question, given);
        const items = [...run.items];
        items[index] = { ...item, answer: given, checked: true, correct };
        setRun({ ...run, items });
        setAnswers((log) => [...log, { competitionId: run.competitionId, subCompetitionId: run.subCompetitionId, questionId: item.question.id, correct, at: Date.now() }]);
    }, [run]);

    const goTo = useCallback((index: number) => {
        setRun((current) => (current && index >= 0 && index < current.items.length ? { ...current, index } : current));
    }, []);

    const finishRun = useCallback(() => {
        if (!run) return null;
        const finishedAt = Date.now();
        const result = summarize(run, finishedAt);
        // Im Prüfungsmodus fließen die Antworten erst jetzt in die Statistik.
        if (run.mode === "exam") {
            setAnswers((log) => [
                ...log,
                ...run.items
                    // Freitext erst nach der Selbstbewertung (rateOpen).
                    .filter((item) => item.answer && !needsSelfCheck(item.question, item.answer))
                    .map((item) => ({ competitionId: run.competitionId, subCompetitionId: run.subCompetitionId, questionId: item.question.id, correct: evaluate(item.question, item.answer), at: finishedAt })),
            ]);
        }
        setResults((list) => [...list, result]);
        setRun({ ...run, finishedAt, items: run.items.map((item) => ({ ...item, checked: true, correct: evaluate(item.question, item.answer) })) });
        return result;
    }, [run]);

    const rateOpen = useCallback(
        (index: number, knewIt: boolean) => {
            if (!run?.finishedAt) return;
            const item = run.items[index];
            if (!item || !needsSelfCheck(item.question, item.answer)) return;
            const text = item.answer?.kind === "open" ? item.answer.text : "";
            const items = [...run.items];
            items[index] = { ...item, answer: { kind: "open", text, knewIt }, checked: true, correct: knewIt };
            const next = { ...run, items };
            const finishedAt = run.finishedAt;
            setRun(next);
            setResults((list) => list.map((r) => (r.runId === run.id ? summarize(next, finishedAt) : r)));
            setAnswers((log) => [...log, { competitionId: run.competitionId, subCompetitionId: run.subCompetitionId, questionId: item.question.id, correct: knewIt, at: Date.now() }]);
        },
        [run]
    );

    const discardRun = useCallback(() => setRun(null), []);

    const value = useMemo(
        () => ({ run, results, answers, startRun, setAnswer, checkAnswer, goTo, finishRun, rateOpen, discardRun }),
        [run, results, answers, startRun, setAnswer, checkAnswer, goTo, finishRun, rateOpen, discardRun]
    );
    return <QuizSessionContext.Provider value={value}>{children}</QuizSessionContext.Provider>;
};

export const useQuizSession = () => {
    const value = useContext(QuizSessionContext);
    if (!value) throw new Error("useQuizSession außerhalb von QuizSessionProvider");
    return value;
};

