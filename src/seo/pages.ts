import { BEWERBE, byName } from "../data/quizzes/bewerbe";
import { PLANSPIEL } from "../config/planspiel";
import { Competition, SubCompetition } from "../quiz/types";
import { DEFAULT_SITE_URL, QUIZ_SEO, SITE } from "./config";

/**
 * SEO-Angaben je Route: Titel, Beschreibung, Canonical, Indexierung,
 * Breadcrumbs, strukturierte Daten und der Inhalt für Besucher ohne
 * JavaScript. Läuft im Browser (SeoManager) und beim Build (Vorrendern,
 * Sitemap) - deshalb reine Funktionen ohne Browser- oder Node-APIs.
 *
 * Neue Seite: Eintrag in STATIC ergänzen. Neue Quiz-Bewerbe und Stufen
 * entstehen automatisch aus bewerbe.ts.
 */

export interface QuizLevelInfo {
    count: number;
    sections: string[];
    hasOpen: boolean;
}

export interface SeoData {
    /** Fragen je Stufe, Schlüssel "bewerb/stufe". */
    quiz?: Record<string, QuizLevelInfo>;
    vehicles?: { slug: string; short: string; name: string; description?: string }[];
    posts?: Record<string, { title: string; description?: string; date?: string }>;
}

export interface Crumb {
    name: string;
    path: string;
}

export interface PageLink {
    label: string;
    path: string;
    note?: string;
}

export interface PageMeta {
    /** Canonical-Pfad (ohne Domain). */
    path: string;
    title: string;
    description: string;
    noindex?: boolean;
    /** Sichtbare Hauptüberschrift der Seite (für den Inhalt ohne JavaScript). */
    heading: string;
    breadcrumbs: Crumb[];
    jsonLd: Record<string, unknown>[];
    links?: PageLink[];
    image?: string;
}

const BRAND = ` | ${SITE.shortName}`;
const FREE = "Kostenlos und ohne Anmeldung";
const SOURCE = "Fragen aus Unterlagen des LFV Steiermark";

export const absoluteUrl = (path: string, siteUrl = DEFAULT_SITE_URL) => siteUrl.replace(/\/+$/, "") + (path === "/" ? "/" : path);

/** Beschreibung auf ca. 160 Zeichen kürzen, am Wortende. */
export const clip = (text: string, max = 160) => {
    const t = text.replace(/\s+/g, " ").trim();
    if (t.length <= max) return t;
    const cut = t.slice(0, max - 1);
    return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:–-]$/, "") + "…";
};

const listJoin = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} & ${items[items.length - 1]}`);

const HOME: Crumb = { name: "Start", path: "/" };

interface StaticPage {
    title: string;
    heading: string;
    description: string;
    crumb: string;
    links?: PageLink[];
}

const STATIC: Record<string, StaticPage> = {
    "/": {
        title: `${SITE.name} – Einsätze, Mannschaft & Fahrzeuge`,
        heading: SITE.name,
        crumb: "Start",
        description: `Die Freiwillige Feuerwehr Hausmannstätten im ${SITE.region}: aktuelle Einsätze und Tätigkeiten, Mannschaft, Fahrzeuge und Geschichte – dazu ein Feuerwehr-Quiz mit Bewerbsfragen.`,
    },
    "/einsaetzeUndTaetigkeiten": {
        title: `Einsätze & Tätigkeiten${BRAND}`,
        heading: "Einsätze & Tätigkeiten",
        crumb: "Einsätze & Tätigkeiten",
        description: "Aktuelle Einsätze, Übungen und Tätigkeiten der Freiwilligen Feuerwehr Hausmannstätten mit Berichten – nach Art und Jahr filterbar.",
    },
    "/mannschaft": {
        title: `Mannschaft${BRAND}`,
        heading: "Unsere Mannschaft",
        crumb: "Mannschaft",
        description: "Kommando, Zugskommandanten, Beauftragte und Mitglieder der Freiwilligen Feuerwehr Hausmannstätten.",
    },
    "/fahrzeuge": {
        title: `Fahrzeuge & Fuhrpark${BRAND}`,
        heading: "Unsere Fahrzeuge",
        crumb: "Fahrzeuge",
        description: "Die Einsatzfahrzeuge der Freiwilligen Feuerwehr Hausmannstätten mit ihren Aufgaben im Einsatz und technischen Daten.",
    },
    "/geschichte": {
        title: `Geschichte & Chronik${BRAND}`,
        heading: "Unsere Geschichte",
        crumb: "Geschichte",
        description: "Die Chronik der Freiwilligen Feuerwehr Hausmannstätten: von der Gründung über die erste Motorspritze bis heute – mit historischen Bildern.",
    },
    "/feuerwehrhaus": {
        title: `Unser Feuerwehrhaus in Hausmannstätten${BRAND}`,
        heading: "Unser Feuerwehrhaus",
        crumb: "Feuerwehrhaus",
        description: "Das Feuerwehrhaus der FF Hausmannstätten in der Dorfstraße 15: Außenansicht, Fahrzeughalle, Kommandoraum, Schulungs- und Aufenthaltsraum und Umkleiden – mit Rundgang und Fahrzeughalle zum Entdecken.",
    },
    "/events": {
        title: `Veranstaltungen & Events${BRAND}`,
        heading: "Events",
        crumb: "Events",
        description: "Bevorstehende Veranstaltungen und Events der Freiwilligen Feuerwehr Hausmannstätten.",
    },
    "/kontakt": {
        title: `Kontakt – Dorfstraße 15, Hausmannstätten${BRAND}`,
        heading: "Kontakt",
        crumb: "Kontakt",
        description: "So erreichen Sie die Freiwillige Feuerwehr Hausmannstätten: Dorfstraße 15, 8071 Hausmannstätten, E-Mail und Ansprechpartner. Im Notfall: Feuerwehr-Notruf 122.",
    },
    "/impressum": {
        title: `Impressum & Datenschutz${BRAND}`,
        heading: "Impressum",
        crumb: "Impressum",
        description: "Impressum und Datenschutzerklärung der Website der Freiwilligen Feuerwehr Hausmannstätten.",
    },
    "/planspiel": {
        title: `Feuerwehr-Planspiel: Einsatzlagen digital & interaktiv üben${BRAND}`,
        heading: "Feuerwehrplanspiele. Digital. Interaktiv.",
        crumb: "Planspiel",
        description:
            "Digitale Feuerwehrplanspiele: Einsatzlagen durchspielen, ohne dass ein Fahrzeug ausrückt – Lage erfassen, Kräfte einteilen, Entscheidungen treffen. Für Feuerwehrmitglieder in ganz Österreich" +
            (PLANSPIEL.status === "preview" ? ", Plattform im Aufbau." : "."),
        links: [
            { label: "Zur Planspiel-Plattform", path: PLANSPIEL.url },
            { label: "Feuerwehr-Quiz: Bewerbsfragen üben", path: "/quiz" },
        ],
    },
};

/** Hauptnavigation für den Inhalt ohne JavaScript. */
const NAV: PageLink[] = [
    { label: "Start", path: "/" },
    { label: "Einsätze & Tätigkeiten", path: "/einsaetzeUndTaetigkeiten" },
    { label: "Mannschaft", path: "/mannschaft" },
    { label: "Fahrzeuge", path: "/fahrzeuge" },
    { label: "Geschichte", path: "/geschichte" },
    { label: "Feuerwehrhaus", path: "/feuerwehrhaus" },
    { label: "Events", path: "/events" },
    { label: "Feuerwehr-Quiz", path: "/quiz" },
    { label: "Planspiel", path: "/planspiel" },
    { label: "Kontakt", path: "/kontakt" },
    { label: "Impressum", path: "/impressum" },
];
export const NAV_LINKS = NAV;

const breadcrumbLd = (crumbs: Crumb[], siteUrl: string) => ({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: absoluteUrl(c.path, siteUrl) })),
});

/* --------------------------------------------------------------- Quiz */

const quizKey = (c: Competition, s: SubCompetition) => `${c.id}/${s.id}`;
const levelPath = (c: Competition, s: SubCompetition) => `/quiz/${c.id}/${s.id}`;
const competitionPath = (c: Competition) => (c.subCompetitions.length === 1 ? levelPath(c, c.subCompetitions[0]) : `/quiz/${c.id}`);

/** „Funkleistungsabzeichen (FULA)“ bzw. „Wissenstest“. */
const fullName = (c: Competition) => QUIZ_SEO[c.id]?.label ?? (c.short !== c.name ? `${c.name} (${c.short})` : c.name);
/** Sichtbare Überschrift der Stufen-Seite (wie QuizSetup). */
const levelHeading = (c: Competition, s: SubCompetition) => (c.subCompetitions.length > 1 ? `${c.name} ${s.name}` : c.name);
/** „FULA Bronze“, „WWLB Gold“ (nicht „WWLB Gold Gold“), „GAB1“. */
const levelShort = (c: Competition, s: SubCompetition) => (s.level === "gesamt" || c.short.endsWith(s.name) ? c.short : `${c.short} ${s.name}`);
/** Thema hinter dem Gedankenstrich im Titel: „Funkleistungsabzeichen“, „Feuerwehrjugend“ … */
const topicOf = (c: Competition) => QUIZ_SEO[c.id]?.topic ?? (c.short !== c.name ? c.name : "Feuerwehr");

const filledLevels = (c: Competition, data: SeoData) => c.subCompetitions.filter((s) => !data.quiz || (data.quiz[quizKey(c, s)]?.count ?? 0) > 0);

const quizHome = (data: SeoData, siteUrl: string): PageMeta => {
    const active = BEWERBE.filter((c) => filledLevels(c, data).length > 0);
    const names = active.map((c) => c.short);
    const crumbs = [HOME, { name: "Quiz", path: "/quiz" }];
    return {
        path: "/quiz",
        title: `Feuerwehr-Quiz: Bewerbsfragen & Fragenkataloge online üben${BRAND}`,
        heading: "Feuerwehr-Quiz",
        description: clip(`${FREE}: Fragenkataloge für ${listJoin(names)} online üben – Lernmodus, Zufallsquiz und Prüfungssimulation. ${SOURCE}.`, 300),
        breadcrumbs: crumbs,
        jsonLd: [breadcrumbLd(crumbs, siteUrl)],
        links: [...BEWERBE].sort(byName).map((c) => ({ label: fullName(c), path: competitionPath(c), note: filledLevels(c, data).length ? undefined : "in Vorbereitung" })),
    };
};

const quizCompetition = (c: Competition, data: SeoData, siteUrl: string): PageMeta => {
    const levels = filledLevels(c, data);
    const crumbs = [HOME, { name: "Quiz", path: "/quiz" }, { name: c.name, path: `/quiz/${c.id}` }];
    const counts = levels.map((s) => (data.quiz ? `${s.name} (${data.quiz[quizKey(c, s)].count} Fragen)` : s.name));
    return {
        path: `/quiz/${c.id}`,
        title: `${c.short} Fragen online üben – ${topicOf(c)}${BRAND}`,
        heading: c.name,
        description: levels.length
            ? clip(`${fullName(c)}: Fragen für ${listJoin(counts)} online üben – im Lernmodus, als Zufallsquiz oder Prüfungssimulation. ${FREE}.`, 300)
            : clip(`${fullName(c)}: ${c.subCompetitions[0].emptyNote ?? "Die Fragen werden ergänzt."}`),
        noindex: levels.length === 0,
        breadcrumbs: crumbs,
        jsonLd: [breadcrumbLd(crumbs, siteUrl)],
        links: [
            ...c.subCompetitions.map((s) => ({ label: levelHeading(c, s), path: levelPath(c, s), note: levels.includes(s) ? undefined : "in Vorbereitung" })),
            { label: "Alle Bewerbe im Feuerwehr-Quiz", path: "/quiz" },
        ],
    };
};

const quizLevel = (c: Competition, s: SubCompetition, data: SeoData, siteUrl: string): PageMeta => {
    const info = data.quiz?.[quizKey(c, s)];
    const empty = !!data.quiz && (!info || info.count === 0);
    const multi = c.subCompetitions.length > 1;
    const crumbs = [HOME, { name: "Quiz", path: "/quiz" }, ...(multi ? [{ name: c.name, path: `/quiz/${c.id}` }] : []), { name: multi ? s.name : c.name, path: levelPath(c, s) }];
    const short = levelShort(c, s);
    const topic = topicOf(c);
    const exam = s.exam?.passCount !== undefined ? ` (laut Richtlinie ${s.exam.questionCount} Fragen, mindestens ${s.exam.passCount} richtig)` : "";
    const subject = multi ? (QUIZ_SEO[c.id]?.label ? `${c.name} ${s.name} – ${QUIZ_SEO[c.id]!.label}` : `${fullName(c)} ${s.name}`) : fullName(c);
    const description = empty
        ? clip(`${subject}: ${s.emptyNote ?? "Für diese Stufe sind noch keine Fragen hinterlegt."}`)
        : clip(`${subject}: ${info ? `alle ${info.count} Fragen` : "Fragen"} online üben – Lernmodus, Zufallsquiz und Prüfungssimulation${exam}. ${FREE}. ${SOURCE}.`, 300);
    const title = empty ? `${short} – ${topic} (in Vorbereitung)${BRAND}` : `${short} Fragen online üben – ${topic}${BRAND}`;
    const jsonLd: Record<string, unknown>[] = [breadcrumbLd(crumbs, siteUrl)];
    if (!empty) {
        jsonLd.push({
            "@context": "https://schema.org",
            "@type": "LearningResource",
            name: `${levelHeading(c, s)} – Fragen online üben`,
            description,
            url: absoluteUrl(levelPath(c, s), siteUrl),
            inLanguage: SITE.language,
            learningResourceType: "Quiz",
            isAccessibleForFree: true,
            ...(s.level !== "gesamt" ? { educationalLevel: s.name } : {}),
            ...(info?.sections.length ? { teaches: info.sections } : {}),
            about: c.name,
            provider: { "@type": "Organization", name: SITE.name, url: absoluteUrl("/", siteUrl) },
        });
    }
    return {
        path: levelPath(c, s),
        title,
        heading: levelHeading(c, s),
        description,
        noindex: empty,
        breadcrumbs: crumbs,
        jsonLd,
        links: [
            ...(multi ? c.subCompetitions.filter((x) => x !== s).map((x) => ({ label: levelHeading(c, x), path: levelPath(c, x) })) : []),
            ...(multi ? [{ label: `${c.name}: alle Stufen`, path: `/quiz/${c.id}` }] : []),
            { label: "Alle Bewerbe im Feuerwehr-Quiz", path: "/quiz" },
        ],
    };
};

/* ------------------------------------------------------------ Auflösung */

const notFound = (path: string): PageMeta => ({
    path,
    title: `Seite nicht gefunden${BRAND}`,
    heading: "Seite nicht gefunden",
    description: "Diese Seite gibt es nicht (mehr). Über die Startseite finden Sie alle Inhalte der Freiwilligen Feuerwehr Hausmannstätten.",
    noindex: true,
    breadcrumbs: [HOME],
    jsonLd: [],
    links: NAV,
});

export const normalizePath = (pathname: string) => {
    const p = ("/" + pathname.split(/[?#]/)[0]).replace(/\/{2,}/g, "/").replace(/(.)\/+$/, "$1");
    return p || "/";
};

export const pageMeta = (pathname: string, data: SeoData = {}, siteUrl = DEFAULT_SITE_URL): PageMeta => {
    const path = normalizePath(pathname);
    const parts = path.split("/").filter(Boolean);

    const st = STATIC[path];
    if (st) {
        const crumbs = path === "/" ? [HOME] : [HOME, { name: st.crumb, path }];
        let description = st.description;
        if (path === "/fahrzeuge" && data.vehicles?.length) description = `Die Einsatzfahrzeuge der Freiwilligen Feuerwehr Hausmannstätten – ${listJoin(data.vehicles.map((v) => v.short))} – mit Aufgaben im Einsatz und technischen Daten.`;
        return {
            path,
            title: st.title,
            heading: st.heading,
            description: clip(description, 300),
            breadcrumbs: crumbs,
            jsonLd: path === "/" ? [] : [breadcrumbLd(crumbs, siteUrl)],
            links: st.links ?? (path === "/fahrzeuge" && data.vehicles ? data.vehicles.map((v) => ({ label: `${v.short} – ${v.name}`, path: `/fahrzeuge/${v.slug}` })) : undefined),
        };
    }

    if (parts[0] === "fahrzeuge" && parts.length === 2) {
        const v = data.vehicles?.find((x) => x.slug === parts[1]);
        const crumbs = [HOME, { name: "Fahrzeuge", path: "/fahrzeuge" }, { name: v?.short ?? parts[1], path }];
        if (data.vehicles && !v) return notFound(path);
        return {
            path,
            title: v ? `${v.short} – ${v.name}${BRAND}` : `Fahrzeug${BRAND}`,
            heading: v?.short ?? "Fahrzeug",
            description: clip(v?.description ? `${v.short} (${v.name}) der FF Hausmannstätten: ${v.description}` : "Einsatzfahrzeug der Freiwilligen Feuerwehr Hausmannstätten."),
            breadcrumbs: crumbs,
            jsonLd: [breadcrumbLd(crumbs, siteUrl)],
            links: [{ label: "Alle Fahrzeuge", path: "/fahrzeuge" }],
        };
    }

    if (parts[0] === "taetigkeit" && parts.length === 2) {
        const post = data.posts?.[parts[1]];
        const crumbs = [HOME, { name: "Einsätze & Tätigkeiten", path: "/einsaetzeUndTaetigkeiten" }, { name: post?.title ?? "Bericht", path }];
        return {
            path,
            title: post ? `${post.title}${BRAND}` : `Einsatzbericht${BRAND}`,
            heading: post?.title ?? "Einsatzbericht",
            description: clip(post?.description || (post ? `${post.title} – Bericht der Freiwilligen Feuerwehr Hausmannstätten.` : "Bericht der Freiwilligen Feuerwehr Hausmannstätten.")),
            breadcrumbs: crumbs,
            jsonLd: [breadcrumbLd(crumbs, siteUrl)],
            links: [{ label: "Alle Einsätze & Tätigkeiten", path: "/einsaetzeUndTaetigkeiten" }],
        };
    }

    if (parts[0] === "quiz") {
        if (parts.length === 1) return quizHome(data, siteUrl);
        const c = BEWERBE.find((x) => x.id === parts[1]);
        if (!c) return notFound(path);
        if (parts.length === 2) {
            // Bewerbe mit nur einer Stufe leiten direkt auf die Stufe weiter.
            if (c.subCompetitions.length === 1) return { ...quizLevel(c, c.subCompetitions[0], data, siteUrl) };
            return quizCompetition(c, data, siteUrl);
        }
        const s = c.subCompetitions.find((x) => x.id === parts[2]);
        if (!s) return notFound(path);
        if (parts.length === 3) return quizLevel(c, s, data, siteUrl);
        if (parts.length === 4 && (parts[3] === "durchgang" || parts[3] === "ergebnis")) {
            const level = quizLevel(c, s, data, siteUrl);
            // Persönlicher Durchgang bzw. Auswertung: nicht indexieren, Canonical auf die Stufe.
            return { ...level, title: `${parts[3] === "durchgang" ? "Durchgang" : "Auswertung"} – ${levelHeading(c, s)}${BRAND}`, noindex: true, jsonLd: [] };
        }
    }
    return notFound(path);
};

/** Alle Seiten, die in Sitemap und Vorrendern gehören (indexierbar). */
export const indexablePaths = (data: SeoData): string[] => {
    const paths = Object.keys(STATIC);
    paths.push("/quiz");
    for (const c of BEWERBE) {
        if (c.subCompetitions.length > 1 && filledLevels(c, data).length) paths.push(`/quiz/${c.id}`);
        for (const s of filledLevels(c, data)) paths.push(levelPath(c, s));
    }
    for (const v of data.vehicles ?? []) paths.push(`/fahrzeuge/${v.slug}`);
    for (const id of Object.keys(data.posts ?? {})) paths.push(`/taetigkeit/${id}`);
    return paths;
};

/** Seiten, die vorgerendert werden, aber nicht in die Sitemap gehören (noindex). */
export const noindexPaths = (): string[] =>
    BEWERBE.flatMap((c) => [...(c.subCompetitions.length > 1 ? [`/quiz/${c.id}`] : []), ...c.subCompetitions.map((s) => levelPath(c, s))]);

/** Strukturdaten für alle Seiten: Feuerwehr (Organisation) und Website. */
export const siteJsonLd = (siteUrl = DEFAULT_SITE_URL) => [
    {
        "@context": "https://schema.org",
        "@type": "FireStation",
        "@id": absoluteUrl("/", siteUrl) + "#feuerwehr",
        name: SITE.name,
        alternateName: SITE.shortName,
        url: absoluteUrl("/", siteUrl),
        logo: absoluteUrl(SITE.logo, siteUrl),
        image: absoluteUrl(SITE.image, siteUrl),
        email: SITE.email,
        address: { "@type": "PostalAddress", ...SITE.address },
        areaServed: { "@type": "Place", name: "Hausmannstätten" },
        sameAs: SITE.sameAs,
    },
    {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "@id": absoluteUrl("/", siteUrl) + "#website",
        name: SITE.name,
        alternateName: SITE.shortName,
        url: absoluteUrl("/", siteUrl),
        inLanguage: SITE.language,
        publisher: { "@id": absoluteUrl("/", siteUrl) + "#feuerwehr" },
    },
];
