/**
 * Zentrale SEO-Angaben der Website.
 *
 * Nur Angaben, die auch auf der Website stehen (Footer, Kontakt, Impressum).
 * Bewusst ohne Telefonnummer (es gibt keine allgemeine Nummer, nur
 * persönliche Nummern), ohne Öffnungszeiten und ohne Gründungsjahr (die
 * Angaben dazu sind derzeit nicht einheitlich).
 *
 * Diese Datei läuft im Browser UND beim Build (Node) - daher hier kein
 * import.meta.env. Die bevorzugte Domain kann beim Build über die
 * Umgebungsvariable VITE_SITE_URL überschrieben werden.
 */
export const DEFAULT_SITE_URL = "https://ff-hausmannstaetten.at";

export const SITE = {
    name: "Freiwillige Feuerwehr Hausmannstätten",
    shortName: "FF Hausmannstätten",
    locale: "de_AT",
    language: "de-AT",
    email: "ff.hausmannstaetten@bfvgu.at",
    address: {
        streetAddress: "Dorfstraße 15",
        postalCode: "8071",
        addressLocality: "Hausmannstätten",
        addressRegion: "Steiermark",
        addressCountry: "AT",
    },
    /** Regionale Einordnung für Texte (Bezirk/Bereichsfeuerwehrverband Graz-Umgebung). */
    region: "Bezirk Graz-Umgebung, Steiermark",
    sameAs: ["https://www.facebook.com/ffhausmannstaetten/", "https://www.instagram.com/ff_hausmannstaetten/"],
    logo: "/logo512.png",
    /** Vorschaubild beim Teilen (Rüsthaus mit Fahrzeugen). */
    image: "/images/FFHausMitAutos.jpg",
    imageAlt: "Das Feuerwehrhaus der FF Hausmannstätten mit ausgerückten Fahrzeugen",
} as const;

/**
 * Suchbegriffe je Bewerb für Seitentitel (topic) und Beschreibungen
 * (label). Fehlt ein Bewerb hier, werden Name und Kürzel aus bewerbe.ts
 * verwendet - neue Bewerbe funktionieren also auch ohne Eintrag.
 */
export const QUIZ_SEO: Record<string, { topic?: string; label?: string }> = {
    gab1: { topic: "Fragenkatalog mit Antworten", label: "GAB1 – Fragenkatalog mit Antworten" },
    wissenstest: { topic: "Feuerwehrjugend Steiermark", label: "Feuerwehr-Wissenstest der Feuerwehrjugend" },
    wissenstestspiel: { topic: "Feuerwehrjugend Steiermark", label: "Wissenstestspiel der Feuerwehrjugend" },
    fla: { topic: "Feuerwehrleistungsabzeichen Gold", label: "FLA Gold – Fragen aus dem Feuerwehrwesen" },
    fjla: { topic: "Feuerwehrjugend-Leistungsabzeichen Gold", label: "FJLA Gold – Feuerwehrjugend-Leistungsabzeichen" },
};
