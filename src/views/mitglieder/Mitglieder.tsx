import React, { useMemo } from 'react';
import { Box, Container, Grid, Typography } from '@mui/material';
import ProfileCard from '../../components/mitglieder/ProfileCard';
import ParallaxSection from "../../components/header/ParallaxSection";
import SectionHeading from "../../components/layout/SectionHeading";
import { Stagger, StaggerItem } from "../../components/motion/Reveal";
import CountUp from "../../components/motion/CountUp";
import { useAPI } from "../../common/context/DataContext";
import { groupMembers, resolveMembers } from "../../data/members";
import NotFound from "../notfound/NotFound";

/**
 * Bis echte Portraits hinterlegt sind, wird bewusst eine neutrale Silhouette
 * gezeigt - vorher stand bei allen 17 Personen dasselbe Foto.
 */
const PLACEHOLDER_PORTRAIT = '/images/feuerwehrMannPlatzhalterKompremiertAuf300px.png';

const Mitglieder: React.FC = () => {
    const { members, settings, isLoading } = useAPI();

    // Aus dem Adminbereich, sonst die mitgelieferte Liste.
    const groups = useMemo(() => groupMembers(resolveMembers(members)), [members]);
    const total = useMemo(
        () => groups.reduce((sum, [, entries]) => sum + entries.length, 0),
        [groups]
    );

    // Im Adminbereich abgeschaltet: die Seite verhält sich, als gäbe es sie
    // nicht. Erst nach dem Laden entscheiden, sonst blitzt die 404-Seite auf.
    if (!isLoading && !settings.membersVisible) return <NotFound />;

    return (
        <>
            <ParallaxSection
                image="sam_3937.jpg"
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
                    title="Kommando und Beauftragte"
                    subtitle={`Der gesetzliche und erweiterte Ausschuss der FF Hausmannstätten umfasst insgesamt ${total} Personen.`}
                />

                {groups.map(([group, groupMembersList]) => (
                    // Fragment ohne key hatte hier bei jedem Render eine
                    // React-Warnung erzeugt.
                    <Box component="section" key={group} sx={{ mb: { xs: 5, md: 8 } }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 3 }}>
                            <Typography
                                variant="h4"
                                component="h2"
                                sx={{ color: "primary.dark", whiteSpace: "nowrap" }}
                            >
                                {group}
                            </Typography>
                            <Box sx={{ flex: 1, height: "2px", backgroundColor: "divider" }} />
                            <Typography variant="body2" color="text.secondary">
                                {groupMembersList.length}
                            </Typography>
                        </Box>

                        <Stagger>
                            {/* Vorher: marginLeft/-Right in vh (vertikale Einheit fuer
                                horizontalen Abstand) - das hat Querscrollen erzwungen. */}
                            <Grid container spacing={{ xs: 2, md: 3 }}>
                                {groupMembersList.map((member) => (
                                    <Grid size={{ xs: 6, sm: 4, md: 3 }} key={member.id} sx={{ display: "flex" }}>
                                        <StaggerItem style={{ width: "100%", display: "flex" }}>
                                            <ProfileCard
                                                name={member.name}
                                                rank={member.rank}
                                                function={member.function}
                                                imageUrl={member.portraitUrl || PLACEHOLDER_PORTRAIT}
                                            />
                                        </StaggerItem>
                                    </Grid>
                                ))}
                            </Grid>
                        </Stagger>
                    </Box>
                ))}
            </Container>
        </>
    );
};

export default Mitglieder;
