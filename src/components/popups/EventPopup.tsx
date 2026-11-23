import React, { useEffect, useState } from "react";
import { Box, Button, Dialog, IconButton, Link, Typography, useMediaQuery, useTheme } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import EventIcon from "@mui/icons-material/Event";
import PlaceIcon from "@mui/icons-material/Place";
import { fetchUpcomingEvents, IEvent } from "../../common/API/BASER_API";
import { isUpcoming } from "../../views/events/eventDates";
import ResponsiveImage from "../media/ResponsiveImage";
import { brand } from "../../theme";

/** Verzögerung, damit das Popup nicht mit dem Seitenaufbau kollidiert. */
const SHOW_AFTER_MS = 2500;

/**
 * Pro Veranstaltung UND Bearbeitungsstand: wird eine Veranstaltung im
 * Adminbereich geändert, erscheint sie erneut. Gespeichert wird nur diese
 * technische Kennung - keine personenbezogenen Daten.
 */
const seenKey = (event: IEvent) => `ffh:event-seen:${event.id}:${event.revision}`;

const wasSeen = (event: IEvent) => {
    try {
        return localStorage.getItem(seenKey(event)) !== null;
    } catch {
        // Ohne Speicher (privater Modus) lieber gar nicht zeigen als bei
        // jedem Seitenaufruf erneut.
        return true;
    }
};

const markSeen = (event: IEvent) => {
    try {
        localStorage.setItem(seenKey(event), "1");
    } catch {
        // Ignorieren: Schließen funktioniert trotzdem.
    }
};

const toDate = (value: string) => new Date(value.length === 10 ? `${value}T00:00` : value);

/** "Samstag, 24. Dezember 2026, 17:00 Uhr" bzw. ohne Uhrzeit bei ganztägig. */
const formatWhen = (event: IEvent) => {
    const start = toDate(event.startsAt);
    const date = start.toLocaleDateString("de-AT", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    if (event.allDay) return date;
    const time = start.toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" });
    return `${date}, ${time} Uhr`;
};

/** Termin direkt in Google Kalender öffnen (lokale Zeit Wien). */
const googleCalendarUrl = (event: IEvent) => {
    const stamp = (value: string, allDay: boolean) =>
        allDay ? value.slice(0, 10).replace(/-/g, "") : `${value.slice(0, 16).replace(/[-:]/g, "")}00`;
    const start = stamp(event.startsAt, event.allDay);
    let end: string;
    if (event.endsAt) {
        end = stamp(event.endsAt, event.allDay);
    } else if (event.allDay) {
        const next = toDate(event.startsAt);
        next.setDate(next.getDate() + 1);
        end = `${next.getFullYear()}${String(next.getMonth() + 1).padStart(2, "0")}${String(next.getDate()).padStart(2, "0")}`;
    } else {
        const later = new Date(toDate(event.startsAt).getTime() + 2 * 3600_000);
        const pad = (n: number) => String(n).padStart(2, "0");
        end = `${later.getFullYear()}${pad(later.getMonth() + 1)}${pad(later.getDate())}T${pad(later.getHours())}${pad(later.getMinutes())}00`;
    }
    const params = new URLSearchParams({
        action: "TEMPLATE",
        text: event.title,
        dates: `${start}/${end}`,
        ctz: "Europe/Vienna",
        details: event.description,
        location: event.location,
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
};

/**
 * Bewirbt die nächste aktive Veranstaltung mit ihrem Flyer.
 *
 * Erscheint kurz nach dem Laden, einmal pro Besuch (sitzt im Layout und
 * bleibt bei Seitenwechseln bestehen). "Okay", "Schließen", Escape und
 * Klick daneben markieren die Veranstaltung als gesehen.
 */
const EventPopup: React.FC = () => {
    const [event, setEvent] = useState<IEvent | null>(null);
    const [open, setOpen] = useState(false);
    const theme = useTheme();
    const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));

    useEffect(() => {
        let cancelled = false;
        let timer: number | undefined;
        // Immer die chronologisch nächste Veranstaltung (alle aktiven aus dem
        // Adminbereich, bis einschließlich ihres Tages). Ist sie schon
        // gesehen oder gibt es keine, erscheint kein Popup.
        fetchUpcomingEvents()
            .catch((): IEvent[] => [])
            .then((events) => {
                const next = events.filter((candidate) => isUpcoming(candidate))[0];
                if (cancelled || !next || wasSeen(next)) return;
                timer = window.setTimeout(() => {
                    setEvent(next);
                    setOpen(true);
                }, SHOW_AFTER_MS);
            });
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, []);

    if (!event) return null;

    const dismiss = () => {
        markSeen(event);
        setOpen(false);
    };

    return (
        <Dialog
            open={open}
            onClose={dismiss}
            fullScreen={fullScreen}
            maxWidth="md"
            aria-labelledby="event-popup-title"
            slotProps={{
                paper: {
                    sx: {
                        borderRadius: { xs: 0, sm: "22px 22px 22px 6px" },
                        overflow: "hidden",
                        backgroundColor: brand.ink,
                        color: "#ffffff",
                        maxWidth: 920,
                    },
                },
                backdrop: { sx: { backgroundColor: "rgba(16,13,12,.72)" } },
                transition: { timeout: { enter: 380, exit: 220 } },
            }}
        >
            <IconButton
                onClick={dismiss}
                aria-label="Schließen"
                sx={{
                    position: "absolute",
                    top: 10,
                    right: 10,
                    zIndex: 2,
                    width: 44,
                    height: 44,
                    color: "#ffffff",
                    backgroundColor: "rgba(26,22,20,.6)",
                    "&:hover": { backgroundColor: "rgba(26,22,20,.85)" },
                }}
            >
                <CloseIcon />
            </IconButton>

            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", md: event.flyer ? "minmax(0, 1.05fr) minmax(0, 1fr)" : "1fr" },
                    minHeight: { xs: "100%", sm: "auto" },
                    overflowY: "auto",
                }}
            >
                {/* Flyer: vollständig sichtbar, nie beschnitten. */}
                {event.flyer && (
                    <Box
                        sx={{
                            backgroundColor: "#0f0d0c",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            p: { xs: 0, md: 2 },
                            pt: { xs: 7, md: 2 },
                        }}
                    >
                        <ResponsiveImage
                            image={event.flyer}
                            sizes="(min-width: 900px) 480px, 100vw"
                            loading="eager"
                            sx={{
                                width: "100%",
                                height: "auto",
                                // Auf dem Handy bleibt Platz für Titel und Knöpfe;
                                // der Flyer wird verkleinert, nie beschnitten.
                                maxHeight: { xs: "52vh", md: "78vh" },
                                objectFit: "contain",
                                borderRadius: { xs: 0, md: 2 },
                            }}
                        />
                    </Box>
                )}

                <Box sx={{ p: { xs: 3, md: 4.5 }, pt: { xs: event.flyer ? 3 : 8, md: 6 }, display: "flex", flexDirection: "column" }}>
                    <Typography variant="overline" sx={{ color: brand.gold, letterSpacing: "0.12em" }}>
                        Veranstaltung
                    </Typography>
                    <Typography
                        id="event-popup-title"
                        component="h2"
                        sx={{
                            fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
                            fontWeight: 700,
                            fontSize: { xs: "2.1rem", md: "2.6rem" },
                            lineHeight: 1.02,
                            textWrap: "balance",
                        }}
                    >
                        {event.title}
                    </Typography>

                    <Box sx={{ mt: 2.5, display: "grid", gap: 1, color: "rgba(255,255,255,.88)" }}>
                        <Box sx={{ display: "flex", gap: 1.25, alignItems: "flex-start" }}>
                            <EventIcon fontSize="small" sx={{ mt: "3px", color: brand.redPale }} />
                            <span>{formatWhen(event)}</span>
                        </Box>
                        {event.location && (
                            <Box sx={{ display: "flex", gap: 1.25, alignItems: "flex-start" }}>
                                <PlaceIcon fontSize="small" sx={{ mt: "3px", color: brand.redPale }} />
                                <span>{event.location}</span>
                            </Box>
                        )}
                    </Box>

                    {event.description && (
                        <Typography sx={{ mt: 2.5, color: "rgba(255,255,255,.82)", lineHeight: 1.65, whiteSpace: "pre-line" }}>
                            {event.description}
                        </Typography>
                    )}

                    <Box sx={{ mt: "auto", pt: 4, display: "grid", gap: 1.25 }}>
                        <Button
                            variant="contained"
                            size="large"
                            href={event.calendarUrl}
                            download
                            startIcon={<EventIcon />}
                            sx={{ minHeight: 50 }}
                        >
                            Zum Kalender hinzufügen
                        </Button>
                        <Button
                            variant="outlined"
                            size="large"
                            onClick={dismiss}
                            sx={{
                                minHeight: 50,
                                color: "#ffffff",
                                borderColor: "rgba(255,255,255,.5)",
                                "&:hover": { borderColor: "#ffffff", backgroundColor: "rgba(255,255,255,.08)" },
                            }}
                        >
                            Okay
                        </Button>
                        <Typography variant="body2" sx={{ textAlign: "center", color: "rgba(255,255,255,.65)", mt: 0.5 }}>
                            Kalenderdatei für Apple, Outlook &amp; Co. ·{" "}
                            <Link
                                href={googleCalendarUrl(event)}
                                target="_blank"
                                rel="noopener noreferrer"
                                sx={{ color: "#ffffff", textDecorationColor: "rgba(255,255,255,.5)" }}
                            >
                                Google Kalender
                            </Link>
                        </Typography>
                    </Box>
                </Box>
            </Box>
        </Dialog>
    );
};

export default EventPopup;
