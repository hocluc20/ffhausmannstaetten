/**
 * Einstellungen der Feuerwehr-Geschichte in der Kopfleiste.
 * Alles, was man später anpassen will, steht hier.
 */

/** Ablauf der Geschichte - Reihenfolge = Abspielreihenfolge. */
export const STORY_PHASES = [
    "burning",
    "truck-entering",
    "firefighter-exiting",
    "firefighter-walking",
    "extinguishing",
    "firefighter-returning",
    "firefighter-entering",
    "truck-leaving",
    "quiet",
    "fire-restarting",
] as const;

export type StoryPhase = (typeof STORY_PHASES)[number];

/**
 * Dauer jeder Phase in Millisekunden.
 * Langsamer/schneller: Werte vergrößern/verkleinern. Pausen: "burning"
 * (Feuer brennt, bevor die Feuerwehr kommt) und "quiet" (gelöschtes Haus).
 */
export const PHASE_DURATION: Record<StoryPhase, number> = {
    burning: 5000,
    "truck-entering": 3200,
    "firefighter-exiting": 1500,
    "firefighter-walking": 2800,
    extinguishing: 4800,
    "firefighter-returning": 2600,
    "firefighter-entering": 1300,
    "truck-leaving": 3000,
    quiet: 2200,
    "fire-restarting": 4000,
};

/** Größe und Platzbedarf. */
export const STORY_SIZE = {
    /** Fahrzeuggröße: 1 = Auto etwa so lang wie das Logo hoch (ca. 57 px bei 74 px Logo). */
    truckScale: 1,
    /** Darunter (z. B. sehr schmale Telefone) läuft nur Feuer und Rauch, ohne Fahrzeug. */
    minScale: 0.5,
    /** Mindestabstand der Szene zum nächsten Element der Leiste (Events-Knopf), in px. */
    gapPx: 8,
} as const;
