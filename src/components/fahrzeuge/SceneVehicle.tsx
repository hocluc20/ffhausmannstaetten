import React from "react";
import { Box, SxProps, Theme } from "@mui/material";
import { IVehicleDetail } from "../../common/models/IVehicleDetail";
import VehicleImage from "./VehicleImage";
import VehiclePlaceholder from "./VehiclePlaceholder";

interface SceneVehicleProps {
    vehicle: IVehicleDetail;
    loading?: "eager" | "lazy";
    fetchPriority?: "high" | "low" | "auto";
    sx?: SxProps<Theme>;
}

/** Gemeinsame Basis der beiden Schattenebenen. */
const shadowLayer = {
    position: "absolute",
    left: 0,
    bottom: 0,
    width: "100%",
    height: "auto",
    transformOrigin: "50% 100%",
    pointerEvents: "none",
} as const;

/**
 * Freigestelltes Fahrzeug mit Bodenschatten.
 *
 * Der Schatten ist keine Ellipse, sondern die eigene Silhouette, an der
 * Bodenlinie gespiegelt, flach gedrückt und geschwärzt: so liegt er genau
 * unter Rädern und Aufbau - bei jedem Fahrzeug, auch beim Anhänger. Zwei
 * Ebenen: ein weicher Schlagschatten und ein dunkler Kontaktschatten direkt
 * an den Reifen, der die Bodenhaftung ausmacht.
 *
 * Positioniert wird über `sx` (Breite und Unterkante); die Höhe ergibt
 * sich aus dem Seitenverhältnis des Fotos.
 */
const SceneVehicle: React.FC<SceneVehicleProps> = ({ vehicle, loading = "lazy", fetchPriority, sx }) => {
    const photo = vehicle.photos[0];

    // Noch keine Fotos (z. B. neu angeschafftes Fahrzeug): Platzhalter auf
    // derselben Bodenlinie.
    if (!photo) {
        return (
            <Box sx={[{ position: "absolute" }, ...(Array.isArray(sx) ? sx : [sx])]}>
                <VehiclePlaceholder label={vehicle.short} />
            </Box>
        );
    }

    return (
        <Box sx={[{ position: "absolute" }, ...(Array.isArray(sx) ? sx : [sx])]}>
            <VehicleImage
                photo={photo}
                alt=""
                loading={loading}
                sx={{
                    ...shadowLayer,
                    transform: "scaleY(-0.14)",
                    filter: "brightness(0) blur(10px)",
                    opacity: 0.42,
                }}
            />
            <VehicleImage
                photo={photo}
                alt=""
                loading={loading}
                sx={{
                    ...shadowLayer,
                    transform: "scaleY(-0.035)",
                    filter: "brightness(0) blur(3px)",
                    opacity: 0.7,
                }}
            />
            <VehicleImage
                photo={photo}
                alt={`${vehicle.short} - ${vehicle.name}`}
                loading={loading}
                fetchPriority={fetchPriority}
                sx={{ position: "relative", width: "100%", height: "auto" }}
            />
        </Box>
    );
};

export default SceneVehicle;
