import React from "react";
import { Box, Container, Link, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import { useAPI } from "../../common/context/DataContext";
import { COMMANDER_LINK, NAV_ITEMS } from "../../config/navigation";
import { brand, NAV_BACKGROUND } from "../../theme";
import SocialLinks from "../social/SocialLinks";

const heading = {
    fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
    fontWeight: 700,
    fontSize: "1.15rem",
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    mb: 2,
} as const;

const linkSx = {
    color: "rgba(255,255,255,.86)",
    textDecoration: "none",
    display: "inline-flex",
    alignItems: "center",
    gap: 1,
    minHeight: 32,
    transition: "color .2s ease",
    "&:hover": { color: "#ffffff", textDecoration: "underline", textUnderlineOffset: "4px" },
    "&:focus-visible": { outline: `3px solid ${brand.gold}`, outlineOffset: 2 },
} as const;

/**
 * Seitenfuß im selben Verlauf wie die Kopfleiste: Kontakt, alle Seiten,
 * Social Media (nur hinterlegte Profile) und der Erstellerhinweis.
 */
interface FooterProps {
    /**
     * Die Seite endet mit einem vollflächigen Bildabschnitt: kein Abstand
     * davor, und die abgerundete Ecke liegt über dem Bild statt über Weiß.
     */
    flush?: boolean;
}

const Footer: React.FC<FooterProps> = ({ flush = false }) => {
    const { settings } = useAPI();
    const items = NAV_ITEMS.filter((item) => item.link !== "/mannschaft" || settings.membersVisible);
    const hasSocial = Boolean(settings.social.facebook || settings.social.instagram);

    return (
        <Box
            sx={{
                position: "relative",
                background: NAV_BACKGROUND,
                color: "#ffffff",
                pt: { xs: 6, md: 9 },
                pb: { xs: 4, md: 5 },
                mt: flush ? { xs: "-28px", md: "-40px" } : { xs: 6, md: 10 },
                // Spiegelbild der Kopfleiste: abgerundete Ecke oben links.
                borderTopLeftRadius: { xs: 28, md: 40 },
            }}
        >
            <Container maxWidth="lg">
                <Box
                    sx={{
                        display: "grid",
                        gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "1.3fr 1fr 1fr" },
                        gap: { xs: 4, md: 6 },
                    }}
                >
                    <Box>
                        <Typography component="h2" sx={heading}>Freiwillige Feuerwehr Hausmannstätten</Typography>
                        <Box sx={{ display: "grid", gap: 1 }}>
                            <Box sx={{ ...linkSx, alignItems: "flex-start", "&:hover": {} }}>
                                <PlaceOutlinedIcon fontSize="small" sx={{ mt: "3px" }} aria-hidden="true" />
                                <span>Dorfstraße 15<br />8071 Hausmannstätten</span>
                            </Box>
                            {settings.email && (
                                <Link href={`mailto:${settings.email}`} sx={linkSx}>
                                    <EmailOutlinedIcon fontSize="small" aria-hidden="true" />
                                    {settings.email}
                                </Link>
                            )}
                            <Link component={RouterLink} to={COMMANDER_LINK} sx={{ ...linkSx, color: "#ffffff", fontWeight: 600 }}>
                                Kontakt zum Kommandanten →
                            </Link>
                        </Box>
                    </Box>

                    <Box component="nav" aria-label="Seiten">
                        <Typography component="h2" sx={heading}>Seiten</Typography>
                        <Box
                            component="ul"
                            sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 2 }}
                        >
                            {items.map((item) => (
                                <li key={item.link}>
                                    <Link component={RouterLink} to={item.link} sx={linkSx}>
                                        {item.text}
                                    </Link>
                                </li>
                            ))}
                        </Box>
                    </Box>

                    {hasSocial && (
                        <Box>
                            <Typography component="h2" sx={heading}>Folgen</Typography>
                            <SocialLinks social={settings.social} />
                        </Box>
                    )}
                </Box>

                <Box
                    sx={{
                        mt: { xs: 5, md: 7 },
                        pt: 2.5,
                        borderTop: "1px solid rgba(255,255,255,.18)",
                        display: "flex",
                        flexWrap: "wrap",
                        justifyContent: "space-between",
                        gap: 1.5,
                        color: "rgba(255,255,255,.72)",
                        fontSize: "0.9rem",
                    }}
                >
                    <span>&copy; {new Date().getFullYear()} Freiwillige Feuerwehr Hausmannstätten</span>
                    <span>
                        Website erstellt von{" "}
                        <Link
                            href="https://hochfellner.org"
                            target="_blank"
                            rel="noopener"
                            sx={{ ...linkSx, display: "inline", minHeight: 0, color: "#ffffff", fontWeight: 600 }}
                        >
                            Lukas Hochfellner
                        </Link>
                    </span>
                </Box>
            </Container>
        </Box>
    );
};

export default Footer;
