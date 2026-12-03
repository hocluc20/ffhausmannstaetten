/**
 * Kennzahlen der Startseite.
 *
 * members/vehicles/foundedYear pflegt die Redaktion im Adminbereich.
 * Eine Einsatzzahl gibt es bewusst nicht: Auf der Website werden nicht alle
 * Einsätze veröffentlicht, eine daraus gezählte Zahl wäre falsch.
 */
export interface ContactPerson {
    name: string;
    role: string;
    /** Anzeigeform, z. B. "+43 664 75058043"; leer = keine Telefonnummer. */
    phone: string;
    email: string;
}

export interface ISettings {
    members: number;
    vehicles: number;
    foundedYear: number;
    /** false blendet die Seite „Mannschaft“ samt Menüpunkt aus. */
    membersVisible: boolean;
    /** Ansprechperson für Interessierte; im Adminbereich unter „Kontakt“. */
    commander: ContactPerson;
    /** Kontaktseite „Direkter Draht“; leerer Name = nicht angezeigt. */
    deputy: ContactPerson;
    extraContact: ContactPerson;
    /** Allgemeine E-Mail-Adresse der Feuerwehr (Kontaktseite, Footer). */
    email: string;
    /** Profiladressen; leer = Link wird nicht angezeigt. */
    social: {
        facebook: string;
        instagram: string;
    };
}

export const DEFAULT_SETTINGS: ISettings = {
    members: 104,
    vehicles: 4,
    foundedYear: 1889,
    membersVisible: true,
    // Bisher fest auf der Kontaktseite hinterlegt - gilt, solange das
    // Backend (noch) keine Angaben liefert.
    commander: {
        name: "HBI Thomas Molidor",
        role: "Feuerwehrkommandant",
        phone: "+43 664 75058043",
        email: "",
    },
    deputy: { name: "OBI Johannes Lafer", role: "Feuerwehrkommandant-Stellvertreter", phone: "", email: "" },
    extraContact: { name: "LM d.V. Lukas Hochfellner", role: "EDV-Beauftragter", phone: "+43 664 1822812", email: "" },
    email: "ff.hausmannstaetten@bfvgu.at",
    // Offizielle Profile (geprüft 23.11.2026); im Adminbereich änderbar.
    social: {
        facebook: "https://www.facebook.com/ffhausmannstaetten/",
        instagram: "https://www.instagram.com/ff_hausmannstaetten/",
    },
};

/** "+43 664 75058043" -> "+4366475058043" für tel:-Links. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^+\d]/g, "")}`;
