import React from "react";
import { Box } from "@mui/material";
import { motion, useReducedMotion } from "motion/react";
import { brand } from "../../theme";

const W = 560;
const H = 420;
const CELL = 28;
const EASE = [0.16, 1, 0.3, 1] as const;

const COLUMNS = ["A", "B", "C", "D"];
const ROWS = ["1", "2", "3"];

/** Anfahrtsweg vom Rüsthaus zur Einsatzstelle - entlang der Straßen. */
const ROUTE = "M 96 336 L 196 336 C 197 292, 232 238, 318 206 S 404 172, 420 166 L 420 132";

/**
 * Abstrakte Lagekarte als Bildmotiv für das Planspiel.
 *
 * Bewusst keine Nachbildung einer Bedienoberfläche: die Plattform ist noch
 * im Aufbau, und es soll nichts gezeigt werden, das es (noch) nicht gibt.
 * Raster, Straßen, Gebäude, Einsatzstelle und Anfahrt - mehr nicht.
 * Beim ersten Erscheinen zeichnet sich die Route ein.
 */
interface TacticalMapProps {
    /**
     * Dauerhaft belebt (Startseiten-Kachel): ein Fahrzeugpunkt fährt die
     * Anfahrt in Schleife ab, an der Einsatzstelle pulsiert ein Ring.
     */
    live?: boolean;
}

const TacticalMap: React.FC<TacticalMapProps> = ({ live = false }) => {
    const reduced = useReducedMotion();

    return (
        <Box
            component="figure"
            sx={{
                m: 0,
                position: "relative",
                borderRadius: "16px",
                overflow: "hidden",
                border: "1px solid rgba(255,255,255,.12)",
                backgroundColor: "#211c19",
                boxShadow: "0 30px 60px rgba(0,0,0,.45)",
                transition: "transform .5s cubic-bezier(.16,1,.3,1), box-shadow .5s ease",
                "&:hover": { transform: "translateY(-4px)", boxShadow: "0 38px 70px rgba(0,0,0,.5)" },
                "@media (prefers-reduced-motion: reduce)": {
                    transition: "none",
                    "&:hover": { transform: "none" },
                },
            }}
        >
            <Box
                component="svg"
                viewBox={`0 0 ${W} ${H}`}
                role="img"
                aria-label="Schematische Lagekarte mit Anfahrtsweg zu einer Einsatzstelle"
                sx={{ display: "block", width: "100%", height: "auto" }}
            >
                {/* Raster */}
                {Array.from({ length: W / CELL + 1 }, (_, i) => (
                    <line
                        key={`v${i}`}
                        x1={i * CELL}
                        y1={0}
                        x2={i * CELL}
                        y2={H}
                        stroke="#ffffff"
                        strokeOpacity={i % 5 === 0 ? 0.11 : 0.045}
                    />
                ))}
                {Array.from({ length: H / CELL + 1 }, (_, i) => (
                    <line
                        key={`h${i}`}
                        x1={0}
                        y1={i * CELL}
                        x2={W}
                        y2={i * CELL}
                        stroke="#ffffff"
                        strokeOpacity={i % 5 === 0 ? 0.11 : 0.045}
                    />
                ))}

                {/* Planquadrate */}
                {COLUMNS.map((label, i) => (
                    <text
                        key={label}
                        x={i * CELL * 5 + 70}
                        y={18}
                        fill="#ffffff"
                        fillOpacity={0.35}
                        fontSize={11}
                        fontFamily="Barlow, sans-serif"
                        textAnchor="middle"
                    >
                        {label}
                    </text>
                ))}
                {ROWS.map((label, i) => (
                    <text
                        key={label}
                        x={10}
                        y={i * CELL * 5 + 74}
                        fill="#ffffff"
                        fillOpacity={0.35}
                        fontSize={11}
                        fontFamily="Barlow, sans-serif"
                    >
                        {label}
                    </text>
                ))}

                {/* Straßen */}
                <g fill="none" stroke="#ffffff" strokeOpacity={0.14} strokeLinecap="round">
                    <path d="M -10 336 L 570 336" strokeWidth={14} />
                    <path d="M 196 430 C 196 300, 230 240, 318 206 S 470 150, 570 120" strokeWidth={12} />
                    <path d="M 420 -10 L 420 430" strokeWidth={10} />
                    <path d="M -10 120 C 120 140, 200 110, 300 60" strokeWidth={8} />
                </g>

                {/* Gebäude */}
                <g fill="#ffffff" fillOpacity={0.07}>
                    <rect x={40} y={260} width={70} height={52} rx={3} />
                    <rect x={236} y={262} width={58} height={44} rx={3} />
                    <rect x={300} y={270} width={44} height={36} rx={3} />
                    <rect x={440} y={180} width={64} height={70} rx={3} />
                    <rect x={348} y={88} width={52} height={58} rx={3} />
                    <rect x={446} y={64} width={58} height={44} rx={3} />
                    <rect x={120} y={160} width={60} height={46} rx={3} />
                </g>

                {/* Anfahrt */}
                <motion.path
                    d={ROUTE}
                    fill="none"
                    stroke={brand.gold}
                    strokeWidth={3}
                    strokeLinecap="round"
                    initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
                    whileInView={{ pathLength: 1 }}
                    viewport={{ once: true, amount: 0.5 }}
                    transition={{ duration: reduced ? 0 : 1.8, delay: 0.3, ease: EASE }}
                />

                {/* Rüsthaus */}
                <g transform="translate(96 336)">
                    <rect x={-15} y={-15} width={30} height={30} rx={4} fill={brand.red} />
                    <text
                        x={0}
                        y={5}
                        fill="#ffffff"
                        fontSize={13}
                        fontWeight={700}
                        fontFamily="Barlow Condensed, sans-serif"
                        textAnchor="middle"
                    >
                        FF
                    </text>
                </g>

                {/* Einsatzstelle */}
                <g transform="translate(420 132)">
                    <motion.circle
                        r={34}
                        fill={brand.red}
                        fillOpacity={0.14}
                        stroke={brand.red}
                        strokeOpacity={0.5}
                        initial={reduced ? { scale: 1 } : { scale: 0 }}
                        whileInView={{ scale: 1 }}
                        viewport={{ once: true, amount: 0.5 }}
                        transition={{ duration: reduced ? 0 : 0.8, delay: 1.9, ease: EASE }}
                    />
                    {live && !reduced && (
                        <circle r={9} fill="none" stroke={brand.red} strokeWidth={3}>
                            <animate attributeName="r" values="9;46" dur="2.2s" repeatCount="indefinite" />
                            <animate attributeName="opacity" values="0.9;0" dur="2.2s" repeatCount="indefinite" />
                        </circle>
                    )}
                    <circle r={9} fill={brand.red} stroke="#ffffff" strokeWidth={2.5} />
                </g>

                {/* Ausrückendes Fahrzeug auf der Anfahrt (nur „live“) */}
                {live && !reduced && (
                    <g>
                        <circle r={7} fill={brand.gold} stroke="#1a1614" strokeWidth={2}>
                            <animateMotion path={ROUTE} dur="4.5s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;0.8;1" calcMode="linear" />
                        </circle>
                    </g>
                )}
            </Box>
        </Box>
    );
};

export default TacticalMap;
