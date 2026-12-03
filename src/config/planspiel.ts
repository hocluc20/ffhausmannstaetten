/**
 * Planspiel-Plattform.
 *
 * Eigenständiges Projekt mit eigener Datenbank, auf demselben Server unter
 * planspiel.<Domain der Website>. Registrierung und Durchführung der
 * Planspiele finden ausschließlich dort statt; Links öffnen einen neuen Tab.
 *
 * Die Adresse kommt beim Build aus VITE_PLANSPIEL_URL (deploy/web.Dockerfile
 * leitet sie aus der Domain ab) - beim Domainwechsel wandert sie mit.
 */
// Im Browser über Vite (import.meta.env), beim Vorrendern der Seiten in Node
// (scripts/seo-build.ts, Tests) über process.env - dort gibt es import.meta.env nicht.
const nodeEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
const configuredUrl = import.meta.env?.VITE_PLANSPIEL_URL || nodeEnv?.VITE_PLANSPIEL_URL;

export const PLANSPIEL = {
    url: configuredUrl || "https://planspiel.ff-hausmannstaetten.at",
    status: "live" as "preview" | "live",
};
