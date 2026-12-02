import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Container } from "@mui/material";
import { useReducedMotion } from "motion/react";
import { fetchHouse } from "../../common/API/BASER_API";
import { useAPI } from "../../common/context/DataContext";
import { useResource } from "../../hooks/useResource";
import { resolveFleet } from "../../data/vehicles";
import { CardSkeletons, EmptyState, LoadError } from "../../components/feedback/DataState";
import HouseHero, { AlarmPhase } from "../../components/feuerwehrhaus/HouseHero";
import AlarmSequence from "../../components/feuerwehrhaus/AlarmSequence";
import { ALARM_STEPS, STEP_MS } from "../../components/feuerwehrhaus/alarmSteps";
import StationTour from "../../components/feuerwehrhaus/StationTour";
import VirtualGarage from "../../components/feuerwehrhaus/VirtualGarage";
import { house } from "../../components/feuerwehrhaus/houseTheme";

/** Alarm-Simulation: Tor zu, Schritte nacheinander, beim Ausrücken Tor auf. */
const useAlarm = () => {
    const reduced = useReducedMotion();
    const [phase, setPhase] = useState<AlarmPhase>("idle");
    const [step, setStep] = useState(0);
    const [doorClosed, setDoorClosed] = useState(false);
    const timers = useRef<number[]>([]);

    const clear = () => {
        timers.current.forEach((t) => window.clearTimeout(t));
        timers.current = [];
    };
    useEffect(() => clear, []);

    const start = useCallback(() => {
        clear();
        setStep(0);
        if (reduced) {
            // Ohne Animation: Ablauf sofort vollständig zeigen.
            setPhase("done");
            return;
        }
        setPhase("running");
        setDoorClosed(true);
        const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
        for (let i = 1; i < ALARM_STEPS.length; i++) at(i * STEP_MS, () => setStep(i));
        // Beim letzten Schritt (Ausrücken) fährt das Tor auf.
        at((ALARM_STEPS.length - 1) * STEP_MS + 200, () => setDoorClosed(false));
        at(ALARM_STEPS.length * STEP_MS, () => setPhase("done"));
        // Ablauf ins Bild holen, falls das Tor oben aus dem Blick ist.
        at(150, () => document.getElementById("alarm-ablauf")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
    }, [reduced]);

    const close = useCallback(() => {
        clear();
        setPhase("idle");
        setStep(0);
        setDoorClosed(false);
    }, []);

    return { phase, step, doorClosed, start, close };
};

/**
 * Reiter „Feuerwehrhaus“ als digitales Rüsthaus bei Nacht:
 * Hallentor-Einstieg mit Alarm-Simulation,
 * Rundgang durch die Bereiche (Adminbereich → Feuerwehrhaus) und die
 * virtuelle Fahrzeughalle mit dem echten Fuhrpark.
 */
const Feuerwehrhaus: React.FC = () => {
    const { data, error, isLoading, reload } = useResource(fetchHouse);
    const { fleet } = useAPI();
    const vehicles = useMemo(() => resolveFleet(fleet), [fleet]);
    const alarm = useAlarm();

    return (
        <Box
            sx={{
                backgroundColor: house.ground,
                color: house.text,
                "& ::selection": { backgroundColor: house.red, color: "#fff" },
                // Dunkler Grund reicht bis unter die abgerundete Ecke der Fußzeile
                // (deren Abstand oben 48/80 px, Ecke 28/40 px) - kein heller Streifen.
                mb: { xs: "-76px", md: "-120px" },
                // Abstand nach der Fahrzeughalle + Bereich unter der Fußzeilen-Ecke
                pb: { xs: "92px", md: "136px" },
            }}
        >
            <HouseHero phase={alarm.phase} doorClosed={alarm.doorClosed} onAlarm={alarm.start} />
            <AlarmSequence phase={alarm.phase} step={alarm.step} onClose={alarm.close} />

            {isLoading && (
                <Container maxWidth="lg" sx={{ pt: 8 }}>
                    <CardSkeletons count={2} />
                </Container>
            )}
            {error && (
                <Box sx={{ pt: 6, "& *": { color: house.text } }}>
                    <LoadError message={error} onRetry={reload} />
                </Box>
            )}
            {data && data.length === 0 && (
                <Box sx={{ pt: 6, "& *": { color: house.textMuted } }}>
                    <EmptyState message="Die Bereiche werden gerade zusammengestellt." />
                </Box>
            )}
            {data && data.length > 0 && <StationTour sections={data} />}

            <VirtualGarage vehicles={vehicles} />

        </Box>
    );
};

export default Feuerwehrhaus;
