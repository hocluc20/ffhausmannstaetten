import React, { useCallback, useEffect, useRef, useState } from "react";
import { Box, ButtonBase, Container, Typography } from "@mui/material";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { Link as RouterLink } from "react-router";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import { IVehicleDetail } from "../../common/models/IVehicleDetail";
import VehicleImage from "../fahrzeuge/VehicleImage";
import { DISPLAY, EASE_OUT, focusRing, house } from "./houseTheme";

/* ---------------------------------------------------------------------------
 * Fahrzeughalle auf Basis des echten Fotos (public/images/sam_3937.jpg, auch
 * Hintergrund bei „Unsere Mannschaft“): die Halle der FF Hausmannstätten mit
 * offenen Toren, die Fahrzeuge stehen auf ihren echten Stellplätzen.
 *
 * Zuordnung Stellplatz → Fahrzeug, am Foto erkennbar:
 *   1 links  sechsrädriger Pinzgauer mit Dachträger  → MZFA
 *   2        MAN, Schild „HAUSMANNSTÄTTEN“           → TLFA
 *   3        „IVECO“ am Kühlergrill                  → KRFS-T
 *   4 rechts Mercedes-Stern (Sprinter)               → MTF
 * Der TSA (Anhänger) ist im Foto nicht zu sehen und wird hier nicht gezeigt.
 *
 * Alle Angaben in Prozent des Originalfotos (1920 × 1280).
 * ------------------------------------------------------------------------- */

type Rect = { x0: number; y0: number; x1: number; y1: number };

/** Fahrzeug im Foto (Klickfläche) und dazugehörige Toröffnung (Hervorhebung). */
const IN_PHOTO: Record<string, { vehicle: Rect; bay: Rect }> = {
    mzfa: { vehicle: { x0: 10.4, y0: 41.6, x1: 18.7, y1: 56.8 }, bay: { x0: 3.2, y0: 30.6, x1: 18.4, y1: 57.5 } },
    tlfa: { vehicle: { x0: 30.1, y0: 34.1, x1: 40.6, y1: 56.8 }, bay: { x0: 22.7, y0: 27.3, x1: 40.4, y1: 57.5 } },
    "krfs-t": { vehicle: { x0: 50.4, y0: 39.4, x1: 61.4, y1: 56.8 }, bay: { x0: 44.6, y0: 26.3, x1: 65.0, y1: 57.5 } },
    mtf: { vehicle: { x0: 71.6, y0: 39.9, x1: 84.4, y1: 56.8 }, bay: { x0: 69.4, y0: 24.9, x1: 91.8, y1: 57.5 } },
};
/** Nicht in der Halle gezeigt (Wunsch der Feuerwehr): der TSA-Anhänger. */
const EXCLUDED = new Set(["tsa"]);

/** Sichtbarer Ausschnitt: oben das ganze Gebäude, unten weniger Asphalt. */
const CROP_BOTTOM = 80; // % der Fotohöhe
const PHOTO_ASPECT = 1920 / 1280;

const box = (r: Rect) => ({ left: `${r.x0}%`, top: `${r.y0}%`, width: `${r.x1 - r.x0}%`, height: `${r.y1 - r.y0}%` });

interface VirtualGarageProps {
    vehicles: IVehicleDetail[];
}

const VirtualGarage: React.FC<VirtualGarageProps> = ({ vehicles: fleet }) => {
    const vehicles = fleet.filter((v) => !EXCLUDED.has(v.slug));
    const reduced = useReducedMotion();
    const hallRef = useRef<HTMLDivElement | null>(null);
    const detailRef = useRef<HTMLDivElement | null>(null);
    const inView = useInView(hallRef, { once: true, amount: 0.3 });
    const shown = inView || !!reduced;
    const [selected, setSelected] = useState<string | null>(null);
    const [showOpen, setShowOpen] = useState(false);
    const current = vehicles.find((v) => v.slug === selected);

    const choose = (slug: string) => {
        setSelected(slug);
        setShowOpen(false);
        window.setTimeout(() => detailRef.current?.scrollIntoView({ block: "nearest", behavior: reduced ? "instant" : "smooth" }), 80);
    };
    const close = useCallback(() => {
        setSelected(null);
        hallRef.current?.scrollIntoView({ block: "center", behavior: reduced ? "instant" : "smooth" });
    }, [reduced]);
    const toggle = (slug: string) => (selected === slug ? close() : choose(slug));

    // Esc: zurück zur Gesamtansicht
    useEffect(() => {
        if (selected === null) return;
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [selected, close]);

    if (vehicles.length === 0) return null;
    const hasOpen = !!current && current.photos.length > 1;
    const photo = current && ((showOpen && current.photos[1]) || current.photos[0]);
    const placed = vehicles.filter((v) => IN_PHOTO[v.slug]);
    const focus = selected ? IN_PHOTO[selected]?.bay : undefined;

    /** Beschriftung über einem Fahrzeug, zugleich Hinweis „hier klicken“. */
    const tag = (v: IVehicleDetail, r: Rect, i: number) => {
        const active = selected === v.slug;
        return (
            <Box
                aria-hidden="true"
                sx={{
                    position: "absolute",
                    zIndex: 3,
                    left: `${(r.x0 + r.x1) / 2}%`,
                    top: `${r.y0}%`,
                    transform: "translate(-50%, calc(-100% - 0.6cqw))",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5cqw",
                    px: "0.8cqw",
                    py: "0.3cqw",
                    borderRadius: 999,
                    fontFamily: DISPLAY,
                    fontWeight: 700,
                    fontSize: "clamp(10px, 1.35cqw, 17px)",
                    letterSpacing: "0.05em",
                    whiteSpace: "nowrap",
                    color: "#fff",
                    backgroundColor: active ? house.red : "rgba(20,16,16,.78)",
                    boxShadow: "0 4px 12px rgba(0,0,0,.35)",
                    pointerEvents: "none",
                    opacity: shown ? (selected && !active ? 0.35 : 1) : 0,
                    transition: `opacity .5s ease ${shown && !selected && !reduced ? 0.6 + i * 0.15 : 0}s, background-color .3s ease`,
                }}
            >
                {/* pulsierender Punkt: hier antippen */}
                <Box
                    component="span"
                    sx={{
                        width: "0.7cqw",
                        height: "0.7cqw",
                        minWidth: 6,
                        minHeight: 6,
                        borderRadius: "50%",
                        backgroundColor: active ? "#fff" : house.red,
                        animation: reduced || active ? "none" : "vg-pulse 2.4s ease-out infinite",
                        "@keyframes vg-pulse": { "0%": { boxShadow: "0 0 0 0 rgba(193,47,47,.8)" }, "70%,100%": { boxShadow: "0 0 0 8px rgba(193,47,47,0)" } },
                    }}
                />
                {v.short}
            </Box>
        );
    };

    return (
        <Box component="section" aria-labelledby="halle-titel" sx={{ backgroundColor: house.ground, color: house.text, pt: { xs: 9, md: 15 } }}>
            <Container maxWidth="lg">
                <Typography id="halle-titel" component="h2" sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "2.6rem", md: "4rem" }, lineHeight: 0.95, textTransform: "uppercase" }}>
                    Die Fahrzeughalle
                </Typography>
                <Typography sx={{ mt: 1.5, mb: { xs: 3, md: 4.5 }, maxWidth: "54ch", color: house.textMuted, fontSize: { xs: "1.02rem", md: "1.12rem" } }}>
                    So stehen unsere Fahrzeuge in der Halle - einsatzbereit hinter offenen Toren. Tippe auf ein Fahrzeug, um es dir genauer anzusehen.
                </Typography>
            </Container>

            <Container maxWidth="xl" disableGutters sx={{ px: { xs: 0, md: 3 } }}>
                <Box
                    ref={hallRef}
                    role="group"
                    aria-label="Fahrzeughalle der FF Hausmannstätten"
                    sx={{
                        position: "relative",
                        aspectRatio: `${PHOTO_ASPECT * (100 / CROP_BOTTOM)}`,
                        overflow: "hidden",
                        borderRadius: { xs: 0, md: "22px" },
                        backgroundColor: "#0e0b0b",
                        boxShadow: { md: "0 40px 80px -30px rgba(0,0,0,.8), 0 0 0 1px rgba(255,240,232,.08)" },
                        containerType: "inline-size",
                        isolation: "isolate",
                    }}
                >
                    {/* Foto in voller Höhe; der Rahmen schneidet unten Asphalt ab. Alle
                        Positionen beziehen sich auf diese Fläche (= Originalfoto). */}
                    <Box
                        component={motion.div}
                        initial={false}
                        animate={{ scale: shown ? 1 : 1.06 }}
                        transition={{ duration: reduced ? 0 : 2.4, ease: EASE_OUT }}
                        sx={{ position: "absolute", left: 0, top: 0, width: "100%", aspectRatio: `${PHOTO_ASPECT}`, transformOrigin: "50% 45%" }}
                    >
                        <picture>
                            <source type="image/webp" srcSet="/images/sam_3937.webp" />
                            <Box
                                component="img"
                                src="/images/sam_3937.jpg"
                                alt="Die Fahrzeughalle der FF Hausmannstätten mit offenen Toren: MZFA, TLFA, KRFS-T und MTF auf ihren Stellplätzen"
                                width={1920}
                                height={1280}
                                loading="lazy"
                                decoding="async"
                                sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
                            />
                        </picture>

                        {/* Abdunkeln bis auf den gewählten Stellplatz */}
                        <Box
                            aria-hidden="true"
                            component="svg"
                            viewBox="0 0 100 100"
                            preserveAspectRatio="none"
                            sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: 2, pointerEvents: "none", opacity: focus ? 1 : 0, transition: `opacity ${reduced ? 0 : 0.5}s ease` }}
                        >
                            <defs>
                                <mask id="vg-focus">
                                    <rect x="0" y="0" width="100" height="100" fill="#fff" />
                                    {focus && <rect x={focus.x0 - 0.6} y={focus.y0 - 1} width={focus.x1 - focus.x0 + 1.2} height={focus.y1 - focus.y0 + 2} rx="0.6" fill="#000" />}
                                </mask>
                            </defs>
                            <rect x="0" y="0" width="100" height="100" fill="rgba(10,8,8,.62)" mask="url(#vg-focus)" />
                            {focus && <rect x={focus.x0 - 0.6} y={focus.y0 - 1} width={focus.x1 - focus.x0 + 1.2} height={focus.y1 - focus.y0 + 2} rx="0.6" fill="none" stroke="#ff8a80" strokeWidth="0.35" vectorEffect="non-scaling-stroke" />}
                        </Box>

                        {/* Klickflächen auf den echten Fahrzeugen + Beschriftung */}
                        {placed.map((v, i) => {
                            const r = IN_PHOTO[v.slug].vehicle;
                            const active = selected === v.slug;
                            return (
                                <React.Fragment key={v.slug}>
                                    {tag(v, r, i)}
                                    <ButtonBase
                                        onClick={() => toggle(v.slug)}
                                        aria-pressed={active}
                                        aria-label={`${v.short} - ${v.name}${active ? " (ausgewählt)" : ""}`}
                                        sx={{
                                            ...focusRing,
                                            position: "absolute",
                                            zIndex: 3,
                                            ...box(r),
                                            borderRadius: "6px",
                                            // Hover: Stellplatz leicht aufhellen
                                            transition: "background-color .25s ease, box-shadow .25s ease",
                                            "@media (hover: hover)": { "&:hover": { backgroundColor: "rgba(255,255,255,.08)", boxShadow: "inset 0 0 0 2px rgba(255,255,255,.55)" } },
                                        }}
                                    />
                                </React.Fragment>
                            );
                        })}
                    </Box>
                </Box>
            </Container>

            {/* Auswahl unter der Halle: große Ziele für Smartphones; listet auch
                Fahrzeuge, die im Foto (noch) nicht zu sehen sind. */}
            <Container maxWidth="lg">
                <Box role="group" aria-label="Fahrzeug auswählen" sx={{ mt: 2, display: { xs: "flex", md: placed.length < vehicles.length ? "flex" : "none" }, flexWrap: "wrap", gap: 1 }}>
                    {vehicles.map((v) => (
                        <ButtonBase
                            key={v.slug}
                            onClick={() => toggle(v.slug)}
                            aria-pressed={selected === v.slug}
                            sx={{
                                ...focusRing,
                                minHeight: 44,
                                px: 2,
                                borderRadius: 999,
                                fontFamily: DISPLAY,
                                fontWeight: 700,
                                fontSize: "1.1rem",
                                letterSpacing: "0.04em",
                                color: "#fff",
                                backgroundColor: selected === v.slug ? house.red : house.surface,
                                border: `1px solid ${selected === v.slug ? house.red : house.line}`,
                            }}
                        >
                            {v.short}
                        </ButtonBase>
                    ))}
                </Box>
            </Container>

            {/* Detailansicht */}
            <Container maxWidth="lg">
                <Box ref={detailRef} aria-live="polite" sx={{ scrollMarginTop: 96, scrollMarginBottom: 24 }}>
                    <AnimatePresence initial={false} mode="wait">
                        {current && (
                            <Box
                                component={motion.div}
                                key={current.slug}
                                initial={reduced ? false : { opacity: 0, y: 24 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: 12, transition: { duration: 0.2 } }}
                                transition={{ duration: 0.55, ease: EASE_OUT }}
                                sx={{
                                    mt: { xs: 2.5, md: 3.5 },
                                    display: "grid",
                                    gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 7fr) minmax(0, 5fr)" },
                                    gap: { xs: 2.5, md: 5 },
                                    alignItems: "center",
                                    p: { xs: 2, md: 4 },
                                    borderRadius: "22px",
                                    backgroundColor: house.surface,
                                    border: `1px solid ${house.line}`,
                                    boxShadow: house.shadow,
                                }}
                            >
                                <Box sx={{ position: "relative", aspectRatio: "16 / 9", borderRadius: "14px", overflow: "hidden", background: `radial-gradient(80% 60% at 50% 15%, rgba(255,226,190,.16), rgba(255,226,190,0) 70%), ${house.groundRaised}` }}>
                                    <AnimatePresence initial={false} mode="popLayout">
                                        <Box
                                            component={motion.div}
                                            key={`${current.slug}-${showOpen && hasOpen ? "offen" : "zu"}`}
                                            initial={reduced ? false : { opacity: 0, scale: 0.97 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0 }}
                                            transition={{ duration: 0.5, ease: EASE_OUT }}
                                            sx={{ position: "absolute", inset: "6% 4%", display: "grid", placeItems: "center" }}
                                        >
                                            <VehicleImage
                                                photo={photo}
                                                alt={photo?.caption || `${current.short} - ${current.name}`}
                                                sizes="(min-width: 900px) 640px, 100vw"
                                                sx={{ width: "100%", height: "100%", objectFit: "contain", filter: "drop-shadow(0 18px 18px rgba(0,0,0,.5))" }}
                                            />
                                        </Box>
                                    </AnimatePresence>
                                </Box>

                                <Box sx={{ minWidth: 0 }}>
                                    <Typography component="h3" sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "2.4rem", md: "3.2rem" }, lineHeight: 0.95, color: house.text }}>
                                        {current.short}
                                    </Typography>
                                    <Typography sx={{ mt: 0.75, color: house.textMuted, fontSize: "1.05rem" }}>
                                        {current.name}
                                        {current.callSign ? ` · Funkrufname „${current.callSign}“` : ""}
                                    </Typography>
                                    {current.description && (
                                        <Typography sx={{ mt: 2, color: house.textMuted, lineHeight: 1.65, maxWidth: "60ch" }}>{current.description}</Typography>
                                    )}

                                    {current.specs.length > 0 && (
                                        <Box component="dl" sx={{ m: 0, mt: 2.5, display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1 }}>
                                            {current.specs.map((spec) => (
                                                <Box key={spec.label} sx={{ p: 1.25, borderRadius: "10px", backgroundColor: "rgba(255,255,255,.05)", border: `1px solid ${house.line}` }}>
                                                    <Box component="dt" sx={{ fontSize: "0.8rem", color: house.textFaint }}>{spec.label}</Box>
                                                    <Box component="dd" sx={{ m: 0, fontFamily: DISPLAY, fontWeight: 700, fontSize: "1.25rem", color: house.text, fontVariantNumeric: "tabular-nums" }}>{spec.value}</Box>
                                                </Box>
                                            ))}
                                        </Box>
                                    )}

                                    {current.tasks.length > 0 && (
                                        <Box component="ul" aria-label="Aufgaben" sx={{ listStyle: "none", p: 0, m: 0, mt: 2.5, display: "flex", flexWrap: "wrap", gap: 1 }}>
                                            {current.tasks.map((t) => (
                                                <Box component="li" key={t} sx={{ px: 1.5, py: 0.75, borderRadius: 999, fontSize: "0.9rem", color: house.text, backgroundColor: "rgba(255,255,255,.06)", border: `1px solid ${house.line}` }}>
                                                    {t}
                                                </Box>
                                            ))}
                                        </Box>
                                    )}

                                    <Box sx={{ mt: 3, display: "flex", flexWrap: "wrap", gap: 1.25 }}>
                                        {hasOpen && (
                                            <ButtonBase onClick={() => setShowOpen((o) => !o)} aria-pressed={showOpen} sx={{ ...focusRing, ...pill, color: house.text, border: `1px solid ${house.lineStrong}`, "&:hover": { backgroundColor: "rgba(255,255,255,.08)" } }}>
                                                {showOpen ? "Rollläden schließen" : "Geräteräume öffnen"}
                                            </ButtonBase>
                                        )}
                                        <ButtonBase component={RouterLink} to={`/fahrzeuge/${current.slug}`} sx={{ ...focusRing, ...pill, gap: 1, color: "#fff", backgroundColor: house.red, "&:hover": { backgroundColor: "#c93434" } }}>
                                            Alle Details
                                            <ArrowForwardIcon sx={{ fontSize: 20 }} />
                                        </ButtonBase>
                                        <ButtonBase onClick={close} sx={{ ...focusRing, ...pill, gap: 1, color: house.textMuted, "&:hover": { color: house.text } }}>
                                            <ArrowUpwardIcon sx={{ fontSize: 20 }} />
                                            Zurück zur Halle
                                        </ButtonBase>
                                    </Box>
                                </Box>
                            </Box>
                        )}
                    </AnimatePresence>
                </Box>
            </Container>
        </Box>
    );
};

const pill = {
    minHeight: 48,
    px: 2.5,
    borderRadius: 999,
    fontFamily: DISPLAY,
    fontWeight: 600,
    fontSize: "1.05rem",
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    transition: "background-color .2s ease, color .2s ease",
} as const;

export default VirtualGarage;
