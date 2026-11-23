import React from "react";
import { Box } from "@mui/material";

/** Kennzeichnet ungeprüfte Angaben bzw. Platzhalterinhalte. */
const PlaceholderBadge: React.FC<{ tone?: "light" | "dark" }> = ({ tone = "light" }) => (
    <Box
        component="span"
        sx={{
            display: "inline-flex",
            alignItems: "center",
            px: 1,
            py: "2px",
            borderRadius: 999,
            fontSize: "0.72rem",
            fontWeight: 700,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            backgroundColor: tone === "light" ? "#fff3c4" : "rgba(255,215,0,.18)",
            color: tone === "light" ? "#6b4e00" : "#ffe680",
            border: tone === "light" ? "1px solid #ecd27a" : "1px solid rgba(255,215,0,.4)",
        }}
    >
        Platzhalter
    </Box>
);

export default PlaceholderBadge;
