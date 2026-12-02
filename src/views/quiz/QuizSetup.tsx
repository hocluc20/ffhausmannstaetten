import React, { useMemo, useState } from "react";
import { Alert, Box, Button, MenuItem, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import LockClockOutlinedIcon from "@mui/icons-material/LockClockOutlined";
import { Link as RouterLink, Navigate, useNavigate, useParams } from "react-router";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import ShuffleIcon from "@mui/icons-material/Shuffle";
import TimerOutlinedIcon from "@mui/icons-material/TimerOutlined";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { brand } from "../../theme";
import { emptyNote, findCompetition, findSub, isGradable, questionsFor, subLink } from "../../quiz/catalog";
import { useCatalog } from "../../quiz/useCatalog";
import { useQuizSession } from "../../quiz/session";
import { buildRun } from "../../quiz/engine";
import { Question, QuizMode, QuizSelection } from "../../quiz/types";
import { Card, CatalogIssues, DISPLAY, FIT_TEXT, LevelBadge, PrivacyNote, QuizBody, QuizHero, SourceNote } from "../../components/quiz/QuizUi";
import { CardSkeletons, LoadError } from "../../components/feedback/DataState";

const COUNTS = [10, 20, 30];

const ModeCard: React.FC<{
    icon: React.ReactNode;
    title: string;
    text: React.ReactNode;
    action: string;
    disabled?: boolean;
    onStart: () => void;
    children?: React.ReactNode;
    accent?: boolean;
    sx?: object;
}> = ({ icon, title, text, action, disabled, onStart, children, accent, sx }) => (
    <Card component="article" sx={{ display: "flex", flexDirection: "column", gap: 1.5, ...(accent ? { borderColor: brand.red, borderWidth: 2 } : {}), ...sx }}>
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.25, color: brand.red, minWidth: 0 }}>
            {icon}
            <Typography component="h2" sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "clamp(1.4rem, 6vw, 1.6rem)", md: "1.6rem" }, lineHeight: 1.08, color: brand.ink, ...FIT_TEXT }}>
                {title}
            </Typography>
        </Box>
        <Typography sx={{ color: "text.secondary" }}>{text}</Typography>
        {children}
        <Box sx={{ flexGrow: 1 }} />
        <Button variant={accent ? "contained" : "outlined"} startIcon={<PlayArrowIcon />} onClick={onStart} disabled={disabled} sx={{ alignSelf: { xs: "stretch", sm: "flex-start" }, minHeight: 48 }}>
            {action}
        </Button>
    </Card>
);

/** Anzahl wählen: feste Stufen plus freie Eingabe. */
const CountPicker: React.FC<{ value: number; max: number; onChange: (n: number) => void; label: string }> = ({ value, max, onChange, label }) => {
    const presets = [...COUNTS.filter((n) => n < max), max];
    return (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center" }}>
            <ToggleButtonGroup exclusive size="small" value={presets.includes(value) ? value : null} onChange={(_, n) => n && onChange(n)} aria-label={label}>
                {presets.map((n) => (
                    <ToggleButton key={n} value={n} sx={{ minWidth: 48, minHeight: 44, fontWeight: 700, fontSize: "0.875rem" }}>
                        {n === max ? `Alle (${n})` : n}
                    </ToggleButton>
                ))}
            </ToggleButtonGroup>
            <TextField
                type="number"
                size="small"
                label="Anzahl"
                value={value}
                onChange={(e) => onChange(Math.max(1, Math.min(max, Number(e.target.value) || 1)))}
                slotProps={{ htmlInput: { min: 1, max, inputMode: "numeric" } }}
                sx={{ width: 104, "& .MuiInputBase-root": { minHeight: 44 } }}
            />
        </Box>
    );
};

const QuizSetup: React.FC = () => {
    const { competitionId, subId } = useParams();
    const competition = findCompetition(competitionId);
    const sub = findSub(competition, subId);
    const { catalog, error, loading } = useCatalog(competition);
    const { run, startRun, discardRun } = useQuizSession();
    const navigate = useNavigate();
    const [chapter, setChapter] = useState("alle");
    const [randomCount, setRandomCount] = useState(20);
    const [examCount, setExamCount] = useState(sub?.exam?.questionCount ?? 20);

    const all = useMemo(() => (catalog && sub ? questionsFor(catalog, sub) : []), [catalog, sub]);
    const chapters = useMemo(() => [...new Set(all.map((q) => q.chapter).filter(Boolean))] as string[], [all]);
    const pool = useMemo(() => (chapter === "alle" ? all : all.filter((q) => q.chapter === chapter)), [all, chapter]);
    const gradable = useMemo(() => pool.filter(isGradable), [pool]);

    if (!competition || !sub) return <Navigate to="/quiz" replace />;

    const active = run && !run.finishedAt && run.competitionId === competition.id && run.subCompetitionId === sub.id ? run : null;
    const otherActive = run && !run.finishedAt && !active ? run : null;

    const start = (mode: QuizMode, selection: QuizSelection, questions: Question[], count?: number) => {
        const busy = run && !run.finishedAt && run.items.some((i) => i.answer);
        if (busy && !window.confirm("Es läuft noch ein Durchgang. Diesen abbrechen und einen neuen starten?")) return;
        discardRun();
        startRun(buildRun({ competitionId: competition.id, subCompetitionId: sub.id, mode, selection, questions, count, exam: mode === "exam" ? sub.exam : undefined }));
        navigate(`${subLink(competition.id, sub.id)}/durchgang`);
    };

    const crumbs = [{ label: "Quiz", to: "/quiz" }, ...(competition.subCompetitions.length > 1 ? [{ label: competition.name, to: `/quiz/${competition.id}` }] : [])];
    const randomMax = Math.max(1, pool.length);
    const examMax = Math.max(1, gradable.length);

    return (
        <>
            <QuizHero overline={competition.short !== competition.name ? competition.short : "Quiz"} title={competition.subCompetitions.length > 1 ? `${competition.name} ${sub.name}` : competition.name} crumbs={crumbs}>
                <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
                    <LevelBadge sub={sub} />
                    {catalog && all.length > 0 && <span>{all.length} Fragen aus dem offiziellen Fragenkatalog</span>}
                </Box>
            </QuizHero>
            <QuizBody>
                {loading && <CardSkeletons count={3} />}
                {error && <LoadError message={error} />}
                <CatalogIssues issues={catalog?.issues} />
                {catalog && all.length === 0 && (
                    <Box sx={{ display: "grid", gap: { xs: 2, md: 3 } }}>
                        <Card sx={{ display: "flex", flexDirection: "column", gap: 1.5, backgroundColor: "#fbf9f8" }}>
                            <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, fontWeight: 700, color: "text.secondary" }}>
                                <LockClockOutlinedIcon sx={{ fontSize: 20 }} /> In Vorbereitung
                            </Box>
                            <Typography>{emptyNote(sub)}</Typography>
                            <Button component={RouterLink} to={competition.subCompetitions.length > 1 ? `/quiz/${competition.id}` : "/quiz"} variant="outlined" startIcon={<ArrowBackIcon />} sx={{ alignSelf: "flex-start", minHeight: 48 }}>
                                {competition.subCompetitions.length > 1 ? "Andere Stufe wählen" : "Zur Übersicht"}
                            </Button>
                        </Card>
                        <SourceNote />
                    </Box>
                )}
                {catalog && all.length > 0 && (
                    <Box sx={{ display: "grid", gap: { xs: 2, md: 3 } }}>
                        {active && (
                            <Alert severity="info" action={<Button color="inherit" onClick={() => navigate(`${subLink(competition.id, sub.id)}/durchgang`)} sx={{ minHeight: 44 }}>Fortsetzen</Button>}>
                                Du hast hier einen laufenden Durchgang ({active.items.filter((i) => i.answer).length} von {active.items.length} beantwortet).
                            </Alert>
                        )}
                        {otherActive && <Alert severity="warning">Ein neuer Start beendet deinen laufenden Durchgang in einem anderen Bewerb.</Alert>}

                        {chapters.length > 1 && (
                            <Card sx={{ display: "flex", flexWrap: "wrap", gap: { xs: 1.5, sm: 2 }, alignItems: "center" }}>
                                <Typography sx={{ fontWeight: 700 }}>Gezielt üben:</Typography>
                                <TextField
                                    select
                                    size="small"
                                    label="Abschnitt"
                                    value={chapter}
                                    onChange={(e) => setChapter(e.target.value)}
                                    sx={{ width: { xs: "100%", sm: "auto" }, minWidth: { sm: 260 }, maxWidth: "100%", "& .MuiInputBase-root": { minHeight: 44 }, "& .MuiSelect-select": { whiteSpace: "normal" } }}
                                >
                                    <MenuItem value="alle">Alle Abschnitte ({all.length} Fragen)</MenuItem>
                                    {chapters.map((c) => (
                                        <MenuItem key={c} value={c} sx={{ whiteSpace: "normal" }}>
                                            {c} ({all.filter((q) => q.chapter === c).length} Fragen)
                                        </MenuItem>
                                    ))}
                                </TextField>
                            </Card>
                        )}

                        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))" }, gap: { xs: 2, md: 3 } }}>
                            <ModeCard
                                icon={<MenuBookIcon />}
                                title="Gesamten Fragenkatalog üben"
                                text={`Alle ${pool.length} Fragen in der Reihenfolge des Originals – mit sofortiger Lösung nach jeder Frage.`}
                                action="Lernen starten"
                                onStart={() => start("learn", "all", pool)}
                            />
                            <ModeCard icon={<ShuffleIcon />} title="Zufälliges Quiz" text="Zufällige Fragen im Lernmodus – richtig oder falsch siehst du sofort." action="Quiz starten" onStart={() => start("learn", "random", pool, Math.min(randomCount, randomMax))}>
                                <CountPicker value={Math.min(randomCount, randomMax)} max={randomMax} onChange={setRandomCount} label="Anzahl der Fragen" />
                            </ModeCard>
                            <ModeCard
                                accent
                                sx={{ gridColumn: { sm: "1 / -1", lg: "auto" } }}
                                icon={<TimerOutlinedIcon />}
                                title="Prüfungssimulation"
                                text={
                                    <>
                                        Zufällige Fragen, gemischte Antworten, keine Lösungen bis zur Abgabe.
                                        {sub.exam?.note && (
                                            <Box component="span" sx={{ display: "block", mt: 1, fontSize: "0.9rem" }}>
                                                {sub.exam.note}
                                            </Box>
                                        )}
                                        {gradable.some((q) => q.type === "open") && (
                                            <Box component="span" sx={{ display: "block", mt: 1, fontSize: "0.85rem" }}>
                                                Freie Antworten vergleichst du nach der Abgabe mit der Lösung und bewertest sie selbst.
                                            </Box>
                                        )}
                                        {gradable.length < pool.length && (
                                            <Box component="span" sx={{ display: "block", mt: 1, fontSize: "0.85rem" }}>
                                                {pool.length - gradable.length} Lageskizzen-Fragen (Selbstkontrolle) sind nur im Lernmodus enthalten.
                                            </Box>
                                        )}
                                    </>
                                }
                                action="Prüfung starten"
                                disabled={gradable.length === 0}
                                onStart={() => start("exam", "exam", gradable, Math.min(examCount, examMax))}
                            >
                                <CountPicker value={Math.min(examCount, examMax)} max={examMax} onChange={setExamCount} label="Anzahl der Prüfungsfragen" />
                            </ModeCard>
                        </Box>

                        <PrivacyNote />
                        <SourceNote />
                    </Box>
                )}
            </QuizBody>
        </>
    );
};

export default QuizSetup;
