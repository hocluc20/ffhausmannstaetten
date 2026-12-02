import { byNachname, MITGLIEDER, normalizeName, withoutFunctionHolders } from "./mitglieder";
import { FALLBACK_MEMBERS, groupMembers } from "./members";

describe("Mitgliederliste", () => {
    it("enthält alle Mitglieder der Standesliste ohne Feuerwehrjugend (111 − 15 JFM)", () => {
        expect(MITGLIEDER).toHaveLength(96);
        expect(MITGLIEDER.some((p) => p.dienstgrad.startsWith("JFM"))).toBe(false);
    });

    it("speichert ausschließlich Dienstgrad, Vorname und Nachname", () => {
        for (const p of MITGLIEDER) {
            expect(Object.keys(p).sort()).toEqual(["dienstgrad", "nachname", "vorname"]);
            for (const value of Object.values(p)) expect(value.trim()).not.toBe("");
            // keine akademischen Titel o. Ä. im Namen
            expect(`${p.vorname} ${p.nachname}`).not.toMatch(/\b(Dr|Mag|Ing|DI|Dipl|MSc|BEd|FH)\b|[.,()\d]/);
        }
    });

    it("hat keine doppelten Einträge", () => {
        const keys = MITGLIEDER.map((p) => normalizeName(`${p.vorname} ${p.nachname}`));
        expect(new Set(keys).size).toBe(keys.length);
    });

    it("ist alphabetisch nach Nachname sortiert", () => {
        expect([...MITGLIEDER].sort(byNachname)).toEqual([...MITGLIEDER]);
    });

    it("zeigt Funktionsträger nicht doppelt", () => {
        const names = FALLBACK_MEMBERS.map((m) => m.name);
        const rest = withoutFunctionHolders(MITGLIEDER, names);
        // Alle 23 Funktionsträger stehen auch in der Standesliste.
        expect(rest).toHaveLength(96 - 23);
        expect(rest.some((p) => p.nachname === "Molidor" && p.vorname === "Thomas")).toBe(false);
        // Ähnliche Namen bleiben (Peter Lukas ≠ Gernot Lukas, ß = ss).
        expect(rest.some((p) => p.vorname === "Peter" && p.nachname === "Lukas")).toBe(true);
        expect(withoutFunctionHolders([{ dienstgrad: "LM d.F.", vorname: "Fabian", nachname: "Pusswald" }], names)).toHaveLength(0);
    });
});

describe("Gruppen der Funktionsträger", () => {
    it("Kommando in fester Reihung, sonst alphabetisch nach Nachname", () => {
        const groups = Object.fromEntries(groupMembers(FALLBACK_MEMBERS));
        expect(groups["Kommando"].map((m) => m.name)).toEqual(["HBI Thomas Molidor", "OBI Johannes Lafer"]);
        expect(groups["Zugskommandanten"].map((m) => m.name)).toEqual(["BM Gernot Lukas", "HBI a.D. Robert Molidor", "BI Robert Zaunschirm"]);
        const last = (n: string) => n.split(" ").pop()!;
        for (const team of ["Gruppenkommandanten", "Beauftragte"]) {
            const names = groups[team].map((m) => last(m.name));
            expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "de")));
        }
    });
});
