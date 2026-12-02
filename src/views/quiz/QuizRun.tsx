import React, { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, ButtonBase, LinearProgress, Typography, useMediaQuery, useTheme } from "@mui/material";
import { Navigate, useNavigate, useParams } from "react-router";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import FlagIcon from "@mui/icons-material/Flag";
import { brand } from "../../theme";
import { findCompetition, findSub, isSelfAssessed, subLink } from "../../quiz/catalog";
import { useQuizSession } from "../../quiz/session";
import { isComplete } from "../../quiz/engine";
import { UserAnswer } from "../../quiz/types";
import QuestionCard from "../../components/quiz/QuestionCard";
import { COLORS, DISPLAY, FIT_TEXT, LANDSCAPE_PHONE, LevelBadge, SMALL_TEXT } from "../../components/quiz/QuizUi";
import { HEADER_HEIGHT } from "../../config/navigation";

const clock = (ms: number) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/** Aktuelle Uhrzeit, sekündlich - nur in den kleinen Anzeigen, damit nicht der ganze Durchgang neu zeichnet. */
const useNow = () => {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const id = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(id);
    }, []);
    return now;
};

const Clock: React.FC<{ startedAt: number; limit?: number }> = ({ startedAt, limit }) => {
    const elapsed = useNow() - startedAt;
    return (
        <Typography
            aria-live="off"
            sx={{ gridArea: "time", justifySelf: "end", fontVariantNumeric: "tabular-nums", fontWeight: 700, whiteSpace: "nowrap", color: limit && elapsed > limit ? COLORS.bad : "text.primary" }}
        >
            {clock(elapsed)}
            {limit ? (
                <Box component="span" sx={{ color: "text.secondary", fontWeight: 500 }}>
                    {" "}
                    / {clock(limit)}
                </Box>
            ) : null}
        </Typography>
    );
};

const OvertimeNotice: React.FC<{ startedAt: number; limit?: number }> = ({ startedAt, limit }) => {
    const now = useNow();
    if (!limit || now - startedAt <= limit) return null;
    return <Alert severity="warning">Die Sollzeit laut Richtlinie ist überschritten. Du kannst trotzdem fertig machen.</Alert>;
};

/** Ab so vielen Fragen ist die Übersicht auf dem Handy anfangs eingeklappt. */
const COLLAPSE_FROM = 30;

/** Laufender Durchgang (Lern- oder Prüfungsmodus). */
const QuizRun: React.FC = () => {
    const { competitionId, subId } = useParams();
    const competition = findCompetition(competitionId);
    const sub = findSub(competition, subId);
    const { run, setAnswer, checkAnswer, goTo, finishRun, discardRun } = useQuizSession();
    const navigate = useNavigate();
    const topRef = useRef<HTMLDivElement | null>(null);
    const compact = useMediaQuery(useTheme().breakpoints.down("md"));
    const [overviewOpen, setOverviewOpen] = useState<boolean | null>(null);
    // Beim Fragenwechsel nach oben, damit die neue Frage sichtbar ist.
    const index = run?.index ?? 0;
    useEffect(() => {
        topRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
    }, [index]);

    if (!competition || !sub) return <Navigate to="/quiz" replace />;
    const base = subLink(competition.id, sub.id);
    if (!run || run.competitionId !== competition.id || run.subCompetitionId !== sub.id) return <Navigate to={base} replace />;
    if (run.finishedAt) return <Navigate to={`${base}/ergebnis`} replace />;

    const learn = run.mode === "learn";
    const item = run.items[run.index];
    const total = run.items.length;
    const done = run.items.filter((i) => (learn ? i.checked : i.answer && isComplete(i.question, i.answer))).length;
    const limit = run.exam?.minutes ? run.exam.minutes * 60_000 : undefined;
    const last = run.index === total - 1;
    const complete = isComplete(item.question, item.answer);
    // Lange Übersichten (z. B. 292 Fragen) auf dem Handy erst auf Wunsch zeigen.
    const collapsible = compact && total > COLLAPSE_FROM;
    const showOverview = !collapsible || (overviewOpen ?? false);

    const finish = () => {
        const open = total - done;
        if (open > 0 && !window.confirm(`${open} ${open === 1 ? "Frage ist" : "Fragen sind"} noch offen und ${open === 1 ? "zählt" : "zählen"} als falsch. Trotzdem ${learn ? "beenden" : "abgeben"}?`))
            return;
        finishRun();
        navigate(`${base}/ergebnis`);
    };
    const cancel = () => {
        if (window.confirm("Durchgang abbrechen? Die Antworten dieses Durchgangs werden verworfen.")) {
            discardRun();
            navigate(base);
        }
    };
    const onAnswer = (answer: UserAnswer) => {
        // Selbstkontrolle: mit der Bewertung ist die Frage im Lernmodus erledigt.
        const rated = answer.kind === "reveal" || (answer.kind === "open" && answer.knewIt !== undefined);
        if (learn && rated) checkAnswer(run.index, answer);
        else setAnswer(run.index, answer);
    };

    /**
     * Zurück + Hauptaktion. `inBar`: kompakte Fassung für die einzeilige
     * Statusleiste im Querformat (Zurück nur als Pfeil).
     */
    const actionButtons = (inBar: boolean) => (
        <>
            <Button variant="outlined" aria-label="Vorherige Frage" disabled={run.index === 0} onClick={() => goTo(run.index - 1)} sx={{ minWidth: 48, px: { xs: 1.5, sm: 2 }, flexShrink: 0 }}>
                <ArrowBackIcon />
                <Box component="span" sx={{ ml: 1, display: inBar ? "none" : { xs: "none", sm: "inline" } }}>
                    Zurück
                </Box>
            </Button>
            {!inBar && <Box sx={{ flexGrow: 1, display: { xs: "none", md: "block" } }} />}
            {/* Hauptaktion füllt auf dem Handy die restliche Breite */}
            <Box sx={{ flex: { xs: 1, md: "0 0 auto" }, display: "flex", "& .MuiButton-root": { flex: 1 } }}>
                {learn && !item.checked && !isSelfAssessed(item.question) && (
                    <Button variant="contained" disabled={!complete} onClick={() => checkAnswer(run.index)}>
                        Antwort prüfen
                    </Button>
                )}
                {learn && item.checked && !last && (
                    <Button variant="contained" endIcon={<ArrowForwardIcon />} onClick={() => goTo(run.index + 1)}>
                        Nächste Frage
                    </Button>
                )}
                {learn && !item.checked && isSelfAssessed(item.question) && !last && (
                    <Button variant="outlined" endIcon={<ArrowForwardIcon />} onClick={() => goTo(run.index + 1)}>
                        Überspringen
                    </Button>
                )}
                {!learn && !last && (
                    <Button variant="contained" endIcon={<ArrowForwardIcon />} onClick={() => goTo(run.index + 1)}>
                        {complete ? "Weiter" : "Überspringen"}
                    </Button>
                )}
                {last && (!learn || item.checked) && (
                    <Button variant="contained" startIcon={<FlagIcon />} onClick={finish}>
                        {learn ? "Zur Auswertung" : "Prüfung abgeben"}
                    </Button>
                )}
            </Box>
        </>
    );

    return (
        <Box ref={topRef} sx={{ scrollMarginTop: { xs: `${HEADER_HEIGHT.xs + 8}px`, md: `${HEADER_HEIGHT.md + 8}px` }, backgroundColor: brand.ground, minHeight: "70vh" }}>
            {/* Statusleiste: oben Bewerb, Modus und Zeit, darunter der Fortschritt; im Querformat einzeilig */}
            <Box
                sx={{
                    position: "sticky",
                    top: { xs: HEADER_HEIGHT.xs, md: HEADER_HEIGHT.md },
                    zIndex: 5,
                    // deckend statt Weichzeichner: spart auf Handys Rechenleistung beim Scrollen
                    backgroundColor: "rgba(247,244,242,.98)",
                    borderBottom: `1px solid ${brand.line}`,
                }}
            >
                <Box
                    sx={{
                        maxWidth: 960,
                        mx: "auto",
                        px: { xs: 2, sm: 3 },
                        py: { xs: 1, sm: 1.25 },
                        display: "grid",
                        gridTemplateColumns: "minmax(0, 1fr) auto",
                        gridTemplateAreas: '"info time" "bar bar"',
                        alignItems: "center",
                        columnGap: 1.5,
                        rowGap: 0.75,
                        [LANDSCAPE_PHONE]: { py: 0.75, gridTemplateColumns: "auto minmax(60px, 1fr) auto auto", gridTemplateAreas: '"info bar time act"' },
                    }}
                >
                    <Box sx={{ gridArea: "info", display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", minWidth: 0 }}>
                        <Typography sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "1.15rem", lineHeight: 1.2, ...FIT_TEXT }}>{competition.short}</Typography>
                        {sub.level !== "gesamt" && <LevelBadge sub={sub} size="sm" />}
                        <Box
                            component="span"
                            sx={{
                                fontSize: SMALL_TEXT,
                                fontWeight: 700,
                                px: 1,
                                py: 0.25,
                                borderRadius: 1,
                                whiteSpace: "nowrap",
                                backgroundColor: learn ? "#e3f2fd" : "#fff3e0",
                                color: learn ? "#0d47a1" : "#8a4b00",
                            }}
                        >
                            {learn ? "Lernmodus" : "Prüfungsmodus"}
                        </Box>
                    </Box>
                    <Clock startedAt={run.startedAt} limit={limit} />
                    <Box sx={{ gridArea: "bar", display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
                        <LinearProgress
                            variant="determinate"
                            value={(done / total) * 100}
                            aria-label="Fortschritt"
                            sx={{ flex: 1, height: 8, borderRadius: 999, backgroundColor: "#e7dfda", "& .MuiLinearProgress-bar": { borderRadius: 999 } }}
                        />
                        <Typography sx={{ fontSize: "0.875rem", fontWeight: 700, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                            {done} / {total}
                        </Typography>
                    </Box>
                    {/* nur Querformat: Aktionen in der Leiste statt einer zweiten klebenden Leiste unten */}
                    <Box sx={{ gridArea: "act", display: "none", gap: 1, alignItems: "center", [LANDSCAPE_PHONE]: { display: "flex" }, "& .MuiButton-root": { minHeight: 44, whiteSpace: "nowrap" } }}>
                        {actionButtons(true)}
                    </Box>
                </Box>
            </Box>

            <Box sx={{ maxWidth: 960, mx: "auto", px: { xs: 2, sm: 3 }, py: { xs: 2.5, md: 4 }, display: "grid", gap: 2.5 }}>
                <OvertimeNotice startedAt={run.startedAt} limit={limit} />

                <QuestionCard item={item} index={run.index} total={total} revealed={learn && !!item.checked} canReveal={learn} onAnswer={onAnswer} />

                {learn && item.checked && (
                    <Box
                        role="status"
                        sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 1.5,
                            p: 2,
                            borderRadius: "14px 14px 14px 4px",
                            backgroundColor: item.correct ? COLORS.okBg : COLORS.badBg,
                            color: item.correct ? COLORS.ok : COLORS.bad,
                            fontWeight: 700,
                        }}
                    >
                        {item.correct ? <CheckCircleIcon /> : <CancelIcon />}
                        {item.correct ? "Richtig!" : isSelfAssessed(item.question) ? "Als nicht gewusst markiert." : "Leider falsch – die richtige Lösung ist markiert."}
                    </Box>
                )}

                {/*
                  Aktionen: auf Handy und Tablet (auch quer) unten am Bildschirm angeheftet, damit
                  „Weiter“ auch bei langen Antworten ohne Scrollen erreichbar ist.
                  Im Querformat (wenig Höhe) stehen sie stattdessen in der Statusleiste.
                */}
                <Box
                    sx={{
                        display: "flex",
                        gap: 1.5,
                        alignItems: "center",
                        position: { xs: "sticky", md: "static" },
                        bottom: 0,
                        zIndex: 4,
                        mx: { xs: -2, sm: -3, md: 0 },
                        px: { xs: 2, sm: 3, md: 0 },
                        pt: { xs: 1.25, md: 0 },
                        pb: { xs: "calc(10px + env(safe-area-inset-bottom))", md: 0 },
                        backgroundColor: { xs: "rgba(247,244,242,.98)", md: "transparent" },
                        borderTop: { xs: `1px solid ${brand.line}`, md: "none" },
                        // Tablets im Querformat (breit, aber Touch): ebenfalls angeheftet; Desktop mit Maus unverändert
                        "@media (min-width: 900px) and (pointer: coarse)": {
                            position: "sticky",
                            mx: -3,
                            px: 3,
                            pt: 1.25,
                            pb: "calc(10px + env(safe-area-inset-bottom))",
                            backgroundColor: "rgba(247,244,242,.98)",
                            borderTop: `1px solid ${brand.line}`,
                        },
                        [LANDSCAPE_PHONE]: { display: "none" },
                        "& .MuiButton-root": { minHeight: 48 },
                    }}
                >
                    {actionButtons(false)}
                </Box>

                {/* Fragenübersicht */}
                <Box component="nav" aria-label="Fragenübersicht" sx={{ p: 2, borderRadius: "14px 14px 14px 4px", backgroundColor: "#fff", border: `1px solid ${brand.line}` }}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: showOverview ? 1.25 : 0 }}>
                        <Typography sx={{ fontSize: "0.875rem", fontWeight: 700 }}>
                            Fragen{" "}
                            <Box component="span" sx={{ fontWeight: 500, color: "text.secondary" }}>
                                · {done} von {total} {learn ? "erledigt" : "beantwortet"}
                            </Box>
                        </Typography>
                        <Box sx={{ flexGrow: 1 }} />
                        {collapsible && (
                            <Button size="small" variant="text" aria-expanded={showOverview} aria-controls="fragen-kacheln" onClick={() => setOverviewOpen(!showOverview)} sx={{ minHeight: 44 }}>
                                {showOverview ? "Übersicht ausblenden" : `Alle ${total} Fragen anzeigen`}
                            </Button>
                        )}
                    </Box>
                    {showOverview && (
                        <Box id="fragen-kacheln" sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(44px, 1fr))", gap: 0.75 }}>
                            {run.items.map((it, i) => {
                                const answered = learn ? it.checked : !!it.answer && isComplete(it.question, it.answer);
                                const color = learn && it.checked ? (it.correct ? COLORS.ok : COLORS.bad) : answered ? brand.ink : undefined;
                                return (
                                    <ButtonBase
                                        key={it.question.id}
                                        onClick={() => goTo(i)}
                                        aria-current={i === run.index ? "step" : undefined}
                                        aria-label={`Frage ${i + 1}${answered ? (learn ? (it.correct ? ", richtig" : ", falsch") : ", beantwortet") : ", offen"}`}
                                        sx={{
                                            height: 44,
                                            borderRadius: "10px 10px 10px 3px",
                                            fontWeight: 700,
                                            fontVariantNumeric: "tabular-nums",
                                            border: "2px solid",
                                            borderColor: i === run.index ? brand.red : (color ?? COLORS.open),
                                            backgroundColor: color ?? "#fff",
                                            color: color ? "#fff" : brand.inkSoft,
                                            "&.Mui-focusVisible": { outline: `3px solid ${brand.gold}`, outlineOffset: 2 },
                                        }}
                                    >
                                        {i + 1}
                                    </ButtonBase>
                                );
                            })}
                        </Box>
                    )}
                    <Box sx={{ mt: 2, display: "flex", flexWrap: "wrap", gap: 1.5 }}>
                        <Button variant="text" color="inherit" onClick={cancel} sx={{ minHeight: 44 }}>
                            Abbrechen
                        </Button>
                        <Box sx={{ flexGrow: 1 }} />
                        <Button variant="outlined" startIcon={<FlagIcon />} onClick={finish} sx={{ minHeight: 44 }}>
                            {learn ? "Durchgang beenden" : "Jetzt abgeben"}
                        </Button>
                    </Box>
                </Box>
            </Box>
        </Box>
    );
};

export default QuizRun;
