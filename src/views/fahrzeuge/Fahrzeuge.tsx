import React, { useMemo } from "react";
import { useMediaQuery, useTheme } from "@mui/material";
import { resolveFleet } from "../../data/vehicles";
import { useAPI } from "../../common/context/DataContext";
import FleetShowcase from "../../components/fahrzeuge/FleetShowcase";
import FleetList from "../../components/fahrzeuge/FleetList";

/**
 * Fuhrpark.
 *
 * Die scrollgesteuerte Bühne läuft nur, wo sie zuverlässig flüssig ist:
 * Maus oder Trackpad (kein Touch), mindestens 900 px Breite und 640 px
 * Höhe. Smartphones und Tablets - auch Tablets quer - bekommen die
 * statische Darstellung: Touch-Scrollen mit Trägheit lässt eine
 * scrollgekoppelte Bühne springen, und die GPU-Last kostet dort Akku.
 */
const Fahrzeuge: React.FC = () => {
    const theme = useTheme();
    const roomy = useMediaQuery(
        `${theme.breakpoints.up("md").replace("@media ", "")} and (min-height: 640px) and (hover: hover) and (pointer: fine)`,
        { noSsr: true }
    );
    const { fleet } = useAPI();

    // Aus dem Adminbereich, sonst die mitgelieferte Liste.
    const vehicles = useMemo(() => resolveFleet(fleet), [fleet]);

    return roomy && vehicles.length > 1 ? (
        <FleetShowcase vehicles={vehicles} />
    ) : (
        <FleetList vehicles={vehicles} />
    );
};

export default Fahrzeuge;
