import React from "react";
import { Box } from "@mui/material";
import { NavLink } from "react-router";
import EventIcon from "@mui/icons-material/Event";
import { brand } from "../../theme";

/** Ziel des Events-Reiters. */
export const EVENTS_LINK = "/events";

/**
 * Reiter „Events“ in der Kopfleiste.
 *
 * Steht bewusst außerhalb der Hauptpunkte: er ist auf jeder
 * Bildschirmgröße sichtbar - bei geschlossenem und bei offenem Menü.
 */
const EventsTab: React.FC = () => (
    <Box
        component={NavLink}
        to={EVENTS_LINK}
        aria-label="Events - Veranstaltungen der Feuerwehr"
        sx={{
            display: "inline-flex",
            alignItems: "center",
            gap: 0.75,
            flexShrink: 0,
            minHeight: 48,
            px: { xs: 1.5, sm: 2 },
            borderRadius: 999,
            color: brand.ink,
            backgroundColor: brand.gold,
            textDecoration: "none",
            fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
            fontWeight: 700,
            fontSize: "1rem",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            whiteSpace: "nowrap",
            boxShadow: "0 6px 18px rgba(0,0,0,.22)",
            transition: "background-color .2s ease, color .2s ease, transform .3s cubic-bezier(.16,1,.3,1)",
            "& svg": { fontSize: 20 },
            "&:hover": { backgroundColor: "#ffe24d", transform: "translateY(-1px)" },
            // Aktiv: weiß mit roter Schrift, klar vom Ruhezustand unterscheidbar.
            "&.active": { backgroundColor: "#ffffff", color: brand.red },
            "&:focus-visible": { outline: "3px solid #ffffff", outlineOffset: 3 },
            "@media (prefers-reduced-motion: reduce)": { transition: "none", "&:hover": { transform: "none" } },
            // Sehr schmale Telefone: Symbol über kleiner Beschriftung, damit
            // Logo, Events und Menüknopf nebeneinander passen.
            "@media (max-width: 359.95px)": {
                flexDirection: "column",
                justifyContent: "center",
                gap: 0,
                width: 52,
                px: 0,
                fontSize: "0.68rem",
                letterSpacing: "0.04em",
                lineHeight: 1.1,
                borderRadius: "14px",
                "& svg": { fontSize: 18 },
            },
        }}
    >
        <EventIcon aria-hidden="true" />
        <span>Events</span>
    </Box>
);

export default EventsTab;
