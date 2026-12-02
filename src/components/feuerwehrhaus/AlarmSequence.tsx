import React from "react";
import { Box, ButtonBase, Container, Typography } from "@mui/material";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import CloseIcon from "@mui/icons-material/Close";
import { DISPLAY, EASE_OUT, focusRing, house } from "./houseTheme";
import { AlarmPhase } from "./HouseHero";
import { ALARM_STEPS, STEP_MS } from "./alarmSteps";

interface AlarmSequenceProps {
    phase: AlarmPhase;
    /** Aktueller Schritt (0-3), während des Ablaufs. */
    step: number;
    onClose: () => void;
}

/**
 * Zeitstrahl unter dem Hallentor. Klappt beim Alarm auf; jeder Schritt
 * füllt seinen Fortschrittsbalken und leuchtet auf. Danach bleibt er
 * stehen, bis er geschlossen wird.
 */
const AlarmSequence: React.FC<AlarmSequenceProps> = ({ phase, step, onClose }) => {
    const reduced = useReducedMotion();
    const open = phase !== "idle";

    return (
        <Box id="alarm-ablauf" aria-live="polite" sx={{ backgroundColor: house.ground }}>
            <AnimatePresence initial={false}>
                {open && (
                    <Box
                        component={motion.div}
                        key="ablauf"
                        initial={reduced ? false : { height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        transition={{ duration: reduced ? 0 : 0.6, ease: EASE_OUT }}
                        sx={{ overflow: "hidden" }}
                    >
                        <Container maxWidth="lg" sx={{ pt: { xs: 4, md: 5 }, pb: { xs: 1, md: 2 } }}>
                            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, mb: 2.5 }}>
                                <Typography component="h2" sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "1.6rem", md: "2rem" }, color: house.text, textTransform: "uppercase", letterSpacing: "0.02em" }}>
                                    {phase === "done" ? "Ausgerückt - so läuft ein Alarm ab" : "Alarm! Was jetzt passiert"}
                                </Typography>
                                {phase === "done" && (
                                    <ButtonBase
                                        onClick={onClose}
                                        aria-label="Ablauf schließen"
                                        sx={{ ...focusRing, width: 44, height: 44, borderRadius: "50%", color: house.textMuted, border: `1px solid ${house.line}`, "&:hover": { color: house.text, borderColor: house.lineStrong } }}
                                    >
                                        <CloseIcon />
                                    </ButtonBase>
                                )}
                            </Box>
                            <Box
                                component="ol"
                                sx={{
                                    listStyle: "none",
                                    m: 0,
                                    p: 0,
                                    display: "grid",
                                    gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
                                    gap: { xs: 1.5, md: 2 },
                                }}
                            >
                                {ALARM_STEPS.map((s, i) => {
                                    const state = phase === "done" || i < step ? "done" : i === step ? "active" : "next";
                                    const Icon = s.icon;
                                    return (
                                        <Box
                                            component="li"
                                            key={s.title}
                                            aria-current={state === "active" ? "step" : undefined}
                                            sx={{
                                                position: "relative",
                                                p: { xs: 2, md: 2.5 },
                                                borderRadius: "14px",
                                                backgroundColor: state === "next" ? house.groundRaised : house.surface,
                                                border: `1px solid ${state === "active" ? "rgba(255,138,128,.55)" : house.line}`,
                                                boxShadow: state === "active" ? `0 18px 40px -14px ${house.redGlow}` : "none",
                                                opacity: state === "next" ? 0.55 : 1,
                                                transition: "opacity .4s ease, border-color .4s ease, box-shadow .4s ease, background-color .4s ease",
                                                overflow: "hidden",
                                            }}
                                        >
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
                                                <Icon sx={{ fontSize: 28, color: state === "next" ? house.textFaint : house.redText }} />
                                                <Typography sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "1.3rem", color: house.text }}>{s.title}</Typography>
                                            </Box>
                                            <Typography sx={{ mt: 1, color: house.textMuted, fontSize: "0.98rem", lineHeight: 1.55 }}>{s.text}</Typography>
                                            {/* Fortschritt des Schritts */}
                                            <Box sx={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 4, backgroundColor: "rgba(255,255,255,.06)" }}>
                                                <Box
                                                    sx={{
                                                        height: "100%",
                                                        backgroundColor: house.red,
                                                        transformOrigin: "left",
                                                        transform: state === "next" ? "scaleX(0)" : "scaleX(1)",
                                                        transition: state === "active" && !reduced ? `transform ${STEP_MS}ms linear` : "none",
                                                    }}
                                                />
                                            </Box>
                                        </Box>
                                    );
                                })}
                            </Box>
                        </Container>
                    </Box>
                )}
            </AnimatePresence>
        </Box>
    );
};

export default AlarmSequence;
