import React from 'react';
import { Box, Card, CardContent, Container, Divider, Link, Typography } from '@mui/material';
import { Link as RouterLink } from "react-router";
import ParallaxSection from "../../components/header/ParallaxSection";
import Reveal from "../../components/motion/Reveal";

/**
 * Rechtliche Angaben.
 *
 * Die Erreichbarkeit (Telefonnummern, Anfahrt, Notruf) steht auf der
 * eigenen Kontaktseite; hier bleibt nur, was das Mediengesetz und die
 * Datenschutzerklärung verlangen.
 *
 * TODO(Feuerwehr): Die Mannschaftsseite nennt HBI Thomas Molidor als
 * Kommandanten, hier steht HBI Daniel Rothdeutsch. Eine der beiden Angaben
 * ist veraltet - bitte prüfen und beide Stellen angleichen.
 */
const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <Box component="section" sx={{ mb: 4 }}>
        <Typography variant="h5" component="h2" gutterBottom color="primary.dark">
            {title}
        </Typography>
        {children}
    </Box>
);

const Impressum: React.FC = () => {
    return (
        <>
            <ParallaxSection
                image="FFHausSeitlich.jpg"
                headerText="Impressum"
                headerSize="h1"
                heightInRem={22}
                polygon="polygon(0 0, 100% 0, 100% 90%, 0 100%)"
            />

            <Container maxWidth="md" sx={{ py: { xs: 5, md: 8 } }}>
                <Reveal>
                    <Card sx={{ border: "1px solid", borderColor: "divider" }}>
                        <CardContent sx={{ p: { xs: 2.5, md: 4 } }}>
                            <Section title="Nach § 25 Mediengesetz">
                                <Typography variant="body1" sx={{ mb: 2 }}>
                                    <strong>Medieninhaber und Herausgeber:</strong>
                                    <br />
                                    Freiwillige Feuerwehr Hausmannstätten
                                    <br />
                                    Dorfstraße 15
                                    <br />
                                    8071 Hausmannstätten, Österreich
                                </Typography>
                                <Typography variant="body1" sx={{ mb: 2 }}>
                                    <strong>Vertreten durch:</strong>
                                    <br />
                                    HBI Thomas Molidor, Feuerwehrkommandant
                                </Typography>
                                <Typography variant="body1" sx={{ mb: 2 }}>
                                    <strong>Blattlinie:</strong> Information der Bevölkerung über die
                                    Tätigkeit, die Einsätze und das Vereinsleben der Freiwilligen
                                    Feuerwehr Hausmannstätten.
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                    Telefonische Erreichbarkeit und Anfahrt finden Sie auf der{" "}
                                    <Link component={RouterLink} to="/kontakt">
                                        Kontaktseite
                                    </Link>
                                    .
                                </Typography>
                            </Section>

                            <Divider sx={{ my: 3 }} />

                            <Section title="Urheberrecht">
                                <Typography variant="body1" sx={{ mb: 2 }}>
                                    Alle Beiträge und Bildwerke auf dieser Website wurden selbst
                                    erstellt. Die Rechte daran liegen bei der Freiwilligen Feuerwehr
                                    Hausmannstätten. Eine Weiterverwendung ist nur mit vorheriger
                                    Zustimmung zulässig.
                                </Typography>
                            </Section>

                            <Divider sx={{ my: 3 }} />

                            <Section title="Datenschutzerklärung">
                                <Typography variant="body1" sx={{ mb: 2 }}>
                                    <strong>Verantwortlicher</strong> im Sinne der DSGVO ist die
                                    Freiwillige Feuerwehr Hausmannstätten, Dorfstraße 15, 8071
                                    Hausmannstätten.
                                </Typography>

                                <Typography variant="body1" sx={{ mb: 2 }}>
                                    <strong>Lokale Speicherung im Browser:</strong> Diese Website
                                    setzt keine Cookies. Im lokalen Speicher (localStorage) Ihres
                                    Browsers werden ausschließlich Anzeigeeinstellungen abgelegt -
                                    etwa, ob Sie den Datenschutzhinweis oder eine Ankündigung bereits
                                    geschlossen haben. Diese Angaben verlassen Ihr Gerät nicht und
                                    können jederzeit über die Einstellungen Ihres Browsers gelöscht
                                    werden.
                                </Typography>

                                <Typography variant="body1" sx={{ mb: 2 }}>
                                    <strong>Eingebettete Karte:</strong> Auf der Kontaktseite kann
                                    eine Karte mit Kartendaten von OpenStreetMap angezeigt werden,
                                    die vom Dienst OpenFreeMap (tiles.openfreemap.org) geladen werden.
                                    Sie wird erst geladen, nachdem Sie dem Hinweis zugestimmt haben.
                                    Dabei wird Ihre IP-Adresse an OpenFreeMap übertragen. Ohne
                                    Zustimmung wird stattdessen nur die Adresse als Text angezeigt.
                                </Typography>

                                <Typography variant="body1" sx={{ mb: 2 }}>
                                    <strong>Hosting:</strong> Die Website läuft auf einem Server der
                                    netcup GmbH (Karlsruhe, Deutschland) in einem Rechenzentrum in
                                    der Europäischen Union. Mit netcup besteht ein
                                    Auftragsverarbeitungsvertrag nach Art. 28 DSGVO. Beim Aufruf
                                    verarbeitet der Server Ihre IP-Adresse, um die Seite
                                    auszuliefern und vor Überlastung und Angriffen zu schützen
                                    (berechtigtes Interesse, Art. 6 Abs. 1 lit. f DSGVO). Sie wird
                                    nur kurzzeitig im Arbeitsspeicher gehalten (höchstens 15
                                    Minuten) und nicht in Protokolldateien gespeichert.
                                </Typography>

                                <Typography variant="body1" sx={{ mb: 2 }}>
                                    <strong>Sicherheitsprotokoll:</strong> Bei sicherheitsrelevanten
                                    Ereignissen – etwa fehlgeschlagenen Anmeldungen in der Redaktion
                                    oder auffällig vielen Anfragen – speichert der Server Zeitpunkt,
                                    Art des Ereignisses und eine gekürzte IP-Adresse (der letzte Teil
                                    wird entfernt, ein Rückschluss auf einzelne Personen ist damit
                                    nicht möglich) für höchstens 90 Tage, um Angriffe zu erkennen und
                                    abzuwehren (berechtigtes Interesse, Art. 6 Abs. 1 lit. f DSGVO).
                                </Typography>

                                <Typography variant="body1" sx={{ mb: 2 }}>
                                    <strong>Keine Weitergabe:</strong> Es werden keine
                                    personenbezogenen Daten erhoben, gespeichert oder an Dritte
                                    weitergegeben. Es findet keine Analyse des Nutzungsverhaltens
                                    statt.
                                </Typography>

                                <Typography variant="body1" sx={{ mb: 2 }}>
                                    <strong>Ihre Rechte:</strong> Sie haben das Recht auf Auskunft,
                                    Berichtigung, Löschung, Einschränkung der Verarbeitung,
                                    Datenübertragbarkeit und Widerspruch. Wenden Sie sich dafür an
                                    die oben genannte Adresse. Außerdem steht Ihnen ein
                                    Beschwerderecht bei der österreichischen Datenschutzbehörde zu.
                                </Typography>

                                <Typography variant="body2" color="text.secondary">
                                    Diese Datenschutzerklärung kann angepasst werden, wenn sich die
                                    Website oder die rechtlichen Vorgaben ändern.
                                </Typography>
                            </Section>
                        </CardContent>
                    </Card>
                </Reveal>
            </Container>
        </>
    );
};

export default Impressum;
