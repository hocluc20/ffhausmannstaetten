import React, { useState } from "react";
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Typography } from "@mui/material";
import { Navigate, useNavigate, useParams } from "react-router";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import RemoveCircleOutlineIcon from "@mui/icons-material/RadioButtonUnchecked";
import HelpOutlineIcon from "@mui/icons-material/HelpOutlined";
import { brand } from "../../theme";
import { findCompetition, findSub, questionsFor, subLink } from "../../quiz/catalog";
import { useQuizSession } from "../../quiz/session";
import { RunItem } from "../../quiz/types";
import { buildRun, formatDuration, isComplete, needsSelfCheck, rating } from "../../quiz/engine";
import { useCatalog } from "../../quiz/useCatalog";
import QuestionCard from "../../components/quiz/QuestionCard";
import { Card, COLORS, DISPLAY, Donut, LevelBadge, PrivacyNote, QuizBody, QuizHero, SectionTitle, StatTile } from "../../components/quiz/QuizUi";

const TONE = { success: COLORS.ok, info: "#0d47a1", warning: "#8a4b00", error: COLORS.bad };

/** Eine Frage im Überblick; offene Selbstbewertungen sind anfangs aufgeklappt. */
const ReviewItem: React.FC<{ item: RunItem; index: number; total: number; exam: boolean; onRate: (knewIt: boolean) => void }> = ({ item, index, total, exam, onRate }) => {
    const answered = !!item.answer && isComplete(item.question, item.answer);
    const pending = exam && needsSelfCheck(item.question, item.answer);
    // Nur der Anfangszustand - danach entscheidet die Person (sonst MUI-Warnung).
    const [initiallyOpen] = useState(pending);
    const icon = pending ? (
        <HelpOutlineIcon sx={{ color: "#0d47a1" }} />
    ) : item.correct ? (
        <CheckCircleIcon sx={{ color: COLORS.ok }} />
    ) : answered ? (
        <CancelIcon sx={{ color: COLORS.bad }} />
    ) : (
        <RemoveCircleOutlineIcon sx={{ color: "text.secondary" }} />
    );
    const state = pending ? "selbst bewerten" : item.correct ? "richtig" : answered ? "falsch" : "nicht beantwortet";
    return (
        <Accordion disableGutters defaultExpanded={initiallyOpen} sx={{ borderRadius: "14px 14px 14px 4px !important", border: `1px solid ${brand.line}`, boxShadow: "none", "&::before": { display: "none" } }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ minHeight: 56, px: { xs: 1.5, sm: 2 } }}>
                <Box sx={{ display: "flex", gap: 1.5, alignItems: "flex-start", minWidth: 0 }}>
                    {icon}
                    <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "1.1rem" }}>
                            Frage {index + 1} · {state}
                        </Typography>
                        <Typography sx={{ fontSize: "0.95rem", color: "text.secondary", overflowWrap: "anywhere" }}>{item.question.question}</Typography>
                    </Box>
                </Box>
            </AccordionSummary>
            <AccordionDetails sx={{ p: { xs: 1, sm: 2 } }}>
                <QuestionCard item={item} index={index} total={total} revealed onAnswer={(answer) => answer.kind === "open" && answer.knewIt !== undefined && onRate(answer.knewIt)} />
            </AccordionDetails>
        </Accordion>
    );
};

/** Auswertung des zuletzt abgeschlossenen Durchgangs. */
const QuizResult: React.FC = () => {
    const { competitionId, subId } = useParams();
    const competition = findCompetition(competitionId);
    const sub = findSub(competition, subId);
    const { run, results, startRun, rateOpen } = useQuizSession();
    const { catalog } = useCatalog(competition);
    const navigate = useNavigate();

    if (!competition || !sub) return <Navigate to="/quiz" replace />;
    const base = subLink(competition.id, sub.id);
    if (!run || run.competitionId !== competition.id || run.subCompetitionId !== sub.id) return <Navigate to={base} replace />;
    if (!run.finishedAt) return <Navigate to={`${base}/durchgang`} replace />;
    const result = results.find((r) => r.runId === run.id);
    if (!result) return <Navigate to={base} replace />;

    const verdict = rating(result);

    const restart = () => {
        const byId = new Map((catalog ? questionsFor(catalog, sub) : []).map((q) => [q.id, q]));
        const pool = run.poolIds.map((id) => byId.get(id)).filter(Boolean) as NonNullable<ReturnType<typeof byId.get>>[];
        startRun(buildRun({ competitionId: competition.id, subCompetitionId: sub.id, mode: run.mode, selection: run.selection, questions: pool.length ? pool : run.items.map((i) => i.question), count: run.count, exam: run.exam }));
        navigate(`${base}/durchgang`);
    };

    return (
        <>
            <QuizHero
                overline={`${competition.short} · ${result.mode === "exam" ? "Prüfungssimulation" : "Lernmodus"}`}
                title="Auswertung"
                crumbs={[{ label: "Quiz", to: "/quiz" }, { label: competition.subCompetitions.length > 1 ? `${competition.name} ${sub.name}` : competition.name, to: base }]}
            >
                <LevelBadge sub={sub} />
            </QuizHero>
            <QuizBody>
                <Card sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "auto minmax(0, 1fr)" }, gap: { xs: 2.5, md: 4 }, alignItems: "center" }}>
                    <Box sx={{ display: "flex", justifyContent: "center" }}>
                        <Donut correct={result.correctAnswers} wrong={result.wrongAnswers + result.unanswered} size={170} label="richtig" sx={{ width: { xs: 140, sm: 170 }, height: { xs: 140, sm: 170 } }} />
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                        <Box role="status" sx={{ display: "inline-block", px: 1.5, py: 0.5, borderRadius: 999, fontWeight: 700, color: "#fff", backgroundColor: TONE[verdict.tone] }}>
                            {verdict.label}
                        </Box>
                        <Typography sx={{ mt: 1, color: "text.secondary" }}>{verdict.text}</Typography>
                        <Box sx={{ mt: 2, display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))", lg: `repeat(${result.pending > 0 ? 6 : 5}, minmax(0, 1fr))` }, gap: 1.25 }}>
                            <StatTile value={result.totalQuestions} label="Fragen" />
                            <StatTile value={result.correctAnswers} label="Richtig" color={COLORS.ok} />
                            <StatTile value={result.wrongAnswers + result.unanswered} label="Falsch" color={COLORS.bad} hint={result.unanswered ? `davon ${result.unanswered} offen` : undefined} />
                            {result.pending > 0 && <StatTile value={result.pending} label="Selbst bewerten" color="#0d47a1" />}
                            <StatTile value={`${result.percentage} %`} label="Erfolg" />
                            <StatTile value={formatDuration(result.duration)} label="Dauer" />
                        </Box>
                        {run.exam?.passCount !== undefined && result.passed === undefined && run.mode === "exam" && (
                            <Typography sx={{ mt: 1.5, fontSize: "0.9rem", color: "text.secondary" }}>
                                Eine Bestanden-Wertung gibt es nur bei der offiziellen Fragenanzahl ({run.exam.questionCount} Fragen, mind. {run.exam.passCount} richtig).
                            </Typography>
                        )}
                        <Box sx={{ mt: 2.5, display: "flex", flexDirection: { xs: "column", sm: "row" }, flexWrap: "wrap", gap: { xs: 1, sm: 1.5 } }}>
                            <Button variant="contained" startIcon={<RestartAltIcon />} onClick={restart} sx={{ minHeight: 48 }}>
                                Erneut starten
                            </Button>
                            <Button variant="text" color="inherit" startIcon={<ArrowBackIcon />} onClick={() => navigate(base)} sx={{ minHeight: 48 }}>
                                Zum Fragenkatalog
                            </Button>
                        </Box>
                    </Box>
                </Card>

                <Box component="section" aria-labelledby="review-titel" sx={{ mt: { xs: 4, md: 6 } }}>
                    <SectionTitle id="review-titel">Alle Fragen im Überblick</SectionTitle>
                    {result.pending > 0 && (
                        <Alert severity="info" sx={{ mb: 2 }}>
                            {result.pending === 1 ? "Eine freie Antwort wartet" : `${result.pending} freie Antworten warten`} auf deine Selbstbewertung: Lösung lesen, dann „Gewusst“ oder „Nicht gewusst“ wählen.
                        </Alert>
                    )}
                    <Box sx={{ display: "grid", gap: 1 }}>
                        {run.items.map((item, i) => (
                            <ReviewItem key={item.question.id} item={item} index={i} total={run.items.length} exam={run.mode === "exam"} onRate={(knewIt) => rateOpen(i, knewIt)} />
                        ))}
                    </Box>
                    <Box sx={{ mt: 3 }}>
                        <PrivacyNote />
                    </Box>
                </Box>
            </QuizBody>
        </>
    );
};

export default QuizResult;
