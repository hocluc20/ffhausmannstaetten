import React from "react";
import { Box, ButtonBase, Container, Typography } from "@mui/material";
import { motion, useReducedMotion } from "motion/react";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import { NAV_CORNER } from "../../config/navigation";
import { DISPLAY, EASE_OUT, focusRing, house, warningStripes } from "./houseTheme";

export type AlarmPhase = "idle" | "running" | "done";

const SLATS = 11;

/**
 * Sektionaltor vor dem Foto: fährt beim Öffnen der Seite hoch und gibt
 * die Halle frei. Beim Alarm schließt es kurz und fährt mit dem Ausrücken
 * wieder auf. Bei „Bewegung reduzieren“ steht es von Anfang an offen.
 */
const Door: React.FC<{ closed: boolean; reduced: boolean | null }> = ({ closed, reduced }) => (
    <Box
        component={motion.div}
        aria-hidden="true"
        initial={reduced ? { y: "-101%" } : { y: "0%" }}
        animate={{ y: closed ? "0%" : "-101%" }}
        transition={reduced ? { duration: 0 } : closed ? { duration: 0.45, ease: [0.5, 0, 0.75, 0] } : { duration: 1.9, delay: 0.35, ease: EASE_OUT }}
        sx={{
            position: "absolute",
            inset: 0,
            zIndex: 2,
            display: "grid",
            gridTemplateRows: `repeat(${SLATS}, 1fr)`,
            pointerEvents: "none",
            // Unterkante: Gummidichtung und Lichtkante beim Hochfahren
            "&::after": {
                content: '""',
                position: "absolute",
                left: 0,
                right: 0,
                bottom: -2,
                height: 6,
                background: "#0b0908",
                boxShadow: `0 10px 30px 6px ${house.redGlow}`,
            },
        }}
    >
        {Array.from({ length: SLATS }, (_, i) => (
            <Box
                key={i}
                sx={{
                    // Lamelle mit Sicke: Lichtkante oben, Schatten unten
                    background:
                        "linear-gradient(180deg, #4a403c 0%, #3a312e 18%, #2f2725 55%, #241e1c 82%, #171211 100%)",
                    borderTop: "1px solid rgba(255,255,255,.07)",
                    borderBottom: "1px solid rgba(0,0,0,.6)",
                    // Fensterreihe im dritten Feld wie an echten Sektionaltoren
                    ...(i === 2 && {
                        backgroundImage:
                            "repeating-linear-gradient(90deg, transparent 0 6%, rgba(255,214,170,.16) 6% 16%, transparent 16% 20%), linear-gradient(180deg, #4a403c 0%, #2f2725 55%, #171211 100%)",
                    }),
                }}
            />
        ))}
    </Box>
);

/** Blaulicht: zwei Lichter oben, abwechselnd - nur während des Alarms. */
const Beacons: React.FC<{ on: boolean }> = ({ on }) => (
    <Box
        aria-hidden="true"
        sx={{
            position: "absolute",
            inset: 0,
            zIndex: 3,
            pointerEvents: "none",
            opacity: on ? 1 : 0,
            transition: "opacity .3s ease",
            "&::before, &::after": {
                content: '""',
                position: "absolute",
                top: "-30%",
                width: "70%",
                height: "90%",
                borderRadius: "50%",
                background: `radial-gradient(closest-side, rgba(61,123,255,.55), rgba(61,123,255,0))`,
                animation: on ? "ffh-beacon 0.9s steps(1, end) infinite" : "none",
            },
            "&::before": { left: "-20%" },
            "&::after": { right: "-20%", animationDelay: "0.45s" },
            "@keyframes ffh-beacon": {
                "0%": { opacity: 1 },
                "50%": { opacity: 0.08 },
            },
            "@media (prefers-reduced-motion: reduce)": {
                "&::before, &::after": { animation: "none", opacity: 0.5 },
            },
        }}
    />
);

interface HouseHeroProps {
    phase: AlarmPhase;
    /** Tor beim Alarm kurz geschlossen. */
    doorClosed: boolean;
    onAlarm: () => void;
}

const HouseHero: React.FC<HouseHeroProps> = ({ phase, doorClosed, onAlarm }) => {
    const reduced = useReducedMotion();
    const running = phase === "running";

    return (
        <Box
            component="section"
            aria-labelledby="haus-titel"
            sx={{
                position: "relative",
                overflow: "hidden",
                isolation: "isolate",
                mt: `-${NAV_CORNER}px`,
                minHeight: { xs: "calc(78svh + 28px)", md: "min(calc(88vh + 28px), 900px)" },
                display: "flex",
                alignItems: "flex-end",
                backgroundColor: house.ground,
                color: house.text,
            }}
        >
            {/* Foto: Rüsthaus mit offenen Hallentoren */}
            <Box
                component={motion.picture}
                aria-hidden="true"
                initial={reduced ? false : { scale: 1.12 }}
                animate={{ scale: 1.02 }}
                transition={{ duration: 3.2, ease: EASE_OUT }}
                // Smartphone: Foto oben, Text darunter auf ruhigem Grund
                sx={{ position: "absolute", inset: { xs: "0 0 34% 0", md: 0 }, zIndex: 0, display: "block" }}
            >
                <source type="image/webp" srcSet="/images/FFHausMitAutos.webp" />
                <Box
                    component="img"
                    src="/images/FFHausMitAutos.jpg"
                    alt=""
                    fetchPriority="high"
                    sx={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: { xs: "62% 70%", md: "center 58%" }, display: "block" }}
                />
            </Box>
            {/* Nachtstimmung und Lesbarkeit: oben dunkel unter der Kopfleiste, unten in den Grund */}
            <Box
                aria-hidden="true"
                sx={{
                    position: "absolute",
                    inset: 0,
                    zIndex: 1,
                    background: {
                        xs: `linear-gradient(180deg, rgba(20,16,16,.7) 0%, rgba(20,16,16,.1) 22%, rgba(20,16,16,.2) 40%, ${house.ground} 66%)`,
                        md: `linear-gradient(180deg, rgba(20,16,16,.78) 0%, rgba(20,16,16,.25) 28%, rgba(20,16,16,.35) 55%, ${house.ground} 100%), radial-gradient(120% 80% at 80% 20%, rgba(20,16,16,0) 0%, rgba(20,16,16,.55) 100%)`,
                    },
                }}
            />
            <Beacons on={running} />
            <Door closed={doorClosed} reduced={reduced} />

            <Container maxWidth="lg" sx={{ position: "relative", zIndex: 4, pb: { xs: 5, md: 9 }, pt: 18 }}>
                <Typography
                    id="haus-titel"
                    component={motion.h1}
                    initial={reduced ? false : { opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.9, delay: 1.1, ease: EASE_OUT }}
                    sx={{
                        fontFamily: DISPLAY,
                        fontWeight: 700,
                        textTransform: "uppercase",
                        fontSize: { xs: "clamp(2.9rem, 13vw, 4.2rem)", md: "clamp(4.4rem, 7vw, 6rem)" },
                        lineHeight: 0.9,
                        letterSpacing: "-0.01em",
                        textShadow: "0 4px 30px rgba(0,0,0,.5)",
                        textWrap: "balance",
                        maxWidth: "12ch",
                    }}
                >
                    Unser Feuerwehrhaus
                </Typography>
                <Typography
                    component={motion.p}
                    initial={reduced ? false : { opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.9, delay: 1.3, ease: EASE_OUT }}
                    sx={{ mt: 2, maxWidth: "44ch", fontSize: { xs: "1.08rem", md: "1.25rem" }, lineHeight: 1.55, color: house.textMuted }}
                >
                    Das Feuerwehrhaus in der Dorfstraße 15 - Ausgangspunkt für jeden Einsatz. Mach einen Rundgang,
                    öffne die Fahrzeughalle oder erlebe, was bei einem Alarm passiert.
                </Typography>

                <Box
                    component={motion.div}
                    initial={reduced ? false : { opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.9, delay: 1.5, ease: EASE_OUT }}
                    sx={{ mt: { xs: 3.5, md: 4.5 }, display: "flex", flexWrap: "wrap", gap: 1.5 }}
                >
                    <ButtonBase
                        onClick={onAlarm}
                        disabled={running}
                        aria-describedby="alarm-ablauf"
                        sx={{
                            ...focusRing,
                            minHeight: 56,
                            px: 3,
                            gap: 1.25,
                            borderRadius: 999,
                            fontFamily: DISPLAY,
                            fontWeight: 700,
                            fontSize: "1.2rem",
                            letterSpacing: "0.06em",
                            textTransform: "uppercase",
                            color: "#fff",
                            backgroundColor: house.red,
                            boxShadow: `0 12px 30px -8px ${house.redGlow}, inset 0 1px 0 rgba(255,255,255,.18)`,
                            transition: "transform .25s cubic-bezier(.16,1,.3,1), box-shadow .25s ease, background-color .2s ease",
                            "&:hover": { backgroundColor: "#c93434", transform: "translateY(-2px)", boxShadow: `0 18px 40px -10px ${house.redGlow}` },
                            "&:active": { transform: "translateY(0)" },
                            "&.Mui-disabled": { color: "#fff", opacity: 0.85 },
                            width: { xs: "100%", sm: "auto" },
                        }}
                    >
                        <NotificationsActiveOutlinedIcon
                            sx={{ fontSize: 24, animation: running ? "ffh-ring .5s ease-in-out infinite" : "none", "@keyframes ffh-ring": { "0%,100%": { transform: "rotate(0)" }, "25%": { transform: "rotate(-14deg)" }, "75%": { transform: "rotate(14deg)" } } }}
                        />
                        {running ? "Simulation läuft …" : phase === "done" ? "Simulation wiederholen" : "Einsatzsimulation starten"}
                    </ButtonBase>
                    <ButtonBase
                        component="a"
                        href="#rundgang"
                        sx={{
                            ...focusRing,
                            minHeight: 56,
                            px: 3,
                            gap: 1,
                            borderRadius: 999,
                            fontFamily: DISPLAY,
                            fontWeight: 600,
                            fontSize: "1.15rem",
                            letterSpacing: "0.06em",
                            textTransform: "uppercase",
                            color: house.text,
                            border: `1px solid ${house.lineStrong}`,
                            backgroundColor: "rgba(20,16,16,.6)",
                            transition: "background-color .2s ease, border-color .2s ease",
                            "&:hover": { backgroundColor: "rgba(244,238,234,.1)", borderColor: "rgba(244,238,234,.4)" },
                            width: { xs: "100%", sm: "auto" },
                        }}
                    >
                        Rundgang starten
                        <ArrowDownwardIcon sx={{ fontSize: 20 }} />
                    </ButtonBase>
                </Box>
            </Container>

            {/* Heckwarnmarkierung als Abschluss */}
            <Box aria-hidden="true" sx={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 8, zIndex: 5, backgroundImage: warningStripes(10), opacity: 0.9 }} />
        </Box>
    );
};

export default HouseHero;
