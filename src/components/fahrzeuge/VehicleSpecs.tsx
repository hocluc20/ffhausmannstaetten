import React from "react";
import { Box, Typography } from "@mui/material";
import { IVehicleSpec } from "../../common/models/IVehicleDetail";

interface VehicleSpecsProps {
    specs: IVehicleSpec[];
    /** "dark" auf der Fahrzeugbühne, "light" auf hellem Grund. */
    tone?: "dark" | "light";
    /** Auf niedrigen Bildschirmen drei statt zwei Spalten (Fahrzeugbühne). */
    compactOnShortScreens?: boolean;
}

/**
 * Technische Daten als Definitionsliste in zwei Spalten.
 *
 * Wert groß und in Ziffern gleicher Breite, Bezeichnung klein darüber:
 * so lassen sich mehrere Fahrzeuge auf einen Blick vergleichen.
 */
const VehicleSpecs: React.FC<VehicleSpecsProps> = ({
    specs,
    tone = "light",
    compactOnShortScreens = false,
}) => {
    if (specs.length === 0) {
        return (
            <Typography
                variant="body2"
                sx={{ color: tone === "dark" ? "rgba(255,255,255,.7)" : "text.secondary" }}
            >
                Technische Daten folgen.
            </Typography>
        );
    }

    const line = tone === "dark" ? "rgba(255,255,255,.16)" : "divider";

    return (
        <Box
            component="dl"
            sx={{
                m: 0,
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                columnGap: { xs: 2, md: 3 },
                ...(compactOnShortScreens && {
                    "@media (max-height: 820px)": {
                        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                    },
                }),
            }}
        >
            {specs.map((spec) => (
                <Box
                    key={spec.label}
                    sx={{ borderTop: "1px solid", borderColor: line, py: { xs: 1, md: 1.1 } }}
                >
                    <Typography
                        component="dt"
                        variant="body2"
                        sx={{
                            color: tone === "dark" ? "rgba(255,255,255,.68)" : "text.secondary",
                            fontSize: "0.82rem",
                        }}
                    >
                        {spec.label}
                    </Typography>
                    <Typography
                        component="dd"
                        sx={{
                            m: 0,
                            fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
                            fontWeight: 600,
                            fontSize: { xs: "1.3rem", md: "1.4rem" },
                            lineHeight: 1.2,
                            fontVariantNumeric: "tabular-nums",
                            color: tone === "dark" ? "#ffffff" : "text.primary",
                        }}
                    >
                        {spec.value}
                    </Typography>
                </Box>
            ))}
        </Box>
    );
};

export default VehicleSpecs;
