import React from "react";
import { Box, Button, ButtonBase, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import LockClockOutlinedIcon from "@mui/icons-material/LockClockOutlined";
import { brand } from "../../theme";
import { COMPETITIONS, emptyNote, questionsFor, subLink } from "../../quiz/catalog";
import { useQuizSession } from "../../quiz/session";
import { useAllCatalogs } from "../../quiz/useCatalog";
import { Competition, CompetitionCatalog } from "../../quiz/types";
import { Card, COLORS, DISPLAY, Donut, FIT_TEXT, LevelBadge, PrivacyNote, QuizBody, QuizHero, SectionTitle, SourceNote, StatTile } from "../../components/quiz/QuizUi";

const Dashboard: React.FC = () => {
    const { answers, results, run } = useQuizSession();

    const total = answers.length;
    const correct = answers.filter((a) => a.correct).length;
    const wrong = total - correct;
    const runAnswered = run && !run.finishedAt ? run.items.filter((i) => (run.mode === "learn" ? i.checked : i.answer)).length : 0;

    return (
        <Box component="section" aria-labelledby="dashboard-titel" sx={{ display: "grid", gap: { xs: 2, md: 3 } }}>
            <Card sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "auto minmax(0, 1fr)" }, gap: { xs: 2.5, md: 4 }, alignItems: "center" }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 2.5, justifyContent: { xs: "center", md: "flex-start" } }}>
                    <Donut correct={correct} wrong={wrong} size={150} label="Erfolgsquote" />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                    <Typography id="dashboard-titel" component="h2" sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "1.8rem", md: "2.2rem" }, lineHeight: 1.05 }}>
                        Deine Sitzung
                    </Typography>
                    <Box sx={{ mt: 2, display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" }, gap: 1.25 }}>
                        <StatTile value={total} label="Beantwortet" />
                        <StatTile value={correct} label="Richtig" color={COLORS.ok} />
                        <StatTile value={wrong} label="Falsch" color={COLORS.bad} />
                        <StatTile value={results.length} label="Durchgänge" hint={run && !run.finishedAt ? `${runAnswered} im laufenden` : undefined} />
                    </Box>
                    <Box sx={{ mt: 2 }}>
                        <PrivacyNote />
                    </Box>
                </Box>
            </Card>
        </Box>
    );
};

const CompetitionCard: React.FC<{ competition: Competition; catalog?: CompetitionCatalog }> = ({ competition, catalog }) => {
    const counts = competition.subCompetitions.map((sub) => (catalog ? questionsFor(catalog, sub).length : undefined));
    const isEmpty = (i: number) => counts[i] === 0;
    // Erst nach dem Laden als „in Vorbereitung“ zeigen, nie vorab.
    const unavailable = !!catalog && counts.every((n) => n === 0);
    const single = competition.subCompetitions.length === 1;
    const target = single ? subLink(competition.id, competition.subCompetitions[0].id) : `/quiz/${competition.id}`;
    return (
        <Card component="article" sx={{ display: "flex", flexDirection: "column", gap: 1.5, ...(unavailable ? { backgroundColor: "#fbf9f8" } : {}) }}>
            {/* Kopfzeile nur, wenn sie etwas zeigt (Kürzel ≠ Name oder „In Vorbereitung“). */}
            {(competition.short !== competition.name || unavailable) && (
                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, flexWrap: "wrap" }}>
                    {competition.short !== competition.name ? (
                        <Box component="span" sx={{ fontFamily: DISPLAY, fontWeight: 700, letterSpacing: "0.08em", color: brand.red, fontSize: "1rem" }}>
                            {competition.short}
                        </Box>
                    ) : (
                        <span />
                    )}
                    {unavailable && (
                        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, fontSize: "0.8rem", color: "text.secondary", fontWeight: 600 }}>
                            <LockClockOutlinedIcon sx={{ fontSize: 18 }} /> In Vorbereitung
                        </Box>
                    )}
                </Box>
            )}
            <Typography component="h3" sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "clamp(1.45rem, 6.5vw, 1.75rem)", md: "clamp(1.6rem, 2.4vw, 1.9rem)" }, lineHeight: 1.08, textWrap: "balance", ...FIT_TEXT }}>
                {competition.name}
            </Typography>
            <Typography sx={{ color: "text.secondary", flexGrow: 1 }}>{unavailable ? emptyNote(competition.subCompetitions[0]) : competition.description}</Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                {competition.subCompetitions.map((sub, i) =>
                    unavailable || isEmpty(i) ? (
                        <Box key={sub.id} sx={{ opacity: 0.55, display: "inline-flex", alignItems: "center", minHeight: 44 }} title={emptyNote(sub)}>
                            <LevelBadge sub={sub} />
                        </Box>
                    ) : (
                        <ButtonBase key={sub.id} component={RouterLink} to={subLink(competition.id, sub.id)} sx={{ borderRadius: 999, minHeight: 44, display: "inline-flex", alignItems: "center", "&.Mui-focusVisible": { outline: `3px solid ${brand.gold}` } }}>
                            <LevelBadge sub={sub} />
                        </ButtonBase>
                    )
                )}
            </Box>
            {!unavailable && (
                <Button component={RouterLink} to={target} variant="contained" endIcon={<ArrowForwardIcon />} sx={{ alignSelf: "flex-start", minHeight: 48, mt: 0.5 }}>
                    {single ? "Fragenkatalog öffnen" : "Stufe wählen"}
                </Button>
            )}
        </Card>
    );
};

const Competitions: React.FC<{ first: boolean; catalogs: Record<string, CompetitionCatalog> }> = ({ first, catalogs }) => (
    <Box component="section" aria-labelledby="bewerbe-titel" sx={{ mt: first ? 0 : { xs: 5, md: 7 } }}>
        {/* Als erster Block sitzt die Überschrift im dunklen Kopf - dort hell. */}
        <Box sx={first ? { color: "#fff" } : undefined}>
            <SectionTitle id="bewerbe-titel">Bewerbe und Fragenkataloge</SectionTitle>
        </Box>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }, gap: { xs: 2, md: 3 }, alignItems: "stretch" }}>
            {COMPETITIONS.map((c) => (
                <CompetitionCard key={c.id} competition={c} catalog={catalogs[c.id]} />
            ))}
        </Box>
    </Box>
);

const QuizHome: React.FC = () => {
    const { answers, run } = useQuizSession();
    const catalogs = useAllCatalogs(COMPETITIONS);
    // Ohne Aktivität zuerst die Bewerbe (schneller Einstieg), danach das Dashboard.
    const empty = answers.length === 0 && !run;
    return (
        <>
            <QuizHero overline="Lernplattform" title="Quiz">
                Übe die Fragen für Leistungsprüfungen, Leistungsbewerbe, Wissenstests und die GAB1 – mit Lernmodus, Prüfungssimulation und Live-Statistik.
            </QuizHero>
            <QuizBody>
                {empty ? (
                    <>
                        <Competitions first catalogs={catalogs} />
                        <Box sx={{ mt: { xs: 5, md: 7 } }}>
                            <Dashboard />
                        </Box>
                    </>
                ) : (
                    <>
                        <Dashboard />
                        <Competitions first={false} catalogs={catalogs} />
                    </>
                )}
                <Box sx={{ mt: { xs: 4, md: 5 } }}>
                    <SourceNote />
                </Box>
            </QuizBody>
        </>
    );
};

export default QuizHome;
