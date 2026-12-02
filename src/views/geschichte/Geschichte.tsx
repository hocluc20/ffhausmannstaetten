import React, { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Box, ButtonBase, Container, Typography } from "@mui/material";
import { motion, MotionValue, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { fetchHistory, IHistoryEvent } from "../../common/API/BASER_API";
import { useResource } from "../../hooks/useResource";
import { useRichMotion } from "../../hooks/useRichMotion";
import ParallaxSection from "../../components/header/ParallaxSection";
import HistoryGallery from "../../components/history/HistoryGallery";
import { galleryImages } from "../../components/history/galleryImages";
import ResponsiveImage from "../../components/media/ResponsiveImage";
import ImagePlaceholder from "../../components/media/ImagePlaceholder";
import PlaceholderBadge from "../../components/media/PlaceholderBadge";
import { CardSkeletons, EmptyState, LoadError } from "../../components/feedback/DataState";
import { HEADER_HEIGHT } from "../../config/navigation";
import { brand } from "../../theme";

const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif';
const SHAPE = "22px 22px 22px 6px";
/** Scrollstrecke je Ereignis in vh (Desktop). */
const SEGMENT_VH = 85;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/* ------------------------------------------------------- gemeinsame Teile */

const Year: React.FC<{ value: string; sx?: object }> = ({ value, sx }) => (
    <Typography
        component="p"
        aria-label={value ? `Jahr: ${value}` : "Jahr noch offen"}
        sx={{
            fontFamily: DISPLAY,
            fontWeight: 700,
            lineHeight: 0.82,
            letterSpacing: "-0.03em",
            fontVariantNumeric: "tabular-nums",
            color: value ? brand.red : "rgba(26,22,20,.2)",
            ...sx,
        }}
    >
        {value || "????"}
    </Typography>
);

/** Niedrige Fenster (z. B. Laptop mit 768 px Höhe): Desktop-Zeitleiste kompakter setzen. */
const SHORT_SCREEN = "@media (max-height: 820px)";

const EntryText: React.FC<{ entry: IHistoryEvent; large?: boolean }> = ({ entry, large }) => (
    <>
        {entry.placeholder && (
            <Box sx={{ mb: 1.5 }}>
                <PlaceholderBadge />
            </Box>
        )}
        <Typography
            component="h2"
            sx={{
                fontFamily: DISPLAY,
                fontWeight: 700,
                fontSize: large ? "clamp(2rem, 2.8vw, 2.9rem)" : "1.75rem",
                lineHeight: 1.05,
                textWrap: "balance",
                // Niedrige Bildschirme (Laptops): kompakter, damit langer Text
                // nicht in die Zeitachse läuft.
                ...(large ? { [SHORT_SCREEN]: { fontSize: "clamp(1.6rem, 4vh, 2.2rem)" } } : {}),
            }}
        >
            {entry.title}
        </Typography>
        {entry.body && (
            <Typography
                sx={{
                    mt: 1.75,
                    color: entry.placeholder ? "text.secondary" : "text.primary",
                    fontStyle: entry.placeholder ? "italic" : "normal",
                    lineHeight: 1.7,
                    fontSize: large ? "1.08rem" : "1rem",
                    maxWidth: "48ch",
                    whiteSpace: "pre-line",
                    ...(large ? { [SHORT_SCREEN]: { mt: 1.25, fontSize: "clamp(0.88rem, 1.95vh, 1rem)", lineHeight: 1.55, maxWidth: "52ch" } } : {}),
                }}
            >
                {entry.body}
            </Typography>
        )}
    </>
);

/**
 * Hochformate (Urkunden, Tafeln, Porträts) vollständig zeigen statt sie
 * auf das Querformat der Karte zu beschneiden.
 */
const imageFit = (image: IHistoryEvent["image"]) =>
    image?.width && image?.height && image.height > image.width
        ? { objectFit: "contain" as const, backgroundColor: brand.ink }
        : { objectFit: "cover" as const };

/**
 * Seitenverhältnis für Einträge mit „Bild vollständig zeigen“ (im Admin
 * einstellbar): der Rahmen übernimmt das Format des Fotos, nichts wird
 * abgeschnitten.
 */
const fullRatio = (entry: IHistoryEvent) =>
    entry.imageFull && entry.image?.width && entry.image?.height ? entry.image.width / entry.image.height : null;

/** Foto oder - bei ungeprüften Einträgen - ein erkennbarer Platzhalter. */
const EntryVisual: React.FC<{ entry: IHistoryEvent; sizes: string; caption?: boolean }> = ({ entry, sizes, caption = true }) => {
    if (entry.image) {
        return (
            <Box component="figure" sx={{ m: 0, height: "100%", display: "flex", flexDirection: "column" }}>
                <Box sx={{ flex: 1, minHeight: 0, overflow: "hidden", borderRadius: SHAPE, boxShadow: "0 24px 50px rgba(26,22,20,.2)" }}>
                    <ResponsiveImage image={entry.image} sizes={sizes} sx={{ width: "100%", height: "100%", ...imageFit(entry.image) }} />
                </Box>
                {caption && entry.imageCaption && (
                    <Typography component="figcaption" variant="body2" sx={{ mt: 1, color: "text.secondary" }}>
                        {entry.imageCaption}
                    </Typography>
                )}
            </Box>
        );
    }
    return <ImagePlaceholder label={entry.year || "Historisches Foto"} sx={{ borderRadius: SHAPE, height: "100%", aspectRatio: "auto" }} />;
};

/* -------------------------------------------------------------- Desktop */

/** Ein Ereignis auf der Spur; tritt hervor, je näher es der Mitte ist. */
const Panel: React.FC<{ entry: IHistoryEvent; index: number; track: MotionValue<number> }> = ({ entry, index, track }) => {
    const distance = useTransform(track, (t) => Math.abs(t - index));
    const opacity = useTransform(distance, [0, 0.8], [1, 0.35]);
    const scale = useTransform(distance, [0, 1], [1, 0.92]);
    // Bild und Jahreszahl wandern leicht gegeneinander (Parallax).
    const imageX = useTransform(track, (t) => `${clamp((index - t) * 6, -8, 8)}%`);
    const yearX = useTransform(track, (t) => clamp((index - t) * -60, -90, 90));
    const ratio = fullRatio(entry);

    return (
        <Box
            component={motion.article}
            style={{ opacity, scale }}
            aria-label={`${entry.year || "Ohne Jahr"}: ${entry.title}`}
            sx={{
                flex: "0 0 auto",
                width: "min(76vw, 1180px)",
                height: "100%",
                display: "grid",
                gridTemplateColumns: "minmax(0, 1.15fr) minmax(0, 1fr)",
                gap: 6,
                alignItems: "center",
            }}
        >
            <Box sx={{ minWidth: 0 }}>
                {ratio && entry.image ? (
                    // Vollständiges Foto: Rahmen im Format des Fotos, ohne Zoom und
                    // ohne Verschieben (beides würde Ränder abschneiden).
                    <Box
                        sx={{
                            width: `min(100%, calc(min(56vh, 560px) * ${ratio}))`,
                            aspectRatio: String(ratio),
                            overflow: "hidden",
                            borderRadius: SHAPE,
                            boxShadow: "0 24px 50px rgba(26,22,20,.2)",
                        }}
                    >
                        <ResponsiveImage
                            image={entry.image}
                            sizes="(min-width: 1500px) 640px, 42vw"
                            sx={{ width: "100%", height: "100%", objectFit: "contain" }}
                        />
                    </Box>
                ) : (
                    <Box sx={{ height: "min(56vh, 560px)", overflow: "hidden", borderRadius: SHAPE }}>
                        <Box component={motion.div} style={{ x: imageX, scale: 1.12 }} sx={{ height: "100%" }}>
                            <EntryVisual entry={entry} sizes="(min-width: 1500px) 640px, 42vw" caption={false} />
                        </Box>
                    </Box>
                )}
                {/* Bildunterschrift außerhalb des bewegten Rahmens, damit sie nie beschnitten wird. */}
                {entry.image && entry.imageCaption && (
                    <Typography variant="body2" sx={{ mt: 1.5, color: "text.secondary", lineHeight: 1.5 }}>
                        {entry.imageCaption}
                    </Typography>
                )}
            </Box>
            <Box sx={{ minWidth: 0 }}>
                <motion.div style={{ x: yearX }}>
                    <Year value={entry.year} sx={{ fontSize: "clamp(5.5rem, 10vw, 10rem)", [SHORT_SCREEN]: { fontSize: "clamp(3.6rem, 11vh, 6.5rem)" } }} />
                </motion.div>
                <Box sx={{ mt: 3, [SHORT_SCREEN]: { mt: 1.5 } }}>
                    <EntryText entry={entry} large />
                </Box>
            </Box>
        </Box>
    );
};

/* Geometrie der Zeitachse: Linie und Punkte teilen sich eine feste Mittellinie. */
const AXIS_HEIGHT = 72;
const AXIS_LINE = AXIS_HEIGHT / 2;
const DOT = 16;
/** Mindestabstand zwischen zwei Punkten, ab dem alle Jahreszahlen unter die Linie passen. */
const MIN_STEP_SINGLE_ROW = 52;

/**
 * Zeitachse unter der Bühne.
 *
 * Jeder Punkt sitzt rechnerisch exakt auf der Linie: Position index/(n-1)
 * der Linienlänge, vertikal auf derselben Mittellinie. Die rote
 * Fortschrittslinie wächst mit demselben Wert, mit dem die Spur wandert -
 * sie erreicht einen Punkt genau dann, wenn sein Ereignis in der Mitte steht.
 * Bei wenig Platz stehen die Jahreszahlen abwechselnd über und unter der
 * Linie, jeweils direkt an ihrem Punkt.
 */
const TimelineAxis: React.FC<{
    entries: IHistoryEvent[];
    active: number;
    progress: MotionValue<number>;
    onSelect: (index: number) => void;
}> = ({ entries, active, progress, onSelect }) => {
    const lineRef = useRef<HTMLDivElement | null>(null);
    const [width, setWidth] = useState(0);
    const count = entries.length;

    useLayoutEffect(() => {
        const node = lineRef.current;
        if (!node) return;
        const measure = () => setWidth(node.offsetWidth);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(node);
        return () => observer.disconnect();
    }, []);

    const step = count > 1 ? width / (count - 1) : width;
    const staggered = count > 1 && width > 0 && step < MIN_STEP_SINGLE_ROW;

    return (
        // Seitlicher Rand: Platz für die halbe Beschriftung am ersten und letzten Punkt.
        <Box sx={{ position: "relative", height: AXIS_HEIGHT, mx: "28px" }}>
            <Box
                ref={lineRef}
                aria-hidden="true"
                sx={{ position: "absolute", left: 0, right: 0, top: AXIS_LINE - 1, height: 2, backgroundColor: "#e4dbd6" }}
            >
                <Box
                    component={motion.div}
                    style={{ scaleX: progress }}
                    sx={{
                        position: "absolute",
                        inset: 0,
                        transformOrigin: "left",
                        background: `linear-gradient(90deg, ${brand.redDark}, ${brand.red})`,
                    }}
                />
            </Box>
            <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0 }}>
                {entries.map((entry, index) => {
                    const current = index === active;
                    const passed = index < active;
                    const above = staggered && index % 2 === 1;
                    const left = count > 1 ? `${(index / (count - 1)) * 100}%` : "50%";
                    return (
                        <Box component="li" key={entry.id} sx={{ position: "absolute", left, top: 0, bottom: 0, width: 0 }}>
                            <ButtonBase
                                onClick={() => onSelect(index)}
                                aria-current={current ? "step" : undefined}
                                aria-label={`${entry.year || "Ohne Jahr"}: ${entry.title}`}
                                sx={{
                                    position: "absolute",
                                    left: 0,
                                    transform: "translateX(-50%)",
                                    // Der Punkt liegt immer auf der Mittellinie; die Beschriftung
                                    // hängt darunter bzw. (versetzt) darüber.
                                    ...(above
                                        ? { bottom: AXIS_LINE - DOT / 2, flexDirection: "column-reverse" }
                                        : { top: AXIS_LINE - DOT / 2, flexDirection: "column" }),
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 0.5,
                                    minWidth: 40,
                                    borderRadius: 2,
                                    "&.Mui-focusVisible": { outline: `3px solid ${brand.gold}`, outlineOffset: 2 },
                                }}
                            >
                                <Box
                                    component="span"
                                    sx={{
                                        flexShrink: 0,
                                        width: DOT,
                                        height: DOT,
                                        boxSizing: "border-box",
                                        borderRadius: "50%",
                                        border: `3px solid ${brand.ground}`,
                                        backgroundColor: current ? brand.gold : passed ? brand.red : "#d9cfca",
                                        boxShadow: current ? `0 0 0 3px ${brand.red}` : "none",
                                        transform: current ? "scale(1.25)" : "none",
                                        transition: "background-color .25s ease, transform .3s cubic-bezier(.16,1,.3,1)",
                                    }}
                                />
                                <Box
                                    component="span"
                                    sx={{
                                        fontFamily: DISPLAY,
                                        fontWeight: 700,
                                        fontSize: current ? "1.15rem" : "1rem",
                                        lineHeight: 1.2,
                                        whiteSpace: "nowrap",
                                        color: current ? brand.red : "text.secondary",
                                        transition: "color .25s ease",
                                    }}
                                >
                                    {entry.year || "…"}
                                </Box>
                            </ButtonBase>
                        </Box>
                    );
                })}
            </Box>
        </Box>
    );
};

/**
 * Horizontale Zeitreise: die Bühne steht (sticky), vertikales Scrollen
 * schiebt die Spur mit den Ereignissen nach links. Unten eine feste
 * Zeitachse mit allen Jahren; Klick auf ein Jahr springt dorthin.
 */
const HorizontalTimeline: React.FC<{ entries: IHistoryEvent[] }> = ({ entries }) => {
    const sectionRef = useRef<HTMLElement | null>(null);
    const trackRef = useRef<HTMLDivElement | null>(null);
    const [distance, setDistance] = useState(0);
    const [active, setActive] = useState(0);
    const count = entries.length;

    // Wie weit die Spur insgesamt wandern muss.
    useLayoutEffect(() => {
        const track = trackRef.current;
        if (!track) return;
        const measure = () => {
            const first = track.firstElementChild as HTMLElement | null;
            const last = track.lastElementChild as HTMLElement | null;
            if (!first || !last) return;
            setDistance(last.offsetLeft - first.offsetLeft);
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(track);
        return () => observer.disconnect();
    }, [count]);

    const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end end"] });
    const track = useTransform(scrollYProgress, (p) => p * (count - 1));
    const x = useTransform(scrollYProgress, (p) => -p * distance);

    useMotionValueEvent(track, "change", (t) => {
        const next = clamp(Math.round(t), 0, count - 1);
        setActive((previous) => (previous === next ? previous : next));
    });

    const goTo = useCallback(
        (index: number) => {
            const section = sectionRef.current;
            if (!section) return;
            const top = section.getBoundingClientRect().top + window.scrollY;
            const range = section.offsetHeight - window.innerHeight;
            window.scrollTo({ top: top + (range * index) / Math.max(count - 1, 1), behavior: "smooth" });
        },
        [count]
    );

    return (
        <Box
            ref={sectionRef}
            component="section"
            aria-label="Chronik"
            sx={{ position: "relative", height: `calc(${(count - 1) * SEGMENT_VH}vh + 100vh)` }}
        >
            <Box
                sx={{
                    position: "sticky",
                    top: HEADER_HEIGHT.md,
                    height: `calc(100vh - ${HEADER_HEIGHT.md}px)`,
                    overflow: "hidden",
                    display: "grid",
                    gridTemplateRows: "1fr auto",
                    // Spalte auf Fensterbreite begrenzen - sonst wächst sie auf
                    // die Breite der Spur und die Zeitachse läuft aus dem Bild.
                    gridTemplateColumns: "minmax(0, 1fr)",
                }}
            >
                {/* Spur: startet so, dass das erste Ereignis mittig steht. */}
                <Box
                    ref={trackRef}
                    component={motion.div}
                    style={{ x }}
                    sx={{
                        display: "flex",
                        gap: "8vw",
                        alignItems: "center",
                        pl: "max(12vw, calc((100vw - 1180px) / 2))",
                        pr: "12vw",
                        minHeight: 0,
                        willChange: "transform",
                    }}
                >
                    {entries.map((entry, index) => (
                        <Panel key={entry.id} entry={entry} index={index} track={track} />
                    ))}
                </Box>

                {/* Zeitachse */}
                <Box component="nav" aria-label="Zeitachse" sx={{ px: "max(4vw, calc((100vw - 1180px) / 2))", pb: 1.5, pt: 1 }}>
                    <TimelineAxis entries={entries} active={active} progress={scrollYProgress} onSelect={goTo} />
                </Box>
            </Box>
        </Box>
    );
};

/* -------------------------------------------------- Smartphone / Tablet */

/**
 * Wischbare Karten: natives horizontales Scrollen mit Einrasten. Die Seite
 * scrollt vertikal ganz normal weiter; es gibt keine scrollgekoppelte
 * Animation.
 */
const SwipeTimeline: React.FC<{ entries: IHistoryEvent[] }> = ({ entries }) => {
    const [active, setActive] = useState(0);
    const listRef = useRef<HTMLOListElement | null>(null);

    const onScroll = () => {
        const list = listRef.current;
        if (!list) return;
        const card = list.firstElementChild as HTMLElement | null;
        if (!card) return;
        const next = clamp(Math.round(list.scrollLeft / (card.offsetWidth + 16)), 0, entries.length - 1);
        setActive((previous) => (previous === next ? previous : next));
    };

    const scrollToCard = (index: number) => {
        const card = listRef.current?.children[index] as HTMLElement | undefined;
        card?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
    };

    return (
        <Box component="section" aria-label="Chronik">
            {/* Jahresleiste als Orientierung und Sprungziel */}
            <Box
                component="ol"
                aria-label="Jahre"
                sx={{
                    listStyle: "none",
                    m: 0,
                    p: 0,
                    px: 2,
                    display: "flex",
                    gap: 1,
                    overflowX: "auto",
                    scrollbarWidth: "none",
                    "&::-webkit-scrollbar": { display: "none" },
                }}
            >
                {entries.map((entry, index) => (
                    <li key={entry.id}>
                        <ButtonBase
                            onClick={() => scrollToCard(index)}
                            aria-current={index === active ? "step" : undefined}
                            sx={{
                                minHeight: 40,
                                px: 1.75,
                                borderRadius: 999,
                                fontFamily: DISPLAY,
                                fontWeight: 700,
                                fontSize: "1.05rem",
                                whiteSpace: "nowrap",
                                color: index === active ? "#ffffff" : "text.primary",
                                backgroundColor: index === active ? brand.red : "#ffffff",
                                border: "1px solid",
                                borderColor: index === active ? brand.red : "divider",
                                transition: "background-color .2s ease, color .2s ease",
                            }}
                        >
                            {entry.year || "…"}
                        </ButtonBase>
                    </li>
                ))}
            </Box>

            <Box
                component="ol"
                ref={listRef}
                onScroll={onScroll}
                sx={{
                    listStyle: "none",
                    m: 0,
                    mt: 2.5,
                    p: 0,
                    px: 2,
                    display: "grid",
                    gridAutoFlow: "column",
                    gridAutoColumns: { xs: "86%", sm: "62%" },
                    gap: 2,
                    overflowX: "auto",
                    scrollSnapType: "x mandatory",
                    scrollPaddingInline: "16px",
                    overscrollBehaviorX: "contain",
                    scrollbarWidth: "none",
                    "&::-webkit-scrollbar": { display: "none" },
                    pb: 1,
                }}
            >
                {entries.map((entry) => (
                    <Box
                        component="li"
                        key={entry.id}
                        sx={{
                            scrollSnapAlign: "start",
                            backgroundColor: "#ffffff",
                            borderRadius: SHAPE,
                            border: "1px solid",
                            borderColor: "divider",
                            overflow: "hidden",
                            display: "flex",
                            flexDirection: "column",
                        }}
                    >
                        <Box sx={{ aspectRatio: fullRatio(entry) ? String(fullRatio(entry)) : "4 / 3", "& > *": { borderRadius: 0 } }}>
                            {entry.image ? (
                                <ResponsiveImage
                                    image={entry.image}
                                    sizes="(min-width: 600px) 62vw, 86vw"
                                    sx={{ width: "100%", height: "100%", ...(fullRatio(entry) ? { objectFit: "contain" as const } : imageFit(entry.image)) }}
                                />
                            ) : (
                                <ImagePlaceholder label={entry.year || "Historisches Foto"} sx={{ height: "100%", aspectRatio: "auto", borderRadius: 0 }} />
                            )}
                        </Box>
                        {entry.image && entry.imageCaption && (
                            <Typography variant="body2" sx={{ px: 2.5, pt: 1.25, color: "text.secondary", lineHeight: 1.45, fontSize: "0.8rem" }}>
                                {entry.imageCaption}
                            </Typography>
                        )}
                        <Box sx={{ p: 2.5, pt: 2 }}>
                            <Year value={entry.year} sx={{ fontSize: "3.6rem" }} />
                            <Box sx={{ mt: 1.5 }}>
                                <EntryText entry={entry} />
                            </Box>
                        </Box>
                    </Box>
                ))}
            </Box>

            <Typography variant="body2" sx={{ mt: 1.5, textAlign: "center", color: "text.secondary" }} aria-live="polite">
                {active + 1} / {entries.length} · zum Weiterblättern wischen
            </Typography>
        </Box>
    );
};

/**
 * Geschichte der Feuerwehr als horizontale Zeitreise.
 *
 * Inhalte kommen vollständig aus dem Adminbereich (Geschichte); die
 * Darstellung ist davon unabhängig. Ungeprüfte Einträge sind dort als
 * Platzhalter markiert und werden hier sichtbar gekennzeichnet.
 */
/* ----------------------------------------------------------- Die Chronik */

const CHRONICLE_TEAM = [
    { role: "Texte und Recherche", name: "Fabian Pußwald" },
    { role: "Design", name: "Hanna Hochfellner" },
    { role: "Lektorat", name: "Sophia Lehner" },
];
const CHRONICLE_HELPERS = [
    "Robert Zaunschirm",
    "Ewald Groß",
    "Franz Molidor",
    "Robert Molidor",
    "Peter Lukas",
    "Johann Mesicek",
    "Georg Reiter jun.",
];
const CHRONICLE_THANKS = [
    "Marktgemeinde Hausmannstätten",
    "Steiermärkisches Landesarchiv",
    "Richard Prunner (LFV Burgenland)",
    "Max Aufischer",
];

/** Kleine Zwischenüberschrift der Mitwirkenden. */
const CreditLabel: React.FC<{ children: React.ReactNode; as?: "h3" | "span" }> = ({ children, as = "h3" }) => (
    <Typography
        component={as}
        sx={{
            display: "block",
            fontFamily: DISPLAY,
            fontWeight: 600,
            fontSize: "0.85rem",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "text.secondary",
            mb: 0.75,
        }}
    >
        {children}
    </Typography>
);

/** Namen als fließende Zeile, getrennt durch Mittelpunkte; bricht auf dem Handy sauber um. */
const NameLine: React.FC<{ names: string[] }> = ({ names }) => (
    <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexWrap: "wrap", columnGap: 1.25, rowGap: 0.25 }}>
        {names.map((name, index) => (
            <Box component="li" key={name} sx={{ display: "inline-flex", gap: 1.25, lineHeight: 1.6 }}>
                {name}
                {index < names.length - 1 && (
                    <Box component="span" aria-hidden="true" sx={{ color: brand.red, opacity: 0.6 }}>
                        ·
                    </Box>
                )}
            </Box>
        ))}
    </Box>
);

/**
 * Würdigung der Feuerwehrchronik, aus der die Zeitleiste stammt. Steht
 * über der Zeitleiste; die Zeitleiste selbst bleibt unverändert.
 */
const ChronicleIntro: React.FC = () => (
    <Container component="section" aria-labelledby="chronik-titel" maxWidth="md" sx={{ pt: { xs: 2, md: 3 }, pb: { xs: 4, md: 7 } }}>
        <Box
            sx={{
                display: "grid",
                gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 0.38fr) minmax(0, 1fr)" },
                columnGap: { md: 6 },
                rowGap: 2.5,
                borderTop: `1px solid ${brand.line}`,
                borderBottom: `1px solid ${brand.line}`,
                py: { xs: 4, md: 6 },
            }}
        >
            {/* Jubiläum, dezent: große Zahl, kleines Erscheinungsjahr. */}
            <Box sx={{ display: "flex", flexDirection: { xs: "row", md: "column" }, alignItems: { xs: "baseline", md: "flex-start" }, gap: { xs: 1.5, md: 0.5 } }}>
                <Typography
                    aria-hidden="true"
                    sx={{
                        fontFamily: DISPLAY,
                        fontWeight: 700,
                        lineHeight: 0.85,
                        letterSpacing: "-0.03em",
                        fontSize: { xs: "3.6rem", md: "6.5rem" },
                        color: brand.red,
                    }}
                >
                    150
                </Typography>
                <Typography
                    aria-hidden="true"
                    sx={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: { xs: "1rem", md: "1.1rem" }, letterSpacing: "0.08em", textTransform: "uppercase", color: "text.secondary", lineHeight: 1.25 }}
                >
                    Jahre Feuerwehr
                    <Box component="span" sx={{ display: "block", color: brand.goldDeep }}>
                        Chronik 2026
                    </Box>
                </Typography>
            </Box>

            <Box sx={{ minWidth: 0 }}>
                <Typography
                    id="chronik-titel"
                    component="h2"
                    sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "1.9rem", md: "2.4rem" }, lineHeight: 1.05 }}
                >
                    Unsere Chronik
                </Typography>
                <Typography sx={{ mt: 1.5, lineHeight: 1.7, fontSize: { xs: "1rem", md: "1.08rem" } }}>
                    Unsere Feuerwehrchronik erschien im Jahr{" "}
                    <Box component="strong" sx={{ fontWeight: 600, color: brand.redDarker }}>
                        2026 anlässlich des 150-jährigen Jubiläums
                    </Box>{" "}
                    unserer Feuerwehr. Sie dokumentiert die Geschichte, die Entwicklung und die besonderen Meilensteine unserer
                    Feuerwehr und bewahrt damit ein wichtiges Stück unserer gemeinsamen Vergangenheit.
                </Typography>

                <Box
                    component="dl"
                    sx={{
                        m: 0,
                        mt: 3.5,
                        display: "grid",
                        gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))" },
                        columnGap: 2,
                        rowGap: { xs: 2, sm: 2 },
                    }}
                >
                    {CHRONICLE_TEAM.map((person) => (
                        <Box key={person.role} sx={{ minWidth: 0 }}>
                            <Box component="dt">
                                <CreditLabel as="span">{person.role}</CreditLabel>
                            </Box>
                            <Box component="dd" sx={{ m: 0, fontWeight: 600, fontSize: "1.05rem" }}>
                                {person.name}
                            </Box>
                        </Box>
                    ))}
                </Box>

                <Box sx={{ mt: 3.5 }}>
                    <CreditLabel>Unterstützt durch das Kommando sowie</CreditLabel>
                    <NameLine names={CHRONICLE_HELPERS} />
                </Box>
                <Box sx={{ mt: 2.5 }}>
                    <CreditLabel>Unser Dank gilt außerdem</CreditLabel>
                    <NameLine names={CHRONICLE_THANKS} />
                </Box>
            </Box>
        </Box>
    </Container>
);

const Geschichte: React.FC = () => {
    const { data, error, isLoading, reload } = useResource(fetchHistory);
    const rich = useRichMotion();
    const hasPlaceholders = data?.some((entry) => entry.placeholder);

    return (
        <>
            {/* Hintergrund: Galerie echter Fotos aus der Chronik; bis die Daten
                geladen sind (oder ohne genug Bilder) das Foto des Rüsthauses. */}
            <ParallaxSection
                image="FFHausSeitlich.jpg"
                backdrop={data && galleryImages(data).length >= 6 ? <HistoryGallery events={data} /> : undefined}
                headerText="Unsere Geschichte"
                headerSize="h1"
                heightInRem={24}
                polygon="polygon(0 0, 100% 0, 100% 90%, 0 100%)"
            />

            <Container maxWidth="md" sx={{ pt: { xs: 5, md: 8 }, pb: { xs: 3, md: 2 } }}>
                <Typography sx={{ textAlign: "center", color: "text.secondary", fontSize: { xs: "1.02rem", md: "1.12rem" } }}>
                    Von der Gründung bis heute: die Entwicklung der Freiwilligen Feuerwehr Hausmannstätten.
                    {hasPlaceholders && " Einträge mit der Markierung „Platzhalter“ werden laufend durch geprüfte Angaben ersetzt."}
                    {rich && data && data.length > 1 && " Scrollen Sie, um durch die Jahre zu reisen."}
                </Typography>
            </Container>

            <ChronicleIntro />

            {isLoading && (
                <Container maxWidth="lg">
                    <CardSkeletons count={2} />
                </Container>
            )}
            {error && <LoadError message={error} onRetry={reload} />}
            {data && data.length === 0 && <EmptyState message="Die Chronik wird gerade erstellt." />}
            {data && data.length > 0 && (rich ? <HorizontalTimeline entries={data} /> : <Box sx={{ pb: 4 }}><SwipeTimeline entries={data} /></Box>)}
        </>
    );
};

export default Geschichte;
