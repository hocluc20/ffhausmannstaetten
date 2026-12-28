import Footer from "../footer/Footer";
import { Outlet, useLocation } from "react-router";
import Header from "../header/Header";
import EventPopup from "../popups/EventPopup";
import { Box } from "@mui/material";
import { motion, useReducedMotion } from "motion/react";
import Presence from "../motion/Presence";
import { useEffect } from "react";
import SeoManager from "../../seo/SeoManager";
import ContactFab from "../contact/ContactFab";

/** Seiten, die mit einem vollflächigen Bildabschnitt direkt über dem Fuß enden. */
const FLUSH_FOOTER = new Set(["/", "/planspiel"]);

/**
 * Bei jedem Routenwechsel nach oben springen - „instant“, weil `html` sonst
 * `scroll-behavior: smooth` erbt und die Animation beim Seitenwechsel abbricht.
 */
const ScrollToTop = () => {
    const { pathname } = useLocation();
    useEffect(() => {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }, [pathname]);
    return null;
};

const Layout = () => {
    const location = useLocation();
    const reduced = useReducedMotion();

    return (
        <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
            <ScrollToTop />
            <SeoManager />
            {/* Einmal pro Besuch, bleibt bei Seitenwechseln bestehen. */}
            <EventPopup />

            {/* Tastaturnutzer koennen die Navigation ueberspringen. */}
            <Box
                component="a"
                href="#inhalt"
                sx={{
                    position: "absolute",
                    left: "-9999px",
                    top: 0,
                    zIndex: 2000,
                    px: 2,
                    py: 1,
                    backgroundColor: "#ffffff",
                    color: "primary.dark",
                    fontWeight: 700,
                    borderRadius: "0 0 4px 0",
                    "&:focus": { left: 0, outline: "3px solid #ffd700" },
                }}
            >
                Zum Inhalt springen
            </Box>

            <Box
                component="header"
                sx={{ position: "sticky", top: 0, zIndex: 1100 }}
            >
                <Header />
            </Box>

            <Box component="main" id="inhalt" sx={{ flex: 1 }}>
                {/* Sanfter Uebergang zwischen den Seiten. */}
                {/*
                  Nach dem Ausblenden der alten Seite nochmals nach oben: sonst
                  verschiebt die abgehende (z. B. lange Quiz-)Seite die Position,
                  und der Kopf der neuen Seite liegt halb unter der Kopfleiste.
                  Sprungmarken (#…) scrollen selbst.
                */}
                <Presence mode="wait" initial={false} onExitComplete={() => !window.location.hash && window.scrollTo({ top: 0, left: 0, behavior: "instant" })}>
                    <motion.div
                        key={location.pathname}
                        initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduced ? { opacity: 1 } : { opacity: 0, y: -8 }}
                        transition={{ duration: reduced ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
                    >
                        <Outlet />
                    </motion.div>
                </Presence>
            </Box>

            <Box component="footer">
                <Footer flush={FLUSH_FOOTER.has(location.pathname)} />
            </Box>

            {/* Kontakt-Button rechts unten, auf allen Seiten. */}
            <ContactFab />
        </Box>
    );
};

export default Layout;
