import React, { useEffect, useMemo, useRef, useState } from "react";
import { Box, Container, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { loadFile } from "../../quiz/loader";
import { Question } from "../../quiz/types";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckIcon from "@mui/icons-material/Check";
import { useAPI } from "../../common/context/DataContext";
import { fetchHistory } from "../../common/API/BASER_API";
import { useResource } from "../../hooks/useResource";
import { resolveFleet } from "../../data/vehicles";
import HistoryGallery from "../history/HistoryGallery";
import { galleryImages } from "../history/galleryImages";
import TacticalMap from "../planspiel/TacticalMap";
import VehicleImage from "../fahrzeuge/VehicleImage";
import { brand } from "../../theme";

const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif';

type PhotoMotion = "kenburns" | "pan";

/** Foto aus public/images mit WebP-Quelle; optional langsame Kamerafahrt. */
const Photo: React.FC<{ file: string; position?: string; move?: PhotoMotion }> = ({ file, position = "center", move }) => (
    <picture>
        <source type="image/webp" srcSet={`/images/${file}.webp`} />
        <Box
            component="img"
            src={`/images/${file}.jpg`}
            alt=""
            loading="lazy"
            decoding="async"
            sx={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: position,
                display: "block",
                ...(move === "kenburns" && { animation: "pt-kenburns 22s ease-in-out infinite alternate" }),
                ...(move === "pan" && { animation: "pt-pan 26s ease-in-out infinite alternate" }),
                "@keyframes pt-kenburns": { from: { transform: "scale(1.04) translate(0, 0)" }, to: { transform: "scale(1.16) translate(-2.5%, -2%)" } },
                "@keyframes pt-pan": { from: { transform: "scale(1.18) translateX(6%)" }, to: { transform: "scale(1.18) translateX(-6%)" } },
                "@media (prefers-reduced-motion: reduce)": { animation: "none" },
            }}
        />
    </picture>
);

/** Einsätze: Blaulicht, das über dem Foto pulsiert (dort, wo im Foto Blaulicht ist). */
const BlueLight: React.FC = () => (
    <Box
        aria-hidden="true"
        sx={{
            position: "absolute",
            inset: 0,
            mixBlendMode: "screen",
            pointerEvents: "none",
            "&::before, &::after": {
                content: '""',
                position: "absolute",
                borderRadius: "50%",
                background: "radial-gradient(closest-side, rgba(70,120,255,.55), rgba(70,120,255,0))",
                animation: "pt-beacon 1.1s steps(1, end) infinite",
            },
            "&::before": { left: "14%", top: "14%", width: "42%", height: "52%" },
            "&::after": { left: "40%", top: "22%", width: "30%", height: "40%", animationDelay: ".55s" },
            "@keyframes pt-beacon": { "0%": { opacity: 1 }, "50%": { opacity: 0.15 } },
            "@media (prefers-reduced-motion: reduce)": { "&::before, &::after": { animation: "none", opacity: 0.4 } },
        }}
    />
);

/**
 * Quiz: echte Fragen aus den Fragenkatalogen (BDLP und ASLP Bronze, je genau
 * eine richtige Antwort). Eine Frage erscheint, nach kurzer Zeit leuchtet die
 * richtige Antwort auf, dann folgt die nächste. Kurze Fragen, damit sie in die
 * Kachel passen. Die Kataloge werden erst geladen, wenn die Kachel sichtbar wird.
 */
const QUIZ_FILES = ["BDLP_Bronze.txt", "ASLP_Bronze.txt"];
const SHOW_MS = 2600;
const NEXT_MS = 5200;

type MiniQuestion = { id: string; question: string; answers: { id: string; text: string }[]; correct: string };

const QuizVisual: React.FC = () => {
    const ref = useRef<HTMLDivElement | null>(null);
    const inView = useInView(ref, { amount: 0.3 });
    const reduced = useReducedMotion();
    const [pool, setPool] = useState<MiniQuestion[]>([]);
    const [index, setIndex] = useState(0);
    const [revealed, setRevealed] = useState(false);

    // Fragen laden, sobald die Kachel ins Bild kommt (einmalig).
    useEffect(() => {
        if (!inView || pool.length) return;
        let cancelled = false;
        Promise.all(QUIZ_FILES.map(loadFile)).then((files) => {
            if (cancelled) return;
            const picked = files
                .flatMap((f) => f.questions)
                .filter((q): q is Extract<Question, { type: "single" }> => q.type === "single")
                .filter((q) => !q.image && q.question.length <= 54 && q.answers.length <= 3 && q.answers.every((x) => !x.image && x.text.length <= 28))
                .map((q) => ({ id: q.id, question: q.question, answers: q.answers.map(({ id, text }) => ({ id, text })), correct: q.correct[0] }));
            // gemischt, damit nicht immer dieselbe Frage beginnt
            for (let i = picked.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [picked[i], picked[j]] = [picked[j], picked[i]];
            }
            setPool(picked);
        });
        return () => {
            cancelled = true;
        };
    }, [inView, pool.length]);

    // Ablauf: Frage zeigen → Lösung aufdecken → nächste Frage. Nur sichtbar und ohne „Bewegung reduzieren“.
    useEffect(() => {
        if (!pool.length || !inView || reduced) return;
        const reveal = window.setTimeout(() => setRevealed(true), SHOW_MS);
        const next = window.setTimeout(() => {
            setRevealed(false);
            setIndex((i) => (i + 1) % pool.length);
        }, NEXT_MS);
        return () => {
            window.clearTimeout(reveal);
            window.clearTimeout(next);
        };
    }, [pool.length, index, inView, reduced]);

    const q = pool[index];
    const showAnswer = revealed || !!reduced;

    return (
        <Box ref={ref} sx={{ position: "absolute", inset: 0, background: `linear-gradient(135deg, ${brand.red}, ${brand.redDark})`, p: { xs: "12px 14px 0", md: "12px 12px 0" } }}>
            <AnimatePresence mode="wait" initial={false}>
                {q && (
                    <Box
                        component={motion.div}
                        key={q.id}
                        initial={reduced ? false : { opacity: 0, y: 14, rotate: -1.5 }}
                        animate={{ opacity: 1, y: 0, rotate: -1.5 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                        sx={{ borderRadius: "12px", backgroundColor: "#fff", color: "#1a1614", p: "8px 10px", boxShadow: "0 12px 26px rgba(0,0,0,.28)" }}
                    >
                        <Typography sx={{ fontWeight: 700, fontSize: "0.84rem", lineHeight: 1.22, mb: 0.6 }}>{q.question}</Typography>
                        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: "3px" }}>
                            {q.answers.map((a, i) => {
                                const right = showAnswer && a.id === q.correct;
                                const wrong = showAnswer && a.id !== q.correct;
                                return (
                                    <Box
                                        component="li"
                                        key={a.id}
                                        sx={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "7px",
                                            px: "6px",
                                            py: "2px",
                                            borderRadius: "7px",
                                            fontSize: "0.8rem",
                                            lineHeight: 1.2,
                                            backgroundColor: right ? "#e3f4e6" : "#f4efec",
                                            color: wrong ? "rgba(26,22,20,.45)" : "#1a1614",
                                            outline: right ? "2px solid #2e7d32" : "none",
                                            transition: "background-color .35s ease, color .35s ease, outline-color .35s ease",
                                        }}
                                    >
                                        <Box component="span" sx={{ flexShrink: 0, width: 18, height: 18, borderRadius: "50%", display: "grid", placeItems: "center", fontSize: "0.72rem", fontWeight: 700, color: "#fff", backgroundColor: right ? "#2e7d32" : "#8c2222", transition: "background-color .35s ease" }}>
                                            {right ? <CheckIcon sx={{ fontSize: 13 }} /> : String.fromCharCode(65 + i)}
                                        </Box>
                                        {a.text}
                                    </Box>
                                );
                            })}
                        </Box>
                    </Box>
                )}
            </AnimatePresence>
        </Box>
    );
};

/** Fahrzeuge: der echte Fuhrpark fährt in Kolonne endlos durchs Bild (Front nach rechts). */
const FLEET_ORDER = ["tlfa", "krfs-t", "mzfa", "mtf", "tsa"];
const FleetVisual: React.FC = () => {
    const { fleet } = useAPI();
    const vehicles = useMemo(
        () => FLEET_ORDER.map((slug) => resolveFleet(fleet).find((v) => v.slug === slug)).filter((v): v is NonNullable<typeof v> => !!v),
        [fleet]
    );
    return (
        <Box sx={{ position: "absolute", inset: 0, background: "radial-gradient(90% 70% at 50% 25%, #4a3d39 0%, #1d1716 75%)", overflow: "hidden" }}>
            <Box sx={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "40%", background: "linear-gradient(180deg, #3a322f, #171211)" }} />
            {/* Fahrbahnmarkierung zieht mit */}
            <Box
                sx={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: "20%",
                    height: 3,
                    opacity: 0.5,
                    backgroundImage: "repeating-linear-gradient(90deg, #e8b923 0 28px, transparent 28px 56px)",
                    animation: "pt-road 1.4s linear infinite",
                    "@keyframes pt-road": { from: { backgroundPosition: "0 0" }, to: { backgroundPosition: "56px 0" } },
                    "@media (prefers-reduced-motion: reduce)": { animation: "none" },
                }}
            />
            <Box
                sx={{
                    position: "absolute",
                    left: 0,
                    bottom: "22%",
                    height: "50%",
                    display: "flex",
                    alignItems: "flex-end",
                    width: "max-content",
                    animation: "pt-convoy 34s linear infinite",
                    "@keyframes pt-convoy": { from: { transform: "translateX(-50%)" }, to: { transform: "translateX(0)" } },
                    "@media (prefers-reduced-motion: reduce)": { animation: "none", transform: "translateX(-8%)" },
                }}
            >
                {[...vehicles, ...vehicles].map((v, i) => (
                    <Box key={`${v.slug}-${i}`} sx={{ height: v.slug === "tsa" ? "78%" : v.slug === "mtf" ? "86%" : "100%", flexShrink: 0, pr: "28px", filter: "drop-shadow(0 10px 10px rgba(0,0,0,.5))" }}>
                        <VehicleImage photo={v.photos[0]} alt="" sizes="(min-width: 900px) 280px, 45vw" sx={{ height: "100%", width: "auto", maxWidth: "none" }} />
                    </Box>
                ))}
            </Box>
        </Box>
    );
};

const HistoryVisual: React.FC = () => {
    const { data } = useResource(fetchHistory);
    // Galerie aus „Unsere Geschichte“; bis sie geladen ist, das Rüsthaus von der Seite.
    return data && galleryImages(data).length >= 6 ? <HistoryGallery events={data} /> : <Photo file="FFHausSeitlich" />;
};

const PlanspielVisual: React.FC = () => (
    <Box sx={{ position: "absolute", inset: 0, backgroundColor: "#211c19", display: "grid", placeItems: "center", "& figure": { width: "118%", maxWidth: "none", boxShadow: "none", border: 0, borderRadius: 0, "&:hover": { transform: "none" } } }}>
        <TacticalMap live />
    </Box>
);

interface Tile {
    area: string;
    to: string;
    title: string;
    text: string;
    visual: React.ReactNode;
    big?: boolean;
}

/**
 * Einstieg in die Bereiche der Website als Bildkacheln (Startseite).
 * Echte Fotos bzw. vorhandene Bildmotive; die ganze Kachel ist der Link.
 */
const PortalTiles: React.FC = () => {
    const { settings } = useAPI();
    const tiles: Tile[] = [
        { area: "eins", to: "/einsaetzeUndTaetigkeiten", title: "Einsätze", text: "Aktuelle Einsätze und Tätigkeiten", visual: (
                <>
                    <Photo file="einsatz-tunnel" position="center 65%" move="kenburns" />
                    <BlueLight />
                </>
            ) },
        ...(settings.membersVisible ? [{ area: "mann", to: "/mannschaft", title: "Mannschaft", text: "Die Menschen hinter der Feuerwehr", visual: <Photo file="mannschaft-gruppenfoto" move="pan" /> }] : []),
        { area: "fahr", to: "/fahrzeuge", title: "Fahrzeuge", text: "Unser Fuhrpark im Detail", visual: <FleetVisual /> },
        { area: "haus", to: "/feuerwehrhaus", title: "Unser Feuerwehrhaus", text: "Rundgang, Fahrzeughalle und Einsatzsimulation", visual: <Photo file="FFHausMitAutos" position="center 60%" move="kenburns" /> },
        { area: "gesch", to: "/geschichte", title: "Unsere Geschichte", text: "150 Jahre Feuerwehr - seit 1876", visual: <HistoryVisual /> },
        { area: "plan", to: "/planspiel", title: "Planspiel", text: "Die Planspiel-Plattform", visual: <PlanspielVisual /> },
        { area: "quiz", to: "/quiz", title: "Quiz", text: "Bewerbsfragen üben", visual: <QuizVisual /> },
    ];

    return (
        <Container maxWidth="lg" component="section" aria-labelledby="entdecken-titel" sx={{ pt: { xs: 6, md: 10 } }}>
            <Typography id="entdecken-titel" component="h2" sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "2.2rem", md: "3rem" }, lineHeight: 1, textTransform: "uppercase", color: "text.primary", mb: { xs: 2.5, md: 4 } }}>
                Entdecke unsere Feuerwehr
            </Typography>
            <Box
                component="ul"
                sx={{
                    listStyle: "none",
                    m: 0,
                    p: 0,
                    display: "grid",
                    gap: { xs: 1.5, md: 2 },
                    gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
                    gridAutoRows: { xs: "220px", sm: "220px", md: "250px" },
                    // Einsätze, Mannschaft und Fahrzeuge breit; Feuerwehrhaus, Planspiel und Quiz je ein Feld.
                    gridTemplateAreas: {
                        xs: `"eins" "mann" "fahr" "haus" "gesch" "plan" "quiz"`,
                        sm: `"eins eins" "mann mann" "fahr fahr" "gesch gesch" "haus plan" "quiz quiz"`,
                        md: `"eins eins mann mann" "fahr fahr fahr haus" "gesch gesch plan quiz"`,
                    },
                }}
            >
                {tiles.map((t) => (
                    <Box component="li" key={t.area} sx={{ gridArea: t.area, minWidth: 0 }}>
                        <Box
                            component={RouterLink}
                            to={t.to}
                            aria-label={`${t.title}: ${t.text}`}
                            sx={{
                                position: "relative",
                                display: "block",
                                height: "100%",
                                overflow: "hidden",
                                isolation: "isolate",
                                borderRadius: "20px",
                                color: "#fff",
                                textDecoration: "none",
                                backgroundColor: "#1d1716",
                                boxShadow: "0 14px 34px -14px rgba(26,22,20,.45)",
                                transition: "box-shadow .4s ease, transform .4s cubic-bezier(.16,1,.3,1)",
                                "& .tile-visual": { transition: "transform .9s cubic-bezier(.16,1,.3,1)" },
                                // Lichtkante, die beim Hover über die Kachel wandert
                                "&::after": {
                                    content: '""',
                                    position: "absolute",
                                    inset: 0,
                                    zIndex: 2,
                                    background: "linear-gradient(115deg, transparent 35%, rgba(255,255,255,.16) 50%, transparent 65%)",
                                    transform: "translateX(-100%)",
                                    transition: "transform .9s cubic-bezier(.16,1,.3,1)",
                                    pointerEvents: "none",
                                },
                                "& .tile-arrow": { transition: "background-color .3s ease, transform .3s cubic-bezier(.16,1,.3,1)" },
                                "@media (hover: hover)": {
                                    "&:hover": { transform: "translateY(-3px)", boxShadow: "0 24px 48px -16px rgba(26,22,20,.6)" },
                                    "&:hover .tile-visual": { transform: "scale(1.06)" },
                                    "&:hover::after": { transform: "translateX(100%)" },
                                    "&:hover .tile-arrow": { backgroundColor: brand.red, transform: "translateX(3px)" },
                                },
                                "&:focus-visible": { outline: `3px solid ${brand.gold}`, outlineOffset: 3 },
                                "@media (prefers-reduced-motion: reduce)": {
                                    transition: "none",
                                    "& .tile-visual, &::after, & .tile-arrow": { transition: "none" },
                                },
                            }}
                        >
                            <Box className="tile-visual" aria-hidden="true" sx={{ position: "absolute", inset: 0, zIndex: 0 }}>
                                {t.visual}
                            </Box>
                            {/* Abdunkelung für den Titel */}
                            <Box aria-hidden="true" sx={{ position: "absolute", inset: 0, zIndex: 1, background: "linear-gradient(180deg, rgba(20,16,16,0) 35%, rgba(20,16,16,.55) 65%, rgba(20,16,16,.88) 100%)" }} />
                            <Box sx={{ position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 3, p: { xs: 2, md: t.big ? 3.5 : 2.25 }, display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 1.5 }}>
                                <Box sx={{ minWidth: 0 }}>
                                    <Typography component="h3" sx={{ fontFamily: DISPLAY, fontWeight: 700, textTransform: "uppercase", lineHeight: 0.95, fontSize: t.big ? { xs: "2rem", md: "3.2rem" } : { xs: "1.7rem", md: "1.85rem" }, textShadow: "0 2px 14px rgba(0,0,0,.45)" }}>
                                        {t.title}
                                    </Typography>
                                    <Typography sx={{ mt: 0.5, fontSize: { xs: "0.95rem", md: t.big ? "1.08rem" : "0.95rem" }, color: "rgba(255,255,255,.86)" }}>{t.text}</Typography>
                                </Box>
                                <Box className="tile-arrow" aria-hidden="true" sx={{ flexShrink: 0, width: 44, height: 44, borderRadius: "50%", display: "grid", placeItems: "center", backgroundColor: "rgba(255,255,255,.18)", border: "1px solid rgba(255,255,255,.35)" }}>
                                    <ArrowForwardIcon sx={{ fontSize: 22 }} />
                                </Box>
                            </Box>
                        </Box>
                    </Box>
                ))}
            </Box>
        </Container>
    );
};

export default PortalTiles;
