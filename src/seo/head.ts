import { absoluteUrl, PageMeta } from "./pages";
import { SITE } from "./config";

/**
 * Überträgt die SEO-Angaben einer Seite in den <head>. Vorhandene Tags
 * (aus dem vorgerenderten HTML) werden aktualisiert, nicht verdoppelt.
 */
const upsert = (selector: string, create: () => HTMLElement, apply: (el: HTMLElement) => void) => {
    let el = document.head.querySelector<HTMLElement>(selector);
    if (!el) {
        el = create();
        document.head.appendChild(el);
    }
    apply(el);
};

const meta = (attr: "name" | "property", key: string, content: string) =>
    upsert(
        `meta[${attr}="${key}"]`,
        () => {
            const m = document.createElement("meta");
            m.setAttribute(attr, key);
            return m;
        },
        (el) => el.setAttribute("content", content)
    );

export const applyHead = (page: PageMeta, siteUrl: string) => {
    const url = absoluteUrl(page.path, siteUrl);
    document.title = page.title;
    meta("name", "description", page.description);
    meta("name", "robots", page.noindex ? "noindex, follow" : "index, follow, max-image-preview:large");
    upsert(
        'link[rel="canonical"]',
        () => {
            const l = document.createElement("link");
            l.setAttribute("rel", "canonical");
            return l;
        },
        (el) => el.setAttribute("href", url)
    );
    meta("property", "og:title", page.title);
    meta("property", "og:description", page.description);
    meta("property", "og:url", url);
    meta("property", "og:image", absoluteUrl(page.image ?? SITE.image, siteUrl));
    meta("name", "twitter:title", page.title);
    meta("name", "twitter:description", page.description);
    upsert(
        "script#ld-page",
        () => {
            const s = document.createElement("script");
            s.id = "ld-page";
            s.type = "application/ld+json";
            return s;
        },
        (el) => {
            el.textContent = page.jsonLd.length ? JSON.stringify(page.jsonLd.length === 1 ? page.jsonLd[0] : page.jsonLd) : "[]";
        }
    );
};
