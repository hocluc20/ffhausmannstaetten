import React, { useMemo } from 'react';
import { Box, Button, Container, Grid } from '@mui/material';
import 'slick-carousel/slick/slick.css';
import 'slick-carousel/slick/slick-theme.css';
import SlideshowLandingPage from "../../components/slideshow/SlideshowLandingPage";
import ImageWithText from "../../components/image/ImageWithText";
import HeroFacts, { HeroFact } from "../../components/slideshow/HeroFacts";
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { Link as RouterLink } from "react-router";
import { useAPI } from "../../common/context/DataContext";
import { CardSkeletons, EmptyState, LoadError } from "../../components/feedback/DataState";
import SectionHeading from "../../components/layout/SectionHeading";
import JoinSection from "../../components/home/JoinSection";
import { Stagger, StaggerItem } from "../../components/motion/Reveal";

/** Anzahl der Einsaetze auf der Startseite. */
const HIGHLIGHT_COUNT = 6;

const dateFormatter = new Intl.DateTimeFormat('de-AT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
});

const Home: React.FC = () => {
    const { operations, isLoading, error, reload, settings } = useAPI();

    const facts = useMemo<HeroFact[]>(() => {
        const currentYear = settings.year || new Date().getFullYear();

        // Die Einsatzzahl ist bewusst nicht im Adminbereich pflegbar: sie
        // zaehlt die tatsaechlich erfassten Einsaetze des laufenden Jahres.
        // Bevorzugt der vom Server gezaehlte Wert (kennt auch Beitraege, die
        // hier gerade nicht geladen sind); sonst aus den geladenen Daten.
        const operationsThisYear =
            settings.operationsThisYear ||
            operations.filter(
                (operation) =>
                    operation.kind === "einsatz" && operation.date.getFullYear() === currentYear
            ).length;

        return [
            { value: operationsThisYear, label: `Einsätze ${currentYear}` },
            { value: settings.members, label: "Mitglieder" },
            { value: settings.vehicles, label: "Fahrzeuge" },
            // Gründungsjahr aus dem Adminbereich; eine Jahreszahl zählt nicht hoch.
            { value: settings.foundedYear, label: "Gegründet", count: false },
        ];
    }, [operations, settings]);

    const highlights = operations.slice(0, HIGHLIGHT_COUNT);

    const renderNews = () => {
        if (isLoading) return <CardSkeletons count={3} />;
        if (error) return <LoadError message={error} onRetry={reload} />;
        if (highlights.length === 0) {
            return <EmptyState message="Zurzeit sind keine Berichte verfügbar." />;
        }

        return (
            <Stagger>
                <Grid container spacing={{ xs: 2.5, md: 4 }} sx={{ justifyContent: "center" }}>
                    {highlights.map((item) => (
                        <Grid size={{ xs: 12, sm: 6, md: 4 }} key={item.id}>
                            <StaggerItem style={{ height: '100%' }}>
                                <ImageWithText
                                    text={item.title}
                                    title={item.type?.name_short ?? ""}
                                    kind={item.kind}
                                    imageUrl={item.headline_image_rendered}
                                    image={item.headline_image_responsive}
                                    date={dateFormatter.format(item.date)}
                                    id={String(item.id)}
                                />
                            </StaggerItem>
                        </Grid>
                    ))}
                </Grid>
            </Stagger>
        );
    };

    return (
        <Box sx={{ width: "100%", maxWidth: "100%" }}>

            <SlideshowLandingPage footer={<HeroFacts facts={facts} />} />

            <Container maxWidth="lg" sx={{ py: { xs: 5, md: 9 } }}>
                <SectionHeading
                    title="Aktuelle Einsätze und Tätigkeiten"
                    subtitle="Ein Auszug aus unserer Arbeit."
                />

                {renderNews()}

                {highlights.length > 0 && (
                    <Box sx={{ display: "flex", justifyContent: "center", mt: { xs: 4, md: 6 } }}>
                        <Button
                            variant="contained"
                            size="large"
                            endIcon={<ArrowForwardIcon />}
                            component={RouterLink}
                            to="/einsaetzeUndTaetigkeiten"
                        >
                            Alle Tätigkeiten
                        </Button>
                    </Box>
                )}
            </Container>

            <JoinSection />
        </Box>
    );
};

export default Home;
