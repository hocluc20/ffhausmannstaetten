import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import { BEWERBE } from "../src/data/quizzes/bewerbe";
import { parseQuizText } from "../src/quiz/parser";
import { FALLBACK_VEHICLES } from "../src/data/vehicles";
import { DEFAULT_SITE_URL, SITE } from "../src/seo/config";
import { absoluteUrl, indexablePaths, NAV_LINKS, noindexPaths, pageMeta, PageMeta, QuizLevelInfo, SeoData, siteJsonLd } from "../src/seo/pages";

/**
 * SEO beim Build:
 *  - eine vorgerenderte HTML-Datei je Seite (eigener Titel, Beschreibung,
 *    Canonical, Robots, Open Graph, strukturierte Daten und Inhalt für
 *    Besucher ohne JavaScript) - z. B. build/quiz/fula/bronze.html,
 *  - sitemap.xml, robots.txt und 404.html.
 * Die Regeln stehen in src/seo/pages.ts (dieselben wie im Browser).
 *
 * Im Entwicklungsserver ergänzt transformIndexHtml nur die Angaben der
 * Startseite; die übrigen Seiten setzt dort der SeoManager.
 */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const json = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
const HEAD = /<!--seo:head-->[\s\S]*?<!--\/seo:head-->/;
const BODY = /<!--seo:body-->[\s\S]*?<!--\/seo:body-->/;

interface Env {
    siteUrl: string;
    apiBase?: string;
    verification?: string;
}

const headTags = (page: PageMeta, env: Env, withVerification: boolean) => {
    const url = absoluteUrl(page.path, env.siteUrl);
    const image = absoluteUrl(page.image ?? SITE.image, env.siteUrl);
    const ld = page.jsonLd.length ? (page.jsonLd.length === 1 ? page.jsonLd[0] : page.jsonLd) : [];
    return [
        "<!--seo:head-->",
        `<title>${esc(page.title)}</title>`,
        `<meta name="description" content="${esc(page.description)}" />`,
        `<meta name="robots" content="${page.noindex ? "noindex, follow" : "index, follow, max-image-preview:large"}" />`,
        `<link rel="canonical" href="${esc(url)}" />`,
        `<meta property="og:type" content="website" />`,
        `<meta property="og:site_name" content="${esc(SITE.name)}" />`,
        `<meta property="og:locale" content="${SITE.locale}" />`,
        `<meta property="og:title" content="${esc(page.title)}" />`,
        `<meta property="og:description" content="${esc(page.description)}" />`,
        `<meta property="og:url" content="${esc(url)}" />`,
        `<meta property="og:image" content="${esc(image)}" />`,
        `<meta property="og:image:alt" content="${esc(SITE.imageAlt)}" />`,
        `<meta name="twitter:card" content="summary_large_image" />`,
        `<meta name="twitter:title" content="${esc(page.title)}" />`,
        `<meta name="twitter:description" content="${esc(page.description)}" />`,
        ...(withVerification && env.verification ? [`<meta name="google-site-verification" content="${esc(env.verification)}" />`] : []),
        `<script type="application/ld+json" id="ld-site">${json(siteJsonLd(env.siteUrl))}</script>`,
        `<script type="application/ld+json" id="ld-page">${json(ld)}</script>`,
        "<!--/seo:head-->",
    ].join("\n    ");
};

const href = (p: string) => (/^https?:/.test(p) ? p : p);

/** Inhalt für Besucher und Crawler ohne JavaScript - gleicher Inhalt wie die Seite, nur schlicht. */
const bodyContent = (page: PageMeta) => {
    const crumbs = page.breadcrumbs.length > 1 ? `<nav aria-label="Brotkrumen"><ol>${page.breadcrumbs.map((c) => `<li><a href="${esc(c.path)}">${esc(c.name)}</a></li>`).join("")}</ol></nav>` : "";
    const links = page.links?.length ? `<ul>${page.links.map((l) => `<li><a href="${esc(href(l.path))}">${esc(l.label)}</a>${l.note ? ` (${esc(l.note)})` : ""}</li>`).join("")}</ul>` : "";
    const a = SITE.address;
    return [
        "<!--seo:body-->",
        `<noscript><div class="nojs">`,
        `<p class="nojs-hint">Diese Website nutzt JavaScript für Quiz, Bildergalerien und Animationen. Die wichtigsten Inhalte finden Sie auch hier.</p>`,
        `<header><a href="/">${esc(SITE.name)}</a></header>`,
        crumbs,
        `<main><h1>${esc(page.heading)}</h1><p>${esc(page.description)}</p>${links}</main>`,
        `<footer><address>${esc(SITE.name)}, ${esc(a.streetAddress)}, ${esc(a.postalCode)} ${esc(a.addressLocality)} · <a href="mailto:${SITE.email}">${SITE.email}</a> · Notruf 122</address>`,
        `<nav aria-label="Seiten"><ul>${NAV_LINKS.map((l) => `<li><a href="${esc(l.path)}">${esc(l.label)}</a></li>`).join("")}</ul></nav></footer>`,
        `</div></noscript>`,
        "<!--/seo:body-->",
    ].join("\n    ");
};

const render = (template: string, page: PageMeta, env: Env, withVerification = false) =>
    template.replace(HEAD, () => headTags(page, env, withVerification)).replace(BODY, () => bodyContent(page));

const stripTags = (html: string) =>
    html
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&#8211;|&ndash;/g, "–")
        .replace(/&#8222;|&#8220;|&#8221;|&quot;/g, "\"")
        .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
        .replace(/\s+/g, " ")
        .trim();

const getJson = async (url: string) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    return res.json();
};

/** Daten für Titel/Beschreibungen: Fragenanzahl aus den TXT-Dateien, Fahrzeuge/Berichte aus der API. */
const collectData = async (root: string, env: Env) => {
    const quiz: Record<string, QuizLevelInfo> = {};
    const lastmod: Record<string, string> = {};
    for (const c of BEWERBE) {
        for (const s of c.subCompetitions) {
            const file = path.join(root, "src/data/quizzes", s.file);
            const parsed = parseQuizText(fs.readFileSync(file, "utf8"), s.file);
            if (parsed.issues.length) throw new Error(`Fehler in ${s.file}: ${parsed.issues.map((i) => `Zeile ${i.line}: ${i.message}`).join("; ")}`);
            const qs = parsed.questions;
            quiz[`${c.id}/${s.id}`] = { count: qs.length, sections: [...new Set(qs.map((q) => q.chapter).filter(Boolean))] as string[], hasOpen: qs.some((q) => q.type === "open") };
            lastmod[`/quiz/${c.id}/${s.id}`] = fs.statSync(file).mtime.toISOString().slice(0, 10);
        }
    }
    const data: SeoData = { quiz, vehicles: FALLBACK_VEHICLES.map((v) => ({ slug: v.slug, short: v.short, name: v.name, description: v.description })) };
    const notes: string[] = [];
    if (env.apiBase) {
        try {
            const vehicles = (await getJson(`${env.apiBase}/vehicles`)) as { slug: string; short: string; name: string; description?: string }[];
            if (Array.isArray(vehicles) && vehicles.length && vehicles.every((v) => v.slug && v.short)) {
                data.vehicles = vehicles.map((v) => ({ slug: v.slug, short: v.short, name: v.name, description: v.description }));
            }
        } catch (e) {
            notes.push(`Fahrzeuge aus der API nicht erreichbar (${(e as Error).message}) – mitgelieferter Fuhrpark verwendet.`);
        }
        try {
            const posts = (await getJson(`${env.apiBase}/posts?per_page=100`)) as { id: number; title?: { rendered?: string }; content?: { rendered?: string }; modified?: string }[];
            data.posts = {};
            for (const p of posts) {
                const title = stripTags(p.title?.rendered ?? "");
                if (!title) continue;
                data.posts[String(p.id)] = { title, description: stripTags(p.content?.rendered ?? "").slice(0, 300) };
                if (p.modified) lastmod[`/taetigkeit/${p.id}`] = p.modified.slice(0, 10);
            }
        } catch (e) {
            notes.push(`Berichte aus der API nicht erreichbar (${(e as Error).message}) – Einsatzberichte werden nur im Browser geladen.`);
        }
    }
    return { data, lastmod, notes };
};

const sitemap = (paths: string[], lastmod: Record<string, string>, siteUrl: string) =>
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    paths.map((p) => `  <url><loc>${esc(absoluteUrl(p, siteUrl))}</loc>${lastmod[p] ? `<lastmod>${lastmod[p]}</lastmod>` : ""}</url>`).join("\n") +
    `\n</urlset>\n`;

const robots = (siteUrl: string) =>
    [
        "# Alle öffentlichen Seiten dürfen indexiert werden.",
        "User-agent: *",
        "Allow: /",
        "# Persönliche Quiz-Durchgänge und Auswertungen haben keinen eigenen Inhalt.",
        "Disallow: /*/durchgang$",
        "Disallow: /*/ergebnis$",
        "",
        `Sitemap: ${absoluteUrl("/sitemap.xml", siteUrl)}`,
        "",
    ].join("\n");

export const seoBuild = (env: { siteUrl?: string; apiBase?: string; verification?: string }): Plugin => {
    const resolved: Env = { siteUrl: (env.siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, ""), apiBase: env.apiBase?.replace(/\/+$/, ""), verification: env.verification };
    let outDir = "";
    let root = "";
    return {
        name: "ff-seo",
        configResolved(config) {
            root = config.root;
            outDir = path.resolve(config.root, config.build.outDir);
        },
        // Startseiten-Angaben direkt in index.html (Dev-Server und Build).
        transformIndexHtml: {
            order: "post",
            handler: (html) => render(html, pageMeta("/", {}, resolved.siteUrl), resolved, true),
        },
        async closeBundle() {
            if (!outDir || !fs.existsSync(path.join(outDir, "index.html"))) return;
            const template = fs.readFileSync(path.join(outDir, "index.html"), "utf8");
            const { data, lastmod, notes } = await collectData(root, resolved);
            const indexable = indexablePaths(data);
            const pages = [...new Set([...indexable, ...noindexPaths()])];
            for (const p of pages) {
                const page = pageMeta(p, data, resolved.siteUrl);
                const file = p === "/" ? path.join(outDir, "index.html") : path.join(outDir, `${p.slice(1)}.html`);
                fs.mkdirSync(path.dirname(file), { recursive: true });
                fs.writeFileSync(file, render(template, page, resolved, p === "/"));
            }
            const missing = pageMeta("/__404__", data, resolved.siteUrl);
            fs.writeFileSync(path.join(outDir, "404.html"), render(template, missing, resolved));
            const listed = indexable.filter((p) => !pageMeta(p, data, resolved.siteUrl).noindex);
            fs.writeFileSync(path.join(outDir, "sitemap.xml"), sitemap(listed, lastmod, resolved.siteUrl));
            fs.writeFileSync(path.join(outDir, "robots.txt"), robots(resolved.siteUrl));
            console.log(`\nSEO: ${pages.length} Seiten vorgerendert, ${listed.length} in sitemap.xml (${resolved.siteUrl}).`);
            for (const n of notes) console.log(`SEO-Hinweis: ${n}`);
        },
    };
};
