import React from "react";
import { Box, Button, Container, Typography } from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import HubOutlinedIcon from "@mui/icons-material/HubOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import HowToRegOutlinedIcon from "@mui/icons-material/HowToRegOutlined";
import { motion, useReducedMotion } from "motion/react";
import { Link as RouterLink } from "react-router";
import { PLANSPIEL } from "../../config/planspiel";
import TacticalMap from "../../components/planspiel/TacticalMap";
import { brand } from "../../theme";
import { NAV_CORNER } from "../../config/navigation";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Was über die Plattform feststeht - nicht mehr. */
/** Was über die Plattform feststeht - nicht mehr. */
const FACTS = [
    {
        icon: <HubOutlinedIcon />,
        title: "Eigenständiges Projekt",
        text: "Die Plattform ist unabhängig von dieser Website und wird getrennt betrieben.",
    },
    {
        icon: <GroupsOutlinedIcon />,
        title: "Für Feuerwehrmitglieder aller Feuerwehren österreichweit",
        text: "Gedacht für alle, die Einsatzlagen üben und gemeinsam durchdenken wollen.",
    },
    {
        icon: <HowToRegOutlinedIcon />,
        title: "Anmeldung auf der Plattform",
        text: "Registrierung und Durchführung der Planspiele finden ausschließlich dort statt. Eine Anleitung zur Registrierung finden Sie auf der Planspiel-Seite.",
    },
];

/**
 * Einstieg zur Planspiel-Plattform.
 *
 * Eigene Bildsprache (dunkle Fläche, Kartenraster), aber dieselben Farben
 * und Schriften wie die übrige Website. Die Seite teasert nur an und
 * verlinkt nach außen; Anmeldung oder Spielfunktionen gibt es hier bewusst
 * nicht. Die Zieladresse steht zentral in src/config/planspiel.ts.
 */
const Planspiel: React.FC = () => {
    const reduced = useReducedMotion();
    const preview = PLANSPIEL.status === "preview";

    const rise = (delay: number) => ({
        initial: reduced ? { opacity: 1 } : { opacity: 0, y: 18 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: reduced ? 0 : 0.7, delay: reduced ? 0 : delay, ease: EASE },
    });

    return (
        <Box
            component="section"
            aria-labelledby="planspiel-titel"
            sx={{
                position: "relative",
                overflow: "hidden",
                mt: `-${NAV_CORNER}px`,
                pt: `${NAV_CORNER}px`,
                backgroundColor: brand.ink,
                color: "#ffffff",
                // Feines Kartenraster als Grund, zum Rand hin ausgeblendet.
                backgroundImage: [
                    "linear-gradient(rgba(255,255,255,.045) 1px, transparent 1px)",
                    "linear-gradient(90deg, rgba(255,255,255,.045) 1px, transparent 1px)",
                ].join(", "),
                backgroundSize: "32px 32px",
                "&::before": {
                    content: '""',
                    position: "absolute",
                    inset: 0,
                    background: `radial-gradient(60rem 40rem at 78% 30%, rgba(179,43,43,.22), transparent 60%), linear-gradient(180deg, transparent 60%, ${brand.ink} 100%)`,
                    pointerEvents: "none",
                },
            }}
        >
            <Container
                maxWidth="lg"
                sx={{
                    position: "relative",
                    pt: { xs: 6, md: 11 },
                    pb: { xs: 7, md: 12 },
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", md: "1fr 1.05fr" },
                    gap: { xs: 5, md: 8 },
                    alignItems: "center",
                }}
            >
                <Box>
                    <Box
                        component={motion.p}
                        {...rise(0)}
                        sx={{
                            m: 0,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 1,
                            px: 1.5,
                            py: 0.5,
                            borderRadius: 999,
                            border: "1px solid rgba(255,215,0,.45)",
                            color: brand.gold,
                            fontSize: "0.85rem",
                            fontWeight: 600,
                        }}
                    >
                        <Box
                            component="span"
                            aria-hidden="true"
                            sx={{ width: 7, height: 7, borderRadius: "50%", backgroundColor: brand.gold }}
                        />
                        {preview ? "Im Aufbau" : "Jetzt verfügbar"}
                    </Box>

                    <Typography
                        id="planspiel-titel"
                        variant="h1"
                        component={motion.h1}
                        {...rise(0.08)}
                        sx={{
                            mt: 3,
                            fontSize: { xs: "2.7rem", sm: "3.6rem", md: "4.4rem" },
                            lineHeight: 0.98,
                            letterSpacing: "-0.005em",
                        }}
                    >
                        Feuerwehrplanspiele.
                        <Box component="span" sx={{ display: "block", color: "rgba(255,255,255,.7)" }}>
                            Digital.
                        </Box>
                        <Box component="span" sx={{ display: "block", color: brand.gold }}>
                            Interaktiv.
                        </Box>
                    </Typography>

                    <Typography
                        component={motion.p}
                        {...rise(0.16)}
                        sx={{
                            mt: 3,
                            maxWidth: "48ch",
                            color: "rgba(255,255,255,.85)",
                            fontSize: { xs: "1.05rem", md: "1.15rem" },
                            lineHeight: 1.65,
                        }}
                    >
                        Im Planspiel werden Einsatzlagen durchgespielt, ohne dass ein Fahrzeug ausrückt:
                        Lage erfassen, Kräfte einteilen, Entscheidungen treffen. Dafür entsteht eine neue,
                        eigene Plattform.
                    </Typography>

                    <Box component={motion.div} {...rise(0.24)} sx={{ mt: 4 }}>
                        <Button
                            href={PLANSPIEL.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            variant="contained"
                            size="large"
                            endIcon={<OpenInNewIcon />}
                            sx={{ minHeight: 52, px: 3.5 }}
                        >
                            Zur Planspiel-Plattform
                        </Button>
                        <Typography
                            variant="body2"
                            sx={{ mt: 1.5, color: "rgba(255,255,255,.62)", maxWidth: "46ch" }}
                        >
                            {preview
                                ? "Die Plattform befindet sich im Aufbau. Der Link öffnet sich in einem neuen Tab."
                                : "Öffnet sich in einem neuen Tab."}
                        </Typography>
                    </Box>
                </Box>

                <Box component={motion.div} {...rise(0.2)}>
                    <TacticalMap />
                </Box>
            </Container>

            <Container maxWidth="lg" sx={{ position: "relative", pb: { xs: 7, md: 11 } }}>
                <Box
                    component="dl"
                    sx={{
                        m: 0,
                        display: "grid",
                        gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" },
                        gap: { xs: 3, md: 5 },
                        pt: { xs: 4, md: 5 },
                        borderTop: "1px solid rgba(255,255,255,.14)",
                    }}
                >
                    {FACTS.map((fact, index) => (
                        <Box
                            key={fact.title}
                            component={motion.div}
                            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 16 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, amount: 0.4 }}
                            transition={{ duration: reduced ? 0 : 0.55, delay: reduced ? 0 : index * 0.08, ease: EASE }}
                            sx={{
                                p: { xs: 2.5, md: 3 },
                                borderRadius: "18px 18px 18px 4px",
                                border: "1px solid rgba(255,255,255,.12)",
                                backgroundColor: "rgba(255,255,255,.03)",
                                transition: "border-color .25s ease, background-color .25s ease",
                                "&:hover": { borderColor: "rgba(255,215,0,.45)", backgroundColor: "rgba(255,255,255,.05)" },
                            }}
                        >
                            <Box
                                aria-hidden="true"
                                sx={{
                                    width: 46,
                                    height: 46,
                                    mb: 2,
                                    borderRadius: "50%",
                                    display: "grid",
                                    placeItems: "center",
                                    color: brand.gold,
                                    backgroundColor: "rgba(179,43,43,.35)",
                                }}
                            >
                                {fact.icon}
                            </Box>
                            <Typography
                                component="dt"
                                sx={{
                                    fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
                                    fontWeight: 600,
                                    fontSize: "1.35rem",
                                    lineHeight: 1.15,
                                    color: "#ffffff",
                                }}
                            >
                                {fact.title}
                            </Typography>
                            <Typography
                                component="dd"
                                sx={{ m: 0, mt: 0.75, color: "rgba(255,255,255,.72)", lineHeight: 1.6 }}
                            >
                                {fact.text}
                            </Typography>
                        </Box>
                    ))}
                </Box>
                <Typography sx={{ mt: { xs: 4, md: 5 }, color: "rgba(255,255,255,.72)" }}>
                    Wissen für Bewerbe und Leistungsprüfungen trainieren?{" "}
                    <Box component={RouterLink} to="/quiz" sx={{ color: brand.gold, fontWeight: 600, textUnderlineOffset: 3, whiteSpace: "nowrap" }}>
                        Zum Feuerwehr-Quiz
                    </Box>
                </Typography>
            </Container>
        </Box>
    );
};

export default Planspiel;
