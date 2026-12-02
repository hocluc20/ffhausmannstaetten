import fs from "node:fs";
import path from "node:path";
import { BEWERBE } from "../data/quizzes/bewerbe";
import { FALLBACK_VEHICLES } from "../data/vehicles";
import { parseQuizText } from "../quiz/parser";
import { indexablePaths, noindexPaths, pageMeta, SeoData, siteJsonLd } from "./pages";

const ROOT = path.resolve(__dirname, "../..");
const quiz: SeoData["quiz"] = {};
for (const c of BEWERBE) {
    for (const s of c.subCompetitions) {
        const qs = parseQuizText(fs.readFileSync(path.join(ROOT, "src/data/quizzes", s.file), "utf8"), s.file).questions;
        quiz[`${c.id}/${s.id}`] = { count: qs.length, sections: [], hasOpen: qs.some((q) => q.type === "open") };
    }
}
const data: SeoData = { quiz, vehicles: FALLBACK_VEHICLES.map((v) => ({ slug: v.slug, short: v.short, name: v.name, description: v.description })) };
const paths = indexablePaths(data);
const pages = paths.map((p) => pageMeta(p, data));

describe("SEO-Angaben", () => {
    it("jede indexierbare Seite hat eigenen Titel, eigene Beschreibung und Canonical auf sich selbst", () => {
        expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length);
        expect(new Set(pages.map((p) => p.description)).size).toBe(pages.length);
        for (const [i, p] of pages.entries()) {
            expect(p.path, paths[i]).toBe(paths[i]);
            expect(p.title.length, p.title).toBeGreaterThan(20);
            expect(p.description.length, p.path).toBeGreaterThan(70);
            expect(p.noindex, p.path).toBeFalsy();
        }
    });

    it("Quiz: jede Stufe mit Fragen ist eine eigene indexierbare Seite mit Kürzel und Stufe im Titel", () => {
        for (const c of BEWERBE) {
            for (const s of c.subCompetitions) {
                const p = `/quiz/${c.id}/${s.id}`;
                const count = quiz![`${c.id}/${s.id}`].count;
                expect(paths.includes(p), p).toBe(count > 0);
                const meta = pageMeta(p, data);
                expect(meta.noindex ?? false, p).toBe(count === 0);
                expect(meta.title).toContain(c.short);
                if (count) expect(meta.description).toContain(`alle ${count} Fragen`);
            }
        }
        expect(pageMeta("/quiz/fula/bronze", data).title).toMatch(/^FULA Bronze Fragen online üben – Funkleistungsabzeichen/);
        expect(pageMeta("/quiz/gab1/gesamt", data).title).toMatch(/^GAB1 Fragen/);
    });

    it("persönliche Durchgänge, leere Stufen und unbekannte Seiten werden nicht indexiert", () => {
        expect(pageMeta("/quiz/fula/bronze/durchgang", data)).toMatchObject({ noindex: true, path: "/quiz/fula/bronze" });
        expect(pageMeta("/quiz/fula/bronze/ergebnis", data).noindex).toBe(true);
        expect(pageMeta("/quiz/thlp/bronze", data).noindex).toBe(true);
        expect(pageMeta("/gibt-es-nicht", data).noindex).toBe(true);
        expect(pageMeta("/fahrzeuge/unbekannt", data).noindex).toBe(true);
        expect(paths).not.toContain("/quiz/thlp/bronze");
        for (const p of noindexPaths()) expect(p.startsWith("/quiz/")).toBe(true);
    });

    it("Pfade werden vereinheitlicht (Schrägstrich am Ende, doppelte Schrägstriche)", () => {
        expect(pageMeta("/quiz/", data).path).toBe("/quiz");
        expect(pageMeta("//mannschaft//", data).path).toBe("/mannschaft");
    });

    it("Startseite und Organisation: Hausmannstätten, echte Adresse, keine erfundenen Angaben", () => {
        const home = pageMeta("/", data);
        expect(home.title).toContain("Feuerwehr Hausmannstätten");
        expect(home.description).toContain("Graz-Umgebung");
        const [org, site] = siteJsonLd("https://ff-hausmannstaetten.at") as Record<string, any>[];
        expect(org["@type"]).toBe("FireStation");
        expect(org.address).toMatchObject({ streetAddress: "Dorfstraße 15", postalCode: "8071", addressLocality: "Hausmannstätten" });
        expect(org.email).toBe("ff.hausmannstaetten@bfvgu.at");
        expect(org).not.toHaveProperty("telephone");
        expect(org).not.toHaveProperty("openingHours");
        expect(org).not.toHaveProperty("foundingDate");
        expect(site["@type"]).toBe("WebSite");
    });

    it("Planspiel: beschreibt nur, was die Seite bietet (Plattform im Aufbau, externer Link)", () => {
        const p = pageMeta("/planspiel", data);
        expect(p.title).toContain("Feuerwehr-Planspiel");
        expect(p.links?.some((l) => l.path.startsWith("https://planspiel."))).toBe(true);
        expect(p.links?.some((l) => l.path === "/quiz")).toBe(true);
    });

    it("Breadcrumbs als strukturierte Daten auf Unterseiten", () => {
        const level = pageMeta("/quiz/sanlp/gold", data);
        const crumbs = level.jsonLd.find((x) => x["@type"] === "BreadcrumbList") as { itemListElement: { name: string }[] };
        expect(crumbs.itemListElement.map((c) => c.name)).toEqual(["Start", "Quiz", "Sanitätsleistungsprüfung", "Gold"]);
        expect(level.jsonLd.some((x) => x["@type"] === "LearningResource")).toBe(true);
    });
});
