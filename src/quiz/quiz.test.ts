import fs from "node:fs";
import path from "node:path";
import { buildRun, evaluate, isComplete, needsSelfCheck, rating, shuffle, summarize } from "./engine";
import { COMPETITIONS } from "./catalog";
import { parseQuizText } from "./parser";
import { ParsedFile, Question } from "./types";

const ROOT = path.resolve(__dirname, "../..");
const DIR = path.join(ROOT, "src/data/quizzes");
const parse = (file: string): ParsedFile => parseQuizText(fs.readFileSync(path.join(DIR, file), "utf8"), file);
const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".txt"));
const parsed = Object.fromEntries(files.map((f) => [f, parse(f)])) as Record<string, ParsedFile>;
const count = (file: string) => parsed[file].questions.length;

describe("TXT-Fragenkataloge", () => {
    it.each(files)("%s lässt sich fehlerfrei einlesen", (file) => {
        expect(parsed[file].issues).toEqual([]);
    });

    it("jede Stufe in bewerbe.ts verweist auf eine vorhandene Datei, jede Datei wird verwendet", () => {
        const used = COMPETITIONS.flatMap((c) => c.subCompetitions.map((s) => s.file));
        for (const file of used) expect(files, file).toContain(file);
        for (const file of files) expect(used, file).toContain(file);
        expect(new Set(used).size).toBe(used.length);
    });

    it("bisherige Bewerbe sind vollständig übertragen", () => {
        expect([count("SANLP_Bronze.txt"), count("SANLP_Silber.txt"), count("SANLP_Gold.txt")]).toEqual([40, 50, 60]);
        expect([count("THLP_Bronze.txt"), count("THLP_Silber.txt"), count("THLP_Gold.txt")]).toEqual([0, 60, 90]);
        expect(count("GAB1.txt")).toBe(197);
        for (const q of parsed["SANLP_Gold.txt"].questions) expect(q.type === "multiple" && q.answers.length).toBe(4);
        for (const q of parsed["THLP_Gold.txt"].questions) expect(q.type === "single" && q.answers.length === 3 && q.correct.length).toBe(1);
    });

    it("neue Bewerbe: Anzahl laut Unterlagen (Nummern lückenlos übernommen)", () => {
        expect([count("BDLP_Bronze.txt"), count("BDLP_Silber.txt"), count("BDLP_Gold.txt")]).toEqual([20, 30, 40]);
        expect([count("ASLP_Bronze.txt"), count("ASLP_Silber.txt"), count("ASLP_Gold.txt")]).toEqual([30, 60, 100]);
        // WWLB: 3 x 50 Fragen, davon 4 praktische Aufgaben zurückgestellt
        expect(count("WWLB_Gold.txt") + parsed["WWLB_Gold.txt"].deferred).toBe(150);
        // FULA (Richtlinien 2024/2026): Bronze 60 Fragen, Silber 40 (davon 20 Kartenzeichen),
        // Gold 37 allgemeine + 35 planbezogene (zurückgestellt, Antwort nur mit Prüfungsplan)
        expect(count("FULA_Bronze.txt") + parsed["FULA_Bronze.txt"].deferred).toBe(60);
        expect(count("FULA_Silber.txt")).toBe(40);
        expect([count("FULA_Gold.txt"), parsed["FULA_Gold.txt"].deferred]).toEqual([37, 35]);
        const silber = parsed["FULA_Silber.txt"].questions as Extract<Question, { type: "open" }>[];
        expect(silber.filter((q) => q.answerImages?.length).length).toBe(20);
        expect((parsed["FULA_Gold.txt"].questions as Extract<Question, { type: "open" }>[]).filter((q) => q.answerImages?.length).length).toBe(14);
        // FLA Gold (Station 5): 300 Fragen, davon 8 Tafel-Aufgaben (Dienstgrade zeigen) zurückgestellt
        expect([count("FLA_Gold.txt"), parsed["FLA_Gold.txt"].deferred]).toEqual([292, 8]);
        // FJLA Gold: 20 Erste Hilfe + 6 x 7 Planspiel + 45 Theorie; 2 Lückentexte ohne Lösung zurückgestellt
        expect([count("FJLA_Gold.txt"), parsed["FJLA_Gold.txt"].deferred]).toEqual([107, 2]);
        for (const f of ["Wissenstest_Bronze.txt", "Wissenstest_Silber.txt", "Wissenstest_Gold.txt", "Wissenstestspiel_Bronze.txt", "Wissenstestspiel_Silber.txt"]) expect(count(f), f).toBeGreaterThan(40);
    });

    it("BDLP und ASLP: je Frage drei Antworten und genau eine richtige", () => {
        for (const f of ["BDLP_Bronze.txt", "BDLP_Silber.txt", "BDLP_Gold.txt", "ASLP_Gold.txt"]) {
            for (const q of parsed[f].questions) expect(q.type === "single" && q.answers.length === 3 && q.correct.length, `${f} ${q.id}`).toBe(1);
        }
        // Stichproben aus den Originalen (unterstrichene Antwort)
        const aslp = parsed["ASLP_Gold.txt"].questions;
        const find = (id: string) => aslp.find((q) => q.id === id) as Extract<Question, { type: "single" }>;
        expect(find("aslp-01").correct).toEqual(["B"]);
        expect(find("aslp-57").answers.find((a) => a.id === find("aslp-57").correct[0])?.text).toBe("vollendetes 18. Lebensjahr");
        const bdlp = parsed["BDLP_Bronze.txt"].questions.find((q) => q.id === "bdlp-b-02") as Extract<Question, { type: "single" }>;
        expect(bdlp.answers.find((a) => a.id === bdlp.correct[0])?.text).toBe("Die Gruppe");
    });

    it("Stufen-Dateien sind konsistent (gleiche ID = gleiche Frage)", () => {
        for (const group of [["SANLP_Bronze.txt", "SANLP_Silber.txt", "SANLP_Gold.txt"], ["ASLP_Bronze.txt", "ASLP_Silber.txt", "ASLP_Gold.txt"], ["THLP_Silber.txt", "THLP_Gold.txt"]]) {
            const gold = new Map(parsed[group[group.length - 1]].questions.map((q) => [q.id, JSON.stringify(q)]));
            for (const f of group) for (const q of parsed[f].questions) expect(JSON.stringify(q), `${f} ${q.id}`).toBe(gold.get(q.id));
        }
    });

    it("FULA enthält nur Fragen (keine Aufgaben anderer Disziplinen)", () => {
        for (const f of ["FULA_Bronze.txt", "FULA_Silber.txt", "FULA_Gold.txt"]) {
            for (const q of parsed[f].questions) {
                expect(q.type).toBe("open");
                expect(q.question.length).toBeGreaterThan(5);
            }
        }
    });

    it("jede Frage hat eine gültige Lösung; alle Bilder liegen im Projekt", () => {
        let images = 0;
        for (const [file, { questions }] of Object.entries(parsed)) {
            for (const q of questions) {
                const srcs = [q.image?.src, ...("answers" in q ? q.answers.map((a) => a.image?.src) : []), q.type === "reveal" ? q.solutionImage.src : undefined, ...(q.type === "open" ? (q.answerImages ?? []).map((i) => i.src) : [])].filter(Boolean) as string[];
                for (const src of srcs) {
                    images += 1;
                    expect(fs.existsSync(path.join(ROOT, "public", src)), `${file} ${q.id} ${src}`).toBe(true);
                }
                if (q.type === "open") expect(!!q.answer || !!q.answerImages?.length, `${file} ${q.id}`).toBe(true);
            }
        }
        expect(images).toBeGreaterThan(150);
    });

    it("keine Quellenangaben oder Links in den angezeigten Texten", () => {
        for (const [file, { questions }] of Object.entries(parsed)) {
            for (const q of questions) {
                const shown = JSON.stringify({ ...q, ref: undefined });
                expect(shown, `${file} ${q.id}`).not.toMatch(/https?:\/\/|www\.|\.pdf/i);
            }
        }
    });
});

describe("Parser", () => {
    const parseText = (text: string) => parseQuizText(text, "test.txt");

    it("liest alle Fragetypen, Abschnitte und mehrzeilige Felder", () => {
        const { questions, issues, deferred } = parseText(`# Kommentar
## Abschnitt: Teil 1

ID: a
Typ: Einfachauswahl
Frage: Größe?
A: groß
B: klein
Richtig: B

ID: b
Typ: Mehrfachauswahl
Frage: Welche?
A: eins
B: zwei
C: drei
Richtig: A, C

## Abschnitt: Teil 2

ID: c
Typ: Freitext
Frage: Erkläre!
Antwort:
  • Zeile 1
  • Zeile 2
Lösungsbild: /quiz/x/y.webp 10x20

ID: d
Typ: Reihenfolge
Frage: Ordne!
A: x
B: y
Richtig: B, A

ID: e
Typ: Zuordnung
Frage: Ordne zu!
1: links
2: rechts
A: L
B: R
Richtig: 1-A, 2-B

ID: f
Typ: Freitext
Status: ungeklärt
Grund: keine Antwort in der Unterlage
Frage: Offen?
`);
        expect(issues).toEqual([]);
        expect(deferred).toBe(1);
        expect(questions.map((q) => [q.id, q.type, q.chapter])).toEqual([
            ["a", "single", "Teil 1"],
            ["b", "multiple", "Teil 1"],
            ["c", "open", "Teil 2"],
            ["d", "order", "Teil 2"],
            ["e", "match", "Teil 2"],
        ]);
        const open = questions[2] as Extract<Question, { type: "open" }>;
        expect(open.answer).toBe("• Zeile 1\n• Zeile 2");
        expect(open.answerImages).toEqual([{ src: "/quiz/x/y.webp", width: 10, height: 20 }]);
        expect((questions[1] as Extract<Question, { type: "multiple" }>).correct).toEqual(["A", "C"]);
    });

    it("meldet fehlerhafte Einträge mit Zeilennummer und überspringt sie", () => {
        const { questions, issues } = parseText(`ID: a
Typ: Einfachauswahl
Frage: Zwei richtige?
A: x
B: y
Richtig: A, B

ID: a
Typ: Freitext
Frage: Doppelt
Antwort: ja

ID: c
Typ: Einfachauswahl
Frage: Ohne Lösung
A: x
B: y

ID: d
Typ: Mehrfachauswahl
Frage: Falscher Buchstabe
A: x
B: y
Richtig: C

ID: e
Typ: Freitext
Frage: Ohne Antwort

ID: f
Typ: Quiz
Frage: Unbekannter Typ

ID: g
Typ: Freitext
Frage: Gut
Antwort: ok
Farbe: rot
`);
        expect(questions).toHaveLength(0);
        const messages = issues.map((i) => `${i.line}: ${i.message}`);
        expect(messages.some((m) => m.startsWith("6:") && m.includes("genau eine richtige"))).toBe(true);
        expect(messages.some((m) => m.startsWith("8:") && m.includes("Doppelte ID"))).toBe(true);
        expect(messages.some((m) => m.includes("„c“") && m.includes("Richtig"))).toBe(true);
        expect(messages.some((m) => m.includes("nennt C"))).toBe(true);
        expect(messages.some((m) => m.includes("„e“") && m.includes("Antwort"))).toBe(true);
        expect(messages.some((m) => m.includes("Unbekannter Typ"))).toBe(true);
        expect(messages.some((m) => m.startsWith("38:") && m.includes("Unbekanntes Feld"))).toBe(true);
    });
});

describe("Auswertung", () => {
    const gab1 = parsed["GAB1.txt"].questions;
    const multi: Question = { id: "m", type: "multiple", question: "Test?", answers: [{ id: "a", text: "A" }, { id: "b", text: "B" }, { id: "c", text: "C" }], correct: ["a", "c"] };

    it("Mehrfachauswahl ist nur richtig, wenn alle richtigen und keine falsche gewählt sind", () => {
        expect(evaluate(multi, { kind: "choice", selected: ["a", "c"] })).toBe(true);
        expect(evaluate(multi, { kind: "choice", selected: ["c", "a"] })).toBe(true);
        expect(evaluate(multi, { kind: "choice", selected: ["a"] })).toBe(false);
        expect(evaluate(multi, { kind: "choice", selected: ["a", "b", "c"] })).toBe(false);
        expect(evaluate(multi, undefined)).toBe(false);
    });

    it("Reihenfolge und Zuordnung", () => {
        const order: Question = { id: "o", type: "order", question: "Ordne?", items: [{ id: "x", text: "X" }, { id: "y", text: "Y" }], correctOrder: ["y", "x"] };
        expect(evaluate(order, { kind: "order", order: ["y", "x"] })).toBe(true);
        expect(evaluate(order, { kind: "order", order: ["x", "y"] })).toBe(false);
        const match: Question = { id: "z", type: "match", question: "Zuordnen?", left: [{ id: "l1", text: "1" }, { id: "l2", text: "2" }], right: [{ id: "r1", text: "a" }, { id: "r2", text: "b" }], correctPairs: { l1: "r2", l2: "r1" } };
        expect(isComplete(match, { kind: "match", pairs: { l1: "r2" } })).toBe(false);
        expect(evaluate(match, { kind: "match", pairs: { l1: "r2", l2: "r1" } })).toBe(true);
    });

    it("Freitext: Selbstbewertung, in der Prüfung ausstehend bis zur Bewertung", () => {
        const open: Question = { id: "f", type: "open", question: "Erkläre?", answer: "So." };
        expect(isComplete(open, { kind: "open", text: "" })).toBe(false);
        expect(isComplete(open, { kind: "open", text: "meine Antwort" })).toBe(true);
        expect(needsSelfCheck(open, { kind: "open", text: "x" })).toBe(true);
        expect(evaluate(open, { kind: "open", text: "", knewIt: true })).toBe(true);
        expect(evaluate(open, { kind: "open", text: "x", knewIt: false })).toBe(false);

        const run = buildRun({ competitionId: "x", subCompetitionId: "y", mode: "exam", selection: "exam", questions: [open, multi] });
        run.items.forEach((item) => (item.answer = item.question.type === "open" ? { kind: "open", text: "notiert" } : { kind: "choice", selected: ["a", "c"] }));
        const before = summarize(run);
        expect([before.correctAnswers, before.pending, before.wrongAnswers]).toEqual([1, 1, 0]);
        expect(rating(before).label).toBe("Selbstbewertung offen");
        const openItem = run.items.find((i) => i.question.type === "open")!;
        openItem.answer = { kind: "open", text: "notiert", knewIt: true };
        expect([summarize(run).correctAnswers, summarize(run).pending]).toEqual([2, 0]);
    });

    it("Prüfung: zufällige Auswahl ohne Lageskizzen, Antworten gemischt", () => {
        const run = buildRun({ competitionId: "gab1", subCompetitionId: "gesamt", mode: "exam", selection: "exam", questions: gab1, count: 50, random: () => 0.3 });
        expect(run.items).toHaveLength(50);
        expect(run.items.every((i) => i.question.type !== "reveal")).toBe(true);
        expect(new Set(run.items.map((i) => i.question.id)).size).toBe(50);
    });

    it("Bestanden nur bei offizieller Fragenanzahl (SANLP Bronze: 20 Fragen, 15 richtig)", () => {
        const exam = { questionCount: 20, passCount: 15, minutes: 10 };
        const qs = parsed["SANLP_Bronze.txt"].questions.slice(0, 20);
        const run = buildRun({ competitionId: "sanlp", subCompetitionId: "bronze", mode: "exam", selection: "exam", questions: qs, count: 20, exam });
        run.items.forEach((item, i) => {
            const q = item.question as Extract<Question, { type: "multiple" }>;
            item.answer = { kind: "choice", selected: i < 15 ? q.correct : ["x"] };
        });
        expect(summarize(run).passed).toBe(true);
        run.items[0].answer = { kind: "choice", selected: ["x"] };
        const failed = summarize(run);
        expect(failed.passed).toBe(false);
        expect(rating(failed).label).toBe("Nicht bestanden");

        const short = buildRun({ competitionId: "sanlp", subCompetitionId: "bronze", mode: "exam", selection: "exam", questions: qs, count: 10, exam });
        expect(summarize(short).passed).toBeUndefined();
    });

    it("shuffle behält alle Elemente", () => {
        const list = Array.from({ length: 30 }, (_, i) => i);
        expect([...shuffle(list)].sort((a, b) => a - b)).toEqual(list);
    });
});

describe("Datenschutz", () => {
    it("Quiz-Code speichert und überträgt keine Lerndaten", () => {
        const dirs = ["src/quiz", "src/views/quiz", "src/components/quiz", "src/data/quizzes"];
        const codeFiles = dirs.flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts")).map((f) => path.join(ROOT, d, f)));
        expect(codeFiles.length).toBeGreaterThan(10);
        for (const file of codeFiles) {
            const code = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
            expect(code, file).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|navigator\.sendBeacon|\bfetch\(|XMLHttpRequest/);
        }
    });

    it("im Quiz gibt es nur den allgemeinen Quellenhinweis", () => {
        const ui = ["src/views/quiz", "src/components/quiz"].flatMap((d) => fs.readdirSync(path.join(ROOT, d)).map((f) => fs.readFileSync(path.join(ROOT, d, f), "utf8"))).join("\n");
        expect(ui).toContain("Alle Fragen stammen aus Unterlagen des Landesfeuerwehrverbandes Steiermark (LFV Stmk.).");
        expect(ui).not.toMatch(/source\.url|source\.title|Quelle:/);
        const registry = fs.readFileSync(path.join(DIR, "bewerbe.ts"), "utf8");
        expect(registry).not.toMatch(/https?:\/\/|\.pdf|Revision|Stand \d|Anhang/);
    });
});
