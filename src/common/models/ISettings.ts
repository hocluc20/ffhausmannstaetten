/**
 * Kennzahlen der Startseite.
 *
 * members/vehicles/foundedYear pflegt die Redaktion im Adminbereich.
 * operationsThisYear wird vom Server aus den erfassten Einsätzen gezählt und
 * ist bewusst nicht editierbar.
 */
export interface ISettings {
    members: number;
    vehicles: number;
    foundedYear: number;
    operationsThisYear: number;
    year: number;
    /** false blendet die Seite „Mannschaft“ samt Menüpunkt aus. */
    membersVisible: boolean;
    /** Ansprechperson für Interessierte; im Adminbereich unter „Einstellungen“. */
    commander: {
        name: string;
        role: string;
        /** Anzeigeform, z. B. "+43 664 75058043"; leer = keine Telefonnummer. */
        phone: string;
        email: string;
    };
    /** Profiladressen; leer = Link wird nicht angezeigt. */
    social: {
        facebook: string;
        instagram: string;
    };
}

export const DEFAULT_SETTINGS: ISettings = {
    members: 104,
    vehicles: 5,
    foundedYear: 1889,
    operationsThisYear: 0,
    year: new Date().getFullYear(),
    membersVisible: true,
    // Bisher fest auf der Kontaktseite hinterlegt - gilt, solange das
    // Backend (noch) keine Angaben liefert.
    commander: {
        name: "HBI Thomas Molidor",
        role: "Feuerwehrkommandant",
        phone: "+43 664 75058043",
        email: "",
    },
    // Offizielle Profile (geprüft 23.11.2026); im Adminbereich änderbar.
    social: {
        facebook: "https://www.facebook.com/ffhausmannstaetten/",
        instagram: "https://www.instagram.com/ff_hausmannstaetten/",
    },
};

/** "+43 664 75058043" -> "+4366475058043" für tel:-Links. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^+\d]/g, "")}`;
