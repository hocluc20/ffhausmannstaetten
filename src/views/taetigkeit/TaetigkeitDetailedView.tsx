import {
    Box,
    Card,
    CardContent,
    Chip,
    Divider,
    Grid,
    Typography,
} from '@mui/material';
import React, { useState } from 'react';
import { useParams } from "react-router";
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import Lightbox from "../../components/media/Lightbox";
import ResponsiveImage from "../../components/media/ResponsiveImage";
import { IResponsiveImage } from "../../common/models/IImage";
import { useAPI } from "../../common/context/DataContext";
import HeaderWithBackgroundUrl from "../../components/header/HeaderWithBackgroundFromUrl";
import { CardSkeletons, LoadError } from "../../components/feedback/DataState";
import NotFound from "../notfound/NotFound";
import { Container } from "@mui/material";
import Reveal from "../../components/motion/Reveal";
import KindBadge from "../../components/operations/KindBadge";

const dateFormatter = new Intl.DateTimeFormat('de-AT', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
});

const TaetigkeitDetailedView = () => {
    const { operations, isLoading, error, reload } = useAPI();
    const { id } = useParams<{ id: string }>();

    // Index des geöffneten Fotos in der Bildansicht; null = geschlossen.
    const [viewerIndex, setViewerIndex] = useState<number | null>(null);

    // Vorher wurde bei fehlendem Eintrag ein leeres Fragment gerendert -
    // Laden, Fehler und "gibt es nicht" sahen alle gleich aus.
    if (isLoading) {
        return (
            <Box sx={{ px: 2, py: 6 }}>
                <CardSkeletons count={1} />
            </Box>
        );
    }

    if (error) {
        return (
            <Box sx={{ py: 6 }}>
                <LoadError message={error} onRetry={reload} />
            </Box>
        );
    }

    const parsedId = Number(id);
    const taetigkeit = Number.isFinite(parsedId)
        ? operations.find((operation) => operation.id === parsedId)
        : undefined;

    if (!taetigkeit) {
        return <NotFound />;
    }

    // Ohne eigenen Alternativtext bekommt jedes Foto einen beschreibenden.
    const photos: IResponsiveImage[] = taetigkeit.photos.map((photo, index) => ({
        ...photo,
        alt: photo.alt || `Foto ${index + 1} der Tätigkeit ${taetigkeit.title}`,
    }));

    return (
        <>
            <HeaderWithBackgroundUrl
                headerText={taetigkeit.title}
                headerSize={"h2"}
                imageName={taetigkeit.headline_image_rendered}
                heightInRem={20}
                polygon="polygon(0 0, 100% 0, 100% 90%, 0 100%)"
            />

            <Container maxWidth="md" sx={{ py: { xs: 4, md: 7 } }}>
              <Reveal>
                <Card
                    sx={{
                        // Die Karte ueberlappt den Parallax-Abschnitt leicht.
                        mt: { xs: -4, md: -8 },
                        position: 'relative',
                        zIndex: 2,
                        border: '1px solid',
                        borderColor: 'divider',
                        boxShadow: '0 18px 50px rgba(26,22,20,.16)',
                    }}
                >
                <CardContent sx={{ p: { xs: 2.5, md: 4 } }}>
                    <Typography variant="h4" component="h2" color="primary.main" gutterBottom>
                        {taetigkeit.title}
                    </Typography>

                    {/* Art des Eintrags gleich unter dem Titel - so ist auf
                        den ersten Blick klar, ob es ein Einsatz war. */}
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center', mb: 1 }}>
                        <KindBadge kind={taetigkeit.kind} typeName={taetigkeit.type?.name_short} />
                        {taetigkeit.type?.name_long && (
                            <Typography variant="body2" color="text.secondary">
                                {taetigkeit.type.name_long}
                            </Typography>
                        )}
                    </Box>

                    <Grid container spacing={2} sx={{ mt: 1 }}>
                        <Grid size={{ xs: 12 }}>
                            <Typography variant="body1">
                                {/* getUTCDate() lieferte nur den Tag im Monat, z. B. "8". */}
                                <strong>Datum:</strong> {dateFormatter.format(taetigkeit.date)}
                            </Typography>
                        </Grid>
                    </Grid>

                    {taetigkeit.organisations.length > 0 && (
                        <Box sx={{ mt: 2 }}>
                            <Typography variant="body1" gutterBottom>
                                <strong>Eingesetzte Einsatzorganisationen:</strong>
                            </Typography>
                            <Grid container spacing={1}>
                                {taetigkeit.organisations.map((feuerwehr) => (
                                    <Grid key={feuerwehr}>
                                        <Chip label={feuerwehr} color="primary" />
                                    </Grid>
                                ))}
                            </Grid>
                        </Box>
                    )}

                    {taetigkeit.vehicles.length > 0 && (
                        <Box sx={{ mt: 2 }}>
                            <Typography variant="body1" gutterBottom>
                                <strong>Eingesetzte Fahrzeuge der FF Hausmannstätten:</strong>
                            </Typography>
                            <Grid container spacing={1}>
                                {taetigkeit.vehicles.map((auto) => (
                                    <Grid key={auto.id}>
                                        <Chip label={auto.name_short} color="secondary" />
                                    </Grid>
                                ))}
                            </Grid>
                        </Box>
                    )}

                    {taetigkeit.content && (
                        <Box sx={{ mt: 3 }}>
                            <Typography
                                variant="body1"
                                sx={{ fontSize: "1.1rem", whiteSpace: "pre-line" }}
                            >
                                {taetigkeit.content}
                            </Typography>
                        </Box>
                    )}

                    {photos.length > 0 && (
                        <>
                            <Divider sx={{ my: 3 }} />
                            <Box>
                                <Typography variant="body1" gutterBottom>
                                    <strong>Fotos der Tätigkeit:</strong>
                                </Typography>
                                <Grid container spacing={2}>
                                    {photos.map((photo, index) => (
                                        <Grid size={{ xs: 6, sm: 6, md: 4 }} key={`${photo.src}-${index}`}>
                                            <Box
                                                component="button"
                                                type="button"
                                                onClick={() => setViewerIndex(index)}
                                                aria-label={`Foto ${index + 1} von ${photos.length} vergrößern`}
                                                sx={{
                                                    position: 'relative',
                                                    display: 'block',
                                                    width: '100%',
                                                    aspectRatio: '4 / 3',
                                                    p: 0,
                                                    border: 0,
                                                    overflow: 'hidden',
                                                    background: '#eceff1',
                                                    cursor: 'zoom-in',
                                                    borderRadius: 2,
                                                    boxShadow: 2,
                                                    '& img': {
                                                        transition: 'transform .5s cubic-bezier(.16,1,.3,1)',
                                                    },
                                                    '&:hover img, &:focus-visible img': { transform: 'scale(1.04)' },
                                                    '&:hover .zoom, &:focus-visible .zoom': { opacity: 1 },
                                                    '&:focus-visible': {
                                                        outline: '3px solid #ffd700',
                                                        outlineOffset: '2px',
                                                    },
                                                    '@media (prefers-reduced-motion: reduce)': {
                                                        '& img': { transition: 'none' },
                                                        '&:hover img, &:focus-visible img': { transform: 'none' },
                                                    },
                                                }}
                                            >
                                                <ResponsiveImage
                                                    image={photo}
                                                    // Vorschau: halbe bzw. drittel Breite des Inhalts.
                                                    sizes="(min-width: 900px) 260px, (min-width: 600px) 40vw, 50vw"
                                                    sx={{
                                                        width: '100%',
                                                        height: '100%',
                                                        objectFit: 'cover',
                                                    }}
                                                />
                                                <Box
                                                    className="zoom"
                                                    aria-hidden="true"
                                                    sx={{
                                                        position: 'absolute',
                                                        right: 10,
                                                        bottom: 10,
                                                        width: 40,
                                                        height: 40,
                                                        borderRadius: '50%',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        color: '#ffffff',
                                                        backgroundColor: 'rgba(26,22,20,.6)',
                                                        opacity: { xs: 1, md: 0 },
                                                        transition: 'opacity .2s ease',
                                                    }}
                                                >
                                                    <ZoomInIcon />
                                                </Box>
                                            </Box>
                                        </Grid>
                                    ))}
                                </Grid>
                            </Box>
                        </>
                    )}
                </CardContent>
                </Card>
              </Reveal>
            </Container>

            <Lightbox
                images={photos}
                index={viewerIndex}
                onClose={() => setViewerIndex(null)}
                onIndexChange={setViewerIndex}
                label={`Fotos: ${taetigkeit.title}`}
            />
        </>
    );
};

export default TaetigkeitDetailedView;
