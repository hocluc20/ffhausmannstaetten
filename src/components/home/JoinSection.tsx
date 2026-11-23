import React, { useRef } from "react";
import { Box, Button, Container, Typography, useMediaQuery, useTheme } from "@mui/material";
import { Link as RouterLink } from "react-router";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import PhoneIcon from "@mui/icons-material/Phone";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useAPI } from "../../common/context/DataContext";
import { telHref } from "../../common/models/ISettings";
import { COMMANDER_LINK } from "../../config/navigation";
import { brand } from "../../theme";
import { Stagger, StaggerItem } from "../motion/Reveal";

const STEPS = [
    { title: "Unverbindlich melden", text: "Jede und jeder Interessierte kann sich bei uns melden." },
    { title: "Kennenlernen", text: "Die Feuerwehr, die Mannschaft und unsere Tätigkeiten aus der Nähe erleben." },
    { title: "Persönliches Gespräch", text: "Der erste Schritt ist ein Gespräch mit dem Kommandanten." },
];

/**
 * Einladung zur Mitgliedschaft - bewusst ohne Formular: der Weg führt
 * direkt zum Kommandanten (Telefon bzw. Kontaktseite). Die Kontaktdaten
 * kommen aus dem Adminbereich.
 *
 * Auf Desktop bewegt sich das Hintergrundfoto leicht gegenläufig zum
 * Scrollen; auf Touch-Geräten steht es still.
 */
const JoinSection: React.FC = () => {
    const ref = useRef<HTMLElement | null>(null);
    const { settings } = useAPI();
    const reduced = useReducedMotion();
    const theme = useTheme();
    const parallax = useMediaQuery(`${theme.breakpoints.up("md").replace("@media ", "")} and (hover: hover)`) && !reduced;

    const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
    const y = useTransform(scrollYProgress, [0, 1], ["-8%", "8%"]);

    const { commander } = settings;

    return (
        <Box
            ref={ref}
            component="section"
            aria-labelledby="mitmachen-titel"
            sx={{
                position: "relative",
                overflow: "hidden",
                isolation: "isolate",
                color: "#ffffff",
                mt: { xs: 6, md: 10 },
            }}
        >
            <Box
                component={motion.div}
                aria-hidden="true"
                style={parallax ? { y } : undefined}
                sx={{
                    position: "absolute",
                    inset: "-10% 0",
                    zIndex: -2,
                    backgroundImage:
                        'image-set(url("/images/sam_3937.webp") type("image/webp"), url("/images/sam_3937.jpg") type("image/jpeg"))',
                    backgroundSize: "cover",
                    backgroundPosition: "center 40%",
                }}
            />
            <Box
                aria-hidden="true"
                sx={{
                    position: "absolute",
                    inset: 0,
                    zIndex: -1,
                    background: [
                        `linear-gradient(100deg, rgba(26,22,20,.92) 0%, rgba(26,22,20,.82) 45%, rgba(26,22,20,.45) 100%)`,
                        `linear-gradient(0deg, rgba(115,28,28,.45), transparent 55%)`,
                    ].join(", "),
                }}
            />

            <Container maxWidth="lg" sx={{ py: { xs: 7, md: 12 } }}>
                <Box sx={{ maxWidth: 640 }}>
                    <Box
                        aria-hidden="true"
                        sx={{ width: 56, height: 4, borderRadius: 2, backgroundColor: brand.red, mb: 3 }}
                    />
                    <Typography
                        id="mitmachen-titel"
                        variant="h2"
                        sx={{ fontSize: { xs: "2.4rem", sm: "3rem", md: "3.6rem" }, lineHeight: 1, textWrap: "balance" }}
                    >
                        Interesse an der Feuerwehr?
                    </Typography>
                    <Typography
                        sx={{
                            mt: 1.25,
                            fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
                            fontWeight: 600,
                            fontSize: { xs: "1.4rem", md: "1.7rem" },
                            color: brand.gold,
                        }}
                    >
                        Werde Teil unserer Mannschaft.
                    </Typography>
                    <Typography sx={{ mt: 2.5, fontSize: { xs: "1.05rem", md: "1.15rem" }, color: "rgba(255,255,255,.88)", maxWidth: "52ch" }}>
                        Gemeinsam für unsere Gemeinde: Wer neugierig ist, kann sich jederzeit unverbindlich
                        informieren und die Feuerwehr kennenlernen.
                    </Typography>
                </Box>

                <Stagger>
                    <Box
                        component="ol"
                        sx={{
                            listStyle: "none",
                            p: 0,
                            m: 0,
                            mt: { xs: 4, md: 6 },
                            display: "grid",
                            gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" },
                            gap: { xs: 2, md: 3 },
                            counterReset: "step",
                        }}
                    >
                        {STEPS.map((step) => (
                            <StaggerItem key={step.title}>
                                <Box
                                    component="li"
                                    sx={{
                                        height: "100%",
                                        pl: 2.5,
                                        borderLeft: `2px solid ${brand.red}`,
                                        counterIncrement: "step",
                                    }}
                                >
                                    <Typography
                                        component="h3"
                                        sx={{
                                            fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
                                            fontWeight: 700,
                                            fontSize: "1.35rem",
                                            "&::before": { content: "counter(step) '. '", color: brand.redPale },
                                        }}
                                    >
                                        {step.title}
                                    </Typography>
                                    <Typography sx={{ mt: 0.5, color: "rgba(255,255,255,.8)" }}>{step.text}</Typography>
                                </Box>
                            </StaggerItem>
                        ))}
                    </Box>
                </Stagger>

                <Box sx={{ mt: { xs: 4, md: 6 }, display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center" }}>
                    <Button
                        component={RouterLink}
                        to={COMMANDER_LINK}
                        variant="contained"
                        size="large"
                        endIcon={<ArrowForwardIcon />}
                        sx={{ minHeight: 52, px: 3.5, width: { xs: "100%", sm: "auto" } }}
                    >
                        Kontakt zum Kommandanten
                    </Button>
                    {commander.phone && (
                        <Box
                            component="a"
                            href={telHref(commander.phone)}
                            sx={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 1,
                                minHeight: 48,
                                color: "#ffffff",
                                fontWeight: 600,
                                textDecoration: "none",
                                fontVariantNumeric: "tabular-nums",
                                borderBottom: "1px solid rgba(255,255,255,.4)",
                                "&:hover": { borderColor: "#ffffff" },
                                "&:focus-visible": { outline: `3px solid ${brand.gold}`, outlineOffset: 3 },
                            }}
                        >
                            <PhoneIcon fontSize="small" aria-hidden="true" />
                            {commander.name ? `${commander.name}: ` : ""}
                            {commander.phone}
                        </Box>
                    )}
                </Box>
            </Container>
        </Box>
    );
};

export default JoinSection;
