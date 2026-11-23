import React from "react";
import { Box, SxProps, Theme } from "@mui/material";
import { IResponsiveImage } from "../../common/models/IImage";

interface ResponsiveImageProps {
    image: IResponsiveImage;
    /** sizes-Attribut: wie breit das Bild im Layout erscheint. */
    sizes: string;
    loading?: "lazy" | "eager";
    sx?: SxProps<Theme>;
    className?: string;
    onLoad?: () => void;
}

/**
 * <picture> mit AVIF/WebP-Quellen und JPEG als Rückfallebene.
 *
 * Der Browser wählt anhand von `sizes` und Pixeldichte die passende Breite
 * - die Vorschau lädt eine kleine Variante, die Bildansicht eine große.
 * width/height verhindern, dass das Layout beim Laden springt.
 */
const ResponsiveImage: React.FC<ResponsiveImageProps> = ({ image, sizes, loading = "lazy", sx, className, onLoad }) => (
    <picture style={{ display: "contents" }}>
        {image.sources?.map((source) => (
            <source key={source.type} type={source.type} srcSet={source.srcSet} sizes={sizes} />
        ))}
        <Box
            component="img"
            className={className}
            src={image.src}
            srcSet={image.srcSet}
            sizes={image.srcSet ? sizes : undefined}
            alt={image.alt}
            width={image.width}
            height={image.height}
            loading={loading}
            decoding="async"
            onLoad={onLoad}
            sx={[{ display: "block" }, ...(Array.isArray(sx) ? sx : [sx])]}
        />
    </picture>
);

export default ResponsiveImage;
