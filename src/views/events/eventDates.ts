import { IEvent } from "../../common/API/BASER_API";

/**
 * Datumslogik der Events-Seite.
 *
 * Zeiten kommen als lokale Wiener Zeit ohne Zeitzone ("2026-12-24T17:00").
 * Sie werden als UTC-Bauteile gelesen und mit timeZone "UTC" formatiert -
 * so zeigt die Seite in jeder Browser-Zeitzone die Uhrzeit des Rüsthauses.
 */

const TIME_ZONE = "Europe/Vienna";

const parts = (value: string) => {
    const [date, time = ""] = value.split("T");
    const [y, m, d] = date.split("-").map(Number);
    const [h = 0, min = 0] = time ? time.split(":").map(Number) : [];
    return { y, m, d, h, min, hasTime: Boolean(time) };
};

const asUtc = (value: string) => {
    const { y, m, d, h, min } = parts(value);
    return new Date(Date.UTC(y, m - 1, d, h, min));
};

const fmt = (value: string, options: Intl.DateTimeFormatOptions) =>
    asUtc(value).toLocaleString("de-AT", { timeZone: "UTC", ...options });

/** Heute in Wien als "JJJJ-MM-TT". */
export const todayInVienna = (now = new Date()) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

const dayOf = (value: string) => value.slice(0, 10);

/** Letzter Veranstaltungstag (bei mehrtägigen das Ende). */
export const lastDay = (event: IEvent) => {
    const start = dayOf(event.startsAt);
    const end = event.endsAt ? dayOf(event.endsAt) : "";
    return end > start ? end : start;
};

/** Sichtbar bis einschließlich des Veranstaltungstages (Wiener Zeit). */
export const isUpcoming = (event: IEvent, now = new Date()) => lastDay(event) >= todayInVienna(now);

/** Ganze Tage zwischen zwei Daten. */
const daysBetween = (from: string, to: string) => Math.round((asUtc(to).getTime() - asUtc(from).getTime()) / 86_400_000);

/** "Heute", "Morgen", "In 5 Tagen", "Läuft" - oder leer bei weit entfernten Terminen. */
export const relativeLabel = (event: IEvent, now = new Date()) => {
    const today = todayInVienna(now);
    const start = dayOf(event.startsAt);
    if (start < today) return "Läuft";
    const diff = daysBetween(today, start);
    if (diff === 0) return "Heute";
    if (diff === 1) return "Morgen";
    if (diff <= 30) return `In ${diff} Tagen`;
    return "";
};

/** Bausteine für die Datumskachel. */
export const dateTile = (event: IEvent) => ({
    weekday: fmt(event.startsAt, { weekday: "short" }).replace(".", ""),
    day: String(parts(event.startsAt).d),
    month: fmt(event.startsAt, { month: "short" }).replace(".", ""),
    year: String(parts(event.startsAt).y),
});

/** "Samstag, 24. Dezember 2026" bzw. "Sa., 12. – So., 13. Dezember 2026". */
export const formatDate = (event: IEvent) => {
    const long: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long", year: "numeric" };
    const end = event.endsAt && dayOf(event.endsAt) > dayOf(event.startsAt) ? event.endsAt : "";
    if (!end) return fmt(event.startsAt, long);
    return `${fmt(event.startsAt, { weekday: "short", day: "numeric", month: "long" })} – ${fmt(end, long)}`;
};

/** "17:00 Uhr", "17:00 – 22:00 Uhr", "Ganztägig". */
export const formatTime = (event: IEvent) => {
    if (event.allDay || !parts(event.startsAt).hasTime) return "Ganztägig";
    const time = (value: string) => fmt(value, { hour: "2-digit", minute: "2-digit" });
    const start = time(event.startsAt);
    if (event.endsAt && parts(event.endsAt).hasTime) return `${start} – ${time(event.endsAt)} Uhr`;
    return `${start} Uhr`;
};

/** Termin direkt in Google Kalender öffnen (lokale Zeit Wien). */
export const googleCalendarUrl = (event: IEvent) => {
    const pad = (n: number) => String(n).padStart(2, "0");
    const stamp = (date: Date, allDay: boolean) => {
        const base = `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`;
        return allDay ? base : `${base}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}00`;
    };
    const allDay = event.allDay || !parts(event.startsAt).hasTime;
    const start = asUtc(event.startsAt);
    let end: Date;
    if (event.endsAt) {
        end = asUtc(event.endsAt);
        // Ganztags ist das Ende exklusiv: der letzte Tag zählt mit.
        if (allDay) end = new Date(end.getTime() + 86_400_000);
    } else {
        end = new Date(start.getTime() + (allDay ? 86_400_000 : 2 * 3_600_000));
    }
    const params = new URLSearchParams({
        action: "TEMPLATE",
        text: event.title,
        dates: `${stamp(start, allDay)}/${stamp(end, allDay)}`,
        ctz: TIME_ZONE,
        details: event.description,
        location: event.location,
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
};
