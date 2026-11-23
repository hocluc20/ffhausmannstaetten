/**
 * Kalenderdatei (iCalendar, RFC 5545) fuer eine Veranstaltung.
 *
 * Zeiten werden als lokale Zeit in Europe/Vienna mit eigener
 * VTIMEZONE-Definition ausgegeben - so zeigt jeder Kalender (Apple,
 * Google, Outlook) die Veranstaltung zur richtigen Uhrzeit, auch beim
 * Wechsel zwischen Sommer- und Winterzeit.
 */

const TZID = "Europe/Vienna";

const VTIMEZONE = [
  "BEGIN:VTIMEZONE",
  `TZID:${TZID}`,
  "BEGIN:DAYLIGHT",
  "TZOFFSETFROM:+0100",
  "TZOFFSETTO:+0200",
  "TZNAME:CEST",
  "DTSTART:19700329T020000",
  "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
  "END:DAYLIGHT",
  "BEGIN:STANDARD",
  "TZOFFSETFROM:+0200",
  "TZOFFSETTO:+0100",
  "TZNAME:CET",
  "DTSTART:19701025T030000",
  "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
  "END:STANDARD",
  "END:VTIMEZONE",
];

/** Sonderzeichen nach RFC 5545 maskieren. */
const escapeText = (value) =>
  String(value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");

/** Zeilen ueber 75 Oktette falten (Fortsetzung mit Leerzeichen). */
const fold = (line) => {
  const bytes = Buffer.from(line, "utf8");
  if (bytes.length <= 75) return line;
  const parts = [];
  let start = 0;
  while (start < bytes.length) {
    let end = Math.min(start + (start === 0 ? 75 : 74), bytes.length);
    // Nicht mitten in einem UTF-8-Zeichen trennen.
    while (end < bytes.length && (bytes[end] & 0xc0) === 0x80) end -= 1;
    parts.push((start === 0 ? "" : " ") + bytes.subarray(start, end).toString("utf8"));
    start = end;
  }
  return parts.join("\r\n");
};

const compact = (value) => value.replace(/[-:]/g, "");

/** "2026-12-24T17:00" -> "20261224T170000"; "2026-12-24" -> "20261224". */
const localStamp = (value, allDay) => {
  if (allDay) return compact(value.slice(0, 10));
  const [date, time = "00:00"] = value.split("T");
  return `${compact(date)}T${compact(time).padEnd(6, "0").slice(0, 6)}`;
};

const nextDay = (date) => {
  const d = new Date(`${date.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

/** Ende: angegeben, sonst ganztags bis Folgetag bzw. zwei Stunden nach Beginn. */
const endOf = (event) => {
  if (event.ends_at) return event.ends_at;
  if (event.all_day) return nextDay(event.starts_at);
  const [date, time = "00:00"] = event.starts_at.split("T");
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + 120;
  if (total >= 24 * 60) return `${nextDay(date)}T${String(Math.floor((total - 1440) / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  return `${date}T${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

const buildIcs = (event, { host = "ffhausmannstaetten", url } = {}) => {
  const allDay = event.all_day === true || event.all_day === 1;
  const start = localStamp(event.starts_at, allDay);
  let end = endOf({ ...event, all_day: allDay });
  // Ganztags ist das Ende exklusiv: ein angegebener letzter Tag zaehlt mit.
  if (allDay && event.ends_at) end = nextDay(event.ends_at);
  const stamp = `${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//FF Hausmannstaetten//Veranstaltungen//DE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...(allDay ? [] : VTIMEZONE),
    "BEGIN:VEVENT",
    `UID:event-${event.id}@${host}`,
    `DTSTAMP:${stamp}`,
    allDay ? `DTSTART;VALUE=DATE:${start}` : `DTSTART;TZID=${TZID}:${start}`,
    allDay ? `DTEND;VALUE=DATE:${localStamp(end, true)}` : `DTEND;TZID=${TZID}:${localStamp(end, false)}`,
    `SUMMARY:${escapeText(event.title)}`,
    ...(event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
    ...(event.description ? [`DESCRIPTION:${escapeText(event.description)}`] : []),
    ...(url ? [`URL:${url}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
};

/** Laeuft die Bewerbung gerade? Ohne Angaben: ab sofort bis Veranstaltungsende. */
const isPromoted = (event, now = new Date()) => {
  if (!event.active) return false;
  const local = (value) => new Date(value.length === 10 ? `${value}T00:00:00` : value);
  const from = event.promote_from ? local(event.promote_from) : null;
  const until = event.promote_until
    ? local(event.promote_until.length === 10 ? `${event.promote_until}T23:59:59` : event.promote_until)
    : local(endOf({ ...event, all_day: event.all_day }));
  if (from && now < from) return false;
  return now <= until;
};

/** Heutiges Datum in Wien als "JJJJ-MM-TT" - unabhaengig von der Serverzeitzone. */
const todayInVienna = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZID, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

/**
 * Fuer die oeffentliche Event-Uebersicht: aktiv und der (letzte)
 * Veranstaltungstag ist heute oder spaeter. Sichtbar bis einschliesslich
 * des Veranstaltungstages, ab dem Folgetag (Wiener Zeit) nicht mehr.
 */
const isUpcoming = (event, now = new Date()) => {
  if (!event.active) return false;
  const start = String(event.starts_at || "").slice(0, 10);
  const end = String(event.ends_at || "").slice(0, 10);
  const lastDay = end > start ? end : start;
  return lastDay >= todayInVienna(now);
};

module.exports = { buildIcs, isPromoted, isUpcoming, todayInVienna, endOf };
