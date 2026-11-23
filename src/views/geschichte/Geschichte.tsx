import React, { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Box, ButtonBase, Container, Typography } from "@mui/material";
import { motion, MotionValue, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { fetchHistory, IHistoryEvent } from "../../common/API/BASER_API";
import { useResource } from "../../hooks/useResource";
import { useRichMotion } from "../../hooks/useRichMotion";
import ParallaxSection from "../../components/header/ParallaxSection";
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
                }}
            >
                {entry.body}
            </Typography>
        )}
    </>
);

/** Foto oder - bei ungeprüften Einträgen - ein erkennbarer Platzhalter. */
const EntryVisual: React.FC<{ entry: IHistoryEvent; sizes: string }> = ({ entry, sizes }) => {
    if (entry.image) {
        return (
            <Box component="figure" sx={{ m: 0, height: "100%", display: "flex", flexDirection: "column" }}>
                <Box sx={{ flex: 1, minHeight: 0, overflow: "hidden", borderRadius: SHAPE, boxShadow: "0 24px 50px rgba(26,22,20,.2)" }}>
                    <ResponsiveImage image={entry.image} sizes={sizes} sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                </Box>
                {entry.imageCaption && (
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
            <Box sx={{ height: "min(56vh, 560px)", overflow: "hidden", borderRadius: SHAPE }}>
                <Box component={motion.div} style={{ x: imageX, scale: 1.12 }} sx={{ height: "100%" }}>
                    <EntryVisual entry={entry} sizes="(min-width: 1500px) 640px, 42vw" />
                </Box>
            </Box>
            <Box sx={{ minWidth: 0 }}>
                <motion.div style={{ x: yearX }}>
                    <Year value={entry.year} sx={{ fontSize: "clamp(5.5rem, 10vw, 10rem)" }} />
                </motion.div>
                <Box sx={{ mt: 3 }}>
                    <EntryText entry={entry} large />
                </Box>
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
                <Box component="nav" aria-label="Zeitachse" sx={{ px: "max(4vw, calc((100vw - 1180px) / 2))", pb: 3.5, pt: 1 }}>
                    <Box sx={{ position: "relative", height: 2, backgroundColor: "#e4dbd6", mx: 1 }}>
                        <Box
                            component={motion.div}
                            style={{ scaleX: scrollYProgress }}
                            sx={{
                                position: "absolute",
                                inset: 0,
                                transformOrigin: "left",
                                background: `linear-gradient(90deg, ${brand.redDark}, ${brand.red})`,
                            }}
                        />
                    </Box>
                    <Box
                        component="ol"
                        sx={{ listStyle: "none", m: 0, p: 0, mt: "-9px", display: "flex", justifyContent: "space-between" }}
                    >
                        {entries.map((entry, index) => {
                            const current = index === active;
                            const passed = index < active;
                            return (
                                <li key={entry.id}>
                                    <ButtonBase
                                        onClick={() => goTo(index)}
                                        aria-current={current ? "step" : undefined}
                                        aria-label={`${entry.year || "Ohne Jahr"}: ${entry.title}`}
                                        sx={{
                                            display: "flex",
                                            flexDirection: "column",
                                            alignItems: "center",
                                            gap: 1,
                                            minWidth: 56,
                                            borderRadius: 2,
                                            "&.Mui-focusVisible": { outline: `3px solid ${brand.gold}`, outlineOffset: 2 },
                                        }}
                                    >
                                        <Box
                                            component="span"
                                            sx={{
                                                width: 16,
                                                height: 16,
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
                                                color: current ? brand.red : "text.secondary",
                                                transition: "color .25s ease",
                                            }}
                                        >
                                            {entry.year || "…"}
                                        </Box>
                                    </ButtonBase>
                                </li>
                            );
                        })}
                    </Box>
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
                        <Box sx={{ aspectRatio: "4 / 3", "& > *": { borderRadius: 0 } }}>
                            {entry.image ? (
                                <ResponsiveImage
                                    image={entry.image}
                                    sizes="(min-width: 600px) 62vw, 86vw"
                                    sx={{ width: "100%", height: "100%", objectFit: "cover" }}
                                />
                            ) : (
                                <ImagePlaceholder label={entry.year || "Historisches Foto"} sx={{ height: "100%", aspectRatio: "auto", borderRadius: 0 }} />
                            )}
                        </Box>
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
const Geschichte: React.FC = () => {
    const { data, error, isLoading, reload } = useResource(fetchHistory);
    const rich = useRichMotion();
    const hasPlaceholders = data?.some((entry) => entry.placeholder);

    return (
        <>
            <ParallaxSection
                image="FFHausSeitlich.jpg"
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
