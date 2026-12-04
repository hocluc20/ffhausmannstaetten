import React from "react";
import { Box } from "@mui/material";
import { IHistoryEvent } from "../../common/API/BASER_API";
import { galleryImages } from "./galleryImages";
import ResponsiveImage from "../media/ResponsiveImage";

/**
 * Hintergrund für „Unsere Geschichte“: echte Fotos aus der Chronik als
 * Galerie in drei Reihen, die langsam gegeneinander ziehen - wie ein
 * Filmstreifen durch die Jahrzehnte.
 *
 * - Jedes Foto vollständig (contain) in gleich großen Feldern, freie
 *   Flächen schwarz - wie Bilder auf einem Filmstreifen.
 * - Leichter Sepia-Ton gleicht Schwarzweiß- und Farbfotos an.
 * - Bilder der Jahre 1938-1945 (NS-Zeit, u. a. Wehrmacht-Stahlhelm) stehen
 *   nur in der Chronik selbst, nicht in diesem dekorativen Hintergrund.
 * - Nur CSS-Transform-Animation (GPU), kleine Bildvarianten.
 * - „Bewegung reduzieren“: stehende Galerie.
 */
const ROWS = [
    { duration: 140, reverse: false },
    { duration: 170, reverse: true },
    { duration: 125, reverse: false },
];

const HistoryGallery: React.FC<{ events: IHistoryEvent[] }> = ({ events }) => {
    const items = galleryImages(events);
    if (items.length < 6) return null;
    // Bilder reihum auf die Reihen verteilen; jede Reihe doppelt für eine nahtlose Schleife.
    const rows = ROWS.map((_, r) => {
        const own = items.filter((_, i) => i % ROWS.length === r);
        return own.length >= 3 ? own : items;
    });

    return (
        <Box
            aria-hidden="true"
            sx={{
                position: "absolute",
                inset: "-4% 0",
                display: "grid",
                gridTemplateRows: `repeat(${ROWS.length}, 1fr)`,
                gap: { xs: "4px", md: "6px" },
                transform: "rotate(-2deg) scale(1.08)",
                filter: "grayscale(.55) sepia(.35) contrast(1.05) brightness(.9)",
                "@keyframes hg-left": { from: { transform: "translateX(0)" }, to: { transform: "translateX(-50%)" } },
                "@keyframes hg-right": { from: { transform: "translateX(-50%)" }, to: { transform: "translateX(0)" } },
            }}
        >
            {rows.map((row, r) => (
                <Box key={r} sx={{ overflow: "hidden", minHeight: 0 }}>
                    <Box
                        sx={{
                            display: "flex",
                            height: "100%",
                            width: "max-content",
                            gap: { xs: "4px", md: "6px" },
                            animation: `${ROWS[r].reverse ? "hg-right" : "hg-left"} ${ROWS[r].duration}s linear infinite`,
                            willChange: "transform",
                            "@media (prefers-reduced-motion: reduce)": { animation: "none" },
                        }}
                    >
                        {[...row, ...row].map((item, i) => (
                            <Box key={`${item.key}-${i}`} sx={{ height: "100%", aspectRatio: "4 / 3", flexShrink: 0, overflow: "hidden", backgroundColor: "#000" }}>
                                <ResponsiveImage
                                    image={{ ...item.image, alt: "" }}
                                    sizes="(min-width: 900px) 220px, 140px"
                                    loading={i < row.length ? "eager" : "lazy"}
                                    sx={{ width: "100%", height: "100%", objectFit: "contain" }}
                                />
                            </Box>
                        ))}
                    </Box>
                </Box>
            ))}
        </Box>
    );
};

export default HistoryGallery;
