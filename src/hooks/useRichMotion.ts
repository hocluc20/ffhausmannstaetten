import { useMediaQuery, useTheme } from "@mui/material";
import { useReducedMotion } from "motion/react";

/**
 * Aufwendige Scrollanimationen (Parallax, scrollgekoppelte Linien) nur
 * auf Desktop und Laptop: ab md, mit Maus/Trackpad und ohne "Bewegung
 * reduzieren". Smartphones und Tablets bekommen statische Darstellungen.
 */
export const useRichMotion = () => {
    const theme = useTheme();
    const reduced = useReducedMotion();
    const desktop = useMediaQuery(
        `${theme.breakpoints.up("md").replace("@media ", "")} and (hover: hover) and (pointer: fine)`,
        { noSsr: true }
    );
    return desktop && !reduced;
};
