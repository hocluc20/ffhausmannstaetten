import React, { useMemo, useState } from "react";
import { Box, Button, ButtonBase, Container, Link, Skeleton, Typography } from "@mui/material";
import { motion } from "motion/react";
import EventIcon from "@mui/icons-material/Event";
import PlaceIcon from "@mui/icons-material/Place";
import ScheduleIcon from "@mui/icons-material/Schedule";
import { fetchUpcomingEvents, IEvent } from "../../common/API/BASER_API";
import { useResource } from "../../hooks/useResource";
import { useRichMotion } from "../../hooks/useRichMotion";
import ResponsiveImage from "../../components/media/ResponsiveImage";
import { LoadError } from "../../components/feedback/DataState";
import { NAV_CORNER } from "../../config/navigation";
import { brand } from "../../theme";
import { dateTile, formatDate, formatTime, googleCalendarUrl, isUpcoming, relativeLabel } from "./eventDates";

const EASE = [0.16, 1, 0.3, 1] as const;
const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif';
const SHAPE = "22px 22px 22px 6px";

/* --------------------------------------------------------------- Bausteine */

/** Datumskachel: Wochentag, große Tageszahl, Monat. */
const DateTile: React.FC<{ event: IEvent; size?: "lg" | "md" }> = ({ event, size = "md" }) => {
    const tile = dateTile(event);
    const lg = size === "lg";
    return (
        <Box
            aria-hidden="true"
            sx={{
                flexShrink: 0,
                width: lg ? { xs: 92, md: 116 } : 76,
                py: lg ? { xs: 1.25, md: 1.75 } : 1,
                textAlign: "center",
                borderRadius: "16px 16px 16px 4px",
                color: "#ffffff",
                background: `linear-gradient(150deg, ${brand.redLight} 0%, ${brand.redDark} 100%)`,
                boxShadow: "0 12px 26px rgba(140,34,34,.35)",
                fontFamily: DISPLAY,
                lineHeight: 1,
            }}
        >
            <Box sx={{ fontWeight: 600, fontSize: lg ? "0.95rem" : "0.8rem", letterSpacing: "0.14em", textTransform: "uppercase", opacity: 0.85 }}>
                {tile.weekday}
            </Box>
            <Box sx={{ fontWeight: 700, fontSize: lg ? { xs: "3.4rem", md: "4.4rem" } : "2.7rem", my: lg ? 0.25 : 0.1 }}>{tile.day}</Box>
            <Box sx={{ fontWeight: 600, fontSize: lg ? "1rem" : "0.85rem", letterSpacing: "0.12em", textTransform: "uppercase" }}>
                {tile.month} {lg && <Box component="span" sx={{ opacity: 0.75 }}>{tile.year}</Box>}
            </Box>
        </Box>
    );
};

/** "Heute", "Morgen", "In 5 Tagen". */
const RelativeChip: React.FC<{ label: string; dark?: boolean }> = ({ label, dark = false }) =>
    label ? (
        <Box
            component="span"
            sx={{
                display: "inline-flex",
                alignSelf: "flex-start",
                alignItems: "center",
                gap: 0.75,
                px: 1.25,
                py: 0.4,
                borderRadius: 999,
                fontSize: "0.8rem",
                fontWeight: 600,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: dark ? brand.ink : brand.redDarker,
                backgroundColor: dark ? brand.gold : "rgba(179,43,43,.09)",
                "&::before": {
                    content: '""',
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    backgroundColor: dark ? brand.ink : brand.red,
                },
            }}
        >
            {label}
        </Box>
    ) : null;

/** Uhrzeit und Ort als Zeilen mit Symbol. */
const Meta: React.FC<{ event: IEvent; dark?: boolean; withDate?: boolean }> = ({ event, dark = false, withDate = false }) => {
    const iconColor = dark ? brand.redPale : brand.red;
    const rows = [
        ...(withDate ? [{ icon: <EventIcon fontSize="small" />, text: formatDate(event) }] : []),
        { icon: <ScheduleIcon fontSize="small" />, text: formatTime(event) },
        ...(event.location ? [{ icon: <PlaceIcon fontSize="small" />, text: event.location }] : []),
    ];
    return (
        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 0.75 }}>
            {rows.map((row) => (
                <Box
                    component="li"
                    key={row.text}
                    sx={{ display: "flex", gap: 1.1, alignItems: "flex-start", color: dark ? "rgba(255,255,255,.88)" : brand.inkSoft }}
                >
                    <Box component="span" sx={{ display: "inline-flex", mt: "2px", color: iconColor }}>
                        {row.icon}
                    </Box>
                    <span>{row.text}</span>
                </Box>
            ))}
        </Box>
    );
};

/** Beschreibung; lange Texte zunächst gekürzt, auf Wunsch ganz. */
const Description: React.FC<{ text: string; lines: number; dark?: boolean }> = ({ text, lines, dark = false }) => {
    const [expanded, setExpanded] = useState(false);
    if (!text) return null;
    const long = text.length > lines * 70 || text.split("\n").length > lines;
    return (
        <Box>
            <Typography
                sx={{
                    color: dark ? "rgba(255,255,255,.8)" : brand.inkSoft,
                    lineHeight: 1.65,
                    whiteSpace: "pre-line",
                    ...(long && !expanded
                        ? { display: "-webkit-box", WebkitLineClamp: lines, WebkitBoxOrient: "vertical", overflow: "hidden" }
                        : {}),
                }}
            >
                {text}
            </Typography>
            {long && (
                <ButtonBase
                    onClick={() => setExpanded((value) => !value)}
                    aria-expanded={expanded}
                    sx={{
                        mt: 0.75,
                        minHeight: 36,
                        fontWeight: 600,
                        color: dark ? "#ffffff" : brand.red,
                        textDecoration: "underline",
                        textUnderlineOffset: 3,
                        borderRadius: 1,
                        "&.Mui-focusVisible": { outline: `3px solid ${brand.gold}`, outlineOffset: 2 },
                    }}
                >
                    {expanded ? "Weniger anzeigen" : "Mehr lesen"}
                </ButtonBase>
            )}
        </Box>
    );
};

/** Kalenderdatei und Google Kalender. */
const CalendarActions: React.FC<{ event: IEvent; dark?: boolean }> = ({ event, dark = false }) => (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: { xs: 1.25, sm: 2 } }}>
        {event.calendarUrl && (
            <Button
                variant="contained"
                href={event.calendarUrl}
                download
                startIcon={<EventIcon />}
                aria-label={`${event.title} zum Kalender hinzufügen`}
                sx={{ minHeight: 48, px: 2.5 }}
            >
                Zum Kalender
            </Button>
        )}
        <Link
            href={googleCalendarUrl(event)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${event.title} in Google Kalender öffnen (neuer Tab)`}
            sx={{
                fontWeight: 600,
                color: dark ? "#ffffff" : brand.ink,
                textDecorationColor: dark ? "rgba(255,255,255,.5)" : "rgba(26,22,20,.35)",
                textUnderlineOffset: 3,
                py: 1,
            }}
        >
            Google Kalender
        </Link>
    </Box>
);

/**
 * Flyer vollständig sichtbar (Plakate enthalten Text - nie beschneiden).
 * Dahinter dieselbe Grafik unscharf als Fläche, damit kein leerer Rand bleibt.
 */
const Flyer: React.FC<{ event: IEvent; sizes: string; eager?: boolean }> = ({ event, sizes, eager = false }) =>
    event.flyer ? (
        <Box sx={{ position: "absolute", inset: 0, overflow: "hidden", backgroundColor: "#0f0d0c" }}>
            <Box
                aria-hidden="true"
                sx={{
                    position: "absolute",
                    inset: "-10%",
                    backgroundImage: `url("${event.flyer.src}")`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    filter: "blur(28px) saturate(1.2)",
                    opacity: 0.55,
                }}
            />
            <ResponsiveImage
                image={event.flyer}
                sizes={sizes}
                loading={eager ? "eager" : "lazy"}
                sx={{ position: "relative", width: "100%", height: "100%", objectFit: "contain" }}
            />
        </Box>
    ) : (
        // Ohne Flyer: Markenfläche mit großem Datum.
        <Box
            aria-hidden="true"
            sx={{
                position: "absolute",
                inset: 0,
                display: "grid",
                placeItems: "center",
                background: `radial-gradient(120% 90% at 20% 10%, ${brand.redLight} 0%, ${brand.redDark} 55%, ${brand.ink} 100%)`,
                color: "rgba(255,255,255,.92)",
                fontFamily: DISPLAY,
                textAlign: "center",
                lineHeight: 0.9,
            }}
        >
            <Box>
                <Box sx={{ fontWeight: 700, fontSize: "clamp(5rem, 12vw, 8rem)" }}>{dateTile(event).day}</Box>
                <Box sx={{ fontWeight: 600, fontSize: "1.3rem", letterSpacing: "0.2em", textTransform: "uppercase", mt: 1 }}>
                    {dateTile(event).month} {dateTile(event).year}
                </Box>
            </Box>
        </Box>
    );

/* -------------------------------------------------------------- Abschnitte */

/** Die nächste Veranstaltung, groß. */
const Featured: React.FC<{ event: IEvent; rich: boolean }> = ({ event, rich }) => (
    <Box
        component={motion.article}
        aria-labelledby={`event-${event.id}`}
        {...(rich
            ? {
                  initial: { opacity: 0, y: 36 },
                  animate: { opacity: 1, y: 0 },
                  transition: { duration: 0.9, delay: 0.15, ease: EASE },
              }
            : {})}
        sx={{
            position: "relative",
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 5fr) minmax(0, 6fr)" },
            borderRadius: { xs: "18px 18px 18px 6px", md: SHAPE },
            overflow: "hidden",
            backgroundColor: brand.ink,
            color: "#ffffff",
            boxShadow: "0 40px 80px rgba(26,22,20,.28)",
        }}
    >
        <Box sx={{ position: "relative", aspectRatio: { xs: "4 / 5", sm: "16 / 11", md: "auto" }, minHeight: { md: 520 } }}>
            <Flyer event={event} sizes="(min-width: 900px) 520px, 100vw" eager />
        </Box>

        <Box sx={{ p: { xs: 3, sm: 4, md: 6 }, display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
                <Typography variant="overline" sx={{ color: brand.gold, letterSpacing: "0.16em", lineHeight: 1.4 }}>
                    Nächstes Event
                </Typography>
                <RelativeChip label={relativeLabel(event)} dark />
            </Box>

            <Box sx={{ display: "flex", gap: { xs: 2, md: 3 }, alignItems: "flex-start" }}>
                {event.flyer && <DateTile event={event} size="lg" />}
                <Typography
                    id={`event-${event.id}`}
                    component="h2"
                    sx={{
                        fontFamily: DISPLAY,
                        fontWeight: 700,
                        fontSize: { xs: "2.2rem", sm: "2.8rem", md: "clamp(2.8rem, 3.8vw, 3.9rem)" },
                        lineHeight: 0.98,
                        textWrap: "balance",
                        overflowWrap: "anywhere",
                        minWidth: 0,
                    }}
                >
                    {event.title}
                </Typography>
            </Box>

            <Meta event={event} dark withDate />
            <Description text={event.description} lines={5} dark />

            <Box sx={{ mt: "auto", pt: 1 }}>
                <CalendarActions event={event} dark />
            </Box>
        </Box>
    </Box>
);

/** Weitere Veranstaltungen als Karten. */
const EventCard: React.FC<{ event: IEvent; index: number; rich: boolean }> = ({ event, index, rich }) => (
    <Box
        component={motion.article}
        aria-labelledby={`event-${event.id}`}
        {...(rich
            ? {
                  initial: { opacity: 0, y: 40 },
                  whileInView: { opacity: 1, y: 0 },
                  viewport: { once: true, amount: 0.25 },
                  transition: { duration: 0.8, delay: (index % 3) * 0.08, ease: EASE },
              }
            : {})}
        sx={{
            display: "flex",
            flexDirection: "column",
            minWidth: 0,
            borderRadius: SHAPE,
            overflow: "hidden",
            backgroundColor: brand.surface,
            border: `1px solid ${brand.line}`,
            boxShadow: "0 18px 40px rgba(26,22,20,.08)",
            transition: "transform .4s cubic-bezier(.16,1,.3,1), box-shadow .4s ease",
            "@media (hover: hover)": {
                "&:hover": { transform: "translateY(-6px)", boxShadow: "0 30px 60px rgba(26,22,20,.14)" },
            },
            "@media (prefers-reduced-motion: reduce)": { transition: "none", "&:hover": { transform: "none" } },
        }}
    >
        <Box sx={{ position: "relative", aspectRatio: "4 / 3" }}>
            <Flyer event={event} sizes="(min-width: 1200px) 400px, (min-width: 600px) 50vw, 100vw" />
            {event.flyer && (
                <Box sx={{ position: "absolute", left: 16, bottom: -28 }}>
                    <DateTile event={event} />
                </Box>
            )}
        </Box>

        <Box sx={{ p: 3, pt: event.flyer ? 5.5 : 3, display: "flex", flexDirection: "column", gap: 2, flexGrow: 1 }}>
            <RelativeChip label={relativeLabel(event)} />
            <Typography
                id={`event-${event.id}`}
                component="h3"
                sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "1.95rem", lineHeight: 1.02, textWrap: "balance", overflowWrap: "anywhere" }}
            >
                {event.title}
            </Typography>
            <Meta event={event} withDate />
            <Description text={event.description} lines={3} />
            <Box sx={{ mt: "auto", pt: 1 }}>
                <CalendarActions event={event} />
            </Box>
        </Box>
    </Box>
);

const Loading: React.FC = () => (
    <Box sx={{ display: "grid", gap: 4 }}>
        <Skeleton variant="rounded" height={420} sx={{ borderRadius: SHAPE }} />
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "repeat(3, 1fr)" }, gap: 3 }}>
            {[0, 1, 2].map((key) => (
                <Skeleton key={key} variant="rounded" height={360} sx={{ borderRadius: SHAPE }} />
            ))}
        </Box>
    </Box>
);

const Empty: React.FC = () => (
    <Box
        sx={{
            textAlign: "center",
            py: { xs: 7, md: 10 },
            px: 3,
            borderRadius: SHAPE,
            border: `1px dashed ${brand.line}`,
            backgroundColor: brand.surface,
        }}
    >
        <EventIcon sx={{ fontSize: 44, color: brand.red }} />
        <Typography component="h2" sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "2rem", mt: 1 }}>
            Derzeit keine Events geplant
        </Typography>
        <Typography sx={{ color: "text.secondary", mt: 1, maxWidth: "44ch", mx: "auto" }}>
            Neue Veranstaltungen der Feuerwehr erscheinen hier, sobald sie feststehen.
        </Typography>
    </Box>
);

/* -------------------------------------------------------------------- Seite */

/**
 * Events: alle aktiven Veranstaltungen aus dem Adminbereich
 * (Redaktion → Veranstaltungen), bis einschließlich ihres Tages.
 *
 * Der Server liefert nur kommende Termine; hier wird zusätzlich gefiltert,
 * falls die Seite über Mitternacht offen bleibt.
 */
const Events: React.FC = () => {
    const { data, error, isLoading, reload } = useResource(fetchUpcomingEvents);
    const rich = useRichMotion();
    const events = useMemo(() => (data ?? []).filter((event) => isUpcoming(event)), [data]);
    const [next, ...rest] = events;

    return (
        <>
            {/* Kopf: dunkle Fläche, reicht unter die Ecke der Kopfleiste. */}
            <Box
                component="header"
                sx={{
                    position: "relative",
                    overflow: "hidden",
                    mt: `-${NAV_CORNER}px`,
                    pt: { xs: `${NAV_CORNER + 40}px`, md: `${NAV_CORNER + 72}px` },
                    pb: { xs: 14, md: 22 },
                    color: "#ffffff",
                    background: `radial-gradient(70% 120% at 85% 0%, rgba(179,43,43,.55) 0%, rgba(179,43,43,0) 60%), ${brand.ink}`,
                    clipPath: "polygon(0 0, 100% 0, 100% 88%, 0 100%)",
                }}
            >
                <Container maxWidth="lg" sx={{ position: "relative" }}>
                    <Typography
                        variant="overline"
                        component={motion.p}
                        {...(rich ? { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, ease: EASE } } : {})}
                        sx={{ display: "block", color: brand.gold, letterSpacing: "0.18em" }}
                    >
                        FF Hausmannstätten
                    </Typography>
                    <Typography
                        component={motion.h1}
                        {...(rich
                            ? { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.8, delay: 0.05, ease: EASE } }
                            : {})}
                        sx={{
                            fontFamily: DISPLAY,
                            fontWeight: 700,
                            fontSize: { xs: "4rem", sm: "5.5rem", md: "8rem" },
                            lineHeight: 0.85,
                            letterSpacing: "-0.01em",
                            textTransform: "uppercase",
                        }}
                    >
                        Events
                    </Typography>
                    <Typography sx={{ mt: 2.5, maxWidth: "46ch", fontSize: { xs: "1.05rem", md: "1.2rem" }, color: "rgba(255,255,255,.8)" }}>
                        Feste, Bälle und Veranstaltungen der Feuerwehr - zum Vormerken und direkt in den Kalender.
                        {data && events.length > 0 && (
                            <Box component="span" sx={{ display: "block", mt: 1, color: "#ffffff", fontWeight: 600 }}>
                                {events.length === 1 ? "1 kommender Termin" : `${events.length} kommende Termine`}
                            </Box>
                        )}
                    </Typography>
                </Container>
            </Box>

            <Container maxWidth="lg" sx={{ position: "relative", mt: { xs: -10, md: -16 }, pb: { xs: 8, md: 14 } }}>
                {isLoading && <Loading />}
                {error && (
                    <Box sx={{ pt: 12 }}>
                        <LoadError message={error} onRetry={reload} />
                    </Box>
                )}
                {data && events.length === 0 && <Empty />}
                {next && <Featured event={next} rich={rich} />}

                {rest.length > 0 && (
                    <Box component="section" aria-labelledby="weitere-events" sx={{ mt: { xs: 8, md: 12 } }}>
                        <Box sx={{ display: "flex", alignItems: "baseline", gap: 2, mb: { xs: 3, md: 4 } }}>
                            <Typography
                                id="weitere-events"
                                component="h2"
                                sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "2.2rem", md: "2.8rem" }, lineHeight: 1 }}
                            >
                                Weitere Termine
                            </Typography>
                            <Box aria-hidden="true" sx={{ flexGrow: 1, height: 3, borderRadius: 2, backgroundColor: brand.gold, maxWidth: 56 }} />
                        </Box>
                        <Box
                            sx={{
                                display: "grid",
                                gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))" },
                                gap: { xs: 4, md: 4 },
                            }}
                        >
                            {rest.map((event, index) => (
                                <EventCard key={event.id} event={event} index={index} rich={rich} />
                            ))}
                        </Box>
                    </Box>
                )}
            </Container>
        </>
    );
};

export default Events;
