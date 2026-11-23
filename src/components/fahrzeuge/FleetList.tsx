import React from "react";
import { Box, Button, Container, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { visuallyHidden } from "../a11y/visuallyHidden";
import { IVehicleDetail } from "../../common/models/IVehicleDetail";
import SceneVehicle from "./SceneVehicle";
import VehicleSpecs from "./VehicleSpecs";
import { brand } from "../../theme";
import { placementStyle, SCENE, sharedCrop } from "./scene";
import { HEADER_HEIGHT } from "../../config/navigation";

/**
 * Ausschnitt der Vorplatz-Szene - für alle Karten derselbe, damit alle
 * Fahrzeuge auf derselben Höhe stehen und gleich groß wirken.
 */
const CARD_ASPECT = 16 / 10;
const REFERENCE_WIDTH = 1180;
const VEHICLE_CENTER = 760;
const CROP = sharedCrop(VEHICLE_CENTER, REFERENCE_WIDTH, CARD_ASPECT);

const pct = (value: number) => `${value * 100}%`;

/** Die Sprungleiste klebt direkt unter der Kopfleiste. */
const HEADER_OFFSET = { xs: HEADER_HEIGHT.xs, md: HEADER_HEIGHT.md };
/** Kopfleiste + Sprungleiste + etwas Luft. */
const SCROLL_MARGIN = { xs: HEADER_HEIGHT.xs + 64, md: HEADER_HEIGHT.md + 64 };

const anchor = (vehicle: IVehicleDetail) => `fahrzeug-${vehicle.slug}`;

interface FleetListProps {
    vehicles: IVehicleDetail[];
}

interface VehicleSceneProps {
    vehicle: IVehicleDetail;
    index: number;
}

/**
 * Das Fahrzeug auf dem Vorplatz, als Ausschnitt derselben Szene wie auf
 * dem Desktop (siehe scene.ts): gleiche Bodenlinie, gleiche Schatten.
 * Statisch - auf Smartphone und Tablet gibt es keine Fahrzeuganimation.
 * Der Ausschnitt wird rein per CSS gesetzt (Prozent relativ zur Karte).
 */
const VehicleScene: React.FC<VehicleSceneProps> = ({ vehicle, index }) => (
    <Box
        sx={{
            position: "relative",
            overflow: "hidden",
            borderRadius: 3,
            aspectRatio: `${CARD_ASPECT}`,
            backgroundColor: brand.ink,
            isolation: "isolate",
        }}
    >
        <Box
            sx={{
                position: "absolute",
                left: pct(-CROP.x / CROP.width),
                top: pct(-CROP.y / CROP.height),
                width: pct(SCENE.width / CROP.width),
                height: pct(SCENE.height / CROP.height),
                backgroundImage: `image-set(url("${SCENE.webp}") type("image/webp"), url("${SCENE.jpg}") type("image/jpeg"))`,
                backgroundSize: "100% 100%",
            }}
        >
            <SceneVehicle
                vehicle={vehicle}
                loading={index === 0 ? "eager" : "lazy"}
                sx={placementStyle(vehicle.slug, VEHICLE_CENTER, REFERENCE_WIDTH)}
            />
        </Box>
    </Box>
);

/**
 * Fuhrpark für Smartphone, Tablet und alle Touch-Geräte.
 *
 * Bewusst statisch: keine scrollgesteuerte Bühne, keine Einfahr- oder
 * Parallax-Bewegung. Ein Abschnitt pro Fahrzeug, alle Fahrzeuge im selben
 * Bildausschnitt auf derselben Bodenlinie, dazu eine klebende Sprungleiste
 * für den schnellen Wechsel.
 */
const FleetList: React.FC<FleetListProps> = ({ vehicles }) => (
        <Box component="section" aria-labelledby="fuhrpark-titel" sx={{ pt: { xs: 0, sm: 1 }, pb: { xs: 2, sm: 4 } }}>
            {/* Kein sichtbarer Titel; die Seitenüberschrift bleibt für
                Screenreader und Suchmaschinen erhalten. */}
            <Typography id="fuhrpark-titel" variant="h1" sx={visuallyHidden}>
                Unsere Fahrzeuge
            </Typography>

            {/* Sprungleiste */}
            <Box
                component="nav"
                aria-label="Fahrzeug auswählen"
                sx={{
                    position: "sticky",
                    top: HEADER_OFFSET,
                    zIndex: 5,
                    backgroundColor: "rgba(247,244,242,.94)",
                    backdropFilter: "saturate(1.4) blur(8px)",
                    borderBottom: "1px solid",
                    borderColor: "divider",
                }}
            >
                <Container
                    component="ul"
                    sx={{
                        listStyle: "none",
                        m: "0 auto",
                        py: 1,
                        display: "flex",
                        gap: 1,
                        overflowX: "auto",
                        scrollbarWidth: "none",
                        "&::-webkit-scrollbar": { display: "none" },
                    }}
                >
                    {vehicles.map((vehicle) => (
                        <li key={vehicle.slug}>
                            <Box
                                component="a"
                                href={`#${anchor(vehicle)}`}
                                sx={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    minHeight: 40,
                                    px: 2,
                                    borderRadius: 999,
                                    border: "1px solid",
                                    borderColor: "divider",
                                    backgroundColor: "#ffffff",
                                    color: "text.primary",
                                    textDecoration: "none",
                                    whiteSpace: "nowrap",
                                    fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
                                    fontWeight: 600,
                                    letterSpacing: "0.05em",
                                    transition: "background-color .15s ease, color .15s ease, border-color .15s ease",
                                    "&:hover, &:focus-visible": {
                                        backgroundColor: "primary.main",
                                        borderColor: "primary.main",
                                        color: "#ffffff",
                                    },
                                    "&:focus-visible": { outline: `3px solid ${brand.gold}`, outlineOffset: 2 },
                                }}
                            >
                                {vehicle.short}
                            </Box>
                        </li>
                    ))}
                </Container>
            </Box>

            <Container>
                {vehicles.map((vehicle, index) => (
                    <Box
                        key={vehicle.slug}
                        component="article"
                        id={anchor(vehicle)}
                        aria-labelledby={`${anchor(vehicle)}-titel`}
                        sx={{
                            // Header und Sprungleiste verdecken sonst den Anfang.
                            scrollMarginTop: SCROLL_MARGIN,
                            py: { xs: 4, sm: 5 },
                            borderTop: index === 0 ? "none" : "1px solid",
                            borderColor: "divider",
                            display: "grid",
                            gridTemplateColumns: { xs: "1fr", sm: "1.1fr 1fr" },
                            gap: { xs: 2.5, sm: 4 },
                            alignItems: "center",
                        }}
                    >
                        <VehicleScene vehicle={vehicle} index={index} />

                        <Box>
                            <Typography
                                id={`${anchor(vehicle)}-titel`}
                                variant="h2"
                                sx={{ fontSize: { xs: "2.3rem", sm: "2.6rem" }, color: "primary.dark", lineHeight: 1 }}
                            >
                                {vehicle.short}
                            </Typography>
                            <Typography sx={{ color: "text.secondary", fontWeight: 500, mt: 0.75 }}>
                                {vehicle.name}
                            </Typography>

                            {vehicle.description && (
                                <Typography sx={{ mt: 2, mb: 2.5, fontSize: "1rem" }}>
                                    {vehicle.description}
                                </Typography>
                            )}

                            <VehicleSpecs specs={vehicle.specs} />

                            <Button
                                component={RouterLink}
                                to={`/fahrzeuge/${vehicle.slug}`}
                                variant="contained"
                                size="large"
                                endIcon={<ArrowForwardIcon />}
                                sx={{ mt: 3, width: { xs: "100%", sm: "auto" }, minHeight: 48 }}
                            >
                                Details & Fotos
                            </Button>
                        </Box>
                    </Box>
                ))}
            </Container>
        </Box>
);

export default FleetList;
