import React, { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Box, Button, ButtonBase, Typography } from "@mui/material";
import { visuallyHidden } from "../a11y/visuallyHidden";
import { Link as RouterLink } from "react-router";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import {
    cubicBezier,
    motion,
    MotionValue,
    useMotionValue,
    useMotionValueEvent,
    useReducedMotion,
    useScroll,
    useTransform,
} from "motion/react";
import { IVehicleDetail } from "../../common/models/IVehicleDetail";
import SceneVehicle from "./SceneVehicle";
import VehicleSpecs from "./VehicleSpecs";
import { brand } from "../../theme";
import { groundLine, SCENE, vehicleWidth } from "./scene";
import { HEADER_HEIGHT } from "../../config/navigation";

/**
 * Scrollstrecke je Fahrzeug in vh. Kurz genug, dass niemand durch leere
 * Strecke scrollt, lang genug für Einfahren, Halten und Ausfahren.
 */
const SEGMENT_VH = 75;

/**
 * Anteile eines Abschnitts (0 = Beginn, 1 = Ende). Ein Fahrzeug fährt ab,
 * bevor das nächste einfährt - wie beim Ausrücken in Kolonne, nie
 * übereinander. Beschleunigt hinaus, bremst hinein.
 */
const ARRIVE_END = 0.22;
const LEAVE_START = 0.78;

/** Text kommt, wenn das Fahrzeug steht, und geht, bevor es anfährt. */
const TEXT_IN = [0.16, 0.32] as const;
const TEXT_OUT = [0.64, 0.76] as const;

/** Freiraum oben (Header) und unten (Fahrzeugleiste) in px. */
const HEADER_SPACE = HEADER_HEIGHT.md + 24;
const RAIL_SPACE = 84;

const arrive = cubicBezier(0.16, 1, 0.3, 1);
const leave = cubicBezier(0.7, 0, 0.84, 0);
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const clamp01 = (value: number) => clamp(value, 0, 1);

/** Wie die Szene ins Fenster gelegt wird. Längen in Szenenpixeln, außer `scale`. */
interface Layout {
    scale: number;
    /** Kameraposition (linke obere Ecke des sichtbaren Ausschnitts). */
    cameraX: number;
    cameraY: number;
    visibleW: number;
    /** Gemeinsame Mitte und Bezugsbreite aller Fahrzeuge. */
    centerX: number;
    referenceWidth: number;
}

/**
 * Legt die Szene ins Fenster.
 *
 * Die Szene deckt das Fenster immer vollständig ab (wie object-fit: cover).
 * Das Bezugsfahrzeug bekommt links neben dem Text so viel Breite wie
 * möglich, begrenzt durch die verfügbare Höhe. Alle Fahrzeuge stehen auf
 * derselben Bodenlinie; die Kamera steht so, dass diese Linie knapp über
 * der Fahrzeugleiste liegt - Reifen werden nie abgeschnitten.
 */
const computeLayout = (vw: number, vh: number): Layout => {
    const wide = vw >= 1200;
    const scale = Math.max(vw / SCENE.width, vh / SCENE.height);
    const textStart = vw * (wide ? 0.63 : 0.58);
    const leftPad = wide ? 48 : 32;
    const usableHeight = vh - HEADER_SPACE - RAIL_SPACE - 40;

    // Breite des Bezugsfahrzeugs auf dem Bildschirm; 2 = sein Seitenverhältnis.
    const pixelWidth = Math.max(320, Math.min(textStart - leftPad - 32, usableHeight * 2));
    const referenceWidth = pixelWidth / scale;

    const visibleW = vw / scale;
    const visibleH = vh / scale;
    // Fahrzeugmitte vor dem Rüsthaus, nicht vor dem Nachbargebäude.
    const cameraX = clamp(620 - (leftPad + pixelWidth / 2) / scale, 0, SCENE.width - visibleW);
    const centerX = cameraX + (leftPad + pixelWidth / 2) / scale;
    const cameraY = clamp(
        groundLine(referenceWidth) - (vh - RAIL_SPACE - 28) / scale,
        0,
        SCENE.height - visibleH
    );

    return { scale, cameraX, cameraY, visibleW, centerX, referenceWidth };
};

/** Linke Kante eines Fahrzeugs; alle teilen Mitte und Bodenlinie. */
const vehicleLeft = (slug: string, geometry: Layout) =>
    geometry.centerX - vehicleWidth(slug, geometry.referenceWidth) / 2;

interface LayerProps {
    vehicle: IVehicleDetail;
    index: number;
    count: number;
    /** Fortschritt in Fahrzeugen: 0 bis count. */
    track: MotionValue<number>;
    /** Aktuelle Geometrie; `layoutVersion` zählt bei jeder Neuvermessung hoch. */
    layoutRef: React.MutableRefObject<Layout>;
    layoutVersion: MotionValue<number>;
    reduced: boolean;
}

/** Fahrweg und Sichtbarkeit eines Fahrzeugs aus dem Scrollfortschritt. */
const useVehicleMotion = ({
    vehicle,
    index,
    count,
    track,
    layoutRef,
    layoutVersion,
    reduced,
}: LayerProps) => {
    const first = index === 0;
    const last = index === count - 1;
    const local = useTransform(track, (t) => t - index);

    // Von links ins Bild, nach rechts wieder hinaus: die Fahrzeugfotos
    // zeigen alle mit dem Führerhaus nach rechts.
    const x = useTransform([local, layoutVersion], ([progress]: number[]) => {
        if (reduced) return 0;
        const geometry = layoutRef.current;
        const left = vehicleLeft(vehicle.slug, geometry);
        const width = vehicleWidth(vehicle.slug, geometry.referenceWidth);
        if (!first && progress < ARRIVE_END) {
            // Startet komplett links außerhalb des Bildes.
            const enter = geometry.cameraX - left - width - 40;
            return (1 - arrive(clamp01(progress / ARRIVE_END))) * enter;
        }
        if (!last && progress > LEAVE_START) {
            // Endet komplett rechts außerhalb des Bildes.
            const exit = geometry.cameraX + geometry.visibleW - left + 40;
            return leave(clamp01((progress - LEAVE_START) / (1 - LEAVE_START))) * exit;
        }
        return 0;
    });

    // Bei reduzierter Bewegung wird nur kurz überblendet.
    const vehicleOpacity = useTransform(local, (d) => {
        if (!reduced) return d > -0.05 && d < 1.05 ? 1 : 0;
        if (!first && d < 0.12) return clamp01(d / 0.12);
        if (!last && d > 0.88) return clamp01((1 - d) / 0.12);
        return d >= 0 && d <= 1 ? 1 : 0;
    });

    const fadeIn = (d: number) => clamp01((d - TEXT_IN[0]) / (TEXT_IN[1] - TEXT_IN[0]));
    const fadeOut = (d: number) => clamp01((d - TEXT_OUT[0]) / (TEXT_OUT[1] - TEXT_OUT[0]));

    const textOpacity = useTransform(local, (d) => {
        if (!first && d < TEXT_IN[1]) return fadeIn(d);
        if (!last && d > TEXT_OUT[0]) return 1 - fadeOut(d);
        return 1;
    });
    const textY = useTransform(local, (d) => {
        if (reduced) return 0;
        if (!first && d < TEXT_IN[1]) return (1 - fadeIn(d)) * 18;
        if (!last && d > TEXT_OUT[0]) return fadeOut(d) * -14;
        return 0;
    });

    // Unsichtbare Texte nehmen keine Klicks und keinen Fokus an.
    const visibility = useTransform(textOpacity, (o) => (o < 0.02 ? "hidden" : "visible"));

    return { x, vehicleOpacity, textOpacity, textY, visibility };
};

const VehicleLayer: React.FC<LayerProps & { geometry: Layout }> = ({ geometry, ...rest }) => {
    const { vehicle } = rest;
    const { x, vehicleOpacity } = useVehicleMotion(rest);

    return (
        <Box
            component={motion.div}
            style={{ x, opacity: vehicleOpacity }}
            sx={{ position: "absolute", inset: 0, pointerEvents: "none", willChange: "transform" }}
        >
            <SceneVehicle
                vehicle={vehicle}
                // Alle sofort laden: seitlich verschobene Bilder erkennt der
                // Browser sonst erst beim Einfahren.
                loading="eager"
                fetchPriority={rest.index === 0 ? "high" : "auto"}
                sx={{
                    left: vehicleLeft(vehicle.slug, geometry),
                    width: vehicleWidth(vehicle.slug, geometry.referenceWidth),
                    // Reifenunterkante aller Fahrzeuge auf derselben Zeile.
                    bottom: SCENE.height - groundLine(geometry.referenceWidth),
                }}
            />
        </Box>
    );
};

const VehicleText: React.FC<LayerProps> = (props) => {
    const { vehicle } = props;
    const { textOpacity, textY, visibility } = useVehicleMotion(props);

    return (
        <Box
            component={motion.article}
            style={{ opacity: textOpacity, y: textY, visibility }}
            aria-label={vehicle.short}
            sx={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                // Sichert die Lesbarkeit am hellen Rand des Verlaufs.
                textShadow: "0 1px 10px rgba(0,0,0,.35)",
            }}
        >
            <Typography
                variant="h2"
                sx={{
                    color: "#ffffff",
                    fontSize: "clamp(3rem, 5vw, 4.75rem)",
                    lineHeight: 0.95,
                    "@media (max-height: 820px)": { fontSize: "3rem" },
                }}
            >
                {vehicle.short}
            </Typography>
            <Typography sx={{ color: brand.gold, fontWeight: 500, mt: 1, fontSize: "1.05rem" }}>
                {vehicle.name}
            </Typography>
            {vehicle.callSign && (
                <Typography variant="body2" sx={{ color: "rgba(255,255,255,.72)", mt: 0.5 }}>
                    Funkrufname: {vehicle.callSign}
                </Typography>
            )}

            {vehicle.description && (
                <Typography
                    sx={{
                        color: "rgba(255,255,255,.88)",
                        mt: 2.5,
                        mb: 3,
                        "@media (max-height: 820px)": { mt: 1.5, mb: 2 },
                        maxWidth: "46ch",
                        fontSize: "1rem",
                        lineHeight: 1.6,
                    }}
                >
                    {vehicle.description}
                </Typography>
            )}

            <VehicleSpecs specs={vehicle.specs} tone="dark" compactOnShortScreens />

            <Box sx={{ mt: 3.5, "@media (max-height: 820px)": { mt: 2.5 } }}>
                <Button
                    component={RouterLink}
                    to={`/fahrzeuge/${vehicle.slug}`}
                    variant="contained"
                    size="large"
                    endIcon={<ArrowForwardIcon />}
                >
                    Details & Fotos
                </Button>
            </Box>
        </Box>
    );
};

interface FleetShowcaseProps {
    vehicles: IVehicleDetail[];
}

/**
 * Fuhrpark als scrollgesteuerte Bühne (ab Tablet quer).
 *
 * Die Fahrzeuge stehen maßstabsgetreu auf dem Vorplatz des Rüsthauses
 * (siehe scene.ts) und rücken beim Scrollen nacheinander aus. Foto,
 * Fahrzeuge und Schatten liegen in einer gemeinsamen Ebene, die als Ganzes
 * skaliert und verschoben wird - wie eine Kamera. Dadurch stimmen
 * Größenverhältnisse und Bodenlinie bei jeder Fenstergröße.
 *
 * Die Bühne steht per `position: sticky`; alle Bewegungen hängen direkt am
 * Scrollfortschritt und laufen als Transform. React rendert nur neu, wenn
 * sich die Fenstergröße oder das aktive Fahrzeug ändert.
 */
const FleetShowcase: React.FC<FleetShowcaseProps> = ({ vehicles }) => {
    const sectionRef = useRef<HTMLDivElement | null>(null);
    const stageRef = useRef<HTMLDivElement | null>(null);
    const reduced = useReducedMotion() ?? false;
    const [active, setActive] = useState(0);
    const count = vehicles.length;

    const [geometry, setGeometry] = useState<Layout>(() =>
        computeLayout(window.innerWidth, window.innerHeight)
    );
    const layoutRef = useRef(geometry);
    const layoutVersion = useMotionValue(0);

    // Neu vermessen bei Größenänderung oder anderem Fuhrpark.
    useLayoutEffect(() => {
        const stage = stageRef.current;
        if (!stage) return;
        const measure = () => {
            const next = computeLayout(stage.clientWidth, stage.clientHeight);
            layoutRef.current = next;
            setGeometry(next);
            layoutVersion.set(layoutVersion.get() + 1);
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(stage);
        return () => observer.disconnect();
    }, [vehicles, layoutVersion]);

    const { scrollYProgress } = useScroll({
        target: sectionRef,
        offset: ["start start", "end end"],
    });
    const track = useTransform(scrollYProgress, (p) => p * count);

    useMotionValueEvent(track, "change", (t) => {
        const next = clamp(Math.floor(t), 0, count - 1);
        setActive((previous) => (previous === next ? previous : next));
    });

    /** Springt zur Haltephase eines Fahrzeugs. */
    const goTo = useCallback(
        (index: number) => {
            const section = sectionRef.current;
            if (!section) return;
            const top = section.getBoundingClientRect().top + window.scrollY;
            const range = section.offsetHeight - window.innerHeight;
            const position = index === 0 ? 0 : (index + 0.5) / count;
            window.scrollTo({ top: top + range * position, behavior: reduced ? "auto" : "smooth" });
        },
        [count, reduced]
    );

    /** Weicher Verlauf hinter dem Text, beginnt erst hinter der Fahrzeugfront. */
    const shade = (vehicleEnd: number) =>
        [
            "linear-gradient(180deg, rgba(26,22,20,.6) 0%, rgba(26,22,20,0) 26%)",
            "linear-gradient(0deg, rgba(26,22,20,.72) 0%, rgba(26,22,20,0) 14%)",
            `linear-gradient(90deg, rgba(26,22,20,0) ${vehicleEnd}%, rgba(26,22,20,.62) ${vehicleEnd + 5}%, rgba(26,22,20,.86) ${vehicleEnd + 13}%, rgba(26,22,20,.92) 100%)`,
            "linear-gradient(rgba(26,22,20,.1), rgba(26,22,20,.1))",
        ].join(", ");

    return (
        <Box
            ref={sectionRef}
            component="section"
            aria-labelledby="fuhrpark-titel"
            sx={{
                position: "relative",
                height: `calc(${count * SEGMENT_VH}vh + 100vh)`,
                // Unter die Kopfleiste ziehen, damit die Bühne schon beim
                // Laden das ganze Fenster füllt.
                mt: { md: `-${HEADER_HEIGHT.md}px` },
            }}
        >
            <Box
                ref={stageRef}
                sx={{
                    position: "sticky",
                    top: 0,
                    height: "100vh",
                    overflow: "hidden",
                    isolation: "isolate",
                    backgroundColor: brand.ink,
                    color: "#ffffff",
                }}
            >
                {/* Szene: Foto und Fahrzeuge in einem Maßstab. */}
                <Box
                    component={motion.div}
                    style={{
                        x: -geometry.cameraX * geometry.scale,
                        y: -geometry.cameraY * geometry.scale,
                        scale: geometry.scale,
                        originX: 0,
                        originY: 0,
                    }}
                    sx={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: SCENE.width,
                        height: SCENE.height,
                        zIndex: -1,
                        backgroundImage: `image-set(url("${SCENE.webp}") type("image/webp"), url("${SCENE.jpg}") type("image/jpeg"))`,
                        backgroundSize: "100% 100%",
                    }}
                >
                    {vehicles.map((vehicle, index) => (
                        <VehicleLayer
                            key={vehicle.slug}
                            vehicle={vehicle}
                            index={index}
                            count={count}
                            track={track}
                            layoutRef={layoutRef}
                            layoutVersion={layoutVersion}
                            geometry={geometry}
                            reduced={reduced}
                        />
                    ))}
                </Box>

                {/* Abdunkelung nur dort, wo Text liegt: oben für Header und
                    Titel, rechts für die Angaben, unten für die Leiste. Der
                    Vorplatz unter den Fahrzeugen bleibt unverfälscht. */}
                <Box
                    aria-hidden="true"
                    sx={{
                        position: "absolute",
                        inset: 0,
                        pointerEvents: "none",
                        background: { md: shade(55), lg: shade(60) },
                    }}
                />

                {/* Kein sichtbarer Titel über der Bühne; für Screenreader und
                    Suchmaschinen bleibt die Seitenüberschrift erhalten. */}
                <Typography id="fuhrpark-titel" variant="h1" sx={visuallyHidden}>
                    Unsere Fahrzeuge
                </Typography>

                {/* Angaben zum Fahrzeug */}
                <Box
                    sx={{
                        position: "absolute",
                        top: HEADER_SPACE + 24,
                        bottom: RAIL_SPACE + 12,
                        left: { md: "60%", lg: "65%" },
                        right: { md: 32, lg: 48 },
                    }}
                >
                    {vehicles.map((vehicle, index) => (
                        <VehicleText
                            key={vehicle.slug}
                            vehicle={vehicle}
                            index={index}
                            count={count}
                            track={track}
                            layoutRef={layoutRef}
                            layoutVersion={layoutVersion}
                            reduced={reduced}
                        />
                    ))}
                </Box>

                {/* Fortschritt und Sprungziele */}
                <Box
                    component="nav"
                    aria-label="Fahrzeug auswählen"
                    sx={{ position: "absolute", left: 0, right: 0, bottom: 0, px: { md: 4, lg: 6 }, pb: 3 }}
                >
                    <Box sx={{ position: "relative", height: "2px", backgroundColor: "rgba(255,255,255,.22)" }}>
                        <Box
                            component={motion.div}
                            style={{ scaleX: scrollYProgress }}
                            sx={{
                                position: "absolute",
                                inset: 0,
                                backgroundColor: brand.gold,
                                transformOrigin: "left",
                            }}
                        />
                    </Box>
                    <Box
                        component="ol"
                        sx={{
                            listStyle: "none",
                            m: 0,
                            p: 0,
                            display: "grid",
                            gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`,
                        }}
                    >
                        {vehicles.map((vehicle, index) => (
                            <li key={vehicle.slug}>
                                <ButtonBase
                                    onClick={() => goTo(index)}
                                    aria-current={index === active ? "step" : undefined}
                                    sx={{
                                        width: "100%",
                                        justifyContent: "flex-start",
                                        pt: 1.5,
                                        pb: 0.5,
                                        minHeight: 44,
                                        fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
                                        fontWeight: 600,
                                        fontSize: "1.05rem",
                                        letterSpacing: "0.06em",
                                        color: index === active ? "#ffffff" : "rgba(255,255,255,.6)",
                                        transition: "color .2s ease",
                                        "&:hover": { color: "#ffffff" },
                                    }}
                                >
                                    {vehicle.short}
                                </ButtonBase>
                            </li>
                        ))}
                    </Box>
                </Box>
            </Box>
        </Box>
    );
};

export default FleetShowcase;
