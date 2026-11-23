/**
 * Hauptnavigation - einzige Quelle für Kopfleiste, Menü und Footer.
 *
 * `bar`: erscheint ab Desktop zusätzlich direkt in der Leiste. Alle
 * Einträge stehen im ausklappbaren Menü.
 */
export interface NavItem {
    text: string;
    link: string;
    bar: boolean;
    /** Kleines Abzeichen, z. B. für neue Bereiche. */
    badge?: string;
}

export const NAV_ITEMS: NavItem[] = [
    { text: "Home", link: "/", bar: true },
    { text: "Mannschaft", link: "/mannschaft", bar: true },
    { text: "Einsätze", link: "/einsaetzeUndTaetigkeiten", bar: true },
    { text: "Fahrzeuge", link: "/fahrzeuge", bar: true },
    { text: "Geschichte", link: "/geschichte", bar: false },
    { text: "Feuerwehrhaus", link: "/feuerwehrhaus", bar: false },
    { text: "Kontakt", link: "/kontakt", bar: true },
    { text: "Planspiel", link: "/planspiel", bar: true, badge: "Neu" },
    { text: "Impressum", link: "/impressum", bar: false },
];

/** Ziel für „Kontakt zum Kommandanten“ (Anker auf der Kontaktseite). */
export const COMMANDER_LINK = "/kontakt#kommandant";

/**
 * Radius der abgerundeten Ecke unten rechts an der Kopfleiste. Bildflächen
 * direkt unter der Leiste (Startbild, Bildköpfe) reichen um diesen Betrag
 * unter die Leiste, damit in der Ecke Bild statt Seitenhintergrund steht.
 */
export const NAV_CORNER = 28;

/** Höhe der Kopfleiste in px, je Breakpoint. Andere Bereiche richten sich danach. */
export const HEADER_HEIGHT = { xs: 72, md: 96 } as const;
