import React from "react";
import { Box, SxProps, Theme } from "@mui/material";
import { IVehiclePhoto } from "../../common/models/IVehicleDetail";
import ResponsiveImage from "../media/ResponsiveImage";

interface VehicleImageProps {
    photo?: IVehiclePhoto;
    alt: string;
    /** Darstellungsbreite für die Auswahl der Variante (sizes). */
    sizes?: string;
    sx?: SxProps<Theme>;
    loading?: "eager" | "lazy";
    fetchPriority?: "high" | "low" | "auto";
}

/**
 * Fahrzeugbild.
 *
 * Die mitgelieferten Bilder gibt es als WebP mit PNG als Rückfallebene, aus
 * dem Backend kommt nur eine URL. Beides läuft durch dieselbe Komponente,
 * damit die Ansichten sich darum nicht kümmern müssen.
 *
 * `<picture>` steht auf `display: contents`, damit sich das Bild an der
 * Größe des umgebenden Elements orientiert statt an einem Inline-Kasten.
 *
 * Kein `decoding="async"`: auf animierten Ebenen wird das Bild damit unter
 * Umständen gar nicht gezeichnet.
 */
const VehicleImage: React.FC<VehicleImageProps> = ({
    photo,
    alt,
    sx,
    loading = "lazy",
    fetchPriority,
    sizes = "(min-width: 900px) 60vw, 100vw",
}) => {
    if (!photo) return null;

    // Mit Varianten aus dem Backend: AVIF/WebP in passender Breite.
    if (photo.image) {
        return (
            <ResponsiveImage
                image={{ ...photo.image, alt }}
                sizes={sizes}
                loading={loading}
                sx={sx}
            />
        );
    }

    const image = (
        <Box
            component="img"
            src={photo.fallbackUrl ?? photo.url}
            alt={alt}
            loading={loading}
            fetchPriority={fetchPriority}
            draggable={false}
            sx={[{ display: "block" }, ...(Array.isArray(sx) ? sx : [sx])]}
        />
    );

    if (!photo.fallbackUrl) return image;

    return (
        <picture style={{ display: "contents" }}>
            <source srcSet={photo.url} type="image/webp" />
            {image}
        </picture>
    );
};

export default VehicleImage;
