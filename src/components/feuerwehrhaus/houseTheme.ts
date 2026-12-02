import { brand } from "../../theme";

/**
 * Gestaltung des Reiters „Feuerwehrhaus“: die Fahrzeughalle bei Nacht.
 *
 * Dunkler, warm getönter Grund (aus brand.ink abgeleitet), Feuerwehrrot als
 * Fläche und Licht, Gold für Fokus und Hervorhebung. Wiederkehrendes Motiv
 * ist die rot-weiße Heckwarnmarkierung der Einsatzfahrzeuge.
 * Gilt nur für diesen Reiter - die übrige Website bleibt hell.
 */
export const house = {
    ground: "#141010",
    groundRaised: "#1d1716",
    surface: "#241d1b",
    surfaceHover: "#2c2321",
    line: "rgba(255, 240, 232, 0.10)",
    lineStrong: "rgba(255, 240, 232, 0.18)",
    text: "#f4eeea",
    textMuted: "rgba(244, 238, 234, 0.72)",
    textFaint: "rgba(244, 238, 234, 0.55)",
    /** Rot als Text auf dunklem Grund (Kontrast > 4.5:1). */
    redText: "#ff8a80",
    red: brand.red,
    redGlow: "rgba(193, 47, 47, 0.45)",
    gold: brand.gold,
    blue: "#3d7bff",
    shadow: "0 24px 48px -12px rgba(0, 0, 0, 0.55), 0 2px 6px rgba(0, 0, 0, 0.35)",
    shadowLift: "0 32px 64px -16px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(193, 47, 47, 0.35)",
};

export const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif';
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;

/** Rot-weiße Warnmarkierung (wie am Heck der Einsatzfahrzeuge). */
export const warningStripes = (size = 14) =>
    `repeating-linear-gradient(-45deg, ${brand.red} 0 ${size}px, #f4eeea ${size}px ${size * 2}px)`;

/** Einheitlicher Fokusring auf dunklem Grund. */
export const focusRing = {
    "&:focus-visible": { outline: `3px solid ${brand.gold}`, outlineOffset: 3 },
} as const;
