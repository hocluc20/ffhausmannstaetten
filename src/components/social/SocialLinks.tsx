import React from "react";
import { Box } from "@mui/material";
import { siFacebook, siInstagram } from "simple-icons";
import { ISettings } from "../../common/models/ISettings";
import { brand } from "../../theme";

interface SocialLinksProps {
    social: ISettings["social"];
    /** Beschriftung neben den Symbolen (Menü), sonst nur Symbole (Footer). */
    labels?: boolean;
}

/**
 * Instagram und Facebook mit den originalen Markenzeichen (Pfade aus
 * simple-icons, CC0). Ruhezustand weiß auf dem Verlauf; beim Darüberfahren
 * füllt sich der Kreis in der jeweiligen Markenfarbe.
 *
 * Die Adressen kommen aus dem Adminbereich (Einstellungen → Social Media).
 * Ohne hinterlegte Adresse wird der Link nicht angezeigt - es werden keine
 * Profile geraten.
 */
const SocialLinks: React.FC<SocialLinksProps> = ({ social, labels = false }) => {
    const links = [
        { label: "Instagram", href: social.instagram, icon: siInstagram, color: "#E4405F" },
        { label: "Facebook", href: social.facebook, icon: siFacebook, color: `#${siFacebook.hex}` },
    ].filter((link) => link.href);

    if (links.length === 0) return null;

    return (
        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexWrap: "wrap", gap: 1.5 }}>
            {links.map((link) => (
                <li key={link.label}>
                    <Box
                        component="a"
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${link.label} der FF Hausmannstätten (öffnet in neuem Tab)`}
                        sx={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 1.25,
                            minHeight: 48,
                            pr: labels ? 2 : 0,
                            color: "#ffffff",
                            textDecoration: "none",
                            fontWeight: 600,
                            borderRadius: 999,
                            border: labels ? "1px solid rgba(255,255,255,.28)" : "none",
                            transition: "border-color .25s ease",
                            "& .disc": {
                                width: 48,
                                height: 48,
                                flexShrink: 0,
                                display: "grid",
                                placeItems: "center",
                                borderRadius: "50%",
                                backgroundColor: "rgba(255,255,255,.12)",
                                border: labels ? "none" : "1px solid rgba(255,255,255,.3)",
                                transition: "background-color .25s ease, transform .3s cubic-bezier(.16,1,.3,1)",
                            },
                            "& svg": { width: 22, height: 22, fill: "currentColor" },
                            "&:hover": { borderColor: "rgba(255,255,255,.6)" },
                            "&:hover .disc": { backgroundColor: link.color, transform: "scale(1.06)" },
                            "&:focus-visible": { outline: `3px solid ${brand.gold}`, outlineOffset: 3 },
                            "@media (prefers-reduced-motion: reduce)": { "& .disc": { transition: "none" }, "&:hover .disc": { transform: "none" } },
                        }}
                    >
                        <span className="disc" aria-hidden="true">
                            <svg viewBox="0 0 24 24" role="presentation">
                                <path d={link.icon.path} />
                            </svg>
                        </span>
                        {labels && <span>{link.label}</span>}
                    </Box>
                </li>
            ))}
        </Box>
    );
};

export default SocialLinks;
