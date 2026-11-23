/**
 * Geometrie der Fahrzeugbühne.
 *
 * Kulisse ist das Foto des Vorplatzes vor dem Rüsthaus (1920 x 1280 px).
 * Die senkrechten Kanten im Foto stehen parallel, die Kamera war also
 * waagrecht ausgerichtet: der Horizont liegt in der Bildmitte. Aus der
 * Höhe des Garagentors (rund 4,2 m, im Bild 250 px bei Bodenlinie 745 px)
 * ergibt sich eine Kamerahöhe von etwa 1,76 m.
 *
 * Damit lassen sich die Fahrzeuge maßstabsgetreu auf den Vorplatz stellen:
 * alle auf einer gemeinsamen Bodenlinie (siehe groundLine), die Größe
 * jeweils aus der Fahrzeuglänge.
 */
export const SCENE = {
    webp: "/images/FFHausVorne.webp",
    jpg: "/images/FFHausVorne.jpg",
    width: 1920,
    height: 1280,
    horizon: 640,
    cameraHeight: 1.76,
    /** Tiefste zulässige Bodenlinie (Szenenpixel). */
    maxGround: 1240,
} as const;

/**
 * Ungefähre Fahrzeuglängen in Metern. Dienen nur der Größe im Bild und
 * werden nirgends angezeigt. Unbekannte Fahrzeuge (aus dem Backend)
 * bekommen einen mittleren Wert.
 */
const LENGTH_BY_SLUG: Record<string, number> = {
    tlfa: 7.8,
    "krfs-t": 6.6,
    mzfa: 5.6,
    mtf: 5.9,
    "mtfa-2": 6.0,
    tsa: 3.9,
};
const DEFAULT_LENGTH = 6.5;

/** Bezugsfahrzeug für die Größe: das längste im Fuhrpark (TLFA). */
export const REFERENCE_LENGTH = 7.8;

/**
 * Kleinste Darstellung relativ zum Bezugsfahrzeug. Maßstäblich wäre der
 * Anhänger nur halb so breit wie das TLFA; damit er nicht verloren wirkt,
 * wird er etwas größer gezeigt.
 */
const MIN_SIZE_RATIO = 0.6;

export const vehicleLength = (slug: string) => LENGTH_BY_SLUG[slug] ?? DEFAULT_LENGTH;

/**
 * Gemeinsame Bodenlinie aller Fahrzeuge (Szenenpixel).
 *
 * Alle Fahrzeuge stehen in derselben Tiefe, die Unterkante der Reifen
 * liegt bei jedem exakt auf dieser Zeile. Die Tiefe ergibt sich aus der
 * gewünschten Breite des Bezugsfahrzeugs: Ein Fahrzeug der Länge L, das
 * W Pixel breit erscheint, steht auf  Horizont + W · Kamerahöhe / L.
 */
export const groundLine = (referenceWidth: number) =>
    Math.min(
        SCENE.horizon + (referenceWidth * SCENE.cameraHeight) / REFERENCE_LENGTH,
        SCENE.maxGround
    );

/** Breite eines Fahrzeugs (Szenenpixel) auf der gemeinsamen Bodenlinie. */
export const vehicleWidth = (slug: string, referenceWidth: number) =>
    referenceWidth * Math.max(vehicleLength(slug) / REFERENCE_LENGTH, MIN_SIZE_RATIO);

const pct = (value: number, total: number) => `${(value / total) * 100}%`;

/**
 * Position eines Fahrzeugs in Prozent der Szene - für Darstellungen, die
 * die Szene rein per CSS zuschneiden (mobile Karten). Alle Fahrzeuge teilen
 * Mittelpunkt und Bodenlinie.
 */
export const placementStyle = (slug: string, centerX: number, referenceWidth: number) => {
    const width = vehicleWidth(slug, referenceWidth);
    return {
        left: pct(centerX - width / 2, SCENE.width),
        width: pct(width, SCENE.width),
        bottom: pct(SCENE.height - groundLine(referenceWidth), SCENE.height),
    };
};

/**
 * Bildausschnitt (Szenenpixel) für ein festes Seitenverhältnis - für alle
 * Fahrzeuge derselbe, damit die Karten einheitlich wirken und die Reifen
 * überall auf derselben Höhe stehen.
 */
export const sharedCrop = (centerX: number, referenceWidth: number, aspect: number) => {
    const cropW = Math.min(referenceWidth * 1.18, SCENE.width);
    const cropH = cropW / aspect;
    const ground = groundLine(referenceWidth);
    const x = Math.min(Math.max(centerX - cropW / 2, 0), SCENE.width - cropW);
    const y = Math.min(Math.max(ground + referenceWidth * 0.08 - cropH, 0), SCENE.height - cropH);
    return { x, y, width: cropW, height: cropH };
};
