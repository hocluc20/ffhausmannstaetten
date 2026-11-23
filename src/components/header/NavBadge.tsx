import React from "react";
import { Box } from "@mui/material";
import { brand } from "../../theme";

/** Kleines Abzeichen an einem Menüpunkt, z. B. "Neu". Ruhig, ohne Blinken. */
const NavBadge: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <Box
        component="span"
        sx={{
            display: "inline-flex",
            alignItems: "center",
            px: 0.75,
            py: "1px",
            borderRadius: 999,
            backgroundColor: brand.gold,
            color: brand.ink,
            fontFamily: '"Barlow", "Helvetica Neue", Arial, sans-serif',
            fontSize: "0.62rem",
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            lineHeight: 1.5,
            flexShrink: 0,
        }}
    >
        {children}
    </Box>
);

export default NavBadge;
