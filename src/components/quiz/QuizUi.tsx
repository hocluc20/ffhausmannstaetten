import React from "react";
import { Alert, Box, Typography } from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { Link as RouterLink } from "react-router";
import { NAV_CORNER } from "../../config/navigation";
import { brand } from "../../theme";
import { LEVEL_COLORS } from "../../quiz/catalog";
import { CatalogIssue, SubCompetition } from "../../quiz/types";

export const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif';
export const SHAPE = "22px 22px 22px 6px";
/**
 * Lange Bewerbsnamen ("Sanitätsleistungsprüfung") sauber umbrechen:
 * deutsche Silbentrennung (lang="de-AT"), notfalls Umbruch im Wort - nie
 * über den Rand. Getrennt werden nur Wörter ab 12 Zeichen.
 */
export const FIT_TEXT = { hyphens: "auto", hyphenateLimitChars: "12 5 5", overflowWrap: "break-word", wordBreak: "normal", minWidth: 0, maxWidth: "100%" } as const;

export const COLORS = { ok: "#2e7d32", okBg: "#e8f5e9", bad: "#c62828", badBg: "#fdecea", open: "#d9cfca" };

/**
 * Smartphone im Querformat: wenig Höhe, daher kompaktere Köpfe und keine
 * zusätzlichen klebenden Leisten. Gilt unabhängig von der Breite.
 */
export const LANDSCAPE_PHONE = "@media (orientation: landscape) and (max-height: 500px)";

/** Kleinste Schrift für Zusatzangaben (Hinweise, Einheiten) - gut lesbar auf dem Handy. */
export const SMALL_TEXT = "0.8125rem";

/** Dunkler Seitenkopf wie bei den Events, reicht unter die Ecke der Kopfleiste. */
export const QuizHero: React.FC<{ overline: string; title: string; children?: React.ReactNode; crumbs?: { label: string; to: string }[] }> = ({
    overline,
    title,
    children,
    crumbs,
}) => (
    <Box
        component="header"
        sx={{
            mt: `-${NAV_CORNER}px`,
            pt: { xs: `${NAV_CORNER + 32}px`, md: `${NAV_CORNER + 56}px` },
            pb: { xs: 10, md: 14 },
            [LANDSCAPE_PHONE]: { pt: `${NAV_CORNER + 16}px`, pb: 8 },
            color: "#fff",
            background: `radial-gradient(70% 120% at 85% 0%, rgba(179,43,43,.55) 0%, rgba(179,43,43,0) 60%), ${brand.ink}`,
            clipPath: "polygon(0 0, 100% 0, 100% 88%, 0 100%)",
        }}
    >
        <Box sx={{ maxWidth: 1200, mx: "auto", px: { xs: 2, sm: 3 } }}>
            {crumbs && crumbs.length > 0 && (
                <Box component="nav" aria-label="Brotkrumen" sx={{ mb: 1.5, display: "flex", flexWrap: "wrap", columnGap: 1, rowGap: 3, fontSize: "0.9rem" }}>
                    {crumbs.map((c) => (
                        <Box key={c.to} component="span" sx={{ display: "inline-flex", gap: 1, alignItems: "center" }}>
                            <Box
                                component={RouterLink}
                                to={c.to}
                                sx={{
                                    position: "relative",
                                    color: "rgba(255,255,255,.75)",
                                    textUnderlineOffset: 3,
                                    "&:hover": { color: "#fff" },
                                    // Tippfläche mind. 44 px hoch, ohne das Layout zu verändern
                                    "&::after": { content: '""', position: "absolute", inset: "-12px -8px" },
                                }}
                            >
                                {c.label}
                            </Box>
                            <span aria-hidden="true" style={{ opacity: 0.5 }}>/</span>
                        </Box>
                    ))}
                </Box>
            )}
            <Typography variant="overline" component="p" sx={{ color: brand.gold, letterSpacing: "0.18em", fontSize: "0.85rem" }}>
                {overline}
            </Typography>
            <Typography
                component="h1"
                sx={{
                    fontFamily: DISPLAY,
                    fontWeight: 700,
                    // Mit der Breite mitwachsen, in festen Grenzen.
                    fontSize: { xs: "clamp(2rem, 9.5vw, 2.8rem)", sm: "clamp(2.8rem, 6.5vw, 3.8rem)", md: "clamp(3.6rem, 5.2vw, 5rem)" },
                [LANDSCAPE_PHONE]: { fontSize: "2.4rem" },
                    lineHeight: 1,
                    textWrap: "balance",
                    ...FIT_TEXT,
                }}
            >
                {title}
            </Typography>
            {children && <Box sx={{ mt: { xs: 1.5, md: 2 }, maxWidth: "62ch", color: "rgba(255,255,255,.82)", fontSize: { xs: "1rem", md: "1.1rem" } }}>{children}</Box>}
        </Box>
    </Box>
);

/** Inhaltsbereich, der in den Seitenkopf hineinragt. */
export const QuizBody: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <Box sx={{ maxWidth: 1200, mx: "auto", px: { xs: 2, sm: 3 }, mt: { xs: -7, md: -10 }, pb: { xs: 8, md: 12 }, position: "relative" }}>{children}</Box>
);

export const Card: React.FC<{ children: React.ReactNode; sx?: object; component?: React.ElementType }> = ({ children, sx, component = "section" }) => (
    <Box
        component={component}
        sx={{ backgroundColor: "#fff", border: `1px solid ${brand.line}`, borderRadius: SHAPE, boxShadow: "0 18px 40px rgba(26,22,20,.07)", p: { xs: 2.5, md: 3.5 }, minWidth: 0, ...sx }}
    >
        {children}
    </Box>
);

export const SectionTitle: React.FC<{ children: React.ReactNode; id?: string }> = ({ children, id }) => (
    <Typography id={id} component="h2" sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "clamp(1.5rem, 7vw, 1.8rem)", md: "2.2rem" }, lineHeight: 1.08, mb: 2, ...FIT_TEXT }}>
        {children}
    </Typography>
);

/**
 * Ringdiagramm richtig/falsch (SVG, ohne Bibliothek). Ohne Daten ein
 * leerer, grauer Ring.
 */
/** `size` legt die Zeichnung fest; mit `sx` (Breite/Höhe) lässt sie sich je Bildschirm verkleinern. */
export const Donut: React.FC<{ correct: number; wrong: number; size?: number; label?: string; thickness?: number; sx?: object }> = ({ correct, wrong, size = 132, label, thickness = 14, sx }) => {
    const total = correct + wrong;
    const r = (size - thickness) / 2;
    const c = 2 * Math.PI * r;
    const okLen = total ? (correct / total) * c : 0;
    const pct = total ? Math.round((correct / total) * 100) : null;
    return (
        <Box sx={{ position: "relative", width: size, height: size, flexShrink: 0, "& > svg": { width: "100%", height: "100%" }, ...sx }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={total ? `${correct} richtig, ${wrong} falsch` : "Noch keine Antworten"}>
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={total ? COLORS.bad : "#eee6e1"} strokeWidth={thickness} />
                {/* Nur zeichnen, wenn es Richtige gibt - sonst bliebe ein grüner Punkt (Linienende). */}
                {correct > 0 && (
                    <circle
                        cx={size / 2}
                        cy={size / 2}
                        r={r}
                        fill="none"
                        stroke={COLORS.ok}
                        strokeWidth={thickness}
                        strokeDasharray={`${okLen} ${c - okLen}`}
                        strokeDashoffset={c / 4}
                        strokeLinecap={correct && wrong ? "butt" : "round"}
                    />
                )}
            </svg>
            <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
                <Box>
                    <Box sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: size > 110 ? "2rem" : "1.4rem", lineHeight: 1 }}>{pct === null ? "–" : `${pct}%`}</Box>
                    {label && <Box sx={{ fontSize: SMALL_TEXT, color: "text.secondary", letterSpacing: "0.06em", textTransform: "uppercase" }}>{label}</Box>}
                </Box>
            </Box>
        </Box>
    );
};

export const StatTile: React.FC<{ value: React.ReactNode; label: string; color?: string; hint?: string }> = ({ value, label, color, hint }) => (
    <Box sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: "14px 14px 14px 4px", backgroundColor: brand.ground, minWidth: 0 }}>
        <Box sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "1.9rem", md: "2.4rem" }, lineHeight: 1, color: color ?? brand.ink, ...FIT_TEXT }}>{value}</Box>
        <Box sx={{ mt: 0.5, fontSize: "0.875rem", color: "text.secondary", fontWeight: 600 }}>{label}</Box>
        {hint && <Box sx={{ fontSize: SMALL_TEXT, color: "text.secondary" }}>{hint}</Box>}
    </Box>
);

/** Waagrechter Balken richtig/falsch. */
export const SplitBar: React.FC<{ correct: number; wrong: number }> = ({ correct, wrong }) => {
    const total = correct + wrong;
    return (
        <Box aria-hidden="true" sx={{ display: "flex", height: 8, borderRadius: 999, overflow: "hidden", backgroundColor: "#eee6e1" }}>
            {total > 0 && <Box sx={{ width: `${(correct / total) * 100}%`, backgroundColor: COLORS.ok }} />}
            {total > 0 && <Box sx={{ width: `${(wrong / total) * 100}%`, backgroundColor: COLORS.bad }} />}
        </Box>
    );
};

export const LevelBadge: React.FC<{ sub: Pick<SubCompetition, "level" | "name">; size?: "sm" | "md" }> = ({ sub, size = "md" }) => {
    const c = LEVEL_COLORS[sub.level];
    return (
        <Box
            component="span"
            sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 0.75,
                px: size === "sm" ? 1 : 1.25,
                py: size === "sm" ? 0.25 : 0.4,
                borderRadius: 999,
                backgroundColor: c.bg,
                color: c.fg,
                fontWeight: 700,
                fontSize: size === "sm" ? SMALL_TEXT : "0.875rem",
                letterSpacing: "0.04em",
                whiteSpace: "nowrap",
                "&::before": { content: '""', width: 8, height: 8, borderRadius: "50%", backgroundColor: c.ring },
            }}
        >
            {sub.name}
        </Box>
    );
};

/** Hinweis zum Datenschutz - an mehreren Stellen gleich formuliert. */
export const PrivacyNote: React.FC<{ dark?: boolean }> = ({ dark = false }) => (
    <Box component="p" sx={{ m: 0, fontSize: "0.85rem", color: dark ? "rgba(255,255,255,.7)" : "text.secondary" }}>
        Deine Ergebnisse bleiben nur in diesem Browserfenster und werden nirgends gespeichert. Beim Neuladen oder Schließen der Seite beginnt die Statistik wieder bei null.
    </Box>
);

/** Einheitlicher Quellenhinweis - nur im Quiz-Bereich. */
export const SOURCE_NOTE = "Alle Fragen stammen aus Unterlagen des Landesfeuerwehrverbandes Steiermark (LFV Stmk.).";

export const SourceNote: React.FC = () => (
    <Box component="p" sx={{ m: 0, display: "flex", gap: 0.75, alignItems: "flex-start", fontSize: "0.85rem", color: "text.secondary" }}>
        <InfoOutlinedIcon aria-hidden="true" sx={{ fontSize: 18, mt: "1px", flexShrink: 0 }} />
        <span>{SOURCE_NOTE}</span>
    </Box>
);

/**
 * Fehler in den TXT-Fragendateien - nur in der Entwicklungsumgebung
 * sichtbar. Im Live-Betrieb werden fehlerhafte Einträge still übersprungen.
 */
export const CatalogIssues: React.FC<{ issues?: CatalogIssue[] }> = ({ issues }) => {
    if (!import.meta.env.DEV || !issues?.length) return null;
    return (
        <Alert severity="error" sx={{ mb: 2, "& ul": { m: 0, pl: 2.5 } }}>
            <strong>Fehler in den Fragendateien ({issues.length})</strong> – diese Einträge werden übersprungen. Nur in der Entwicklungsumgebung sichtbar.
            <ul>
                {issues.slice(0, 30).map((x, i) => (
                    <li key={i}>
                        <code>
                            src/data/quizzes/{x.file}
                            {x.line ? `:${x.line}` : ""}
                        </code>{" "}
                        – {x.message}
                    </li>
                ))}
            </ul>
            {issues.length > 30 && `… und ${issues.length - 30} weitere (siehe Browser-Konsole).`}
        </Alert>
    );
};
