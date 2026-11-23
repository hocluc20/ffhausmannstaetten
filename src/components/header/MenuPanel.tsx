import React, { forwardRef } from "react";
import { Box, Container, Typography } from "@mui/material";
import { Link as RouterLink, NavLink } from "react-router";
import { motion, useReducedMotion, type Variants } from "motion/react";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import PhoneIcon from "@mui/icons-material/Phone";
import MailOutlineIcon from "@mui/icons-material/EmailOutlined";
import { COMMANDER_LINK, NavItem } from "../../config/navigation";
import { ISettings, telHref } from "../../common/models/ISettings";
import { brand } from "../../theme";
import NavBadge from "./NavBadge";
import SocialLinks from "../social/SocialLinks";

interface MenuPanelProps {
    id: string;
    items: NavItem[];
    barHeight: number;
    settings: ISettings;
    onNavigate: () => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

/**
 * Inhalt des ausgeklappten Menüs (liegt auf der gemeinsamen Fläche der
 * Kopfleiste, siehe Header.tsx). Die Einträge erscheinen leicht versetzt,
 * nachdem sich die Fläche geöffnet hat; beim Schließen verschwinden sie
 * zuerst und schnell.
 *
 * Links die Navigation, rechts der direkte Kontakt zum Kommandanten und
 * die Social-Media-Links.
 */
const MenuPanel = forwardRef<HTMLDivElement, MenuPanelProps>(({ id, items, barHeight, settings, onNavigate }, ref) => {
    const reduced = useReducedMotion();
    const { commander, social } = settings;

    const list: Variants = {
        hidden: { transition: { staggerChildren: 0.02, staggerDirection: -1 } },
        show: { transition: { staggerChildren: reduced ? 0 : 0.045, delayChildren: reduced ? 0 : 0.16 } },
    };
    const item: Variants = reduced
        ? { hidden: { opacity: 0 }, show: { opacity: 1 } }
        : {
              hidden: { opacity: 0, y: -12, transition: { duration: 0.12 } },
              show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE_OUT } },
          };

    return (
        <Box
            ref={ref}
            id={id}
            component={motion.div}
            variants={list}
            initial="hidden"
            animate="show"
            exit="hidden"
            sx={{
                // Scrollbereich beginnt unter der Leiste: beim Scrollen im
                // Menü laufen die Einträge nie unter Logo und Schließen-Knopf.
                position: "absolute",
                top: `${barHeight}px`,
                left: 0,
                right: 0,
                bottom: 0,
                overflowY: "auto",
                overscrollBehavior: "contain",
            }}
        >
            <Container
                maxWidth="lg"
                sx={{
                    py: { xs: 3, md: 6 },
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", md: "1.3fr 1fr" },
                    gap: { xs: 4, md: 10 },
                    alignItems: "start",
                }}
            >
                <Box component="nav" aria-label="Hauptmenü">
                    <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
                        {items.map((entry) => (
                            <Box component={motion.li} key={entry.link} variants={item}>
                                <Box
                                    component={NavLink}
                                    to={entry.link}
                                    end={entry.link === "/"}
                                    onClick={onNavigate}
                                    sx={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 1.5,
                                        minHeight: { xs: 54, md: 62 },
                                        borderBottom: "1px solid rgba(255,255,255,.14)",
                                        color: "#ffffff",
                                        textDecoration: "none",
                                        fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
                                        fontWeight: 600,
                                        fontSize: { xs: "1.65rem", md: "2.2rem" },
                                        lineHeight: 1.1,
                                        "& .label": { transition: "transform .35s cubic-bezier(.16,1,.3,1)" },
                                        "& .arrow": {
                                            ml: "auto",
                                            opacity: 0,
                                            transform: "translateX(-10px)",
                                            transition: "opacity .2s ease, transform .35s cubic-bezier(.16,1,.3,1)",
                                        },
                                        "&:hover .label, &:focus-visible .label": { transform: "translateX(8px)" },
                                        "&:hover .arrow, &:focus-visible .arrow": { opacity: 1, transform: "none" },
                                        "&.active": { color: brand.gold },
                                        "&:focus-visible": { outline: `3px solid ${brand.gold}`, outlineOffset: 2 },
                                        "@media (prefers-reduced-motion: reduce)": {
                                            "& .label, & .arrow": { transition: "none" },
                                        },
                                    }}
                                >
                                    {/* "Neu" steht links vor dem Planspiel. */}
                                    {entry.badge && <NavBadge>{entry.badge}</NavBadge>}
                                    <span className="label">{entry.text}</span>
                                    <ArrowForwardIcon className="arrow" aria-hidden="true" />
                                </Box>
                            </Box>
                        ))}
                    </Box>
                </Box>

                {/* Kontakt zum Kommandanten */}
                <Box component={motion.aside} variants={item} aria-labelledby="menu-kommandant">
                    <Box
                        sx={{
                            p: { xs: 2.5, md: 3.5 },
                            borderRadius: "22px 22px 22px 6px",
                            backgroundColor: "rgba(255,255,255,.07)",
                            border: "1px solid rgba(255,255,255,.16)",
                        }}
                    >
                        <Typography
                            id="menu-kommandant"
                            component="h2"
                            sx={{
                                fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
                                fontWeight: 700,
                                fontSize: { xs: "1.6rem", md: "1.9rem" },
                                lineHeight: 1.05,
                            }}
                        >
                            Kontakt zum Kommandanten
                        </Typography>
                        <Typography sx={{ mt: 1, color: "rgba(255,255,255,.88)" }}>
                            {commander.name}
                            {commander.role && (
                                <Box component="span" sx={{ display: "block", color: "rgba(255,255,255,.72)", fontSize: "0.92rem" }}>
                                    {commander.role}
                                </Box>
                            )}
                        </Typography>

                        <Box sx={{ mt: 2.5, display: "grid", gap: 1 }}>
                            {commander.phone && (
                                <ContactAction href={telHref(commander.phone)} icon={<PhoneIcon fontSize="small" />}>
                                    {commander.phone}
                                </ContactAction>
                            )}
                            {commander.email && (
                                <ContactAction href={`mailto:${commander.email}`} icon={<MailOutlineIcon fontSize="small" />}>
                                    {commander.email}
                                </ContactAction>
                            )}
                            <Box
                                component={RouterLink}
                                to={COMMANDER_LINK}
                                onClick={onNavigate}
                                sx={{
                                    mt: 0.5,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 0.75,
                                    minHeight: 44,
                                    color: "#ffffff",
                                    fontWeight: 600,
                                    textDecoration: "none",
                                    "& svg": { transition: "transform .3s cubic-bezier(.16,1,.3,1)" },
                                    "&:hover svg": { transform: "translateX(4px)" },
                                    "&:focus-visible": { outline: `3px solid ${brand.gold}`, outlineOffset: 3 },
                                }}
                            >
                                Alle Kontaktdaten <ArrowForwardIcon fontSize="small" aria-hidden="true" />
                            </Box>
                        </Box>
                    </Box>

                    <Typography variant="body2" sx={{ mt: 3, color: "rgba(255,255,255,.8)", lineHeight: 1.7 }}>
                        Freiwillige Feuerwehr Hausmannstätten
                        <br />
                        Dorfstraße 15, 8071 Hausmannstätten
                    </Typography>

                    <Box sx={{ mt: 2.5 }}>
                        <SocialLinks social={social} labels />
                    </Box>
                </Box>
            </Container>
        </Box>
    );
});

MenuPanel.displayName = "MenuPanel";

const ContactAction: React.FC<{ href: string; icon: React.ReactNode; children: React.ReactNode }> = ({ href, icon, children }) => (
    <Box
        component="a"
        href={href}
        sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.25,
            minHeight: 48,
            px: 2,
            borderRadius: 999,
            backgroundColor: "#ffffff",
            color: brand.redDarker,
            fontWeight: 700,
            textDecoration: "none",
            fontVariantNumeric: "tabular-nums",
            overflowWrap: "anywhere",
            transition: "background-color .2s ease",
            "&:hover": { backgroundColor: "#f3e9e6" },
            "&:focus-visible": { outline: `3px solid ${brand.gold}`, outlineOffset: 2 },
        }}
    >
        {icon}
        {children}
    </Box>
);

export default MenuPanel;
