import React from "react";
import { Box, Button, Typography } from "@mui/material";
import { Link as RouterLink, Navigate, useParams } from "react-router";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { emptyNote, findCompetition, LEVEL_COLORS, questionsFor, subLink } from "../../quiz/catalog";
import { useCatalog } from "../../quiz/useCatalog";
import { Card, CatalogIssues, DISPLAY, FIT_TEXT, LevelBadge, QuizBody, QuizHero, SourceNote } from "../../components/quiz/QuizUi";
import { CardSkeletons, LoadError } from "../../components/feedback/DataState";

/** Auswahl der Stufe (Bronze, Silber, Gold) eines Bewerbs. */
const QuizCompetition: React.FC = () => {
    const { competitionId } = useParams();
    const competition = findCompetition(competitionId);
    const { catalog, error, loading } = useCatalog(competition);
    if (!competition) return <Navigate to="/quiz" replace />;
    if (competition.subCompetitions.length === 1) {
        return <Navigate to={subLink(competition.id, competition.subCompetitions[0].id)} replace />;
    }

    return (
        <>
            <QuizHero overline={competition.short !== competition.name ? competition.short : "Quiz"} title={competition.name} crumbs={[{ label: "Quiz", to: "/quiz" }]}>
                {competition.description}
            </QuizHero>
            <QuizBody>
                {loading && <CardSkeletons count={3} />}
                {error && <LoadError message={error} />}
                <CatalogIssues issues={catalog?.issues} />
                {catalog && (
                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" }, gap: { xs: 2, md: 3 } }}>
                        {competition.subCompetitions.map((sub) => {
                            const count = questionsFor(catalog, sub).length;
                            const blocked = count === 0 ? emptyNote(sub) : undefined;
                            const color = LEVEL_COLORS[sub.level];
                            return (
                                <Card key={sub.id} component="article" sx={{ display: "flex", flexDirection: "column", gap: 1.5, borderTop: `6px solid ${color.ring}` }}>
                                    <LevelBadge sub={sub} />
                                    <Typography component="h2" sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "clamp(1.6rem, 7vw, 2rem)", sm: "clamp(1.5rem, 3.4vw, 2rem)" }, lineHeight: 1.05, ...FIT_TEXT }}>
                                        {competition.short} {sub.name}
                                    </Typography>
                                    {blocked ? (
                                        <Typography sx={{ color: "text.secondary" }}>{blocked}</Typography>
                                    ) : (
                                        <>
                                            <Typography sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "2.6rem", lineHeight: 1, color: color.fg }}>
                                                {count}
                                                <Box component="span" sx={{ fontSize: "1rem", ml: 1, color: "text.secondary", fontWeight: 600 }}>
                                                    Fragen
                                                </Box>
                                            </Typography>
                                            {sub.description && <Typography sx={{ color: "text.secondary" }}>{sub.description}</Typography>}
                                            {sub.exam?.passCount !== undefined && (
                                                <Typography sx={{ fontSize: "0.9rem" }}>
                                                    Prüfung: {sub.exam.questionCount} Fragen, mind. {sub.exam.passCount} richtig{sub.exam.minutes ? `, ${sub.exam.minutes} Minuten` : ""}
                                                </Typography>
                                            )}
                                            <Box sx={{ flexGrow: 1 }} />
                                            <Button component={RouterLink} to={subLink(competition.id, sub.id)} variant="contained" endIcon={<ArrowForwardIcon />} sx={{ alignSelf: { xs: "stretch", sm: "flex-start" }, minHeight: 48 }}>
                                                Üben
                                            </Button>
                                        </>
                                    )}
                                </Card>
                            );
                        })}
                    </Box>
                )}
                <Box sx={{ mt: { xs: 3, md: 4 } }}>
                    <SourceNote />
                </Box>
            </QuizBody>
        </>
    );
};

export default QuizCompetition;
