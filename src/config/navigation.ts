/**
 * Hauptnavigation - einzige Quelle für Kopfleiste, Menü und Footer.
 *
 * `bar`: erscheint ab Desktop zusätzlich direkt in der Leiste. Alle
 * Einträge stehen im ausklappbaren Menü. Derzeit steht kein Punkt direkt in
 * der Leiste: sie zeigt nur Logo, Events und Menü (Wunsch 12/2026).
 */
export interface NavItem {
    text: string;
    link: string;
    bar: boolean;
}

export const NAV_ITEMS: NavItem[] = [
    { text: "Home", link: "/", bar: false },
    { text: "Mannschaft", link: "/mannschaft", bar: false },
    { text: "Einsätze", link: "/einsaetzeUndTaetigkeiten", bar: false },
    { text: "Fahrzeuge", link: "/fahrzeuge", bar: false },
    { text: "Geschichte", link: "/geschichte", bar: false },
    { text: "Feuerwehrhaus", link: "/feuerwehrhaus", bar: false },
    { text: "Kontakt", link: "/kontakt", bar: false },
    { text: "Planspiel", link: "/planspiel", bar: false },
    { text: "Quiz", link: "/quiz", bar: false },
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
