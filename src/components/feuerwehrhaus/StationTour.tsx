import React, { useRef, useState } from "react";
import { Box, ButtonBase, Container, Typography } from "@mui/material";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import HomeWorkOutlinedIcon from "@mui/icons-material/HomeWorkOutlined";
import GarageOutlinedIcon from "@mui/icons-material/GarageOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import CheckroomOutlinedIcon from "@mui/icons-material/CheckroomOutlined";
import HandymanOutlinedIcon from "@mui/icons-material/HandymanOutlined";
import MeetingRoomOutlinedIcon from "@mui/icons-material/MeetingRoomOutlined";
import HeadsetMicOutlinedIcon from "@mui/icons-material/HeadsetMicOutlined";
import HourglassEmptyOutlinedIcon from "@mui/icons-material/HourglassEmptyOutlined";
import PhotoLibraryOutlinedIcon from "@mui/icons-material/PhotoLibraryOutlined";
import { IHouseSection } from "../../common/API/BASER_API";
import ResponsiveImage from "../media/ResponsiveImage";
import { DISPLAY, EASE_OUT, focusRing, house, warningStripes } from "./houseTheme";

/** Symbol je Bereich, aus dem Titel abgeleitet (Titel pflegt die Redaktion). */
const iconFor = (title: string) => {
    const t = title.toLowerCase();
    if (/außen|aussen|ansicht|gebäude/.test(t)) return HomeWorkOutlinedIcon;
    if (/halle|garage|fahrzeug/.test(t)) return GarageOutlinedIcon;
    if (/kommando|funk|einsatzleit/.test(t)) return HeadsetMicOutlinedIcon;
    if (/schulung|aufenthalt|lehrsaal/.test(t)) return SchoolOutlinedIcon;
    if (/umkleid|spind/.test(t)) return CheckroomOutlinedIcon;
    if (/werkstatt|lager|geräte/.test(t)) return HandymanOutlinedIcon;
    return MeetingRoomOutlinedIcon;
};

/** Je Raum wird genau ein Foto gezeigt (das erste aus dem Adminbereich). */
const statusOf = (s: IHouseSection) => (s.placeholder || s.images.length === 0 ? "In Vorbereitung" : "1 Foto");

/** Bildansicht eines Bereichs mit Überblendung und Fotoauswahl. */
const Viewer: React.FC<{ section: IHouseSection }> = ({ section }) => {
    const reduced = useReducedMotion();
    const image = section.images[0];
    const ready = !section.placeholder && section.images.length > 0;

    return (
        <Box>
            <Box
                sx={{
                    position: "relative",
                    aspectRatio: { xs: "4 / 3", md: "16 / 10" },
                    borderRadius: "18px",
                    overflow: "hidden",
                    backgroundColor: house.groundRaised,
                    boxShadow: house.shadow,
                    border: `1px solid ${house.line}`,
                }}
            >
                {ready ? (
                    <AnimatePresence initial={false} mode="popLayout">
                        <Box
                            component={motion.div}
                            key={image.src}
                            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.06 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: reduced ? 0.15 : 0.8, ease: EASE_OUT }}
                            sx={{ position: "absolute", inset: 0 }}
                        >
                            <ResponsiveImage image={image} sizes="(min-width: 900px) 760px, 100vw" sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        </Box>
                    </AnimatePresence>
                ) : (
                    // Noch keine Fotos: Absperrung statt leerer Fläche
                    <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center", p: 3 }}>
                        <Box aria-hidden="true" sx={{ position: "absolute", left: 0, right: 0, top: "50%", height: 34, mt: "-17px", backgroundImage: warningStripes(17), opacity: 0.16, transform: "rotate(-6deg) scaleX(1.2)" }} />
                        <Box sx={{ position: "relative" }}>
                            <HourglassEmptyOutlinedIcon sx={{ fontSize: 56, color: house.redText }} aria-hidden="true" />
                            <Typography sx={{ mt: 1, fontFamily: DISPLAY, fontWeight: 700, fontSize: "1.6rem", color: house.text, textTransform: "uppercase" }}>In Vorbereitung</Typography>
                            <Typography sx={{ mt: 0.5, color: house.textMuted }}>Fotos und Beschreibung folgen in Kürze.</Typography>
                        </Box>
                    </Box>
                )}
                {ready && image.caption && (
                    <Box
                        component="p"
                        sx={{ position: "absolute", left: 14, bottom: 14, m: 0, px: 1.25, py: 0.5, borderRadius: "8px", fontSize: "0.9rem", color: "#fff", backgroundColor: "rgba(20,16,16,.72)" }}
                    >
                        {image.caption}
                    </Box>
                )}
            </Box>

            <Box sx={{ mt: { xs: 2.5, md: 3 } }}>
                <Typography component="h3" sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "2rem", md: "2.6rem" }, lineHeight: 1, color: house.text, textTransform: "uppercase" }}>
                    {section.title}
                </Typography>
                {ready && section.body && (
                    <Typography sx={{ mt: 1.5, maxWidth: "62ch", color: house.textMuted, fontSize: { xs: "1.02rem", md: "1.1rem" }, lineHeight: 1.7, whiteSpace: "pre-line" }}>
                        {section.body}
                    </Typography>
                )}
            </Box>
        </Box>
    );
};

/**
 * Rundgang: Bereiche des Rüsthauses als Stationen zum Antippen (Tabs mit
 * Pfeiltasten-Steuerung), daneben bzw. darunter die Ansicht des Bereichs.
 * Inhalte vollständig aus dem Adminbereich.
 */
const StationTour: React.FC<{ sections: IHouseSection[] }> = ({ sections }) => {
    const [active, setActive] = useState(0);
    const tabs = useRef<(HTMLButtonElement | null)[]>([]);
    const reduced = useReducedMotion();
    const current = sections[Math.min(active, sections.length - 1)];

    const select = (i: number, focus = false) => {
        const next = (i + sections.length) % sections.length;
        setActive(next);
        if (focus) tabs.current[next]?.focus();
        tabs.current[next]?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: reduced ? "instant" : "smooth" });
    };

    const onKey = (e: React.KeyboardEvent, i: number) => {
        const keys: Record<string, number> = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: sections.length - 1 };
        if (e.key in keys) {
            e.preventDefault();
            select(keys[e.key], true);
        }
    };

    return (
        <Box component="section" id="rundgang" aria-labelledby="rundgang-titel" sx={{ backgroundColor: house.ground, color: house.text, pt: { xs: 8, md: 13 }, scrollMarginTop: 80 }}>
            <Container maxWidth="lg">
                <Typography id="rundgang-titel" component="h2" sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "2.6rem", md: "4rem" }, lineHeight: 0.95, textTransform: "uppercase", maxWidth: "14ch" }}>
                    Rundgang durchs Feuerwehrhaus
                </Typography>
                <Typography sx={{ mt: 1.5, mb: { xs: 3.5, md: 5 }, maxWidth: "52ch", color: house.textMuted, fontSize: { xs: "1.02rem", md: "1.12rem" } }}>
                    Wähle einen Bereich - von außen bis in die Halle, in der die Fahrzeuge auf den nächsten Alarm warten.
                </Typography>

                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "320px minmax(0, 1fr)" }, gap: { xs: 2.5, md: 5 }, alignItems: "start" }}>
                    <Box
                        role="tablist"
                        aria-label="Bereiche des Feuerwehrhauses"
                        aria-orientation="vertical"
                        sx={{
                            display: "flex",
                            flexDirection: { xs: "row", md: "column" },
                            gap: 1.25,
                            // Smartphone/Tablet: waagrecht wischen, ohne die Seite zu verbreitern
                            overflowX: { xs: "auto", md: "visible" },
                            scrollSnapType: { xs: "x mandatory", md: "none" },
                            mx: { xs: -2, sm: -3, md: 0 },
                            px: { xs: 2, sm: 3, md: 0 },
                            pb: { xs: 1, md: 0 },
                            scrollbarWidth: "thin",
                            scrollbarColor: `${house.lineStrong} transparent`,
                        }}
                    >
                        {sections.map((s, i) => {
                            const Icon = iconFor(s.title);
                            const selected = i === active;
                            const pending = s.placeholder || s.images.length === 0;
                            return (
                                <ButtonBase
                                    key={s.id}
                                    ref={(el) => {
                                        tabs.current[i] = el;
                                    }}
                                    role="tab"
                                    id={`station-tab-${s.id}`}
                                    aria-selected={selected}
                                    aria-controls="station-panel"
                                    tabIndex={selected ? 0 : -1}
                                    onClick={() => select(i)}
                                    onKeyDown={(e) => onKey(e, i)}
                                    sx={{
                                        ...focusRing,
                                        flex: { xs: "0 0 auto", md: "none" },
                                        scrollSnapAlign: "start",
                                        minWidth: { xs: 210, md: 0 },
                                        justifyContent: "flex-start",
                                        textAlign: "left",
                                        gap: 1.75,
                                        p: 1.75,
                                        pr: 2.25,
                                        borderRadius: "14px",
                                        color: house.text,
                                        backgroundColor: selected ? house.surface : house.groundRaised,
                                        border: `1px solid ${selected ? "rgba(255,138,128,.55)" : house.line}`,
                                        boxShadow: selected ? house.shadowLift : "none",
                                        transition: "background-color .25s ease, border-color .25s ease, box-shadow .35s ease, transform .35s cubic-bezier(.16,1,.3,1)",
                                        "&:hover": { backgroundColor: house.surfaceHover, transform: { md: "translateX(4px)" } },
                                    }}
                                >
                                    <Box
                                        sx={{
                                            width: 46,
                                            height: 46,
                                            flexShrink: 0,
                                            display: "grid",
                                            placeItems: "center",
                                            borderRadius: "12px",
                                            backgroundColor: selected ? house.red : "rgba(255,255,255,.06)",
                                            color: selected ? "#fff" : house.textMuted,
                                            transition: "background-color .25s ease, color .25s ease",
                                        }}
                                    >
                                        <Icon aria-hidden="true" />
                                    </Box>
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "1.25rem", lineHeight: 1.1 }}>{s.title}</Typography>
                                        <Typography component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, mt: 0.25, fontSize: "0.85rem", color: pending ? house.textFaint : house.redText }}>
                                            {pending ? <HourglassEmptyOutlinedIcon sx={{ fontSize: 15 }} aria-hidden="true" /> : <PhotoLibraryOutlinedIcon sx={{ fontSize: 15 }} aria-hidden="true" />}
                                            {statusOf(s)}
                                        </Typography>
                                    </Box>
                                </ButtonBase>
                            );
                        })}
                    </Box>

                    <Box id="station-panel" role="tabpanel" aria-labelledby={`station-tab-${current.id}`} tabIndex={0} sx={{ minWidth: 0, borderRadius: "18px", ...focusRing }}>
                        <Box
                            component={motion.div}
                            key={current.id}
                            initial={reduced ? false : { opacity: 0, y: 14 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.55, ease: EASE_OUT }}
                        >
                            <Viewer section={current} />
                        </Box>
                    </Box>
                </Box>
            </Container>
        </Box>
    );
};

export default StationTour;
