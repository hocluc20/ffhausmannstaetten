import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, useMediaQuery, useTheme } from "@mui/material";
import { NavLink, Link as RouterLink, useLocation } from "react-router";
import { motion, useReducedMotion } from "motion/react";
import { useAPI } from "../../common/context/DataContext";
import AnimatedLogo from "./AnimatedLogo";
import FireStory from "./fireStory/FireStory";
import { HEADER_HEIGHT, NAV_CORNER, NAV_ITEMS } from "../../config/navigation";
import { brand, NAV_BACKGROUND } from "../../theme";
import Presence from "../motion/Presence";
import MenuToggle from "./MenuToggle";
import MenuPanel from "./MenuPanel";
import EventsTab from "./EventsTab";
import { useScrollLock } from "../../hooks/useScrollLock";

const MENU_ID = "hauptmenue";
const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const EASE_IN = [0.7, 0, 0.84, 0] as const;
/** Abgerundete Ecke unten rechts - die eigene Form der Leiste. */
const CORNER = NAV_CORNER;

const focusableIn = (root: HTMLElement | null) =>
    root ? Array.from(root.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")) : [];

/** Fensterhöhe, für den Ausschnitt der Fläche. */
const useViewportHeight = () => {
    const [height, setHeight] = useState(() => window.innerHeight);
    useEffect(() => {
        const update = () => setHeight(window.innerHeight);
        window.addEventListener("resize", update);
        return () => window.removeEventListener("resize", update);
    }, []);
    return height;
};

/**
 * Kopfleiste mit ausklappbarem Menü.
 *
 * Leiste und Menü sind EINE Fläche mit dem Verlauf (fest über dem ganzen
 * Fenster). Geschlossen zeigt ein clip-path nur den oberen Streifen mit
 * abgerundeter Ecke unten rechts; beim Öffnen wird der Ausschnitt auf das
 * ganze Fenster erweitert. So ändert sich die Farbe an keiner Stelle, und
 * die Animation läuft ohne Layout-Neuberechnung.
 *
 * Geschlossen: Logo, Hauptpunkte (ab Desktop), Menüknopf.
 * Offen: die Hauptpunkte der Leiste blenden aus, es gibt nur noch das Menü.
 *
 * Schließen per X, Escape oder Auswahl eines Eintrags. Solange das Menü
 * offen ist, bleibt der Fokus darin und die Seite scrollt nicht mit.
 */
const Header: React.FC = () => {
    const [open, setOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const reduced = useReducedMotion();
    const theme = useTheme();
    const desktop = useMediaQuery(theme.breakpoints.up("md"), { noSsr: true });
    const viewport = useViewportHeight();
    const { settings } = useAPI();
    const { pathname } = useLocation();

    const surfaceRef = useRef<HTMLDivElement | null>(null);
    const toggleRef = useRef<HTMLButtonElement | null>(null);
    const logoRef = useRef<HTMLSpanElement | null>(null);

    const barHeight = desktop ? HEADER_HEIGHT.md : HEADER_HEIGHT.xs;

    // Ist die Mannschaftsseite im Adminbereich abgeschaltet, verschwindet
    // auch der Menüpunkt - sonst führte er auf eine 404-Seite.
    const items = useMemo(
        () => NAV_ITEMS.filter((item) => item.link !== "/mannschaft" || settings.membersVisible),
        [settings.membersVisible]
    );
    const barItems = useMemo(() => items.filter((item) => item.bar), [items]);

    const close = useCallback((restoreFocus = false) => {
        setOpen(false);
        if (restoreFocus) toggleRef.current?.focus();
    }, []);

    // Seitenwechsel schließt das Menü - beim Rendern statt per Effekt.
    const [lastPath, setLastPath] = useState(pathname);
    if (pathname !== lastPath) {
        setLastPath(pathname);
        setOpen(false);
    }

    useScrollLock(open);

    // Schatten erst, wenn Inhalt unter der Leiste liegt.
    useEffect(() => {
        let frame: number | null = null;
        const onScroll = () => {
            if (frame !== null) return;
            frame = requestAnimationFrame(() => {
                frame = null;
                setScrolled((previous) => {
                    const next = window.scrollY > 8;
                    return previous === next ? previous : next;
                });
            });
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => {
            window.removeEventListener("scroll", onScroll);
            if (frame !== null) cancelAnimationFrame(frame);
        };
    }, []);

    // Tastatur: Escape schließt, Tab bleibt im Menü.
    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                close(true);
                return;
            }
            if (event.key !== "Tab") return;
            const focusables = focusableIn(surfaceRef.current).filter(
                (node) => node.offsetParent !== null && node.tabIndex >= 0
            );
            if (focusables.length === 0) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            const current = document.activeElement as HTMLElement | null;
            const inside = current ? focusables.includes(current) : false;
            if (event.shiftKey && (current === first || !inside)) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && (current === last || !inside)) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [open, close]);

    // Beim Öffnen auf den ersten Menüpunkt, damit Tastaturnutzer direkt weiter können.
    useEffect(() => {
        if (!open) return;
        const id = window.setTimeout(() => {
            surfaceRef.current?.querySelector<HTMLElement>(`#${MENU_ID} a[href]`)?.focus({ preventScroll: true });
        }, 80);
        return () => window.clearTimeout(id);
    }, [open]);

    const closedClip = `inset(0px 0px ${Math.max(viewport - barHeight, 0)}px 0px round 0px 0px ${CORNER}px 0px)`;
    const openClip = "inset(0px 0px 0px 0px round 0px 0px 0px 0px)";

    return (
        <Box sx={{ position: "relative", height: barHeight }}>
            {/* Schatten unter der geschlossenen Leiste - als eigene Ebene,
                weil clip-path einen box-shadow mit abschneiden würde. */}
            <Box
                aria-hidden="true"
                sx={{
                    position: "absolute",
                    inset: 0,
                    borderBottomRightRadius: CORNER,
                    boxShadow: scrolled && !open ? "0 10px 28px rgba(26,22,20,.32)" : "0 4px 14px rgba(26,22,20,.14)",
                    transition: "box-shadow .25s ease",
                    pointerEvents: "none",
                }}
            />

            {/* Die gemeinsame Fläche von Leiste und Menü. */}
            <Box
                ref={surfaceRef}
                component={motion.div}
                initial={false}
                animate={{ clipPath: open ? openClip : closedClip }}
                transition={
                    reduced
                        ? { duration: 0 }
                        : open
                          ? { duration: 0.55, ease: EASE_OUT }
                          : { duration: 0.38, ease: EASE_IN }
                }
                sx={{
                    position: "fixed",
                    top: 0,
                    left: 0,
                    right: 0,
                    height: "100dvh",
                    background: NAV_BACKGROUND,
                    color: "#ffffff",
                    zIndex: 1,
                }}
            >
                {/* Leiste */}
                <Box
                    sx={{
                        position: "relative",
                        zIndex: 2,
                        height: barHeight,
                        maxWidth: 1440,
                        mx: "auto",
                        px: { xs: 2, md: 3, lg: 4 },
                        display: "flex",
                        alignItems: "center",
                        gap: 2,
                    }}
                >
                    <Box
                        component={RouterLink}
                        to="/"
                        aria-label="Freiwillige Feuerwehr Hausmannstätten - zur Startseite"
                        sx={{
                            display: "inline-flex",
                            alignItems: "center",
                            mr: "auto",
                            borderRadius: 1,
                            "&:focus-visible": { outline: `3px solid ${brand.gold}`, outlineOffset: 4 },
                        }}
                    >
                        {/* Logo mit aufsteigendem Rauch - gleiche Größe wie vorher das <img>.
                            Daneben die Feuerwehr-Geschichte (fährt in den freien Teil der Leiste). */}
                        <Box ref={logoRef} component="span" sx={{ position: "relative", display: "block" }}>
                            <AnimatedLogo sx={{ height: { xs: 54, sm: 58, md: 74 }, width: "auto" }} />
                            <FireStory logoRef={logoRef} />
                        </Box>
                    </Box>

                    {/* Hauptpunkte - nur geschlossen sichtbar; entfällt, solange
                        kein Punkt für die Leiste markiert ist (navigation.ts). */}
                    {barItems.length > 0 && (
                    <Box
                        component={motion.nav}
                        aria-label="Hauptnavigation"
                        aria-hidden={open}
                        initial={false}
                        animate={{
                            opacity: open ? 0 : 1,
                            filter: open && !reduced ? "blur(4px)" : "blur(0px)",
                            visibility: open ? "hidden" : "visible",
                        }}
                        transition={{
                            duration: reduced ? 0 : open ? 0.18 : 0.3,
                            delay: open || reduced ? 0 : 0.15,
                            visibility: { delay: open ? 0.18 : 0 },
                        }}
                        sx={{ display: { xs: "none", lg: "block" } }}
                    >
                        <Box
                            component="ul"
                            sx={{ listStyle: "none", m: 0, p: 0, display: "flex", alignItems: "center", gap: { lg: 0.25, xl: 0.75 } }}
                        >
                            {barItems.map((item) => (
                                <li key={item.link}>
                                    <Box
                                        component={NavLink}
                                        to={item.link}
                                        end={item.link === "/"}
                                        tabIndex={open ? -1 : 0}
                                        sx={{
                                            position: "relative",
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: 0.75,
                                            height: 44,
                                            px: { lg: 1.25, xl: 1.75 },
                                            color: "rgba(255,255,255,.86)",
                                            textDecoration: "none",
                                            fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
                                            fontWeight: 600,
                                            fontSize: "1.02rem",
                                            letterSpacing: "0.07em",
                                            textTransform: "uppercase",
                                            whiteSpace: "nowrap",
                                            borderRadius: 999,
                                            transition: "color .2s ease, background-color .2s ease",
                                            // Aktiver Punkt: goldener Punkt unter dem Wort.
                                            "&::after": {
                                                content: '""',
                                                position: "absolute",
                                                left: "50%",
                                                bottom: 4,
                                                width: 5,
                                                height: 5,
                                                borderRadius: "50%",
                                                backgroundColor: brand.gold,
                                                transform: "translateX(-50%) scale(0)",
                                                transition: "transform .3s cubic-bezier(.16,1,.3,1)",
                                            },
                                            "&:hover": { color: "#ffffff", backgroundColor: "rgba(255,255,255,.09)" },
                                            "&.active": { color: "#ffffff" },
                                            "&.active::after": { transform: "translateX(-50%) scale(1)" },
                                            "&:focus-visible": { outline: `3px solid ${brand.gold}`, outlineOffset: 2 },
                                            "@media (prefers-reduced-motion: reduce)": {
                                                transition: "none",
                                                "&::after": { transition: "none" },
                                            },
                                        }}
                                    >
                                        {item.text}
                                    </Box>
                                </li>
                            ))}
                        </Box>
                    </Box>
                    )}

                    {/* Events: immer sichtbar, unabhängig vom Menü. */}
                    <EventsTab />

                    <MenuToggle
                        ref={toggleRef}
                        open={open}
                        controls={MENU_ID}
                        onClick={() => setOpen((previous) => !previous)}
                    />
                </Box>

                <Presence>
                    {open && (
                        <MenuPanel
                            key="panel"
                            id={MENU_ID}
                            items={items}
                            barHeight={barHeight}
                            settings={settings}
                            onNavigate={() => close()}
                        />
                    )}
                </Presence>
            </Box>
        </Box>
    );
};

export default Header;
