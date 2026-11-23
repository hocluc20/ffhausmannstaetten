import React from "react";
import { Box, SxProps, Theme } from "@mui/material";

interface VehiclePlaceholderProps {
    /** Kurzbezeichnung, z. B. "MTFA 2". */
    label: string;
    /** Heller Umriss auf Foto/dunklem Grund, dunkler auf hellem Grund. */
    tone?: "onPhoto" | "onLight";
    sx?: SxProps<Theme>;
}

/** Seitenverhältnis wie ein Mannschaftstransporter (Breite : Höhe). */
export const PLACEHOLDER_ASPECT = 660 / 298;

/**
 * Platzhalter für ein Fahrzeug ohne Fotos.
 *
 * Eine neutrale Umrisszeichnung eines Mannschaftstransporters mit der
 * Bezeichnung - erkennbar als Platzhalter, nicht als Foto eines anderen
 * Fahrzeugs. Die Unterkante der Zeichnung ist die Reifenunterkante, damit
 * der Platzhalter auf derselben Bodenlinie steht wie die echten Fotos.
 *
 * Erscheint automatisch, solange ein Fahrzeug keine Fotos hat. Werden im
 * Adminbereich Fotos hinterlegt, zeigt die Seite diese ohne Codeänderung.
 */
const VehiclePlaceholder: React.FC<VehiclePlaceholderProps> = ({ label, tone = "onPhoto", sx }) => {
    const line = tone === "onPhoto" ? "#ffffff" : "#4a3e39";
    const fill = tone === "onPhoto" ? "rgba(26,22,20,.42)" : "rgba(26,22,20,.05)";
    const text = tone === "onPhoto" ? "#ffffff" : "#1a1614";

    return (
        <Box
            component="svg"
            viewBox="0 0 660 298"
            role="img"
            aria-label={`${label} - Fotos folgen`}
            sx={[{ display: "block", width: "100%", height: "auto", overflow: "visible" }, ...(Array.isArray(sx) ? sx : [sx])]}
        >
            {/* Bodenschatten direkt unter den Reifen */}
            <ellipse cx="330" cy="297" rx="300" ry="6" fill="#000000" opacity={tone === "onPhoto" ? 0.35 : 0.12} />

            <g fill={fill} stroke={line} strokeWidth="3" strokeLinejoin="round" strokeDasharray="10 7">
                {/* Aufbau mit Dach und schräger Front */}
                <path d="M 24 246 L 24 46 Q 24 26 44 26 L 470 26 Q 492 26 506 40 L 600 150 Q 622 158 628 180 L 636 236 Q 638 246 628 246 Z" />
            </g>

            <g fill="none" stroke={line} strokeWidth="2.5" opacity="0.75">
                {/* Fenster und Türen */}
                <path d="M 56 56 L 200 56 L 200 132 L 56 132 Z" />
                <path d="M 220 56 L 360 56 L 360 132 L 220 132 Z" />
                <path d="M 380 56 L 470 56 L 545 140 L 380 140 Z" />
                <path d="M 372 40 L 372 236" />
            </g>

            {/* Räder: Unterkante bei y = 298 (inkl. halber Strichstärke) = Reifenlinie */}
            <g stroke={line} strokeWidth="3" strokeDasharray="8 6">
                <circle cx="150" cy="248" r="48.5" fill={fill} />
                <circle cx="516" cy="248" r="48.5" fill={fill} />
            </g>
            <g fill="none" stroke={line} strokeWidth="2.5" opacity="0.6">
                <circle cx="150" cy="248" r="18" />
                <circle cx="516" cy="248" r="18" />
            </g>

            <text
                x="290"
                y="186"
                textAnchor="middle"
                fill={text}
                style={{ fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif', fontWeight: 700 }}
                fontSize="46"
                letterSpacing="1"
            >
                {label}
            </text>
            <text
                x="290"
                y="218"
                textAnchor="middle"
                fill={text}
                opacity="0.8"
                style={{ fontFamily: '"Barlow", "Helvetica Neue", Arial, sans-serif', fontWeight: 500 }}
                fontSize="20"
            >
                Fotos folgen
            </text>
        </Box>
    );
};

export default VehiclePlaceholder;
