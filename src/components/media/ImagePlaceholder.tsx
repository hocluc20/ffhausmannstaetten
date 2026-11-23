import React from "react";
import { Box, SxProps, Theme } from "@mui/material";
import PhotoCameraOutlinedIcon from "@mui/icons-material/PhotoCameraOutlined";
import { brand } from "../../theme";

interface ImagePlaceholderProps {
    label: string;
    sx?: SxProps<Theme>;
}

/**
 * Platzhalter für ein noch fehlendes Foto.
 *
 * Bewusst als Grafik erkennbar (Raster, Kamerasymbol, Beschriftung
 * "Foto folgt") - nichts, das man für eine echte Aufnahme halten könnte.
 * Sobald im Adminbereich ein Bild hinterlegt ist, erscheint stattdessen
 * das Foto.
 */
const ImagePlaceholder: React.FC<ImagePlaceholderProps> = ({ label, sx }) => (
    <Box
        role="img"
        aria-label={`${label} - Foto folgt`}
        sx={[
            {
                position: "relative",
                overflow: "hidden",
                display: "grid",
                placeItems: "center",
                aspectRatio: "4 / 3",
                color: "rgba(255,255,255,.85)",
                background: `linear-gradient(135deg, ${brand.redDark} 0%, #3a2826 55%, #231f1e 100%)`,
                "&::before": {
                    content: '""',
                    position: "absolute",
                    inset: 0,
                    backgroundImage: [
                        "linear-gradient(rgba(255,255,255,.07) 1px, transparent 1px)",
                        "linear-gradient(90deg, rgba(255,255,255,.07) 1px, transparent 1px)",
                    ].join(", "),
                    backgroundSize: "28px 28px",
                },
            },
            ...(Array.isArray(sx) ? sx : [sx]),
        ]}
    >
        <Box sx={{ position: "relative", textAlign: "center", px: 2 }}>
            <PhotoCameraOutlinedIcon sx={{ fontSize: "2.6rem", opacity: 0.8 }} aria-hidden="true" />
            <Box
                sx={{
                    mt: 1,
                    fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
                    fontWeight: 600,
                    fontSize: "1.3rem",
                    letterSpacing: "0.04em",
                }}
            >
                {label}
            </Box>
            <Box sx={{ fontSize: "0.85rem", opacity: 0.75 }}>Foto folgt</Box>
        </Box>
    </Box>
);

export default ImagePlaceholder;
