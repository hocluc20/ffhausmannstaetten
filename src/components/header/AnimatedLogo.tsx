import React from "react";
import { Box, SxProps, Theme } from "@mui/material";
// Einzige Quelle des animierten Logos (Haus/Schrift 1:1 aus public/01_logo_white.svg,
// Feuer und Rauch per CSS-@keyframes im SVG). Beim Build als Text eingebunden.
import logoSvg from "../../assets/logo-animiert.svg?raw";

/**
 * Logo der FF Hausmannstätten mit flackerndem Feuer und aufsteigendem Rauch.
 *
 * Das SVG wird direkt in die Seite eingefügt (nicht als <img>): nur so laufen
 * die Animationen und greift „Bewegung reduzieren“ (prefers-reduced-motion)
 * zuverlässig in allen Browsern. Die Datei ist statischer, eigener Inhalt aus
 * dem Repository - kein Fremdinhalt.
 */
interface Props {
    sx?: SxProps<Theme>;
}

const AnimatedLogo: React.FC<Props> = ({ sx }) => (
    <Box
        component="span"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: logoSvg }}
        sx={[
            {
                display: "block",
                // Wie als Bilddatei darstellen: die seitenweite Schriftglättung
                // (CssBaseline) würde die Logo-Schrift sonst dünner zeichnen.
                WebkitFontSmoothing: "auto",
                MozOsxFontSmoothing: "auto",
                fontWeight: 400,
                fontStyle: "normal",
                lineHeight: 0,
                "& > svg": { display: "block", height: "100%", width: "auto", aspectRatio: "2520.888 / 1054.474", overflow: "hidden" },
            },
            ...(Array.isArray(sx) ? sx : [sx]),
        ]}
    />
);

export default AnimatedLogo;
