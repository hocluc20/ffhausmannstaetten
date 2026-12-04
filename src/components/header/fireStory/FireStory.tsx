import React, { useEffect, useRef, useState } from "react";
import { PHASE_DURATION, STORY_PHASES, STORY_SIZE, StoryPhase } from "./storyConfig";
import "./fireStory.css";

/**
 * Feuerwehr-Geschichte neben dem Logo: Das Haus im Logo brennt, ein
 * Feuerwehrauto fährt ein, ein Feuerwehrmann läuft über den Schriftzug zum
 * Haus und löscht, steigt wieder ein, das Auto fährt weg - und das Feuer
 * entfacht neu. Endlosschleife.
 *
 * Aufbau:
 *  - Feuer und Rauch sind Teil des Logo-SVGs (.ffl-fire, .ffl-smokes) und
 *    werden hier nur gesteuert, nie verändert.
 *  - Fahrzeug, Feuerwehrmann, Schlauch und Wasserstrahl liegen in einem
 *    eigenen SVG über dem Logo, das nach rechts in den freien Teil der Leiste
 *    reicht. Es verwendet dieselben Koordinaten wie das Logo, daher passt
 *    alles bei jeder Logo-Größe zusammen. Es nimmt keine Klicks an.
 *  - Dauerbewegungen (Räder sonst, Blaulicht, Gehen, Wasser, Dampf) sind
 *    CSS-Keyframes (fireStory.css); die Wege (Fahren, Laufen, Löschen) laufen
 *    über die Web Animations API, gesteuert von einer zentralen Phasenfolge.
 *    Jede Phase beginnt genau im Endzustand der vorigen - keine Sprünge.
 *
 * Einstellungen (Dauer, Pausen, Größe): storyConfig.ts.
 */

// ---- Koordinaten des Logos (viewBox von logo-animiert.svg) ----
const VB_H = 1054.474;
const LOGO_W = 2520.888;
/** Waagrechte Linie unter „mannstätten“ = Straße. */
const GROUND = 896.963;
/** Oberkante der Kleinbuchstaben von „mannstätten“ - darauf läuft der Feuerwehrmann. */
const LETTER_TOP = 731;
/** Rechtes Ende des Schriftzugs: dort springt er hinauf. */
const TEXT_END = 2440;
/** Hier bleibt er zum Löschen stehen (über dem „m“, rechts neben dem Haus). */
const STAND_X = 715;
/** Ziel des Wasserstrahls: Mitte des Feuers. */
const FIRE_TARGET = { x: 372, y: 520 };

// ---- Maße des Fahrzeugs (eigene Koordinaten, Vorderkante x=0, Straße y=0) ----
const TRUCK_LEN = 815;
const WHEEL_R = 62;
const DOOR_X = 184;
const OUTLET = { x: 272, y: -112 };
const STEP_Y = -96;
/** Abstand Fahrzeug - Logo. */
const PARK_OFFSET = 40;

interface Geometry {
    /** Breite der Szene in Logo-Einheiten. */
    width: number;
    /** Breite der Szene in px. */
    widthPx: number;
    scale: number;
    parkX: number;
}

/** Freien Platz neben dem Logo messen; null = zu wenig Platz für das Fahrzeug. */
const measure = (logo: HTMLElement): Geometry | null => {
    const link = logo.closest("a");
    const bar = link?.parentElement;
    if (!link || !bar) return null;
    const rect = logo.getBoundingClientRect();
    if (rect.height === 0) return null;
    // Nächstes sichtbares Element der Leiste rechts vom Logo.
    let next = Infinity;
    for (const child of Array.from(bar.children)) {
        if (child === link || !(child instanceof HTMLElement)) continue;
        const r = child.getBoundingClientRect();
        if (r.width > 0 && r.left >= rect.right - 1) next = Math.min(next, r.left);
    }
    if (!Number.isFinite(next)) next = bar.getBoundingClientRect().right;
    const unit = VB_H / rect.height; // Logo-Einheiten je px
    const stagePx = next - rect.right - STORY_SIZE.gapPx;
    const extra = Math.max(0, stagePx * unit);
    const scale = Math.min(STORY_SIZE.truckScale, (extra - PARK_OFFSET - 10) / TRUCK_LEN);
    if (scale < STORY_SIZE.minScale) return null;
    const width = LOGO_W + extra;
    return { width, widthPx: width / unit, scale, parkX: LOGO_W + PARK_OFFSET };
};

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Props {
    /** Element, das das Logo-SVG enthält (für Feuer und Rauch). */
    logoRef: React.RefObject<HTMLElement | null>;
}

const FireStory: React.FC<Props> = ({ logoRef }) => {
    const [geo, setGeo] = useState<Geometry | null>(null);
    const rootRef = useRef<SVGSVGElement | null>(null);

    // Platz messen - bei jeder Größenänderung der Leiste neu.
    useEffect(() => {
        const logo = logoRef.current;
        if (!logo || reducedMotion()) return;
        const bar = logo.closest("a")?.parentElement;
        let frame = 0;
        const update = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const next = measure(logo);
                setGeo((prev) => {
                    if (!next || !prev) return next;
                    // Kleine Schwankungen ignorieren, sonst startet die Geschichte ständig neu.
                    return Math.abs(prev.widthPx - next.widthPx) < 2 && prev.scale === next.scale ? prev : next;
                });
            });
        };
        update();
        const observer = new ResizeObserver(update);
        observer.observe(logo);
        if (bar) observer.observe(bar);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, [logoRef]);

    // Die Geschichte abspielen.
    useEffect(() => {
        const svg = rootRef.current;
        const logo = logoRef.current;
        if (!geo || !svg || !logo) return;
        return playStory(svg, logo, geo);
    }, [geo, logoRef]);

    if (!geo) return null;
    const s = geo.scale;
    const truck = `translate(${geo.parkX} ${GROUND}) scale(${s})`;

    return (
        <svg
            ref={rootRef}
            className="ffs-stage"
            data-phase="burning"
            viewBox={`0 0 ${geo.width} ${VB_H}`}
            preserveAspectRatio="xMinYMin meet"
            style={{ width: geo.widthPx }}
            aria-hidden="true"
            focusable="false"
        >
            <defs>
                <radialGradient id="ffs-blue-glow">
                    <stop offset="0" stopColor="#7fb2ff" stopOpacity=".95" />
                    <stop offset=".45" stopColor="#2f7bff" stopOpacity=".45" />
                    <stop offset="1" stopColor="#2f7bff" stopOpacity="0" />
                </radialGradient>
            </defs>

            {/* Schlauch am Boden: wird beim Gehen ausgerollt, beim Zurückgehen eingeholt. */}
            <path className="ffs-hose" data-ffs="hose" />

            {/* Fahrzeug: äußere Gruppe fährt, innere legt Position und Größe fest. */}
            <g className="ffs-move" data-ffs="move">
                <g transform={truck}>
                    <Truck />
                </g>
            </g>

            {/* Feuerwehrmann */}
            <g className="ffs-man" data-ffs="man">
                <Firefighter />
            </g>

            {/* Wasserstrahl und Dampf */}
            <g className="ffs-water">
                <path className="ffs-jet" data-ffs="jet" pathLength={100} />
                <path className="ffs-drops" data-ffs="drops" />
            </g>
            <g className="ffs-steam" transform={`translate(${FIRE_TARGET.x} ${FIRE_TARGET.y - 40})`}>
                <circle className="ffs-puff ffs-puff-1" r="34" />
                <circle className="ffs-puff ffs-puff-2" r="28" />
                <circle className="ffs-puff ffs-puff-3" r="24" />
            </g>
        </svg>
    );
};

/* ------------------------------------------------------------------------ */
/* Ablaufsteuerung                                                            */
/* ------------------------------------------------------------------------ */

type Point = { x: number; y: number };
const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const at = (p: Point, sc: number) => `translate(${p.x}px, ${p.y}px) scale(${sc})`;

/** Startet die Endlosschleife; gibt eine Aufräumfunktion zurück. */
function playStory(svg: SVGSVGElement, logo: HTMLElement, geo: Geometry): () => void {
    const q = <T extends Element>(name: string) => svg.querySelector<T>(`[data-ffs="${name}"]`)!;
    const fire = logo.querySelector<SVGGElement>(".ffl-fire");
    const smoke = logo.querySelector<SVGGElement>(".ffl-smokes");
    const move = q<SVGGElement>("move");
    const man = q<SVGGElement>("man");
    const hose = q<SVGPathElement>("hose");
    const jet = q<SVGPathElement>("jet");
    const drops = q<SVGPathElement>("drops");
    const door = q<SVGGElement>("door");
    const body = q<SVGGElement>("body");
    const wheels = Array.from(svg.querySelectorAll<SVGGElement>('[data-ffs="wheel"]'));
    if (!fire || !smoke) return () => undefined;

    const s = geo.scale;
    const host = logo.closest("a") ?? logo;
    host.classList.add("ffs-on");

    // ---- Wege berechnen ----
    const outDist = geo.width - geo.parkX + 30; // ganz außerhalb rechts
    const wheelTurn = (d: number) => ((d / s) / WHEEL_R) * (180 / Math.PI);
    const doorX = geo.parkX + DOOR_X * s;
    const cab: Point = { x: doorX, y: GROUND + STEP_Y * s };
    const p0: Point = { x: doorX - 26 * s, y: GROUND };
    const p1: Point = { x: TEXT_END + 70 * s, y: GROUND };
    const p2: Point = { x: TEXT_END - 40 * s, y: LETTER_TOP };
    const p3: Point = { x: STAND_X, y: LETTER_TOP };
    const d01 = dist(p0, p1);
    const d12 = dist(p1, p2);
    const d23 = dist(p2, p3);
    const walkLen = d01 + d12 + d23;
    const o1 = d01 / walkLen;
    const o2 = (d01 + d12) / walkLen;

    // Schlauch liegt hinter dem Mann am Boden: vom Anschluss am Fahrzeug
    // zur Straße, dann entlang des Weges (um die Fußbreite versetzt).
    const back = 40 * s;
    const outlet: Point = { x: geo.parkX + OUTLET.x * s, y: GROUND + OUTLET.y * s };
    const hosePts: Point[] = [
        outlet,
        { x: outlet.x, y: GROUND - 4 * s },
        { x: p0.x + back, y: GROUND - 4 * s },
        { x: p1.x + back, y: GROUND - 4 * s },
        { x: p2.x + back, y: LETTER_TOP - 4 * s },
        { x: p3.x + back, y: LETTER_TOP - 4 * s },
    ];
    hose.setAttribute("d", "M" + hosePts.map((p) => `${p.x},${p.y}`).join(" L"));
    hose.style.strokeWidth = `${13 * s}`;
    const hoseLen = hosePts.slice(1).reduce((sum, p, i) => sum + dist(hosePts[i], p), 0);
    const hoseStart = dist(hosePts[0], hosePts[1]) + dist(hosePts[1], hosePts[2]);
    hose.style.strokeDasharray = `${hoseLen} ${hoseLen}`;
    hose.style.strokeDashoffset = `${hoseLen}`;

    // Wasserstrahl: Bogen von der Strahlrohrspitze zum Feuer.
    // Spitze des Strahlrohrs bei Spritzhaltung (Arm 105° nach vorn, Länge 134).
    const SPRAY = (105 * Math.PI) / 180;
    const nozzle: Point = { x: p3.x + (-1 - 134 * Math.sin(SPRAY)) * s, y: p3.y + (-190 + 134 * Math.cos(SPRAY)) * s };
    const ctrl: Point = { x: (nozzle.x + FIRE_TARGET.x) / 2, y: Math.min(nozzle.y, FIRE_TARGET.y) - 120 };
    const jetD = `M${nozzle.x},${nozzle.y} Q${ctrl.x},${ctrl.y} ${FIRE_TARGET.x},${FIRE_TARGET.y}`;
    jet.setAttribute("d", jetD);
    drops.setAttribute("d", jetD);
    jet.style.strokeWidth = `${14 * s}`;
    drops.style.strokeWidth = `${9 * s}`;

    // Ruhezustand: Fahrzeug draußen, Mann unsichtbar.
    move.style.transform = `translateX(${outDist}px)`;
    man.style.transform = at(p0, s);

    // ---- Werkzeug: Animationen, die sich sauber ablösen ----
    const running = new Map<Element, Animation>();
    const all = new Set<Animation>();
    let timer = 0;
    let stopped = false;

    const animate = (el: Element, frames: Keyframe[], duration: number, extra: KeyframeAnimationOptions = {}) => {
        const anim = el.animate(frames, { duration, fill: "forwards", ...extra });
        // Erst die neue starten, dann die alte beenden: kein Zwischenbild.
        const prev = running.get(el);
        running.set(el, anim);
        prev?.cancel();
        all.add(anim);
        return anim.finished.catch(() => undefined);
    };
    const wait = (ms: number) => new Promise<void>((resolve) => { timer = window.setTimeout(resolve, ms); });
    const reset = () => {
        all.forEach((a) => a.cancel());
        all.clear();
        running.clear();
    };
    const phase = (name: StoryPhase) => { svg.dataset.phase = name; };

    // ---- Die Phasen ----
    const PHASES: Record<StoryPhase, (d: number) => Promise<unknown>> = {
        burning: (d) => wait(d),

        "truck-entering": (d) => {
            const easing = "cubic-bezier(.2,.65,.3,1)"; // bremst sanft ab
            return Promise.all([
                animate(move, [{ transform: `translateX(${outDist}px)` }, { transform: "translateX(0px)" }], d, { easing }),
                ...wheels.map((w) => animate(w, [{ transform: `rotate(${wheelTurn(outDist)}deg)` }, { transform: "rotate(0deg)" }], d, { easing })),
                // Beim Anhalten nickt die Front kurz ein.
                animate(body, [
                    { transform: "rotate(0deg)" },
                    { transform: "rotate(0deg)", offset: 0.82 },
                    { transform: "rotate(-1.4deg)", offset: 0.92 },
                    { transform: "rotate(0.3deg)", offset: 0.97 },
                    { transform: "rotate(0deg)" },
                ], d),
            ]);
        },

        "firefighter-exiting": (d) => Promise.all([
            animate(door, [
                { transform: "scaleX(1)" },
                { transform: "scaleX(0.14)", offset: 0.25 },
                { transform: "scaleX(0.14)" },
            ], d, { easing: "ease-out" }),
            animate(man, [
                { transform: at(cab, s), opacity: 0 },
                { transform: at(cab, s), opacity: 0, offset: 0.22 },
                { transform: at(cab, s), opacity: 1, offset: 0.36 },
                { transform: at({ x: cab.x - 14 * s, y: cab.y - 34 * s }, s), opacity: 1, offset: 0.5, easing: "ease-in" },
                { transform: at(p0, s), opacity: 1, offset: 0.66 },
                { transform: at(p0, s), opacity: 1 },
            ], d),
            animate(hose, [
                { strokeDashoffset: hoseLen, opacity: 0 },
                { strokeDashoffset: hoseLen, opacity: 0, offset: 0.7 },
                { strokeDashoffset: hoseLen - hoseStart, opacity: 1 },
            ], d),
        ]),

        "firefighter-walking": (d) => walk(d, false),

        extinguishing: (d) => Promise.all([
            animate(jet, [
                { strokeDashoffset: 100, opacity: 1 },
                { strokeDashoffset: 0, opacity: 1, offset: 0.08 },
                { strokeDashoffset: 0, opacity: 1, offset: 0.9 },
                { strokeDashoffset: -100, opacity: 1 },
            ], d),
            animate(drops, [
                { opacity: 0 }, { opacity: 0, offset: 0.06 }, { opacity: 1, offset: 0.12 },
                { opacity: 1, offset: 0.86 }, { opacity: 0, offset: 0.94 }, { opacity: 0 },
            ], d),
            // Feuer wird schrittweise kleiner, flackert dabei weiter und erlischt.
            animate(fire, [
                { transform: "scale(1)", opacity: 1 },
                { transform: "scale(1)", opacity: 1, offset: 0.12 },
                { transform: "scale(.82, .78)", opacity: 1, offset: 0.36 },
                { transform: "scale(.6, .5)", opacity: 1, offset: 0.58 },
                { transform: "scale(.4, .22)", opacity: 0.9, offset: 0.76 },
                { transform: "scale(.25, .06)", opacity: 0.5, offset: 0.88 },
                { transform: "scale(.2, 0)", opacity: 0 },
            ], d),
            // Rauch (auch die Wolken des Original-Logos) löst sich auf.
            animate(smoke, [
                { transform: "translate(0px, 0px) scale(1)", opacity: 1 },
                { transform: "translate(0px, 0px) scale(1)", opacity: 1, offset: 0.25 },
                { transform: "translate(40px, -70px) scale(1.12)", opacity: 0, offset: 0.95 },
                { transform: "translate(40px, -70px) scale(1.12)", opacity: 0 },
            ], d, { easing: "ease-in-out" }),
        ]),

        "firefighter-returning": (d) => walk(d, true),

        "firefighter-entering": (d) => Promise.all([
            animate(hose, [
                { strokeDashoffset: hoseLen - hoseStart, opacity: 1 },
                { strokeDashoffset: hoseLen, opacity: 0, offset: 0.3 },
                { strokeDashoffset: hoseLen, opacity: 0 },
            ], d),
            animate(man, [
                { transform: at(p0, s), opacity: 1 },
                { transform: at({ x: cab.x - 14 * s, y: cab.y - 34 * s }, s), opacity: 1, offset: 0.25, easing: "ease-in" },
                { transform: at(cab, s), opacity: 1, offset: 0.4 },
                { transform: at(cab, s), opacity: 0, offset: 0.52 },
                { transform: at(cab, s), opacity: 0 },
            ], d),
            animate(door, [
                { transform: "scaleX(0.14)" },
                { transform: "scaleX(0.14)", offset: 0.55 },
                { transform: "scaleX(1)", offset: 0.85, easing: "ease-in" },
                { transform: "scaleX(1)" },
            ], d),
        ]),

        "truck-leaving": (d) => {
            // Rückwärts hinaus - so verlässt ein Löschfahrzeug den Einsatzort.
            const easing = "cubic-bezier(.55,0,.85,.5)";
            return Promise.all([
                animate(move, [{ transform: "translateX(0px)" }, { transform: `translateX(${outDist}px)` }], d, { easing }),
                ...wheels.map((w) => animate(w, [{ transform: "rotate(0deg)" }, { transform: `rotate(${wheelTurn(outDist)}deg)` }], d, { easing })),
            ]);
        },

        quiet: (d) => wait(d),

        // Neue kleine Flammen wachsen zu einem Feuer heran, der Rauch kehrt zurück.
        "fire-restarting": (d) => Promise.all([
            animate(fire, [
                { transform: "scale(.2, 0)", opacity: 0 },
                { transform: "scale(.3, .12)", opacity: 1, offset: 0.12 },
                { transform: "scale(.28, .08)", opacity: 1, offset: 0.2 },
                { transform: "scale(.45, .3)", opacity: 1, offset: 0.4 },
                { transform: "scale(.7, .62)", opacity: 1, offset: 0.65 },
                { transform: "scale(1)", opacity: 1 },
            ], d, { easing: "ease-in-out" }),
            animate(smoke, [
                { transform: "translate(0px, 60px) scale(.5)", opacity: 0 },
                { transform: "translate(0px, 60px) scale(.5)", opacity: 0, offset: 0.3 },
                { transform: "translate(0px, 0px) scale(1)", opacity: 1 },
            ], d, { easing: "ease-out" }),
        ]),
    };

    /** Weg Fahrzeug → Schriftzug → Haus (oder zurück); Schlauch rollt synchron mit. */
    function walk(d: number, back: boolean) {
        const jump = (t: number) => {
            const x = p1.x + (p2.x - p1.x) * t;
            const y = p1.y + (p2.y - p1.y) * t - 4 * 110 * s * t * (1 - t);
            return { x, y };
        };
        const jo = (t: number) => o1 + (o2 - o1) * t;
        const frames: Keyframe[] = [
            { transform: at(p0, s), opacity: 1, offset: 0 },
            { transform: at(p1, s), offset: o1 },
            { transform: at(jump(0.25), s), offset: jo(0.25) },
            { transform: at(jump(0.5), s), offset: jo(0.5) },
            { transform: at(jump(0.75), s), offset: jo(0.75) },
            { transform: at(p2, s), offset: o2 },
            { transform: at(p3, s), opacity: 1, offset: 1 },
        ];
        const shown = hoseLen - hoseStart;
        const hoseFrames: Keyframe[] = [
            { strokeDashoffset: shown, opacity: 1, offset: 0 },
            { strokeDashoffset: shown - d01, offset: o1 },
            { strokeDashoffset: shown - d01 - d12, offset: o2 },
            { strokeDashoffset: 0, opacity: 1, offset: 1 },
        ];
        const opts: KeyframeAnimationOptions = { easing: "cubic-bezier(.45,.05,.55,.95)", direction: back ? "reverse" : "normal" };
        return Promise.all([animate(man, frames, d, opts), animate(hose, hoseFrames, d, opts)]);
    }

    // ---- Schleife ----
    (async () => {
        while (!stopped) {
            for (const name of STORY_PHASES) {
                if (stopped) return;
                phase(name);
                if (name === "burning") reset(); // Alles steht im Ausgangszustand.
                await PHASES[name](PHASE_DURATION[name]);
            }
        }
    })();

    // Im Hintergrund-Tab anhalten; beim Zurückkehren von vorn beginnen.
    const onVisibility = () => {
        if (document.hidden) all.forEach((a) => a.pause());
        else all.forEach((a) => a.play());
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
        stopped = true;
        window.clearTimeout(timer);
        document.removeEventListener("visibilitychange", onVisibility);
        reset();
        host.classList.remove("ffs-on");
        svg.dataset.phase = "burning";
    };
}

/* ------------------------------------------------------------------------ */
/* Grafiken (eigene Koordinaten, nach links fahrend: Front bei x=0)           */
/* ------------------------------------------------------------------------ */

const shutterLines = (x: number, w: number) =>
    Array.from({ length: 6 }, (_, i) => <line key={i} x1={x + 8} x2={x + w - 8} y1={-270 + i * 24} y2={-270 + i * 24} />);

/** Österreichisches Löschfahrzeug (HLF-Bauart): Kabine, Geräteaufbau mit Rollläden, Dachleiter, Blaulicht. */
const Truck: React.FC = () => (
    <g className="ffs-truck">
        <ellipse className="ffs-shadow" cx="410" cy="6" rx="400" ry="14" />
        <g className="ffs-body" data-ffs="body">
            {/* Dachleiter */}
            <g className="ffs-ladder">
                <rect x="300" y="-352" width="470" height="12" rx="4" />
                {Array.from({ length: 9 }, (_, i) => <rect key={i} x={312 + i * 54} y="-340" width="10" height="20" />)}
            </g>
            {/* Geräteaufbau */}
            <rect className="ffs-red ffs-line" x="262" y="-322" width="548" height="236" rx="14" />
            <rect className="ffs-shutter" x="286" y="-298" width="242" height="152" rx="6" />
            <rect className="ffs-shutter" x="546" y="-298" width="242" height="152" rx="6" />
            <g className="ffs-shutter-lines">{shutterLines(286, 242)}{shutterLines(546, 242)}</g>
            {/* Weißer Streifen mit Feuerwehr-Schriftzug */}
            <rect className="ffs-stripe" x="266" y="-132" width="540" height="30" />
            <text className="ffs-lettering" x="536" y="-108" textAnchor="middle">FEUERWEHR</text>
            {/* Heckwarnmarkierung rot-weiß */}
            <g className="ffs-chevrons">
                <rect x="790" y="-300" width="16" height="170" />
                {Array.from({ length: 5 }, (_, i) => <path key={i} d={`M790,${-292 + i * 34} l16,-12 v14 l-16,12 z`} />)}
            </g>
            {/* Fahrgestell */}
            <rect className="ffs-chassis" x="30" y="-98" width="770" height="24" rx="6" />
            {/* Kabine */}
            <path className="ffs-red ffs-line" d="M258,-84 V-322 H96 Q64,-322 48,-292 L20,-196 L14,-84 Z" />
            <path className="ffs-glass" d="M60,-294 L38,-204 H112 V-294 Z" />
            {/* Innenraum hinter der Tür */}
            <rect className="ffs-cab-inside" x="124" y="-298" width="122" height="206" rx="4" />
            {/* Tür: öffnet sich um das vordere Scharnier */}
            <g className="ffs-door" data-ffs="door">
                <rect className="ffs-red ffs-door-line" x="124" y="-298" width="122" height="206" rx="6" />
                <rect className="ffs-glass" x="136" y="-286" width="98" height="76" rx="6" />
                <rect className="ffs-handle" x="212" y="-196" width="22" height="7" rx="3" />
            </g>
            <rect className="ffs-step" x="134" y="-96" width="102" height="12" rx="3" />
            {/* Front: Stoßstange, Scheinwerfer, Blinker */}
            <rect className="ffs-bumper" x="0" y="-116" width="74" height="40" rx="9" />
            <rect className="ffs-headlight" x="8" y="-156" width="20" height="28" rx="5" />
            <rect className="ffs-indicator" x="10" y="-124" width="16" height="8" rx="2" />
            {/* Schlauchanschluss */}
            <circle className="ffs-outlet" cx={OUTLET.x} cy={OUTLET.y} r="12" />
            {/* Blaulicht: Balken auf der Kabine, Kennleuchte am Heck */}
            <circle className="ffs-glow ffs-glow-a" cx="132" cy="-342" r="120" />
            <circle className="ffs-glow ffs-glow-b" cx="206" cy="-342" r="120" />
            <circle className="ffs-glow ffs-glow-c" cx="792" cy="-356" r="90" />
            <rect className="ffs-lightbar" x="90" y="-338" width="160" height="18" rx="6" />
            <rect className="ffs-blue ffs-blue-a" x="100" y="-356" width="62" height="22" rx="9" />
            <rect className="ffs-blue ffs-blue-b" x="176" y="-356" width="62" height="22" rx="9" />
            <rect className="ffs-blue ffs-blue-c" x="772" y="-366" width="40" height="18" rx="7" />
        </g>
        {/* Räder */}
        {[150, 640].map((cx) => (
            <g key={cx}>
                <path className="ffs-arch" d={`M${cx - 84},-76 A84,84 0 0 1 ${cx + 84},-76 Z`} />
                <g className="ffs-wheel" data-ffs="wheel">
                    <circle className="ffs-tyre" cx={cx} cy={-WHEEL_R} r={WHEEL_R} />
                    <circle className="ffs-rim" cx={cx} cy={-WHEEL_R} r="30" />
                    <path className="ffs-spokes" d={`M${cx - 26},${-WHEEL_R} H${cx + 26} M${cx},${-WHEEL_R - 26} V${-WHEEL_R + 26}`} />
                    <circle className="ffs-hub" cx={cx} cy={-WHEEL_R} r="9" />
                </g>
            </g>
        ))}
    </g>
);

/**
 * Feuerwehrmann (nach links blickend, Füße bei 0,0): Helm mit Visier,
 * sandfarbene Einsatzjacke mit Reflexstreifen, Stiefel, Strahlrohr.
 */
const Firefighter: React.FC = () => (
    <g className="ffs-person">
        <g className="ffs-bob">
            {/* Schlauchstück von der Hand zum Boden (Richtung Fahrzeug) */}
            <path className="ffs-hose-tail ffs-tail-walk" d="M-38,-118 C-10,-80 20,-40 40,-4" />
            <path className="ffs-hose-tail ffs-tail-spray" d="M-76,-206 C-30,-150 20,-60 40,-4" />
            <path className="ffs-hose-tail ffs-tail-back" d="M38,-118 C46,-80 44,-40 40,-4" />
            <g className="ffs-flip">
                <g className="ffs-leg ffs-leg-back">
                    <rect className="ffs-pants ffs-pants-back" x="-8" y="-112" width="24" height="96" rx="8" />
                    <path className="ffs-boot" d="M-18,-22 H16 V0 H-24 Q-24,-14 -18,-22 Z" />
                </g>
                <g className="ffs-arm ffs-arm-back">
                    <rect className="ffs-sleeve ffs-sleeve-back" x="-6" y="-196" width="22" height="74" rx="10" />
                </g>
                <rect className="ffs-jacket" x="-30" y="-204" width="60" height="104" rx="16" />
                <rect className="ffs-reflex" x="-30" y="-152" width="60" height="9" />
                <rect className="ffs-reflex" x="-30" y="-122" width="60" height="9" />
                <g className="ffs-leg ffs-leg-front">
                    <rect className="ffs-pants" x="-12" y="-112" width="24" height="96" rx="8" />
                    <rect className="ffs-reflex" x="-12" y="-52" width="24" height="7" />
                    <path className="ffs-boot" d="M-22,-22 H12 V0 H-28 Q-28,-14 -22,-22 Z" />
                </g>
                {/* Kopf mit Helm (Visier vorne, Nackenschutz hinten) */}
                <path className="ffs-neck-guard" d="M6,-226 Q24,-226 26,-204 L10,-198 Z" />
                <circle className="ffs-face" cx="-6" cy="-216" r="17" />
                <path className="ffs-helmet" d="M-30,-224 Q-30,-262 0,-262 Q26,-262 26,-226 Z" />
                <path className="ffs-helmet-ridge" d="M-8,-261 Q8,-264 18,-252" />
                <path className="ffs-visor" d="M-34,-226 H-8 V-212 Q-22,-206 -34,-214 Z" />
                {/* Vorderer Arm: Schulter bei (-1,-190) = Drehpunkt (0,0) der inneren Gruppe */}
                <g transform="translate(-1 -190)">
                    <g className="ffs-arm-front">
                        {/* Strahlrohr in Verlängerung des Arms */}
                        <g className="ffs-nozzle">
                            <rect x="-6" y="62" width="12" height="62" rx="4" />
                            <rect className="ffs-nozzle-tip" x="-8" y="118" width="16" height="16" rx="3" />
                        </g>
                        <rect className="ffs-sleeve" x="-11" y="-6" width="22" height="74" rx="10" />
                        <rect className="ffs-glove" x="-11" y="60" width="22" height="18" rx="7" />
                    </g>
                </g>
            </g>
        </g>
    </g>
);

export default FireStory;
