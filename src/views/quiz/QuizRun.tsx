import React, { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, ButtonBase, LinearProgress, Typography } from "@mui/material";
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
import { COLORS, DISPLAY, FIT_TEXT, LevelBadge } from "../../components/quiz/QuizUi";
import { HEADER_HEIGHT } from "../../config/navigation";

const clock = (ms: number) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/** Laufender Durchgang (Lern- oder Prüfungsmodus). */
const QuizRun: React.FC = () => {
    const { competitionId, subId } = useParams();
    const competition = findCompetition(competitionId);
    const sub = findSub(competition, subId);
    const { run, setAnswer, checkAnswer, goTo, finishRun, discardRun } = useQuizSession();
    const navigate = useNavigate();
    const [now, setNow] = useState(() => Date.now());
    const topRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const id = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(id);
    }, []);
    // Beim Fragenwechsel nach oben, damit die neue Frage sichtbar ist.
    const index = run?.index ?? 0;
    useEffect(() => {
        topRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
    }, [index]);

    if (!competition || !sub) return <Navigate to="/quiz" replace />;
    const base = subLink(competition.id, sub.id);
    if (!run || run.competitionId !== competition.id || run.subCompetitionId !== sub.id) return <Navigate to={base} replace />;
    if (run.finishedAt) return <Navigate to={`${base}/ergebnis`} replace />;

    const learn = run.mode === "learn";
    const item = run.items[run.index];
    const total = run.items.length;
    const done = run.items.filter((i) => (learn ? i.checked : i.answer && isComplete(i.question, i.answer))).length;
    const elapsed = now - run.startedAt;
    const limit = run.exam?.minutes ? run.exam.minutes * 60_000 : undefined;
    const last = run.index === total - 1;
    const complete = isComplete(item.question, item.answer);

    const finish = () => {
        const open = total - done;
        if (open > 0 && !window.confirm(`${open} ${open === 1 ? "Frage ist" : "Fragen sind"} noch offen und ${open === 1 ? "zählt" : "zählen"} als falsch. Trotzdem ${learn ? "beenden" : "abgeben"}?`)) return;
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

    return (
        <Box ref={topRef} sx={{ scrollMarginTop: { xs: `${HEADER_HEIGHT.xs + 8}px`, md: `${HEADER_HEIGHT.md + 8}px` }, backgroundColor: brand.ground, minHeight: "70vh" }}>
            {/* Statusleiste */}
            <Box
                sx={{
                    position: "sticky",
                    top: { xs: HEADER_HEIGHT.xs, md: HEADER_HEIGHT.md },
                    zIndex: 5,
                    backgroundColor: "rgba(247,244,242,.96)",
                    backdropFilter: "blur(6px)",
                    borderBottom: `1px solid ${brand.line}`,
                }}
            >
                <Box sx={{ maxWidth: 960, mx: "auto", px: { xs: 2, sm: 3 }, py: 1.25 }}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
                        <Typography sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "1.15rem", ...FIT_TEXT }}>{competition.short}</Typography>
                        {sub.level !== "gesamt" && <LevelBadge sub={sub} size="sm" />}
                        <Box component="span" sx={{ fontSize: "0.8rem", fontWeight: 700, px: 1, py: 0.25, borderRadius: 1, backgroundColor: learn ? "#e3f2fd" : "#fff3e0", color: learn ? "#0d47a1" : "#8a4b00" }}>
                            {learn ? "Lernmodus" : "Prüfungsmodus"}
                        </Box>
                        <Box sx={{ flexGrow: 1 }} />
                        <Typography aria-live="off" sx={{ fontVariantNumeric: "tabular-nums", fontWeight: 700, color: limit && elapsed > limit ? COLORS.bad : "text.primary" }}>
                            {clock(elapsed)}
                            {limit ? <Box component="span" sx={{ color: "text.secondary", fontWeight: 500 }}> / {clock(limit)}</Box> : null}
                        </Typography>
                    </Box>
                    <Box sx={{ mt: 1, display: "flex", alignItems: "center", gap: 1.5 }}>
                        <LinearProgress variant="determinate" value={(done / total) * 100} aria-label="Fortschritt" sx={{ flex: 1, height: 8, borderRadius: 999, backgroundColor: "#e7dfda", "& .MuiLinearProgress-bar": { borderRadius: 999 } }} />
                        <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                            {done} / {total}
                        </Typography>
                    </Box>
                </Box>
            </Box>

            <Box sx={{ maxWidth: 960, mx: "auto", px: { xs: 2, sm: 3 }, py: { xs: 2.5, md: 4 }, display: "grid", gap: 2.5 }}>
                {limit && elapsed > limit && <Alert severity="warning">Die Sollzeit laut Richtlinie ist überschritten. Du kannst trotzdem fertig machen.</Alert>}

                <QuestionCard
                    item={item}
                    index={run.index}
                    total={total}
                    revealed={learn && !!item.checked}
                    canReveal={learn}
                    onAnswer={onAnswer}
                />

                {learn && item.checked && (
                    <Box
                        role="status"
                        sx={{ display: "flex", alignItems: "center", gap: 1.5, p: 2, borderRadius: "14px 14px 14px 4px", backgroundColor: item.correct ? COLORS.okBg : COLORS.badBg, color: item.correct ? COLORS.ok : COLORS.bad, fontWeight: 700 }}
                    >
                        {item.correct ? <CheckCircleIcon /> : <CancelIcon />}
                        {item.correct ? "Richtig!" : isSelfAssessed(item.question) ? "Als nicht gewusst markiert." : "Leider falsch – die richtige Lösung ist markiert."}
                    </Box>
                )}

                {/* Aktionen */}
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, alignItems: "center" }}>
                    <Button variant="outlined" startIcon={<ArrowBackIcon />} disabled={run.index === 0} onClick={() => goTo(run.index - 1)} sx={{ minHeight: 48 }}>
                        Zurück
                    </Button>
                    <Box sx={{ flexGrow: 1 }} />
                    {learn && !item.checked && !isSelfAssessed(item.question) && (
                        <Button variant="contained" disabled={!complete} onClick={() => checkAnswer(run.index)} sx={{ minHeight: 48 }}>
                            Antwort prüfen
                        </Button>
                    )}
                    {learn && item.checked && !last && (
                        <Button variant="contained" endIcon={<ArrowForwardIcon />} onClick={() => goTo(run.index + 1)} sx={{ minHeight: 48 }}>
                            Nächste Frage
                        </Button>
                    )}
                    {!learn && !last && (
                        <Button variant="contained" endIcon={<ArrowForwardIcon />} onClick={() => goTo(run.index + 1)} sx={{ minHeight: 48 }}>
                            {complete ? "Weiter" : "Überspringen"}
                        </Button>
                    )}
                    {(last && (!learn || item.checked)) && (
                        <Button variant="contained" startIcon={<FlagIcon />} onClick={finish} sx={{ minHeight: 48 }}>
                            {learn ? "Zur Auswertung" : "Prüfung abgeben"}
                        </Button>
                    )}
                </Box>

                {/* Fragenübersicht */}
                <Box component="nav" aria-label="Fragenübersicht" sx={{ p: 2, borderRadius: "14px 14px 14px 4px", backgroundColor: "#fff", border: `1px solid ${brand.line}` }}>
                    <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, mb: 1 }}>Fragen</Typography>
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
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
                                        width: 44,
                                        height: 44,
                                        borderRadius: "10px 10px 10px 3px",
                                        fontWeight: 700,
                                        fontVariantNumeric: "tabular-nums",
                                        border: "2px solid",
                                        borderColor: i === run.index ? brand.red : color ?? COLORS.open,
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
