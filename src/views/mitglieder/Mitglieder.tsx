import React, { useMemo, useState } from 'react';
import { Box, Button, Container, Grid, IconButton, InputAdornment, TextField, Typography } from '@mui/material';
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import ProfileCard from '../../components/mitglieder/ProfileCard';
import ParallaxSection from "../../components/header/ParallaxSection";
import SectionHeading from "../../components/layout/SectionHeading";
import { Reveal, Stagger, StaggerItem } from "../../components/motion/Reveal";
import CountUp from "../../components/motion/CountUp";
import { useAPI } from "../../common/context/DataContext";
import { groupMembers, resolveMembers } from "../../data/members";
import { byNachname, MITGLIEDER, normalizeName, withoutFunctionHolders } from "../../data/mitglieder";
import NotFound from "../notfound/NotFound";

/**
 * Bis echte Portraits hinterlegt sind, wird bewusst eine neutrale Silhouette
 * gezeigt - vorher stand bei allen 17 Personen dasselbe Foto.
 */
const PLACEHOLDER_PORTRAIT = '/images/feuerwehrMannPlatzhalterKompremiertAuf300px.png';

/** Eine Karte auf der Seite - Funktionsträger aus dem Adminbereich oder Mitglied aus der Liste. */
interface PersonCard {
    key: string;
    name: string;
    rank: string;
    function: string;
    imageUrl: string;
    /** Normalisierter Text für die Suche (Name, Dienstgrad, Funktion). */
    search: string;
}

/** Ab so vielen Karten jede einzeln einblenden statt gestaffelt: eine
 *  Staffelung über 80 Karten würde Sekunden dauern, und ein sehr hoher
 *  Block gilt am Handy nie als „sichtbar“. */
const STAGGER_MAX = 12;

const Mitglieder: React.FC = () => {
    const { members, settings, isLoading } = useAPI();

    const [query, setQuery] = useState("");

    // Aus dem Adminbereich, sonst die mitgelieferte Liste.
    const groups = useMemo(() => groupMembers(resolveMembers(members)), [members]);
    const total = useMemo(
        () => groups.reduce((sum, [, entries]) => sum + entries.length, 0),
        [groups]
    );
    // Alle Gruppen als Karten; darunter die übrigen Mitglieder - wer schon in
    // einer Gruppe oben steht, nicht doppelt.
    const sections = useMemo((): [string, PersonCard[]][] => {
        const functionCards: [string, PersonCard[]][] = groups.map(([group, list]) => [
            group,
            list.map((m) => ({
                key: `f${m.id}`,
                name: m.name,
                rank: m.rank,
                function: m.function,
                imageUrl: m.portraitUrl || PLACEHOLDER_PORTRAIT,
                search: normalizeName(`${m.name} ${m.rank} ${m.function} ${group}`),
            })),
        ]);
        const others = withoutFunctionHolders(MITGLIEDER, groups.flatMap(([, list]) => list.map((m) => m.name))).sort(byNachname);
        const memberCards: PersonCard[] = others.map((p) => {
            const name = `${p.dienstgrad} ${p.vorname} ${p.nachname}`;
            return { key: `m${name}`, name, rank: "", function: "", imageUrl: PLACEHOLDER_PORTRAIT, search: normalizeName(name) };
        });
        return memberCards.length ? [...functionCards, ["Mitglieder", memberCards]] : functionCards;
    }, [groups]);
    const people = useMemo(() => sections.reduce((sum, [, list]) => sum + list.length, 0), [sections]);

    const terms = normalizeName(query).split(" ").filter(Boolean);
    const shown = terms.length
        ? sections
              .map(([group, list]): [string, PersonCard[]] => [group, list.filter((c) => terms.every((t) => c.search.includes(t)))])
              .filter(([, list]) => list.length > 0)
        : sections;
    const hits = shown.reduce((sum, [, list]) => sum + list.length, 0);

    // Im Adminbereich abgeschaltet: die Seite verhält sich, als gäbe es sie
    // nicht. Erst nach dem Laden entscheiden, sonst blitzt die 404-Seite auf.
    if (!isLoading && !settings.membersVisible) return <NotFound />;

    return (
        <>
            {/* Gruppenfoto der Mannschaft; Ausschnitt auf die Personen */}
            <ParallaxSection
                image="mannschaft-gruppenfoto.jpg"
                position="center top"
                parallax={false}
                headerText="Unsere Mannschaft"
                headerSize="h1"
                heightInRem={26}
                polygon="polygon(0 0, 100% 0, 100% 90%, 0 100%)"
            />

            {/* Gesamtzahl: dieselbe Einstellung wie der Zähler auf der Startseite
                (Adminbereich → Einstellungen → Mitglieder). */}
            {settings.members > 0 && (
                <Container maxWidth="lg" sx={{ pt: { xs: 5, md: 8 } }}>
                    <Box
                        component="section"
                        aria-label="Mitglieder insgesamt"
                        sx={{
                            display: "grid",
                            gridTemplateColumns: { xs: "1fr", md: "auto 1fr" },
                            alignItems: "center",
                            columnGap: { md: 6 },
                            rowGap: 1,
                            pb: { xs: 4, md: 6 },
                            borderBottom: "1px solid",
                            borderColor: "divider",
                        }}
                    >
                        <Typography
                            component="p"
                            sx={{
                                fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
                                fontWeight: 700,
                                fontSize: { xs: "5rem", md: "7.5rem" },
                                lineHeight: 0.85,
                                letterSpacing: "-0.02em",
                                color: "primary.main",
                                fontVariantNumeric: "tabular-nums",
                            }}
                        >
                            <CountUp value={settings.members} />
                        </Typography>
                        <Box>
                            <Typography
                                component="p"
                                sx={{
                                    fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
                                    fontWeight: 600,
                                    fontSize: { xs: "1.6rem", md: "2rem" },
                                    lineHeight: 1.1,
                                }}
                            >
                                Mitglieder zählt unsere Feuerwehr
                            </Typography>
                            <Typography sx={{ mt: 0.75, color: "text.secondary", maxWidth: "52ch" }}>
                                Alle engagieren sich ehrenamtlich - im Einsatz, bei Übungen und in der Gemeinde.
                            </Typography>
                        </Box>
                    </Box>
                </Container>
            )}

            <Container maxWidth="lg" sx={{ py: { xs: 5, md: 9 } }}>
                <SectionHeading
                    title="Kommando, Beauftragte und Mitglieder"
                    subtitle={`Der gesetzliche und erweiterte Ausschuss der FF Hausmannstätten umfasst ${total} Personen, dazu kommen ${people - total} weitere Mitglieder.`}
                />

                <Box sx={{ position: "relative", mb: { xs: 4, md: 6 } }}>
                    <TextField
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Name, Dienstgrad oder Funktion suchen"
                        size="small"
                        autoComplete="off"
                        sx={{
                            width: { xs: "100%", sm: 420 },
                            "& .MuiOutlinedInput-root": { backgroundColor: "#fff", borderRadius: 999, minHeight: 48, pl: 1.5 },
                            // eigenes Löschen-Symbol statt des Browser-Kreuzes
                            "& input::-webkit-search-cancel-button": { display: "none" },
                        }}
                        slotProps={{
                            htmlInput: { "aria-label": "Mannschaft durchsuchen", "aria-controls": "mannschaft-liste" },
                            input: {
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon sx={{ color: "text.secondary" }} />
                                    </InputAdornment>
                                ),
                                endAdornment: query ? (
                                    <InputAdornment position="end">
                                        <IconButton aria-label="Suche löschen" onClick={() => setQuery("")} edge="end" size="small" sx={{ mr: 0.25 }}>
                                            <CloseIcon fontSize="small" />
                                        </IconButton>
                                    </InputAdornment>
                                ) : undefined,
                            },
                        }}
                    />
                    {/* nur für Screenreader: Trefferzahl ansagen */}
                    <Box aria-live="polite" sx={{ position: "absolute", top: 0, left: 0, width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>
                        {terms.length ? `${hits} von ${people} Personen gefunden` : ""}
                    </Box>
                </Box>

                <Box id="mannschaft-liste">
                    {shown.map(([group, cards]) => (
                        // Fragment ohne key hatte hier bei jedem Render eine
                        // React-Warnung erzeugt.
                        <Box component="section" key={group} sx={{ mb: { xs: 5, md: 8 } }}>
                            {/* Bei „Mitglieder“ ohne Anzahl. */}
                            <GroupHeading title={group} count={group === "Mitglieder" ? undefined : cards.length} />
                            <CardGrid cards={cards} />
                        </Box>
                    ))}

                    {terms.length > 0 && hits === 0 && (
                        <Box sx={{ display: "grid", gap: 1.5, justifyItems: "start", py: 2 }}>
                            <Typography sx={{ fontWeight: 600 }}>Niemand gefunden für „{query.trim()}“.</Typography>
                            <Typography sx={{ color: "text.secondary" }}>Versuche es mit dem Vor- oder Nachnamen oder einem Dienstgrad (z. B. OFM).</Typography>
                            <Button variant="outlined" onClick={() => setQuery("")} sx={{ minHeight: 44 }}>
                                Alle anzeigen
                            </Button>
                        </Box>
                    )}
                </Box>
            </Container>
        </>
    );
};

/* Vorher: marginLeft/-Right in vh (vertikale Einheit fuer horizontalen
   Abstand) - das hat Querscrollen erzwungen. */
const CardGrid: React.FC<{ cards: PersonCard[] }> = ({ cards }) => {
    const card = (c: PersonCard) => <ProfileCard name={c.name} rank={c.rank} function={c.function} imageUrl={c.imageUrl} />;
    if (cards.length > STAGGER_MAX) {
        return (
            <Grid container spacing={{ xs: 2, md: 3 }}>
                {cards.map((c) => (
                    <Grid size={{ xs: 6, sm: 4, md: 3 }} key={c.key} sx={{ display: "flex" }}>
                        <Reveal distance={18} duration={0.4} style={{ width: "100%", display: "flex" }}>
                            {card(c)}
                        </Reveal>
                    </Grid>
                ))}
            </Grid>
        );
    }
    return (
        <Stagger>
            <Grid container spacing={{ xs: 2, md: 3 }}>
                {cards.map((c) => (
                    <Grid size={{ xs: 6, sm: 4, md: 3 }} key={c.key} sx={{ display: "flex" }}>
                        <StaggerItem style={{ width: "100%", display: "flex" }}>{card(c)}</StaggerItem>
                    </Grid>
                ))}
            </Grid>
        </Stagger>
    );
};

const GroupHeading: React.FC<{ title: string; count?: number; id?: string }> = ({ title, count, id }) => (
    <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 3 }}>
        <Typography id={id} variant="h4" component="h2" sx={{ color: "primary.dark", whiteSpace: "nowrap" }}>
            {title}
        </Typography>
        <Box sx={{ flex: 1, height: "2px", backgroundColor: "divider" }} />
        {count !== undefined && (
            <Typography variant="body2" color="text.secondary">
                {count}
            </Typography>
        )}
    </Box>
);

export default Mitglieder;
