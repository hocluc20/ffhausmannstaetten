import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";

/**
 * Reduzierter Kartenstil für die Kontaktseite: flächig, feine Linien für
 * Straßen und Wasser, keine POIs, Ortsnamen zurückhaltend. Rot bleibt dem
 * Standort-Marker vorbehalten, damit er sofort ins Auge fällt.
 * Vektordaten: OpenFreeMap (OpenStreetMap, ohne API-Schlüssel).
 */
const PAPER = "#f7f4f2"; // brand.ground
const LAND = "#ece6e2";
const LINE = "rgba(26, 22, 20, 0.30)"; // brand.ink
const LINE_SOFT = "rgba(26, 22, 20, 0.14)";

const lines: ExpressionSpecification = ["match", ["geometry-type"], ["LineString", "MultiLineString"], true, false];
const polys: ExpressionSpecification = ["match", ["geometry-type"], ["Polygon", "MultiPolygon"], true, false];

export const mapStyle: StyleSpecification = {
    version: 8,
    sources: {
        openmaptiles: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
    },
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    layers: [
        { id: "background", type: "background", paint: { "background-color": PAPER } },
        {
            id: "wood",
            type: "fill",
            source: "openmaptiles",
            "source-layer": "landcover",
            filter: ["==", ["get", "class"], "wood"],
            paint: { "fill-color": LAND, "fill-opacity": 0.8 },
        },
        {
            id: "residential",
            type: "fill",
            source: "openmaptiles",
            "source-layer": "landuse",
            filter: ["all", polys, ["match", ["get", "class"], ["residential", "industrial", "commercial"], true, false]],
            paint: { "fill-color": LAND, "fill-opacity": 0.55 },
        },
        {
            id: "water",
            type: "fill",
            source: "openmaptiles",
            "source-layer": "water",
            filter: polys,
            paint: { "fill-color": "rgba(120, 140, 150, 0.28)" },
        },
        {
            id: "waterway",
            type: "line",
            source: "openmaptiles",
            "source-layer": "waterway",
            filter: lines,
            paint: { "line-color": "rgba(120, 140, 150, 0.6)", "line-width": 0.8 },
        },
        {
            id: "building",
            type: "fill",
            source: "openmaptiles",
            "source-layer": "building",
            minzoom: 14,
            paint: { "fill-color": "rgba(26, 22, 20, 0.08)" },
        },
        {
            id: "roads-minor",
            type: "line",
            source: "openmaptiles",
            "source-layer": "transportation",
            filter: ["all", lines, ["match", ["get", "class"], ["minor", "service", "track"], true, false]],
            layout: { "line-cap": "round", "line-join": "round" },
            paint: { "line-color": LINE_SOFT, "line-width": ["interpolate", ["linear"], ["zoom"], 12, 0.4, 16, 1.4] },
        },
        {
            id: "roads-major",
            type: "line",
            source: "openmaptiles",
            "source-layer": "transportation",
            filter: ["all", lines, ["match", ["get", "class"], ["primary", "secondary", "tertiary", "trunk", "motorway"], true, false]],
            layout: { "line-cap": "round", "line-join": "round" },
            paint: { "line-color": LINE, "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.6, 16, 2.4] },
        },
        {
            id: "railway",
            type: "line",
            source: "openmaptiles",
            "source-layer": "transportation",
            filter: ["all", lines, ["==", ["get", "class"], "rail"]],
            paint: { "line-color": LINE_SOFT, "line-width": 0.8, "line-dasharray": [3, 3] },
        },
        {
            id: "places",
            type: "symbol",
            source: "openmaptiles",
            "source-layer": "place",
            filter: ["match", ["get", "class"], ["town", "village"], true, false],
            layout: {
                "text-field": ["coalesce", ["get", "name:de"], ["get", "name"]],
                "text-font": ["Noto Sans Regular"],
                "text-size": 11,
                "text-letter-spacing": 0.12,
                "text-transform": "uppercase",
            },
            paint: { "text-color": "rgba(26, 22, 20, 0.55)", "text-halo-color": PAPER, "text-halo-width": 1.5 },
        },
    ],
};
