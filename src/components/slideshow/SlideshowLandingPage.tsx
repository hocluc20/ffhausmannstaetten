import React, { useEffect, useRef, useState } from 'react';
import SliderModule from "react-slick";

// react-slick ist ein CommonJS-Paket: je nach Bundler kommt der Standard-
// Export direkt oder als { default } an.
const Slider = ((SliderModule as unknown as { default?: typeof SliderModule }).default ?? SliderModule) as typeof SliderModule;
import { Box, Button, Typography } from "@mui/material";
import { motion, useReducedMotion } from "motion/react";
import { Link as RouterLink } from "react-router";
import { HEADER_HEIGHT, NAV_CORNER } from "../../config/navigation";

const slides = [
    { file: "FFHausMitAutos", alt: "Das Feuerwehrhaus der FF Hausmannstätten mit ausgerückten Fahrzeugen" },
    { file: "FFHausSeitlich", alt: "Seitenansicht des Feuerwehrhauses der FF Hausmannstätten" },
];

/**
 * Hoehe der Buehne je Breakpoint - auf dem Handy bewusst nicht 100vh.
 * Ab md endet sie genau am Fensterrand (Fensterhoehe minus Kopfleiste),
 * damit die Kennzahlenzeile am unteren Rand beim Laden sichtbar ist.
 */
const HERO_HEIGHT = {
    xs: `calc(78vh + ${NAV_CORNER}px)`,
    sm: `calc(80vh + ${NAV_CORNER}px)`,
    md: `max(560px, calc(100vh - ${HEADER_HEIGHT.md}px + ${NAV_CORNER}px))`,
};

interface SlideshowLandingPageProps {
    /** Inhalt am unteren Rand der Bühne, z. B. die Kennzahlen. */
    footer?: React.ReactNode;
}

const SlideshowLandingPage: React.FC<SlideshowLandingPageProps> = ({ footer }) => {
    const reduced = useReducedMotion();
    const rootRef = useRef<HTMLDivElement | null>(null);
    const [visible, setVisible] = useState(true);

    // Der Zoom läuft nur, solange das Bild sichtbar ist - spart Rechenzeit
    // und Akku, sobald weitergescrollt wurde.
    useEffect(() => {
        const node = rootRef.current;
        if (!node || typeof IntersectionObserver === "undefined") return;
        const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0 });
        observer.observe(node);
        return () => observer.disconnect();
    }, []);

    const settings = {
        dots: true,
        infinite: true,
        speed: reduced ? 0 : 800,
        fade: !reduced,
        slidesToShow: 1,
        slidesToScroll: 1,
        autoplay: !reduced,
        autoplaySpeed: 6000,
        arrows: false,
        pauseOnHover: false,
        // Kein lazyLoad: sonst steht bis zum Laden die leere dunkle Fläche.
    };

    return (
        <Box
            ref={rootRef}
            sx={{
                position: 'relative',
                height: HERO_HEIGHT,
                width: '100%',
                overflow: 'hidden',
                // Reicht unter die abgerundete Ecke der Kopfleiste: zwischen
                // Leiste und Bild gibt es keinen Streifen.
                marginTop: `-${NAV_CORNER}px`,
                backgroundColor: "#2b2422",
                "& .slick-slider, & .slick-list, & .slick-track, & .slick-slide > div": {
                    height: "100%",
                },
                // Punkte rechts über der Kennzahlenzeile statt mittig darin.
                "& .slick-dots": {
                    bottom: { xs: 118, sm: 132, md: 150 },
                    right: { xs: 8, sm: 16, md: 24 },
                    left: "auto",
                    width: "auto",
                    zIndex: 3,
                },
                "& .slick-dots li button:before": {
                    color: "#ffffff",
                    opacity: 0.55,
                    fontSize: 10,
                },
                "& .slick-dots li.slick-active button:before": {
                    color: "#ffd700",
                    opacity: 1,
                },
            }}
        >
            <Box sx={{ position: "absolute", inset: 0 }}>
                <Slider {...settings}>
                    {slides.map((slide, index) => (
                        <Box key={slide.file} sx={{ height: "100%" }}>
                            <picture>
                                <source srcSet={`/images/${slide.file}.webp`} type="image/webp" />
                                <Box
                                    component="img"
                                    src={`/images/${slide.file}.jpg`}
                                    alt={slide.alt}
                                    loading={index === 0 ? "eager" : "lazy"}
                                    fetchPriority={index === 0 ? "high" : "low"}
                                    decoding="async"
                                    sx={{
                                        width: '100%',
                                        height: '100%',
                                        objectFit: 'cover',
                                        display: 'block',
                                        // Startet bei exakt 100 %, zoomt langsam auf 107 % und
                                        // wieder zurück. Nur hineingezoomt - nie unter 100 % -,
                                        // damit nie ein leerer Rand entsteht.
                                        transformOrigin: "50% 55%",
                                        animation: reduced ? "none" : "heroZoom 26s cubic-bezier(.45,0,.55,1) infinite",
                                        animationPlayState: visible ? "running" : "paused",
                                        "@keyframes heroZoom": {
                                            "0%, 100%": { transform: "scale(1)" },
                                            "50%": { transform: "scale(1.07)" },
                                        },
                                    }}
                                />
                            </picture>
                        </Box>
                    ))}
                </Slider>
            </Box>

            {/* Verlauf fuer Lesbarkeit */}
            <Box
                aria-hidden="true"
                sx={{
                    position: "absolute",
                    inset: 0,
                    zIndex: 1,
                    background:
                        "linear-gradient(180deg, rgba(26,22,20,.55) 0%, rgba(26,22,20,.15) 35%, rgba(26,22,20,.78) 100%)",
                }}
            />

            {/* Titel ueber der Buehne */}
            <Box
                sx={{
                    position: "relative",
                    zIndex: 2,
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                    px: 2,
                    "& > *": { maxWidth: "100%" },
                    // Platz für die Kennzahlenzeile am unteren Rand.
                    pb: { xs: 16, md: 20 },
                    mt: `${NAV_CORNER / 2}px`,
                    pt: { xs: 4, md: 6 },
                    pointerEvents: "none",
                }}
            >
                <Typography
                    variant="h1"
                    component={motion.h1}
                    initial={reduced ? { opacity: 1 } : { opacity: 0, y: 22 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.75, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    sx={{
                        color: "#ffffff",
                        textShadow: "0 4px 24px rgba(0,0,0,.55)",
                        overflowWrap: "break-word",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                    }}
                >
                    <Box
                        component="span"
                        sx={{
                            fontSize: { xs: "1.15rem", sm: "1.5rem", md: "1.9rem" },
                            fontWeight: 600,
                            letterSpacing: "0.08em",
                            textTransform: "uppercase",
                            color: "secondary.main",
                            mb: { xs: 0.5, md: 1 },
                        }}
                    >
                        Freiwillige Feuerwehr
                    </Box>
                    <Box
                        component="span"
                        sx={{ fontSize: { xs: "2.6rem", sm: "3.8rem", md: "5.4rem" }, letterSpacing: "-0.005em" }}
                    >
                        Hausmannstätten
                    </Box>
                </Typography>

                <Typography
                    component={motion.p}
                    initial={reduced ? { opacity: 1 } : { opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, delay: 0.4 }}
                    sx={{
                        color: "rgba(255,255,255,.92)",
                        mt: 1.5,
                        width: "100%",
                        maxWidth: "44ch",
                        fontSize: { xs: "1rem", md: "1.15rem" },
                        textShadow: "0 2px 12px rgba(0,0,0,.6)",
                    }}
                >
                    Ehrenamtlich im Einsatz für unsere Marktgemeinde und die Sicherheit der Bevölkerung.
                </Typography>

                <Box
                    component={motion.div}
                    initial={reduced ? { opacity: 1 } : { opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, delay: 0.55 }}
                    sx={{
                        mt: 3.5,
                        display: "flex",
                        gap: 1.5,
                        flexWrap: "wrap",
                        justifyContent: "center",
                        pointerEvents: "auto",
                    }}
                >
                    <Button
                        variant="contained"
                        color="primary"
                        size="large"
                        component={RouterLink}
                        to="/einsaetzeUndTaetigkeiten"
                    >
                        Unsere Einsätze
                    </Button>
                    <Button
                        variant="outlined"
                        size="large"
                        component={RouterLink}
                        to="/mannschaft"
                        sx={{
                            color: "#ffffff",
                            borderColor: "rgba(255,255,255,.7)",
                            "&:hover": { borderColor: "#ffd700", backgroundColor: "rgba(255,215,0,.12)" },
                        }}
                    >
                        Die Mannschaft
                    </Button>
                </Box>
            </Box>

            {footer && (
                <Box
                    sx={{
                        position: "absolute",
                        left: 0,
                        right: 0,
                        bottom: 0,
                        zIndex: 2,
                        pb: { xs: 2.5, md: 4 },
                    }}
                >
                    {footer}
                </Box>
            )}
        </Box>
    );
};

export default SlideshowLandingPage;
