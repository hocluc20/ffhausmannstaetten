import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router";
import { useAPI } from "../common/context/DataContext";
import { BEWERBE } from "../data/quizzes/bewerbe";
import { loadCompetition } from "../quiz/loader";
import { stripHtml } from "../common/bl/FilterFunctions";
import { resolveFleet } from "../data/vehicles";
import { DEFAULT_SITE_URL } from "./config";
import { applyHead } from "./head";
import { pageMeta, QuizLevelInfo, SeoData } from "./pages";

const SITE_URL = (import.meta.env.VITE_SITE_URL as string | undefined) || DEFAULT_SITE_URL;

/**
 * Setzt bei jedem Seitenwechsel Titel, Beschreibung, Canonical, Robots,
 * Open Graph und strukturierte Daten - aus denselben Regeln, mit denen die
 * Seiten beim Build vorgerendert werden (src/seo/pages.ts).
 */
const SeoManager = () => {
    const { pathname } = useLocation();
    const { fleet, operations } = useAPI();
    const [quiz, setQuiz] = useState<Record<string, QuizLevelInfo>>();

    // Fragenanzahl nur auf Quiz-Seiten laden (die Kataloge sind dann ohnehin gefragt).
    const onQuiz = pathname.startsWith("/quiz");
    useEffect(() => {
        if (!onQuiz || quiz) return;
        let active = true;
        Promise.all(BEWERBE.map((c) => loadCompetition(c).then((cat) => ({ c, cat }))))
            .then((all) => {
                if (!active) return;
                const info: Record<string, QuizLevelInfo> = {};
                for (const { c, cat } of all) {
                    for (const s of c.subCompetitions) {
                        const qs = cat.levels[s.id] ?? [];
                        info[`${c.id}/${s.id}`] = { count: qs.length, sections: [...new Set(qs.map((q) => q.chapter).filter(Boolean))] as string[], hasOpen: qs.some((q) => q.type === "open") };
                    }
                }
                setQuiz(info);
            })
            .catch(() => undefined);
        return () => {
            active = false;
        };
    }, [onQuiz, quiz]);

    const data = useMemo<SeoData>(
        () => ({
            quiz,
            // Wie die Fahrzeugseiten: ohne Backend-Daten der mitgelieferte Fuhrpark.
            vehicles: resolveFleet(fleet).map((v) => ({ slug: v.slug, short: v.short, name: v.name, description: v.description })),
            posts: operations.length
                ? Object.fromEntries(operations.map((o) => [String(o.id), { title: o.title, description: stripHtml(o.content ?? "").slice(0, 300) }]))
                : undefined,
        }),
        [quiz, fleet, operations]
    );

    useEffect(() => {
        applyHead(pageMeta(pathname, data, SITE_URL), SITE_URL);
    }, [pathname, data]);
    return null;
};

export default SeoManager;
