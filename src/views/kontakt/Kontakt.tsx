import React, { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { useAPI } from "../../common/context/DataContext";
import { telHref } from "../../common/models/ISettings";
import {
    Box,
    Button,
    Card,
    CardContent,
    Container,
    Grid,
    Link,
    Typography,
} from "@mui/material";
import EmailIcon from "@mui/icons-material/Email";
import PhoneIcon from "@mui/icons-material/Phone";
import PlaceIcon from "@mui/icons-material/Place";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { Link as RouterLink } from "react-router";
import ParallaxSection from "../../components/header/ParallaxSection";
import SectionHeading from "../../components/layout/SectionHeading";
import { Stagger, StaggerItem } from "../../components/motion/Reveal";
import Map from "../../components/Map/Map";

const ADDRESS = "Dorfstraße 15, 8071 Hausmannstätten";
const MAPS_LINK = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${ADDRESS}, Österreich`
)}`;

const Kontakt: React.FC = () => {
    const { settings } = useAPI();
    // Alle Ansprechpersonen pflegt die Redaktion (Reiter „Kontakt“); ohne Namen kein Eintrag.
    const contacts = [
        { id: "kommandant" as string | undefined, person: settings.commander, fallbackRole: "Feuerwehrkommandant" },
        { id: undefined, person: settings.deputy, fallbackRole: "Feuerwehrkommandant-Stellvertreter" },
        { id: undefined, person: settings.extraContact, fallbackRole: "" },
    ]
        .filter(({ person }) => person.name.trim())
        .map(({ id, person, fallbackRole }) => ({
            id,
            role: person.role || fallbackRole,
            name: person.name,
            phone: person.phone,
            tel: person.phone ? telHref(person.phone).slice(4) : "",
        }));

    // Anker #kommandant (aus Menü und Startseite) nach dem Laden ansteuern.
    const { hash } = useLocation();
    useEffect(() => {
        if (hash !== "#kommandant") return;
        const id = window.setTimeout(() => {
            document.getElementById("kommandant")?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 450);
        return () => window.clearTimeout(id);
    }, [hash]);
    // Die Karte lädt Kartendaten von OpenFreeMap. Sie erscheint erst, wenn dem
    // Hinweis zugestimmt wurde - sonst würde ungefragt eine Verbindung zu
    // einem Dritten aufgebaut.
    const [mapAllowed] = useState(() => {
        try {
            return localStorage.getItem("ffh:storage-consent") === "accepted";
        } catch {
            return false;
        }
    });

    return (
        <>
            <ParallaxSection
                image="FFHausVorne.jpg"
                headerText="Kontakt"
                headerSize="h1"
                heightInRem={26}
                polygon="polygon(0 0, 100% 0, 100% 90%, 0 100%)"
            />

            <Container maxWidth="lg" sx={{ pt: { xs: 5, md: 9 } }}>
                {/* Notruf zuerst - das ist die wichtigste Information auf dieser Seite. */}
                <Card
                    sx={{
                        mb: { xs: 4, md: 6 },
                        border: "2px solid",
                        borderColor: "primary.main",
                        backgroundColor: "#fff6f6",
                    }}
                >
                    <CardContent
                        sx={{
                            display: "flex",
                            flexDirection: { xs: "column", sm: "row" },
                            alignItems: { xs: "flex-start", sm: "center" },
                            gap: 2,
                            p: { xs: 2.5, md: 3 },
                        }}
                    >
                        <WarningAmberIcon sx={{ fontSize: "3rem", color: "primary.main" }} />
                        <Box sx={{ flex: 1 }}>
                            <Typography variant="h5" component="h2" color="primary.dark">
                                Im Notfall: 122
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                Feuerwehr-Notruf, rund um die Uhr besetzt. 
                            </Typography>
                        </Box>
                        
                    </CardContent>
                </Card>

                <SectionHeading
                    title="So erreichen Sie uns"
                    subtitle="Für Fragen jeglicher Art stehen wir Ihnen gerne zur Verfügung."
                />

                <Stagger>
                    <Grid container spacing={{ xs: 2.5, md: 3 }}>
                        <Grid size={{ xs: 12, md: 6 }}>
                            <StaggerItem style={{ height: "100%" }}>
                                <Card sx={{ height: "100%", border: "1px solid", borderColor: "divider" }}>
                                    <CardContent sx={{ p: { xs: 2.5, md: 3 } }}>
                                        <Typography variant="overline" color="primary.main">
                                            Feuerwehrhaus
                                        </Typography>
                                        <Typography variant="h5" component="h3" gutterBottom>
                                            Freiwillige Feuerwehr Hausmannstätten
                                        </Typography>

                                        <Box sx={{ display: "flex", gap: 1.5, alignItems: "flex-start", mt: 2 }}>
                                            <PlaceIcon sx={{ color: "primary.main" }} />
                                            <Typography variant="body1">
                                                Dorfstraße 15
                                                <br />
                                                8071 Hausmannstätten
                                                <br />
                                                Österreich
                                            </Typography>
                                        </Box>

                                        {settings.email && (
                                            <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", mt: 2 }}>
                                                <EmailIcon sx={{ color: "primary.main" }} />
                                                <Link href={`mailto:${settings.email}`} underline="hover">
                                                    {settings.email}
                                                </Link>
                                            </Box>
                                        )}

                                        <Button
                                            variant="outlined"
                                            endIcon={<OpenInNewIcon />}
                                            href={MAPS_LINK}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            sx={{ mt: 3 }}
                                        >
                                            Route planen
                                        </Button>
                                    </CardContent>
                                </Card>
                            </StaggerItem>
                        </Grid>

                        <Grid size={{ xs: 12, md: 6 }}>
                            <StaggerItem style={{ height: "100%" }}>
                                <Card sx={{ height: "100%", border: "1px solid", borderColor: "divider" }}>
                                    <CardContent sx={{ p: { xs: 2.5, md: 3 } }}>
                                        <Typography variant="overline" color="primary.main">
                                            Ansprechpersonen
                                        </Typography>
                                        <Typography variant="h5" component="h3" gutterBottom>
                                            Direkter Draht
                                        </Typography>

                                        <Box sx={{ display: "grid", gap: 2, mt: 2 }}>
                                            {contacts.map((person) => (
                                                <Box
                                                    key={person.name}
                                                    id={person.id}
                                                    sx={{
                                                        scrollMarginTop: 140,
                                                        ...(person.id === "kommandant" && {
                                                            p: 2,
                                                            mx: -2,
                                                            borderRadius: 3,
                                                            backgroundColor: "rgba(179,43,43,.06)",
                                                        }),
                                                        display: "flex",
                                                        justifyContent: "space-between",
                                                        alignItems: "center",
                                                        gap: 2,
                                                        flexWrap: "wrap",
                                                        pb: 1.5,
                                                        borderBottom: "1px solid",
                                                        borderColor: "divider",
                                                        "&:last-of-type": { borderBottom: 0, pb: 0 },
                                                    }}
                                                >
                                                    <Box>
                                                        <Typography variant="body2" color="text.secondary">
                                                            {person.role}
                                                        </Typography>
                                                        <Typography variant="body1" sx={{ fontWeight: 600 }}>
                                                            {person.name}
                                                        </Typography>
                                                    </Box>
                                                    {person.phone && (
                                                        <Button
                                                            size="small"
                                                            variant={person.id === "kommandant" ? "contained" : "outlined"}
                                                            startIcon={<PhoneIcon />}
                                                            href={`tel:${person.tel}`}
                                                        >
                                                            {person.phone}
                                                        </Button>
                                                    )}
                                                </Box>
                                            ))}
                                        </Box>
                                    </CardContent>
                                </Card>
                            </StaggerItem>
                        </Grid>
                    </Grid>
                </Stagger>
            </Container>

            {/* Karte über die ganze Seitenbreite (außerhalb der Inhaltsspalte). */}
            <Box component="section" sx={{ mt: { xs: 5, md: 8 } }}>
                <Container maxWidth="lg">
                    <SectionHeading title="Wo Sie uns finden" />
                </Container>

                {mapAllowed ? (
                    <Map />
                ) : (
                    <Container maxWidth="lg">
                        <Card sx={{ border: "1px dashed", borderColor: "divider", textAlign: "center" }}>
                            <CardContent sx={{ py: 5 }}>
                                <PlaceIcon sx={{ fontSize: "3rem", color: "primary.main", mb: 1 }} />
                                <Typography variant="body1" gutterBottom>
                                    {ADDRESS}
                                </Typography>
                                <Typography variant="body2" color="text.secondary" sx={{ maxWidth: "48ch", mx: "auto" }}>
                                    Die Karte lädt Kartendaten von OpenStreetMap (OpenFreeMap). Sie wird erst
                                    angezeigt, wenn Sie dem Hinweis am Seitenende zugestimmt haben.
                                </Typography>
                                <Button
                                    variant="contained"
                                    endIcon={<OpenInNewIcon />}
                                    href={MAPS_LINK}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    sx={{ mt: 3 }}
                                >
                                    In Google Maps öffnen
                                </Button>
                            </CardContent>
                        </Card>
                    </Container>
                )}
            </Box>

            <Container maxWidth="lg" sx={{ pb: { xs: 5, md: 9 } }}>
                <Box sx={{ mt: 5, textAlign: "center" }}>
                    <Typography variant="body2" color="text.secondary">
                        Rechtliche Angaben nach § 25 Mediengesetz finden Sie im{" "}
                        <Link component={RouterLink} to="/impressum">
                            Impressum
                        </Link>
                        .
                    </Typography>
                </Box>
            </Container>
        </>
    );
};

export default Kontakt;
