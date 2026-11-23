import React, { useRef } from "react";
import { Box, Container, Typography } from "@mui/material";
import { motion, useScroll, useTransform } from "motion/react";
import { fetchHouse, IHouseSection } from "../../common/API/BASER_API";
import { IResponsiveImage } from "../../common/models/IImage";
import { useResource } from "../../hooks/useResource";
import { useRichMotion } from "../../hooks/useRichMotion";
import ParallaxSection from "../../components/header/ParallaxSection";
import ResponsiveImage from "../../components/media/ResponsiveImage";
import ImagePlaceholder from "../../components/media/ImagePlaceholder";
import PlaceholderBadge from "../../components/media/PlaceholderBadge";
import { CardSkeletons, EmptyState, LoadError } from "../../components/feedback/DataState";
import { brand } from "../../theme";

const EASE = [0.16, 1, 0.3, 1] as const;
const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif';
const SHAPE = "22px 22px 22px 6px";

type HouseImage = IResponsiveImage & { caption: string };
/** Eckenradius, auch je Breakpoint ({ xs: 0, md: ... }). */
type Radius = string | number | Record<string, string | number>;

/* --------------------------------------------------------------- Bausteine */

/**
 * Großes Bild in einem Rahmen. Auf dem Desktop öffnet sich der Rahmen beim
 * Hineinscrollen (clip-path) und das Bild gleitet leicht darin (Parallax) -
 * es bleibt dabei immer vollständig erkennbar, gezoomt wird nur minimal.
 */
const StoryImage: React.FC<{
    image?: HouseImage;
    label: string;
    sizes: string;
    rich: boolean;
    sx?: object;
    radius?: Radius;
}> = ({ image, label, sizes, rich, sx, radius = SHAPE }) => {
    const ref = useRef<HTMLElement | null>(null);
    const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
    const y = useTransform(scrollYProgress, [0, 1], ["-5%", "5%"]);
    const reveal = useTransform(scrollYProgress, [0, 0.35], [8, 0]);
    const clipPath = useTransform(reveal, (v) => `inset(${v}% ${v}% ${v}% ${v}%)`);

    return (
        <Box
            ref={ref}
            component={motion.figure}
            style={rich ? { clipPath } : undefined}
            sx={{ m: 0, position: "relative", overflow: "hidden", borderRadius: radius, ...sx }}
        >
            {image ? (
                <>
                    <Box component={motion.div} style={rich ? { y, scale: 1.1 } : undefined} sx={{ position: "absolute", inset: 0 }}>
                        <ResponsiveImage image={image} sizes={sizes} sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    </Box>
                    {image.caption && (
                        <Box
                            component="figcaption"
                            sx={{
                                position: "absolute",
                                left: 16,
                                bottom: 14,
                                px: 1.25,
                                py: 0.5,
                                borderRadius: 1,
                                fontSize: "0.85rem",
                                color: "#ffffff",
                                backgroundColor: "rgba(26,22,20,.62)",
                            }}
                        >
                            {image.caption}
                        </Box>
                    )}
                </>
            ) : (
                <ImagePlaceholder label={label} sx={{ position: "absolute", inset: 0, aspectRatio: "auto", borderRadius: 0 }} />
            )}
        </Box>
    );
};

/** Text eines Bereichs; auf dem Desktop gleitet er versetzt zum Bild herein. */
const StoryText: React.FC<{ section: IHouseSection; index: number; rich: boolean; from?: "left" | "right" }> = ({
    section,
    index,
    rich,
    from = "right",
}) => (
    <Box
        component={motion.div}
        {...(rich
            ? {
                  initial: { opacity: 0, x: from === "right" ? 48 : -48 },
                  whileInView: { opacity: 1, x: 0 },
                  viewport: { once: true, amount: 0.4 },
                  transition: { duration: 0.9, delay: 0.1, ease: EASE },
              }
            : {})}
        sx={{ minWidth: 0 }}
    >
        <Typography aria-hidden="true" sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "1rem", letterSpacing: "0.16em", color: brand.red }}>
            {String(index + 1).padStart(2, "0")}
        </Typography>
        <Typography
            id={`bereich-${section.id}`}
            component="h2"
            sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "2.3rem", md: "clamp(2.6rem, 3.6vw, 3.6rem)" }, lineHeight: 0.98, mt: 0.5 }}
        >
            {section.title}
        </Typography>
        {section.placeholder && (
            <Box sx={{ mt: 1.5 }}>
                <PlaceholderBadge />
            </Box>
        )}
        <Box aria-hidden="true" sx={{ width: 56, height: 3, borderRadius: 2, backgroundColor: brand.gold, my: 2.5 }} />
        <Typography
            sx={{
                lineHeight: 1.75,
                fontSize: { xs: "1.05rem", md: "1.15rem" },
                maxWidth: "46ch",
                whiteSpace: "pre-line",
                color: section.placeholder ? "text.secondary" : "text.primary",
                fontStyle: section.placeholder ? "italic" : "normal",
            }}
        >
            {section.body}
        </Typography>
    </Box>
);

/** Weitere Bilder eines Bereichs: groß, nie als kleine Kacheln. */
const MoreImages: React.FC<{ images: HouseImage[]; label: string; rich: boolean }> = ({ images, label, rich }) => {
    if (images.length === 0) return null;
    const single = images.length === 1;
    return (
        <Container maxWidth="xl" sx={{ mt: { xs: 2, md: 4 }, px: { xs: 0, md: 4 } }}>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: single ? "1fr" : "1fr 1fr" }, gap: { xs: 2, md: 3 } }}>
                {images.map((image, i) => (
                    <StoryImage
                        key={`${image.src}-${i}`}
                        image={image}
                        label={label}
                        rich={rich}
                        sizes={single ? "(min-width: 1536px) 1440px, 100vw" : "(min-width: 900px) 50vw, 100vw"}
                        radius={{ xs: 0, md: SHAPE }}
                        // Ein einzelnes Zusatzbild als Panorama.
                        sx={{ aspectRatio: { xs: "4 / 3", md: single ? "21 / 9" : "4 / 3" } }}
                    />
                ))}
            </Box>
        </Container>
    );
};

/* ---------------------------------------------------------------- Layouts */

/** Erster Bereich: randloses Panorama, Text überlappt als Karte. */
const PanoramaSection: React.FC<{ section: IHouseSection; rich: boolean }> = ({ section, rich }) => (
    <Box component="section" aria-labelledby={`bereich-${section.id}`} sx={{ pt: { xs: 2, md: 4 } }}>
        <StoryImage
            image={section.images[0]}
            label={section.title}
            rich={rich}
            sizes="100vw"
            radius={0}
            sx={{ width: "100%", aspectRatio: { xs: "4 / 3", md: "auto" }, height: { md: "82vh" } }}
        />
        <Container maxWidth="lg" sx={{ position: "relative" }}>
            <Box
                sx={{
                    mt: { xs: 0, md: -14 },
                    position: "relative",
                    maxWidth: 640,
                    p: { xs: "28px 0 0", md: 5 },
                    backgroundColor: { md: brand.ground },
                    borderRadius: { md: SHAPE },
                    boxShadow: { md: "0 30px 60px rgba(26,22,20,.14)" },
                }}
            >
                <StoryText section={section} index={0} rich={rich} from="left" />
            </Box>
        </Container>
        <MoreImages images={section.images.slice(1)} label={section.title} rich={rich} />
    </Box>
);

/**
 * Folgende Bereiche: großes Bild läuft auf einer Seite bis an den
 * Bildschirmrand, Text daneben; die Seite wechselt von Bereich zu Bereich.
 */
const BleedSection: React.FC<{ section: IHouseSection; index: number; rich: boolean }> = ({ section, index, rich }) => {
    const imageRight = index % 2 === 0;

    return (
        <Box component="section" aria-labelledby={`bereich-${section.id}`} sx={{ pt: { xs: 6, md: 14 } }}>
            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", md: imageRight ? "minmax(0, 5fr) minmax(0, 7fr)" : "minmax(0, 7fr) minmax(0, 5fr)" },
                    alignItems: "center",
                    gap: { xs: 3, md: 8 },
                }}
            >
                <Box sx={{ order: { xs: 0, md: imageRight ? 2 : 0 } }}>
                    <StoryImage
                        image={section.images[0]}
                        label={section.title}
                        rich={rich}
                        sizes="(min-width: 900px) 60vw, 100vw"
                        radius={{ xs: 0, md: imageRight ? "22px 0 0 22px" : "0 22px 22px 0" }}
                        sx={{ aspectRatio: { xs: "4 / 3", md: "auto" }, height: { md: "74vh" }, minHeight: { md: 460 } }}
                    />
                </Box>
                <Box
                    sx={{
                        order: 1,
                        px: { xs: 2, sm: 3 },
                        pl: { md: imageRight ? "max(32px, calc((100vw - 1200px) / 2))" : 0 },
                        pr: { md: imageRight ? 0 : "max(32px, calc((100vw - 1200px) / 2))" },
                    }}
                >
                    <StoryText section={section} index={index} rich={rich} from={imageRight ? "left" : "right"} />
                </Box>
            </Box>
            <MoreImages images={section.images.slice(1)} label={section.title} rich={rich} />
        </Box>
    );
};

/**
 * Das Feuerwehrhaus als Gebäudeporträt: große Bilder, die sich beim
 * Scrollen öffnen und leicht bewegen (nur Desktop mit Maus); auf
 * Smartphones und Tablets statisch. Keine Lightbox - die Bilder sind
 * bereits auf der Seite groß.
 *
 * Inhalte kommen vollständig aus dem Adminbereich (Feuerwehrhaus).
 */
const Feuerwehrhaus: React.FC = () => {
    const { data, error, isLoading, reload } = useResource(fetchHouse);
    const rich = useRichMotion();

    return (
        <>
            <ParallaxSection
                image="FFHausVorne.jpg"
                headerText="Unser Feuerwehrhaus"
                headerSize="h1"
                heightInRem={26}
                polygon="polygon(0 0, 100% 0, 100% 90%, 0 100%)"
            />

            <Container maxWidth="md" sx={{ pt: { xs: 5, md: 8 }, pb: { xs: 2, md: 4 } }}>
                <Typography sx={{ textAlign: "center", color: "text.secondary", fontSize: { xs: "1.05rem", md: "1.15rem" } }}>
                    Ein Rundgang durch das Rüsthaus in der Dorfstraße 15 - von der Fahrzeughalle bis zu den
                    Räumen, in denen sich die Mannschaft auf ihre Einsätze vorbereitet.
                </Typography>
            </Container>

            {isLoading && (
                <Container maxWidth="lg">
                    <CardSkeletons count={2} />
                </Container>
            )}
            {error && <LoadError message={error} onRetry={reload} />}
            {data && data.length === 0 && <EmptyState message="Die Bereiche werden gerade zusammengestellt." />}
            {data?.map((section, index) =>
                index === 0 ? (
                    <PanoramaSection key={section.id} section={section} rich={rich} />
                ) : (
                    <BleedSection key={section.id} section={section} index={index} rich={rich} />
                )
            )}
        </>
    );
};

export default Feuerwehrhaus;
