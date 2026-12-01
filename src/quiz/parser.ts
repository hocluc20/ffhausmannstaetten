import { CatalogIssue, ChoiceAnswer, ParsedFile, Question, QuizImage } from "./types";

/**
 * Liest eine TXT-Fragendatei (Format: src/data/quizzes/README.md) und
 * macht daraus Fragen im einheitlichen Datenmodell.
 *
 * Kurzfassung des Formats:
 *   # Kommentar                    -> wird ignoriert
 *   ## Abschnitt: Station 1        -> Abschnitt für die folgenden Fragen
 *   ID: wt-b-1-01                  -> beginnt eine Frage (eindeutig je Datei)
 *   Feld: Wert                     -> ein Feld der Frage
 *     eingerückte Zeile            -> Fortsetzung des vorigen Felds (neue Zeile)
 *   (Leerzeile)                    -> beendet die Frage
 *
 * Fehlerhafte Fragen werden nicht übernommen und als Issue (Datei, Zeile,
 * Meldung) gemeldet; der Rest der Datei bleibt nutzbar.
 */

const TYPES: Record<string, Question["type"]> = {
    einfachauswahl: "single",
    mehrfachauswahl: "multiple",
    reihenfolge: "order",
    zuordnung: "match",
    lageskizze: "reveal",
    freitext: "open",
};

const FIELDS = new Set(["ID", "Typ", "Status", "Grund", "Frage", "Hinweis", "Bild", "Antwort", "Lösungsbild", "Richtig", "Erklärung", "Quelle"]);
/** Felder, die mehrfach vorkommen dürfen. */
const REPEATABLE = new Set(["Lösungsbild"]);
const LETTER = /^[A-J]$/;
const OPTION_KEY = /^([A-J]|[1-9])(-Bild)?$/;

interface Field {
    values: string[];
    line: number;
}

interface Block {
    line: number;
    section?: string;
    fields: Map<string, Field>;
    last?: Field;
    /** Zeile in dieser Frage nicht verstanden -> Frage nicht übernehmen. */
    broken?: boolean;
}

export const parseImage = (value: string): QuizImage | null => {
    const m = value.trim().match(/^(\/quiz\/\S+\.(?:webp|png|jpe?g|svg|gif))(?:\s+(\d+)\s*x\s*(\d+))?$/i);
    if (!m) return null;
    return m[2] ? { src: m[1], width: Number(m[2]), height: Number(m[3]) } : { src: m[1] };
};

const splitList = (value: string) =>
    value
        .split(/[,;]/)
        .map((x) => x.trim())
        .filter(Boolean);

export const parseQuizText = (raw: string, file: string): ParsedFile => {
    const issues: CatalogIssue[] = [];
    const questions: Question[] = [];
    const ids = new Map<string, number>();
    let deferred = 0;
    let section: string | undefined;
    let block: Block | null = null;

    const issue = (line: number, message: string) => issues.push({ file, line, message });

    const finish = () => {
        if (!block) return;
        const b = block;
        block = null;
        const one = (key: string) => b.fields.get(key)?.values[0]?.trim() ?? "";
        const at = (key: string) => b.fields.get(key)?.line ?? b.line;
        const id = one("ID");
        if (!id) return issue(b.line, "Frage ohne ID.");
        if (!/^[\w.-]+$/.test(id)) return issue(at("ID"), `Ungültige ID „${id}“ (erlaubt: Buchstaben, Ziffern, Punkt, Binde- und Unterstrich).`);
        if (ids.has(id)) return issue(at("ID"), `Doppelte ID „${id}“ (bereits in Zeile ${ids.get(id)}).`);
        ids.set(id, at("ID"));
        if (b.broken) return; // Grund wurde bereits gemeldet

        const status = one("Status");
        if (status) {
            if (status.toLowerCase() === "ungeklärt") {
                deferred += 1;
                return;
            }
            return issue(at("Status"), `Unbekannter Status „${status}“ (erlaubt: ungeklärt).`);
        }

        const typeName = one("Typ");
        const type = TYPES[typeName.toLowerCase()];
        if (!type) return issue(at("Typ"), typeName ? `Unbekannter Typ „${typeName}“ (erlaubt: ${Object.keys(TYPES).map((t) => t[0].toUpperCase() + t.slice(1)).join(", ")}).` : `Frage „${id}“ ohne Typ.`);
        const question = one("Frage");
        if (!question) return issue(b.line, `Frage „${id}“ ohne Fragetext.`);

        let image: QuizImage | undefined;
        if (b.fields.has("Bild")) {
            const parsed = parseImage(one("Bild"));
            if (!parsed) return issue(at("Bild"), `Ungültige Bildangabe bei „${id}“ (erwartet: /quiz/ordner/datei.webp 400x300).`);
            image = parsed;
        }
        const base = {
            id,
            question,
            instruction: one("Hinweis") || undefined,
            image,
            explanation: one("Erklärung") || undefined,
            chapter: b.section,
            ref: one("Quelle") || undefined,
        };

        // Antwortmöglichkeiten: Buchstaben A-J, bei Zuordnung links 1-9.
        const letters: { key: string; text: string; image?: QuizImage; line: number }[] = [];
        const numbers: { key: string; text: string; line: number }[] = [];
        for (const [key, field] of b.fields) {
            const m = key.match(OPTION_KEY);
            if (!m || m[2]) continue;
            const entry = { key, text: field.values[0].trim(), line: field.line };
            if (!entry.text) return issue(field.line, `Leere Antwortmöglichkeit ${key} bei „${id}“.`);
            if (LETTER.test(key)) {
                const imgField = b.fields.get(`${key}-Bild`);
                let img: QuizImage | undefined;
                if (imgField) {
                    const parsed = parseImage(imgField.values[0]);
                    if (!parsed) return issue(imgField.line, `Ungültige Bildangabe ${key}-Bild bei „${id}“.`);
                    img = parsed;
                }
                letters.push({ ...entry, image: img });
            } else numbers.push(entry);
        }
        for (const [key, field] of b.fields) {
            const m = key.match(OPTION_KEY);
            if (m?.[2] && !b.fields.has(m[1])) return issue(field.line, `${key} ohne Antwortmöglichkeit ${m[1]} bei „${id}“.`);
        }
        const expectSeq = (list: { key: string }[], seq: string, what: string) => {
            const keys = list.map((x) => x.key);
            const want = seq.slice(0, keys.length).split("");
            return keys.join("") === want.join("") ? null : `${what} bei „${id}“ müssen lückenlos ${want[0]}, ${want[1] ?? "…"}, … heißen (gefunden: ${keys.join(", ") || "keine"}).`;
        };
        const richtig = one("Richtig");
        const notFor = (keys: string[]) => keys.find((k) => b.fields.has(k));

        switch (type) {
            case "single":
            case "multiple": {
                if (numbers.length) return issue(numbers[0].line, `Nummerierte Antworten sind nur bei „Zuordnung“ erlaubt („${id}“).`);
                if (letters.length < 2) return issue(b.line, `„${id}“ braucht mindestens zwei Antwortmöglichkeiten (A:, B:, …).`);
                const seq = expectSeq(letters, "ABCDEFGHIJ", "Antwortmöglichkeiten");
                if (seq) return issue(letters[0].line, seq);
                if (!richtig) return issue(b.line, `„${id}“: Feld „Richtig:“ fehlt.`);
                const correct = splitList(richtig);
                const unknown = correct.find((c) => !letters.some((l) => l.key === c));
                if (unknown) return issue(at("Richtig"), `„${id}“: „Richtig: ${richtig}“ nennt ${unknown}, das es nicht gibt.`);
                if (new Set(correct).size !== correct.length) return issue(at("Richtig"), `„${id}“: Eine Antwort ist doppelt als richtig angegeben.`);
                if (type === "single" && correct.length !== 1) return issue(at("Richtig"), `„${id}“ ist eine Einfachauswahl und braucht genau eine richtige Antwort (gefunden: ${correct.length}).`);
                const extra = notFor(["Antwort", "Lösungsbild"]);
                if (extra) return issue(at(extra), `„${extra}:“ passt nicht zum Typ „${typeName}“ („${id}“).`);
                const answers: ChoiceAnswer[] = letters.map((l) => ({ id: l.key, text: l.text, ...(l.image ? { image: l.image } : {}) }));
                questions.push({ ...base, type, answers, correct });
                return;
            }
            case "order": {
                if (letters.length < 2) return issue(b.line, `„${id}“ braucht mindestens zwei Begriffe (A:, B:, …).`);
                const seq = expectSeq(letters, "ABCDEFGHIJ", "Begriffe");
                if (seq) return issue(letters[0].line, seq);
                const order = splitList(richtig);
                const all = letters.map((l) => l.key);
                if (order.length !== all.length || [...order].sort().join() !== [...all].sort().join())
                    return issue(at("Richtig"), `„${id}“: „Richtig:“ muss jeden Begriff genau einmal in der richtigen Reihenfolge nennen (${all.join(", ")}).`);
                questions.push({ ...base, type, items: letters.map((l) => ({ id: l.key, text: l.text })), correctOrder: order });
                return;
            }
            case "match": {
                if (numbers.length < 2 || letters.length < numbers.length) return issue(b.line, `„${id}“: Zuordnung braucht links 1:, 2:, … und rechts mindestens gleich viele A:, B:, ….`);
                const seqL = expectSeq(numbers, "123456789", "Linke Begriffe");
                const seqR = expectSeq(letters, "ABCDEFGHIJ", "Rechte Begriffe");
                if (seqL || seqR) return issue(b.line, (seqL ?? seqR)!);
                const pairs: Record<string, string> = {};
                for (const part of splitList(richtig)) {
                    const m = part.match(/^([1-9])\s*-\s*([A-J])$/);
                    if (!m || !numbers.some((n) => n.key === m[1]) || !letters.some((l) => l.key === m[2]))
                        return issue(at("Richtig"), `„${id}“: Ungültiges Paar „${part}“ (erwartet z. B. 1-A).`);
                    if (pairs[m[1]]) return issue(at("Richtig"), `„${id}“: ${m[1]} ist mehrfach zugeordnet.`);
                    pairs[m[1]] = m[2];
                }
                if (Object.keys(pairs).length !== numbers.length) return issue(at("Richtig"), `„${id}“: Jeder linke Begriff braucht genau eine Zuordnung.`);
                if (new Set(Object.values(pairs)).size !== numbers.length) return issue(at("Richtig"), `„${id}“: Ein rechter Begriff ist mehrfach vergeben.`);
                questions.push({ ...base, type, left: numbers.map((n) => ({ id: n.key, text: n.text })), right: letters.map((l) => ({ id: l.key, text: l.text })), correctPairs: pairs });
                return;
            }
            case "reveal":
            case "open": {
                const opt = letters[0] ?? numbers[0];
                if (opt) return issue(opt.line, `„${typeName}“ hat keine Antwortmöglichkeiten („${id}“).`);
                if (richtig) return issue(at("Richtig"), `„Richtig:“ passt nicht zum Typ „${typeName}“ („${id}“).`);
                const images: QuizImage[] = [];
                for (const value of b.fields.get("Lösungsbild")?.values ?? []) {
                    const parsed = parseImage(value);
                    if (!parsed) return issue(at("Lösungsbild"), `Ungültige Bildangabe bei „${id}“ (Lösungsbild).`);
                    images.push(parsed);
                }
                if (type === "reveal") {
                    if (images.length !== 1) return issue(b.line, `„${id}“: Lageskizze braucht genau ein „Lösungsbild:“.`);
                    if (b.fields.has("Antwort")) return issue(at("Antwort"), `„Antwort:“ passt nicht zum Typ „Lageskizze“ – Typ „Freitext“ verwenden („${id}“).`);
                    questions.push({ ...base, type, solutionImage: images[0] });
                    return;
                }
                const answer = b.fields.get("Antwort")?.values[0]?.trim();
                if (!answer && !images.length) return issue(b.line, `„${id}“: Freitext braucht „Antwort:“ oder „Lösungsbild:“.`);
                questions.push({ ...base, type, ...(answer ? { answer } : {}), ...(images.length ? { answerImages: images } : {}) });
                return;
            }
        }
    };

    const lines = raw.replace(/^\uFEFF/, "").split(/\r?\n/);
    lines.forEach((text, i) => {
        const line = i + 1;
        if (/^##\s*Abschnitt\s*:/i.test(text)) {
            finish();
            section = text.replace(/^##\s*Abschnitt\s*:/i, "").trim() || undefined;
            return;
        }
        if (text.startsWith("#")) return;
        if (!text.trim()) {
            finish();
            return;
        }
        if (/^\s/.test(text)) {
            if (!block?.last) {
                if (block) block.broken = true;
                return issue(line, "Eingerückte Zeile ohne vorangehendes Feld.");
            }
            const values = block.last.values;
            values[values.length - 1] += "\n" + text.trim();
            return;
        }
        const m = text.match(/^([^:\s][^:]*?)\s*:\s?(.*)$/);
        if (!m) {
            if (block) block.broken = true;
            return issue(line, `Zeile nicht verstanden: „${text.slice(0, 60)}“ (erwartet „Feld: Wert“ oder eingerückte Fortsetzung).`);
        }
        const key = m[1].trim();
        const value = m[2];
        if (!FIELDS.has(key) && !OPTION_KEY.test(key)) {
            if (block) block.broken = true;
            return issue(line, `Unbekanntes Feld „${key}:“ – die Frage wird nicht übernommen.`);
        }
        if (key === "ID") {
            finish();
            block = { line, section, fields: new Map() };
        }
        if (!block) return issue(line, `„${key}:“ außerhalb einer Frage – jede Frage beginnt mit „ID:“.`);
        const existing = block.fields.get(key);
        if (existing && !REPEATABLE.has(key)) {
            block.broken = true;
            return issue(line, `Feld „${key}:“ ist in dieser Frage doppelt.`);
        }
        const field = existing ?? { values: [], line };
        field.values.push(value);
        block.fields.set(key, field);
        block.last = field;
    });
    finish();
    return { file, questions, issues, deferred };
};
