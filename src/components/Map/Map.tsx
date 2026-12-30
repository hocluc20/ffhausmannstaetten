import React, { useEffect, useRef, useState } from "react";
import { Box, Button, Container, Link, Typography } from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { useAPI } from "../../common/context/DataContext";
import "./Map.css";

/** Feuerwache laut OpenStreetMap (Dorfstraße 15, 8071 Hausmannstätten). */
const STATION = { lat: 46.9891, lng: 15.51079 };
const ROUTE_LINK = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Dorfstraße 15, 8071 Hausmannstätten, Österreich")}`;

/** Roter Standort-Pin; MapLibre verwaltet das Element selbst (außerhalb von React). */
const PIN_SVG =
    '<svg viewBox="0 0 40 52" aria-hidden="true" focusable="false">' +
    '<path d="M20 1.5C9.8 1.5 1.5 9.6 1.5 19.7c0 13.2 15.6 28.4 17.3 30a1.7 1.7 0 0 0 2.4 0c1.7-1.6 17.3-16.8 17.3-30C38.5 9.6 30.2 1.5 20 1.5Z" fill="#b32b2b" stroke="#fff" stroke-width="3"/>' +
    '<path d="M20 11.5 11.5 18.6V29h6v-6h5v6h6V18.6Z" fill="#fff"/>' +
    "</svg>";

/**
 * Standortkarte der Kontaktseite über die ganze Breite: reduzierter Kartenstil
 * (MapLibre + OpenFreeMap, ohne Google und ohne API-Schlüssel), roter Marker
 * am Rüsthaus, Adresskasten am Desktop über der Karte, am Handy darunter.
 * Lädt erst, wenn die Karte in Sichtweite kommt; Mausrad-Zoom ist aus, damit
 * man beim Scrollen nicht in der Karte hängen bleibt.
 *
 * Achtung: Die Karte lädt Kacheln von OpenFreeMap. Sie wird nur gerendert,
 * wenn dem Hinweis zur Datenspeicherung zugestimmt wurde (Kontakt.tsx).
 */
const Map: React.FC = () => {
    const { settings } = useAPI();
    const mapRef = useRef<HTMLDivElement>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const el = mapRef.current;
        if (!el) return;
        let map: import("maplibre-gl").Map | undefined;
        let cancelled = false;

        const init = async () => {
            try {
                const [{ Map: MapLibre, Marker, NavigationControl, AttributionControl }, { mapStyle }] = await Promise.all([
                    import("maplibre-gl"),
                    import("./mapStyle"),
                    import("maplibre-gl/dist/maplibre-gl.css"),
                ]);
                if (cancelled) return;
                const center: [number, number] = [STATION.lng, STATION.lat];
                map = new MapLibre({
                    container: el,
                    style: mapStyle,
                    center,
                    zoom: 14.2,
                    scrollZoom: false,
                    dragRotate: false,
                    pitchWithRotate: false,
                    touchPitch: false,
                    attributionControl: false,
                });
                map.touchZoomRotate.disableRotation();
                map.addControl(new NavigationControl({ showCompass: false }), "top-right");
                // Oben links, damit der Kontaktbutton rechts unten den Quellenhinweis nie verdeckt.
                map.addControl(new AttributionControl({ compact: true }), "top-left");
                // Schmal: Quellenhinweis zugeklappt (ⓘ), sonst läuft er unter die Zoom-Knöpfe.
                if (el.clientWidth < 640) {
                    map.once("load", () => el.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"));
                }
                const marker = document.createElement("div");
                marker.className = "ff-map__marker";
                marker.innerHTML = `<span class="ff-map__pulse"></span>${PIN_SVG}`;
                new Marker({ element: marker, anchor: "bottom" }).setLngLat(center).addTo(map);
            } catch {
                if (!cancelled) setFailed(true);
            }
        };

        // erst laden, wenn die Karte bald sichtbar wird
        const io = new IntersectionObserver(
            (entries) => {
                if (entries.some((e) => e.isIntersecting)) {
                    io.disconnect();
                    void init();
                }
            },
            { rootMargin: "400px" },
        );
        io.observe(el);
        return () => {
            cancelled = true;
            io.disconnect();
            map?.remove();
        };
    }, []);

    return (
        <div className="ff-map">
            <div className="ff-map__map">
                <div
                    ref={mapRef}
                    className="ff-map__canvas"
                    role="region"
                    aria-label="Karte: Freiwillige Feuerwehr Hausmannstätten, Dorfstraße 15, 8071 Hausmannstätten"
                />
                {failed && <p className="ff-map__fallback">Die Karte konnte nicht geladen werden.</p>}
            </div>

            <Container maxWidth="lg" className="ff-map__overlay">
                <Box className="ff-map__card">
                    <Typography variant="overline" color="primary.main">
                        Feuerwehrhaus
                    </Typography>
                    <Box component="address" sx={{ fontStyle: "normal", mb: 2.5, lineHeight: 1.6 }}>
                        <Typography component="strong" sx={{ display: "block", fontWeight: 700 }}>
                            Freiwillige Feuerwehr Hausmannstätten
                        </Typography>
                        <Typography component="span" color="text.secondary">
                            Dorfstraße 15
                            <br />
                            8071 Hausmannstätten
                        </Typography>
                        {settings.email && (
                            <>
                                <br />
                                <Link href={`mailto:${settings.email}`} underline="hover">
                                    {settings.email}
                                </Link>
                            </>
                        )}
                    </Box>
                    <Button variant="contained" endIcon={<OpenInNewIcon />} href={ROUTE_LINK} target="_blank" rel="noopener noreferrer">
                        Route planen
                    </Button>
                </Box>
            </Container>
        </div>
    );
};

export default Map;
