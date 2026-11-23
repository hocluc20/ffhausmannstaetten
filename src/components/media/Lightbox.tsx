import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Box, ButtonBase, CircularProgress, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { motion, useReducedMotion } from "motion/react";
import { IResponsiveImage } from "../../common/models/IImage";
import { useScrollLock } from "../../hooks/useScrollLock";
import Presence from "../motion/Presence";
import ResponsiveImage from "./ResponsiveImage";
import { brand } from "../../theme";

interface LightboxProps {
    images: IResponsiveImage[];
    /** Geöffnetes Bild; null = geschlossen. */
    index: number | null;
    onClose: () => void;
    onIndexChange: (index: number) => void;
    /** Beschriftung für Screenreader, z. B. "Fotos: Brandeinsatz Hauptstraße". */
    label: string;
}

const EASE = [0.16, 1, 0.3, 1] as const;
const SWIPE_DISTANCE = 50;

const controlSx = {
    width: 48,
    height: 48,
    borderRadius: "50%",
    color: "#ffffff",
    backgroundColor: "rgba(26,22,20,.55)",
    border: "1px solid rgba(255,255,255,.25)",
    transition: "background-color .2s ease",
    "&:hover": { backgroundColor: "rgba(26,22,20,.8)" },
    "&.Mui-focusVisible": { outline: `3px solid ${brand.gold}`, outlineOffset: 2 },
} as const;

/** Lädt die Nachbarbilder vor, damit das Blättern ohne Wartezeit klappt. */
const preload = (image?: IResponsiveImage) => {
    if (!image) return;
    const img = new Image();
    // Gleiche Auswahl wie in der Ansicht: volle Fensterbreite.
    img.sizes = "100vw";
    if (image.srcSet) img.srcset = image.srcSet;
    img.src = image.src;
};

/**
 * Großflächige Bildansicht.
 *
 * Bild so groß wie möglich, unverzerrt und unbeschnitten (object-fit:
 * contain), über `sizes="100vw"` in einer hochaufgelösten Variante.
 * Schließen per X, Escape oder Klick neben das Bild; Blättern per Pfeilen,
 * Pfeiltasten oder Wischen. Während sie offen ist, scrollt die Seite nicht
 * mit, und der Fokus bleibt in der Ansicht; danach kehrt er zum
 * auslösenden Vorschaubild zurück.
 */
const Lightbox: React.FC<LightboxProps> = ({ images, index, onClose, onIndexChange, label }) => {
    const open = index !== null && images.length > 0;
    const current = open ? images[Math.min(index, images.length - 1)] : undefined;
    const count = images.length;
    const reduced = useReducedMotion();
    // Welches Bild fertig geladen ist; ein neues Bild gilt damit automatisch
    // als "lädt noch", ohne dass ein Effekt den Zustand zurücksetzen muss.
    const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
    const loaded = current !== undefined && loadedSrc === current.src;
    const [direction, setDirection] = useState(0);

    const dialogRef = useRef<HTMLDivElement | null>(null);
    const closeRef = useRef<HTMLButtonElement | null>(null);
    const returnFocus = useRef<HTMLElement | null>(null);
    const pointer = useRef<{ x: number; y: number } | null>(null);

    useScrollLock(open);

    const go = useCallback(
        (step: number) => {
            if (index === null || count < 2) return;
            setDirection(step);
            onIndexChange((index + step + count) % count);
        },
        [index, count, onIndexChange]
    );

    // Fokus beim Öffnen in die Ansicht, beim Schließen zurück.
    useEffect(() => {
        if (!open) return;
        returnFocus.current = document.activeElement as HTMLElement | null;
        closeRef.current?.focus();
        return () => returnFocus.current?.focus?.();
    }, [open]);

    useEffect(() => {
        if (index === null) return;
        preload(images[(index + 1) % count]);
        preload(images[(index - 1 + count) % count]);
    }, [index, images, count]);

    // Tastatur: Escape, Pfeiltasten, Tab bleibt in der Ansicht.
    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                onClose();
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                go(1);
            } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                go(-1);
            } else if (event.key === "Tab" && dialogRef.current) {
                const focusables = Array.from(
                    dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled])")
                );
                if (focusables.length === 0) return;
                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [open, onClose, go]);

    // Wischen: waagrecht blättern, nach unten schließen.
    const onPointerDown = (event: React.PointerEvent) => {
        if (event.pointerType === "mouse") return;
        pointer.current = { x: event.clientX, y: event.clientY };
    };
    const onPointerUp = (event: React.PointerEvent) => {
        const start = pointer.current;
        pointer.current = null;
        if (!start) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
        else if (dy > SWIPE_DISTANCE * 1.6 && Math.abs(dy) > Math.abs(dx)) onClose();
    };

    const slide = reduced ? 0 : 40;

    return createPortal(
        <Presence>
            {open && current && (
                <Box
                    key="lightbox"
                    ref={dialogRef}
                    component={motion.div}
                    role="dialog"
                    aria-modal="true"
                    aria-label={label}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reduced ? 0.12 : 0.28, ease: EASE }}
                    // Klick auf den abgedunkelten Grund schließt.
                    onClick={(event: React.MouseEvent) => {
                        if (event.target === event.currentTarget) onClose();
                    }}
                    onPointerDown={onPointerDown}
                    onPointerUp={onPointerUp}
                    sx={{
                        position: "fixed",
                        inset: 0,
                        zIndex: 1500,
                        backgroundColor: "rgba(16,13,12,.92)",
                        display: "grid",
                        gridTemplateRows: "auto 1fr auto",
                        // Wischgesten selbst auswerten, kein Seitenzoom/-scroll.
                        touchAction: "none",
                    }}
                >
                    {/* Kopfzeile */}
                    <Box
                        sx={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            px: { xs: 1.5, md: 3 },
                            pt: { xs: 1.5, md: 2.5 },
                            pointerEvents: "none",
                            "& > *": { pointerEvents: "auto" },
                        }}
                    >
                        <Typography
                            aria-live="polite"
                            sx={{ color: "rgba(255,255,255,.8)", fontVariantNumeric: "tabular-nums", px: 1 }}
                        >
                            {count > 1 ? `${(index ?? 0) + 1} / ${count}` : ""}
                        </Typography>
                        <ButtonBase ref={closeRef} onClick={onClose} aria-label="Bildansicht schließen" sx={controlSx}>
                            <CloseIcon />
                        </ButtonBase>
                    </Box>

                    {/* Bild */}
                    <Box
                        onClick={(event: React.MouseEvent) => {
                            if (event.target === event.currentTarget) onClose();
                        }}
                        sx={{
                            position: "relative",
                            minHeight: 0,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            px: { xs: 0, sm: 9, md: 12 },
                            py: { xs: 1, md: 2 },
                        }}
                    >
                        {!loaded && (
                            <CircularProgress
                                aria-label="Bild wird geladen"
                                sx={{ position: "absolute", color: "rgba(255,255,255,.7)" }}
                            />
                        )}
                        <Presence initial={false} mode="popLayout">
                            <Box
                                key={current.src}
                                component={motion.div}
                                initial={{ opacity: 0, x: direction * slide, scale: reduced ? 1 : 0.985 }}
                                animate={{ opacity: loaded ? 1 : 0, x: 0, scale: 1 }}
                                exit={{ opacity: 0, x: -direction * slide }}
                                transition={{ duration: reduced ? 0.12 : 0.35, ease: EASE }}
                                sx={{
                                    width: "100%",
                                    height: "100%",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    pointerEvents: "none",
                                }}
                            >
                                <ResponsiveImage
                                    image={current}
                                    sizes="100vw"
                                    loading="eager"
                                    onLoad={() => setLoadedSrc(current.src)}
                                    sx={{
                                        maxWidth: "100%",
                                        maxHeight: "100%",
                                        width: "auto",
                                        height: "auto",
                                        objectFit: "contain",
                                        pointerEvents: "auto",
                                        borderRadius: { xs: 0, sm: 1 },
                                        boxShadow: "0 24px 60px rgba(0,0,0,.5)",
                                        userSelect: "none",
                                    }}
                                />
                            </Box>
                        </Presence>

                        {count > 1 && (
                            <>
                                <ButtonBase
                                    onClick={() => go(-1)}
                                    aria-label="Vorheriges Bild"
                                    sx={{
                                        ...controlSx,
                                        position: "absolute",
                                        left: { xs: 8, md: 24 },
                                        display: { xs: "none", sm: "inline-flex" },
                                    }}
                                >
                                    <ChevronLeftIcon fontSize="large" />
                                </ButtonBase>
                                <ButtonBase
                                    onClick={() => go(1)}
                                    aria-label="Nächstes Bild"
                                    sx={{
                                        ...controlSx,
                                        position: "absolute",
                                        right: { xs: 8, md: 24 },
                                        display: { xs: "none", sm: "inline-flex" },
                                    }}
                                >
                                    <ChevronRightIcon fontSize="large" />
                                </ButtonBase>
                            </>
                        )}
                    </Box>

                    {/* Fußzeile: Bildunterschrift, auf dem Handy zusätzlich Blättern */}
                    <Box
                        sx={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 2,
                            px: 2,
                            pb: { xs: "max(16px, env(safe-area-inset-bottom))", md: 3 },
                            minHeight: 56,
                        }}
                    >
                        {count > 1 && (
                            <ButtonBase
                                onClick={() => go(-1)}
                                aria-label="Vorheriges Bild"
                                sx={{ ...controlSx, display: { xs: "inline-flex", sm: "none" } }}
                            >
                                <ChevronLeftIcon />
                            </ButtonBase>
                        )}
                        <Typography
                            sx={{
                                color: "rgba(255,255,255,.85)",
                                textAlign: "center",
                                fontSize: "0.95rem",
                                maxWidth: "60ch",
                                flex: { xs: 1, sm: "0 1 auto" },
                            }}
                        >
                            {current.caption || current.alt}
                        </Typography>
                        {count > 1 && (
                            <ButtonBase
                                onClick={() => go(1)}
                                aria-label="Nächstes Bild"
                                sx={{ ...controlSx, display: { xs: "inline-flex", sm: "none" } }}
                            >
                                <ChevronRightIcon />
                            </ButtonBase>
                        )}
                    </Box>
                </Box>
            )}
        </Presence>,
        document.body
    );
};

export default Lightbox;
