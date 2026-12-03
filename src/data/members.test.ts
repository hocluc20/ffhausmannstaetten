import { FALLBACK_MEMBERS, groupMembers, MEMBERS_TEAM, normalizeName } from "./members";
import { IMember } from "../common/models/IMember";

const m = (id: number, team: string, name: string, sortOrder = id): IMember => ({ id, team, name, rank: "", function: "", sortOrder, portraitUrl: "" });

describe("Gruppen der Mannschaft", () => {
    it("Kommando in fester Reihung, sonst alphabetisch nach Nachname", () => {
        const groups = Object.fromEntries(groupMembers(FALLBACK_MEMBERS));
        expect(groups["Kommando"].map((x) => x.name)).toEqual(["HBI Thomas Molidor", "OBI Johannes Lafer"]);
        expect(groups["Zugskommandanten"].map((x) => x.name)).toEqual(["BM Gernot Lukas", "HBI a.D. Robert Molidor", "BI Robert Zaunschirm"]);
        const last = (n: string) => n.split(" ").pop()!;
        for (const team of ["Gruppenkommandanten", "Beauftragte"]) {
            const names = groups[team].map((x) => last(x.name));
            expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "de")));
        }
    });

    it("Mitglieder aus der Datenbank: eigene Gruppe am Ende, alphabetisch", () => {
        const list = [m(1, "Kommando", "HBI A Kommandant", 0), m(2, MEMBERS_TEAM, "FM Zoe Zach", 1001), m(3, MEMBERS_TEAM, "OFM Anna Aigner", 1000), m(4, "Beauftragte", "LM Bea Berger", 10)];
        const groups = groupMembers(list);
        expect(groups.map(([team]) => team)).toEqual(["Kommando", "Beauftragte", MEMBERS_TEAM]);
        expect(groups[2][1].map((x) => x.name)).toEqual(["OFM Anna Aigner", "FM Zoe Zach"]);
    });

    it("Suche ignoriert Groß-/Kleinschreibung, Umlaute und ß", () => {
        expect(normalizeName("LM d.F. Fabian Pußwald")).toBe("lm d.f. fabian pusswald");
        expect(normalizeName("Gößl")).toBe("gossl");
    });
});
