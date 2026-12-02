import { IHistoryEvent } from "../../common/API/BASER_API";

/** Jahre der NS-Zeit: im dekorativen Hintergrund nicht verwendet (in der Chronik schon). */
const EXCLUDED_YEARS = /^19(3[89]|4[0-5])$/;

/** Bilder für die Galerie, chronologisch, ohne NS-Zeit. */
export const galleryImages = (events: IHistoryEvent[]) =>
    events.filter((e) => e.image && !EXCLUDED_YEARS.test(e.year.trim())).map((e) => ({ key: e.id, year: e.year, image: e.image! }));

