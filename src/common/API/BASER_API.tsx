/**
 * author: simon
 * date: 29.11.2024
 * project: ffhausmannstaetten
 * package_name:
 **/
import {ICategory, OperationKind} from "../models/ICategory";
import {IPost} from "../models/IPost";
import {ContactPerson, DEFAULT_SETTINGS, ISettings} from "../models/ISettings";
import {IMember} from "../models/IMember";
import {IVehicleDetail} from "../models/IVehicleDetail";
import {IResponsiveImage} from "../models/IImage";
import {filterPhotosFromContent} from "../bl/FilterFunctions";

/**
 * Basis-URL der WordPress-REST-API.
 *
 * Über REACT_APP_API_BASE konfigurierbar, damit Staging und Produktion sich
 * unterscheiden können. Der Fallback ist bewusst HTTPS: über HTTP werden die
 * Requests von jeder HTTPS-Seite als Mixed Content blockiert.
 */
const BASE_URL =
    import.meta.env.REACT_APP_API_BASE?.replace(/\/+$/, "") ??
    "http://ff-hausmann.bplaced.net/index.php/wp-json/wp/v2";

/** Requests brechen ab, statt die Seite unbegrenzt im Ladezustand zu lassen. */
const REQUEST_TIMEOUT_MS = 10_000;

export class ApiError extends Error {
    constructor(message: string, readonly status?: number) {
        super(message);
        this.name = "ApiError";
    }
}

const request = async <T, >(path: string): Promise<T> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
        const response = await fetch(`${BASE_URL}${path}`, {signal: controller.signal});
        if (!response.ok) {
            throw new ApiError(
                `Anfrage an ${path} fehlgeschlagen (HTTP ${response.status}).`,
                response.status
            );
        }
        return (await response.json()) as T;
    } catch (error) {
        if (error instanceof ApiError) throw error;
        if (error instanceof DOMException && error.name === "AbortError") {
            throw new ApiError(`Zeitüberschreitung bei der Anfrage an ${path}.`);
        }
        throw new ApiError(`Die Feuerwehr-Daten konnten nicht geladen werden.`);
    } finally {
        clearTimeout(timeout);
    }
};


/**
 * Mannschaft.
 *
 * Wie bei den Kennzahlen fehlertolerant: gegen eine alte WordPress-Instanz
 * gibt es diesen Endpunkt nicht. Dann bleibt die Liste leer und die Ansicht
 * greift auf ihre mitgelieferten Daten zurueck.
 */
export const fetchMembers = async (): Promise<IMember[]> => {
    try {
        const data = await request<any[]>("/members");
        return data.map((row) => ({
            id: row.id,
            name: row.name ?? "",
            rank: row.rank ?? "",
            function: row.function ?? "",
            team: row.team ?? "Mannschaft",
            sortOrder: row.sort_order ?? 0,
            portraitUrl: row.portrait_url ?? "",
        }));
    } catch {
        return [];
    }
};

/** Fuhrpark mit allen Angaben der Detailseite. */
export const fetchVehicles = async (): Promise<IVehicleDetail[]> => {
    try {
        const data = await request<any[]>("/vehicles");
        return data.map((row) => ({
            id: row.id,
            slug: row.slug,
            short: row.short ?? "",
            name: row.name ?? "",
            callSign: row.call_sign ?? "",
            description: row.description ?? "",
            specs: Array.isArray(row.specs) ? row.specs : [],
            tasks: Array.isArray(row.tasks) ? row.tasks : [],
            photos: Array.isArray(row.photos)
                ? row.photos.map((photo: any) => ({
                      url: photo?.url ?? "",
                      caption: photo?.caption ?? "",
                      image: toResponsiveImage(photo?.image, photo?.caption ?? ""),
                  }))
                : [],
            categoryId: row.category_id ?? 0,
            sortOrder: row.sort_order ?? 0,
        }));
    } catch {
        return [];
    }
};

/** meta.kind ist eine Erweiterung des eigenen Backends; WordPress liefert dort []. */
const readKind = (meta: any): OperationKind =>
    meta && !Array.isArray(meta) && meta.kind === "taetigkeit" ? "taetigkeit" : "einsatz";

export const fetchCategories = async (): Promise<ICategory[]> => {
    const data = await request<any[]>("/categories?per_page=100");
    return data.map(({id, name, slug, parent, description, meta}) => ({
        id,
        name,
        slug,
        parent,
        description,
        kind: readKind(meta),
    }));
};

/** Nur echte https-Adressen übernehmen; undefined = Standardwert. */
const socialUrl = (value: string | undefined, fallback: string) =>
    value === undefined ? fallback : /^https:\/\//.test(value) ? value : "";

const toNumber = (value: unknown, fallback: number): number => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};

/**
 * Kennzahlen der Startseite.
 *
 * Bewusst fehlertolerant: gegen eine alte WordPress-Instanz gibt es diesen
 * Endpunkt nicht. Dann gelten die Standardwerte, statt dass die Startseite
 * mit einer Fehlermeldung stehen bleibt.
 */
/** Kontaktperson aus den Einstellungen; fehlen die Schlüssel (altes Backend), die Standardwerte. */
const contactPerson = (data: Record<string, string>, key: string, fallback: ContactPerson): ContactPerson => ({
    name: data[`contact.${key}Name`] ?? fallback.name,
    role: data[`contact.${key}Role`] ?? fallback.role,
    phone: data[`contact.${key}Phone`] ?? fallback.phone,
    email: data[`contact.${key}Email`] ?? fallback.email,
});

export const fetchSettings = async (): Promise<ISettings> => {
    try {
        const data = await request<Record<string, string>>("/settings");
        return {
            members: toNumber(data["stats.members"], DEFAULT_SETTINGS.members),
            vehicles: toNumber(data["stats.vehicles"], DEFAULT_SETTINGS.vehicles),
            foundedYear: toNumber(data["stats.foundedYear"], DEFAULT_SETTINGS.foundedYear),
            // Fehlt der Schlüssel (altes Backend), bleibt die Seite sichtbar.
            membersVisible: data["pages.membersVisible"] !== "0",
            commander: {
                name: data["contact.commanderName"] ?? DEFAULT_SETTINGS.commander.name,
                role: data["contact.commanderRole"] ?? DEFAULT_SETTINGS.commander.role,
                phone: data["contact.commanderPhone"] ?? DEFAULT_SETTINGS.commander.phone,
                email: data["contact.commanderEmail"] ?? "",
            },
            deputy: contactPerson(data, "deputy", DEFAULT_SETTINGS.deputy),
            extraContact: contactPerson(data, "extra", DEFAULT_SETTINGS.extraContact),
            email: data["contact.email"] ?? DEFAULT_SETTINGS.email,
            social: {
                // Nur echte https-Adressen übernehmen.
                // Fehlt der Wert (z. B. ältere Backends), gelten die offiziellen
                // Profile; leer eingetragen = bewusst ausgeblendet.
                facebook: socialUrl(data["social.facebook"], DEFAULT_SETTINGS.social.facebook),
                instagram: socialUrl(data["social.instagram"], DEFAULT_SETTINGS.social.instagram),
            },
        };
    } catch {
        return {...DEFAULT_SETTINGS};
    }
};

/* ------------------------------------------- Geschichte, Haus, Termine */

export interface IHistoryEvent {
    id: number;
    year: string;
    title: string;
    body: string;
    image?: IResponsiveImage;
    imageCaption: string;
    /** Bild vollständig zeigen statt zuschneiden. */
    imageFull: boolean;
    placeholder: boolean;
}

export interface IHouseSection {
    id: number;
    title: string;
    body: string;
    images: (IResponsiveImage & { caption: string })[];
    placeholder: boolean;
}

export interface IEvent {
    id: number;
    title: string;
    description: string;
    location: string;
    startsAt: string;
    endsAt: string;
    allDay: boolean;
    flyer?: IResponsiveImage;
    revision: string;
    calendarUrl: string;
}

export const fetchHistory = async (): Promise<IHistoryEvent[]> => {
    const data = await request<any[]>("/history");
    return data.map((row) => ({
        id: row.id,
        year: row.year ?? "",
        title: row.title ?? "",
        body: row.body ?? "",
        image: toResponsiveImage(row.image, row.image_caption || row.title),
        imageCaption: row.image_caption ?? "",
        imageFull: row.image_full === true,
        placeholder: row.placeholder === true,
    }));
};

export const fetchHouse = async (): Promise<IHouseSection[]> => {
    const data = await request<any[]>("/house");
    return data.map((row) => ({
        id: row.id,
        title: row.title ?? "",
        body: row.body ?? "",
        images: (Array.isArray(row.images) ? row.images : [])
            .map((img: any) => {
                const image = toResponsiveImage(img.image, img.caption || row.title);
                return image ? { ...image, caption: img.caption ?? "" } : undefined;
            })
            .filter(Boolean),
        placeholder: row.placeholder === true,
    }));
};

/** Gerade beworbene Veranstaltungen; Fehler sind hier nie schlimm. */
export const fetchCurrentEvents = async (): Promise<IEvent[]> => {
    try {
        const data = await request<any[]>("/events/current");
        return data.map((row) => ({
            id: row.id,
            title: row.title ?? "",
            description: row.description ?? "",
            location: row.location ?? "",
            startsAt: row.starts_at ?? "",
            endsAt: row.ends_at ?? "",
            allDay: row.all_day === true,
            flyer: toResponsiveImage(row.flyer, `Flyer: ${row.title}`),
            revision: String(row.revision ?? ""),
            calendarUrl: typeof row.calendar_url === "string" ? row.calendar_url : "",
        }));
    } catch {
        return [];
    }
};

/**
 * Alle aktiven Veranstaltungen bis einschließlich ihres Veranstaltungstages
 * (Events-Seite). Anders als fetchCurrentEvents unabhängig vom
 * Bewerbungszeitraum; Fehler werden als Ladefehler weitergegeben.
 */
export const fetchUpcomingEvents = async (): Promise<IEvent[]> => {
    const data = await request<any[]>("/events/upcoming");
    return data.map((row) => ({
        id: row.id,
        title: row.title ?? "",
        description: row.description ?? "",
        location: row.location ?? "",
        startsAt: row.starts_at ?? "",
        endsAt: row.ends_at ?? "",
        allDay: row.all_day === true,
        flyer: toResponsiveImage(row.flyer, `Flyer: ${row.title}`),
        revision: String(row.revision ?? ""),
        calendarUrl: typeof row.calendar_url === "string" ? row.calendar_url : "",
    }));
};

export const getRenderedImage = async (mediaId: number): Promise<string | undefined> => {
    try {
        const data = await request<any>(`/media/${mediaId}`);
        return data?.guid?.rendered ?? undefined;
    } catch {
        // Ein fehlendes Medium darf nicht die gesamte Liste kippen.
        return undefined;
    }
};

/**
 * Liest das Beitragsbild aus der _embed-Antwort, damit pro Beitrag kein
 * zusätzlicher Request nötig ist.
 */
const embeddedImage = (post: any): string | undefined => {
    const media = post?._embedded?.["wp:featuredmedia"]?.[0];
    if (!media || media.code) return undefined;
    return (
        media.media_details?.sizes?.large?.source_url ??
        media.media_details?.sizes?.medium_large?.source_url ??
        media.source_url ??
        media.guid?.rendered ??
        undefined
    );
};

/**
 * Bild mit Varianten aus dem eigenen Backend (Feld ff_image bzw. ff_images).
 * Fehlt das Feld (WordPress, ältere Daten), gibt es undefined.
 */
const toResponsiveImage = (raw: any, fallbackAlt = ""): IResponsiveImage | undefined => {
    if (!raw || typeof raw.src !== "string" || !raw.src) return undefined;
    const sources = Array.isArray(raw.sources)
        ? raw.sources
              .filter((source: any) => typeof source?.type === "string" && typeof source?.srcset === "string")
              .map((source: any) => ({type: source.type, srcSet: source.srcset}))
        : undefined;
    return {
        src: raw.src,
        alt: typeof raw.alt === "string" && raw.alt ? raw.alt : fallbackAlt,
        width: Number(raw.width) || undefined,
        height: Number(raw.height) || undefined,
        sources: sources?.length ? sources : undefined,
        srcSet: typeof raw.srcset === "string" && raw.srcset ? raw.srcset : undefined,
    };
};

/** Fotos eines Beitrags: mit Varianten vom Backend, sonst die <img> aus dem Text. */
const postImages = (post: any, content: string): IResponsiveImage[] => {
    if (Array.isArray(post.ff_images)) {
        return post.ff_images
            .map((raw: any) => toResponsiveImage(raw))
            .filter((image: IResponsiveImage | undefined): image is IResponsiveImage => Boolean(image));
    }
    return filterPhotosFromContent(content).map((src) => ({src, alt: ""}));
};

export const fetchPostsByCategory = async (categoryId: number): Promise<IPost[]> => {
    const data = await request<any[]>(`/posts?categories=${categoryId}&per_page=100&_embed=1`);
    return data.map((post) => {
        const content = post.content?.rendered ?? "";
        return {
            id: post.id,
            title: post.title?.rendered ?? "",
            content,
            categories: post.categories ?? [],
            date: post.date,
            excerpt: post.excerpt?.rendered ?? "",
            featured_media: post.featured_media ?? 0,
            featured_media_url: embeddedImage(post),
            featured_image: toResponsiveImage(post?._embedded?.["wp:featuredmedia"]?.[0]?.ff_image),
            images: postImages(post, content),
        };
    });
};
