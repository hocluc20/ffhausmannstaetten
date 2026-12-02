import { Competition } from "../../quiz/types";

/**
 * Zentrale Bewerbsübersicht des Quiz.
 *
 * Jede Stufe verweist auf genau eine TXT-Datei in diesem Ordner. Neue
 * Fragen: nur die TXT-Datei ergänzen. Neuer Bewerb: TXT-Datei anlegen und
 * hier einen Eintrag hinzufügen - sonst ist nichts zu ändern (siehe
 * README.md). Enthält eine Datei (noch) keine Fragen, zeigt das Quiz die
 * Stufe als „in Vorbereitung“ mit `emptyNote` an.
 *
 * Prüfungsvorgaben (`exam`) stammen aus den jeweiligen Richtlinien; wo es
 * keine gibt, ist die Anzahl frei wählbar.
 */
const FREE = "Für die Simulation ist die Anzahl frei wählbar.";

export const BEWERBE: Competition[] = [
    {
        id: "gab1",
        name: "GAB1",
        short: "GAB1",
        description: "Ein gemeinsamer Fragenkatalog ohne Leistungsstufen.",
        subCompetitions: [
            {
                id: "gesamt", name: "Gesamter Fragenkatalog", level: "gesamt", file: "GAB1.txt",
                exam: { questionCount: 20, note: "Der Fragenkatalog enthält keine Prüfungsvorgabe; Anzahl frei wählbar." },
            },
        ],
    },
    {
        id: "bdlp",
        name: "Branddienstleistungsprüfung",
        short: "BDLP",
        description: "Fragenkataloge der Stufen I bis III – je Frage genau eine richtige Antwort.",
        subCompetitions: [
            { id: "bronze", name: "Bronze", level: "bronze", file: "BDLP_Bronze.txt", description: "Fragenkatalog Stufe I", exam: { questionCount: 10, note: "In der Prüfung beantwortet jeder Teilnehmer mündlich eine Frage. Die Simulation fragt mehrere Fragen zum Üben ab." } },
            { id: "silber", name: "Silber", level: "silber", file: "BDLP_Silber.txt", description: "Fragenkatalog Stufe II", exam: { questionCount: 10, note: "In der Prüfung beantwortet jeder Teilnehmer mündlich eine Frage. Die Simulation fragt mehrere Fragen zum Üben ab." } },
            { id: "gold", name: "Gold", level: "gold", file: "BDLP_Gold.txt", description: "Fragenkatalog Stufe III", exam: { questionCount: 10, note: "In der Prüfung beantwortet jeder Teilnehmer mündlich eine Frage. Die Simulation fragt mehrere Fragen zum Üben ab." } },
        ],
    },
    {
        id: "fula",
        name: "Funkleistungsabzeichen",
        short: "FULA",
        description: "Fragen zum Funkleistungsabzeichen in Bronze, Silber und Gold.",
        subCompetitions: [
            { id: "bronze", name: "Bronze", level: "bronze", file: "FULA_Bronze.txt", exam: { questionCount: 10, note: FREE } },
            { id: "silber", name: "Silber", level: "silber", file: "FULA_Silber.txt", exam: { questionCount: 10, note: FREE } },
            { id: "gold", name: "Gold", level: "gold", file: "FULA_Gold.txt", description: "Allgemeiner Fragenkatalog", exam: { questionCount: 10, note: FREE } },
        ],
    },
    {
        id: "aslp",
        name: "Atemschutzleistungsprüfung",
        short: "ASLP",
        description: "Theoretische Prüfung – aus drei Antworten ist die richtige auszuwählen.",
        subCompetitions: [
            {
                id: "bronze", name: "Bronze", level: "bronze", file: "ASLP_Bronze.txt", description: "Fragen 1 – 30",
                exam: { questionCount: 10, passCount: 6, minutes: 10, note: "Stufe I laut Richtlinie: 10 Fragen, mindestens 6 richtig, Sollzeit 10 Minuten." },
            },
            {
                id: "silber", name: "Silber", level: "silber", file: "ASLP_Silber.txt", description: "Fragen 1 – 60 (inklusive der Ergänzungen für Stufe II)",
                exam: { questionCount: 15, passCount: 9, minutes: 10, note: "Stufe II laut Richtlinie: 15 Fragen, mindestens 9 richtig, Sollzeit 10 Minuten." },
            },
            {
                id: "gold", name: "Gold", level: "gold", file: "ASLP_Gold.txt", description: "Gesamter Fragenkatalog 1 – 100",
                exam: { questionCount: 20, passCount: 12, minutes: 10, note: "Stufe III laut Richtlinie: 20 Fragen, mindestens 12 richtig, Sollzeit 10 Minuten." },
            },
        ],
    },
    {
        id: "sanlp",
        name: "Sanitätsleistungsprüfung",
        short: "SANLP",
        description: "Theoretische Prüfung (Station 1) – eine oder mehrere Antworten können richtig sein.",
        subCompetitions: [
            {
                id: "bronze", name: "Bronze", level: "bronze", file: "SANLP_Bronze.txt",
                description: "Prüfungsfragen Bronze/Silber/Gold",
                exam: { questionCount: 20, passCount: 15, minutes: 10, note: "Stufe I laut Richtlinie: 20 Fragen, mindestens 15 richtig, Sollzeit 10 Minuten." },
            },
            {
                id: "silber", name: "Silber", level: "silber", file: "SANLP_Silber.txt",
                description: "Inklusive der zusätzlichen Fragen Silber/Gold",
                exam: { questionCount: 30, passCount: 25, minutes: 15, note: "Stufe II laut Richtlinie: 30 Fragen, mindestens 25 richtig, Sollzeit 15 Minuten." },
            },
            {
                id: "gold", name: "Gold", level: "gold", file: "SANLP_Gold.txt",
                description: "Gesamter Fragenkatalog inklusive der Fragen nur für Gold",
                exam: { questionCount: 40, passCount: 35, minutes: 20, note: "Stufe III laut Richtlinie: 40 Fragen, mindestens 35 richtig, Sollzeit 20 Minuten." },
            },
        ],
    },
    {
        id: "thlp",
        name: "Technische Hilfeleistungsprüfung",
        short: "THLP",
        description: "Fragenkatalog für die Stufen Silber und Gold – je Frage genau eine richtige Antwort.",
        subCompetitions: [
            {
                id: "bronze", name: "Bronze", level: "bronze", file: "THLP_Bronze.txt",
                emptyNote: "Bei Stufe I (Bronze) werden laut Richtlinie keine Fragen aus dem Fragenkatalog gestellt – geprüft wird zweimal Gerätekunde.",
            },
            {
                id: "silber", name: "Silber", level: "silber", file: "THLP_Silber.txt",
                description: "Fragenkatalog 1 – 60",
                exam: { questionCount: 10, note: "In der Prüfung beantwortet jeder Teilnehmer eine Frage aus dem Fragenkatalog 1 – 60. Die Simulation fragt mehrere Fragen zum Üben ab." },
            },
            {
                id: "gold", name: "Gold", level: "gold", file: "THLP_Gold.txt",
                description: "Gesamter Fragenkatalog 1 – 90",
                exam: { questionCount: 10, note: "In der Prüfung beantwortet jeder Teilnehmer eine Frage aus dem Fragenkatalog. Die Simulation fragt mehrere Fragen zum Üben ab." },
            },
        ],
    },
    {
        id: "fla",
        name: "Feuerwehrleistungsabzeichen Gold",
        short: "FLA Gold",
        description: "Station 5 „Fragen aus dem Feuerwehrwesen“: bundeseinheitliche und länderspezifische Fragen (Steiermark).",
        subCompetitions: [
            {
                id: "gold", name: "Gold", level: "gold", file: "FLA_Gold.txt",
                exam: { questionCount: 15, minutes: 10, note: "Laut Bestimmungen: ein Fragenpaket mit 15 Fragen, beantwortet innerhalb von 10 Minuten (max. 30 Punkte)." },
            },
        ],
    },
    {
        id: "wwlb",
        name: "Wasserwehrleistungsbewerb Gold",
        short: "WWLB Gold",
        description: "Fragen aus dem Feuerwehrwesen: Organisation, Taktik und Technik.",
        subCompetitions: [
            {
                id: "gold", name: "Gold", level: "gold", file: "WWLB_Gold.txt",
                exam: { questionCount: 15, minutes: 15, note: "Laut Richtlinie: je Fachgebiet 5 Fragen in jeweils 5 Minuten. Die Simulation zieht die Fragen gemischt aus allen Fachgebieten." },
            },
        ],
    },
    {
        id: "wissenstestspiel",
        name: "Wissenstestspiel",
        short: "Wissenstestspiel",
        description: "Fragen der Feuerwehrjugend zum Wissenstestspiel in Bronze und Silber.",
        subCompetitions: [
            { id: "bronze", name: "Bronze", level: "bronze", file: "Wissenstestspiel_Bronze.txt", exam: { questionCount: 10, note: FREE } },
            { id: "silber", name: "Silber", level: "silber", file: "Wissenstestspiel_Silber.txt", exam: { questionCount: 10, note: FREE } },
        ],
    },
    {
        id: "wissenstest",
        name: "Wissenstest",
        short: "Wissenstest",
        description: "Fragen der Feuerwehrjugend zum Wissenstest in Bronze, Silber und Gold.",
        subCompetitions: [
            { id: "bronze", name: "Bronze", level: "bronze", file: "Wissenstest_Bronze.txt", exam: { questionCount: 10, note: FREE } },
            { id: "silber", name: "Silber", level: "silber", file: "Wissenstest_Silber.txt", exam: { questionCount: 10, note: FREE } },
            { id: "gold", name: "Gold", level: "gold", file: "Wissenstest_Gold.txt", exam: { questionCount: 10, note: FREE } },
        ],
    },
    {
        id: "fjla",
        name: "Feuerwehrjugend-Leistungsabzeichen Gold",
        short: "FJLA Gold",
        description: "Erste-Hilfe-Fragen, Planspiel „Die Gruppe im Einsatz“ und theoretische Prüfung der Feuerwehrjugend.",
        subCompetitions: [
            {
                id: "gold", name: "Gold", level: "gold", file: "FJLA_Gold.txt",
                exam: { questionCount: 10, note: "Theoretische Prüfung laut Durchführungsbestimmung: 10 Fragen, mindestens 6 richtig, Sollzeit 3 Minuten. Die Simulation zieht die Fragen aus allen Teilen (Erste Hilfe, Planspiel, Theorie)." },
            },
        ],
    },
];

/** Anzeige-Reihenfolge: alphabetisch nach Name (Quiz-Übersicht, Seite ohne JavaScript). */
export const byName = (a: Competition, b: Competition) => a.name.localeCompare(b.name, "de", { sensitivity: "base", numeric: true });
