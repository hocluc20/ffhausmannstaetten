import React from "react";
import { Box, Container, Typography } from "@mui/material";
import { motion, useReducedMotion } from "motion/react";
import CountUp from "../motion/CountUp";

export interface HeroFact {
    value: number;
    label: string;
    /** Hochzählen? Bei Jahreszahlen nicht sinnvoll. */
    count?: boolean;
}

interface HeroFactsProps {
    facts: HeroFact[];
}

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Kennzahlen als ruhige Zeile am unteren Rand der Startbühne.
 *
 * Bewusst keine Karten, Icons oder Farbakzente: eine feine Linie, darunter
 * Zahl und Bezeichnung. So lesen sich die Zahlen wie eine Bildunterschrift
 * zum Rüsthaus und nicht wie ein eingesetztes Widget. Die Zeile erscheint
 * nach der Überschrift; die Zahlen zählen dabei kurz hoch.
 */
const HeroFacts: React.FC<HeroFactsProps> = ({ facts }) => {
    const reduced = useReducedMotion();
    const visible = facts.filter((fact) => fact.value > 0);
    if (visible.length === 0) return null;

    return (
        <Container maxWidth="lg">
            <Box
                component={motion.dl}
                aria-label="Die Feuerwehr in Zahlen"
                initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduced ? 0 : 0.7, delay: reduced ? 0 : 0.75, ease: EASE }}
                sx={{
                    m: 0,
                    pt: { xs: 2, md: 2.5 },
                    borderTop: "1px solid rgba(255,255,255,.3)",
                    display: "grid",
                    gridTemplateColumns: `repeat(${visible.length}, minmax(0, 1fr))`,
                    columnGap: { xs: 1.5, sm: 3, md: 5 },
                }}
            >
                {visible.map((fact) => (
                    <Box key={fact.label} sx={{ display: "flex", flexDirection: "column-reverse", minWidth: 0 }}>
                        <Typography
                            component="dt"
                            sx={{
                                mt: 0.5,
                                color: "rgba(255,255,255,.8)",
                                fontSize: { xs: "0.74rem", sm: "0.85rem", md: "0.92rem" },
                                lineHeight: 1.3,
                                letterSpacing: "0.01em",
                            }}
                        >
                            {fact.label}
                        </Typography>
                        <Typography
                            component="dd"
                            sx={{
                                m: 0,
                                color: "#ffffff",
                                fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
                                fontWeight: 600,
                                fontSize: { xs: "1.75rem", sm: "2.3rem", md: "2.75rem" },
                                lineHeight: 1,
                                letterSpacing: "0.005em",
                                fontVariantNumeric: "tabular-nums",
                            }}
                        >
                            {fact.count === false ? fact.value : <CountUp value={fact.value} delay={0.9} />}
                        </Typography>
                    </Box>
                ))}
            </Box>
        </Container>
    );
};

export default HeroFacts;
