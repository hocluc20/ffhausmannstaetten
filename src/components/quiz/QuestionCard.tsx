import React from "react";
import { Box, Button, ButtonBase, IconButton, MenuItem, TextField, Typography } from "@mui/material";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { brand } from "../../theme";
import { MatchQuestion, OpenQuestion, OrderQuestion, Question, QuizImage, RunItem, UserAnswer } from "../../quiz/types";
import { COLORS, DISPLAY, SHAPE, SMALL_TEXT } from "./QuizUi";

const LETTERS = "ABCDEFGHIJ";

/**
 * Umbruch langer Wörter: deutsche Silbentrennung (lang="de-AT"), nur wenn ein
 * Wort gar nicht passt notfalls im Wort - nie „durchsuche-n“ auf schmalen Handys.
 */
const WRAP = { overflowWrap: "break-word", hyphens: "auto", hyphenateLimitChars: "12 5 5", minWidth: 0 } as const;

/** Zwei gleich breite Knöpfe nebeneinander (Handy), sonst nebeneinander in natürlicher Breite. */
const RATING_ROW = { display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(2, max-content)" }, gap: 1.5 } as const;

export const TYPE_HINT: Record<Question["type"], string> = {
    single: "Eine Antwort ist richtig",
    multiple: "Eine oder mehrere Antworten können richtig sein",
    order: "Bringe die Begriffe in die richtige Reihenfolge",
    match: "Ordne jedem Begriff das Passende zu",
    reveal: "Selbstkontrolle mit der Lösung aus dem Fragenkatalog",
    open: "Freie Antwort – danach mit der Lösung vergleichen",
};

const Img: React.FC<{ image: QuizImage; alt: string; maxHeight?: number }> = ({ image, alt, maxHeight = 320 }) => (
    <Box
        component="img"
        src={image.src}
        width={image.width}
        height={image.height}
        alt={alt}
        loading="lazy"
        sx={{ display: "block", maxWidth: "100%", height: "auto", maxHeight, objectFit: "contain", mx: "auto" }}
    />
);

/** Zustand einer Antwortmöglichkeit nach dem Auflösen. */
type Verdict = "neutral" | "right-picked" | "wrong-picked" | "right-missed";
const verdictStyle = (v: Verdict, selected: boolean) => {
    switch (v) {
        case "right-picked":
            return { borderColor: COLORS.ok, backgroundColor: COLORS.okBg };
        case "wrong-picked":
            return { borderColor: COLORS.bad, backgroundColor: COLORS.badBg };
        case "right-missed":
            return { borderColor: COLORS.ok, borderStyle: "dashed", backgroundColor: "#fff" };
        default:
            return selected ? { borderColor: brand.red, backgroundColor: "#fdf3f3" } : { borderColor: brand.line, backgroundColor: "#fff" };
    }
};
const VERDICT_TEXT: Record<Verdict, string> = { neutral: "", "right-picked": "Richtig gewählt", "wrong-picked": "Falsch gewählt", "right-missed": "Richtige Antwort" };

/* ---------------------------------------------------------- Auswahlfragen */

const ChoiceInput: React.FC<{ item: RunItem; revealed: boolean; onAnswer: (a: UserAnswer) => void }> = ({ item, revealed, onAnswer }) => {
    const q = item.question as Extract<Question, { type: "single" | "multiple" }>;
    const selected = item.answer?.kind === "choice" ? item.answer.selected : [];
    const order = item.answerOrder ?? q.answers.map((a) => a.id);
    const byId = new Map(q.answers.map((a) => [a.id, a]));
    const multi = q.type === "multiple";
    const hasImages = q.answers.some((a) => a.image);

    const toggle = (id: string) => {
        if (revealed) return;
        const next = multi ? (selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]) : [id];
        onAnswer({ kind: "choice", selected: next });
    };

    return (
        <Box
            role={multi ? "group" : "radiogroup"}
            aria-label="Antwortmöglichkeiten"
            sx={{ display: "grid", gap: 1.25, gridTemplateColumns: hasImages ? { xs: "repeat(2, minmax(0, 1fr))", sm: `repeat(${Math.min(order.length, 3)}, minmax(0, 1fr))` } : "1fr" }}
        >
            {order.map((id, index) => {
                const a = byId.get(id)!;
                const isSel = selected.includes(id);
                const isRight = q.correct.includes(id);
                const verdict: Verdict = !revealed ? "neutral" : isSel && isRight ? "right-picked" : isSel ? "wrong-picked" : isRight ? "right-missed" : "neutral";
                return (
                    <ButtonBase
                        key={id}
                        role={multi ? "checkbox" : "radio"}
                        aria-checked={isSel}
                        aria-disabled={revealed}
                        onClick={() => toggle(id)}
                        sx={{
                            display: "flex",
                            flexDirection: hasImages ? "column" : "row",
                            alignItems: hasImages ? "stretch" : "flex-start",
                            justifyContent: "flex-start",
                            gap: 1.5,
                            textAlign: "left",
                            width: "100%",
                            minHeight: 56,
                            p: { xs: 1.5, md: 1.75 },
                            border: "2px solid",
                            borderRadius: "14px 14px 14px 4px",
                            transition: "border-color .15s ease, background-color .15s ease",
                            cursor: revealed ? "default" : "pointer",
                            ...verdictStyle(verdict, isSel),
                            "&.Mui-focusVisible": { outline: `3px solid ${brand.gold}`, outlineOffset: 2 },
                            "@media (hover: hover)": !revealed ? { "&:hover": { borderColor: isSel ? brand.red : "#cfc3bd" } } : {},
                        }}
                    >
                        {a.image && <Img image={a.image} alt={a.text} maxHeight={200} />}
                        <Box sx={{ display: "flex", gap: 1.5, alignItems: "flex-start", width: "100%" }}>
                            <Box
                                aria-hidden="true"
                                sx={{
                                    flexShrink: 0,
                                    width: 28,
                                    height: 28,
                                    mt: "1px",
                                    display: "grid",
                                    placeItems: "center",
                                    borderRadius: multi ? "7px" : "50%",
                                    border: "2px solid",
                                    borderColor: isSel ? brand.red : "#b9aca6",
                                    backgroundColor: isSel ? brand.red : "#fff",
                                    color: isSel ? "#fff" : brand.inkSoft,
                                    fontFamily: DISPLAY,
                                    fontWeight: 700,
                                    fontSize: "0.95rem",
                                }}
                            >
                                {isSel ? <CheckIcon sx={{ fontSize: 18 }} /> : LETTERS[index]}
                            </Box>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography sx={{ lineHeight: 1.5, fontSize: { xs: "1rem", md: "1.05rem" }, ...WRAP }}>{a.text}</Typography>
                                {verdict !== "neutral" && (
                                    <Box sx={{ mt: 0.5, display: "inline-flex", alignItems: "center", gap: 0.5, fontSize: SMALL_TEXT, fontWeight: 700, color: verdict === "wrong-picked" ? COLORS.bad : COLORS.ok }}>
                                        {verdict === "wrong-picked" ? <CloseIcon sx={{ fontSize: 16 }} /> : <CheckIcon sx={{ fontSize: 16 }} />}
                                        {VERDICT_TEXT[verdict]}
                                    </Box>
                                )}
                            </Box>
                        </Box>
                    </ButtonBase>
                );
            })}
        </Box>
    );
};

/* --------------------------------------------------------- Reihenfolge */

const OrderInput: React.FC<{ item: RunItem; revealed: boolean; onAnswer: (a: UserAnswer) => void }> = ({ item, revealed, onAnswer }) => {
    const q = item.question as OrderQuestion;
    const order = item.answer?.kind === "order" ? item.answer.order : q.items.map((i) => i.id);
    const byId = new Map(q.items.map((i) => [i.id, i]));
    const move = (from: number, to: number) => {
        if (revealed || to < 0 || to >= order.length) return;
        const next = [...order];
        [next[from], next[to]] = [next[to], next[from]];
        onAnswer({ kind: "order", order: next });
    };
    return (
        <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1 }} aria-label="Reihenfolge">
            {order.map((id, i) => {
                const ok = revealed && q.correctOrder[i] === id;
                const correctPos = q.correctOrder.indexOf(id) + 1;
                return (
                    <Box
                        component="li"
                        key={id}
                        sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: { xs: 1, sm: 1.25 },
                            p: { xs: 0.5, sm: 1 },
                            pl: { xs: 1, sm: 1.5 },
                            border: "2px solid",
                            borderRadius: "14px 14px 14px 4px",
                            ...(revealed ? (ok ? { borderColor: COLORS.ok, backgroundColor: COLORS.okBg } : { borderColor: COLORS.bad, backgroundColor: COLORS.badBg }) : { borderColor: brand.line, backgroundColor: "#fff" }),
                        }}
                    >
                        <Box sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "1.4rem", width: 24, flexShrink: 0, textAlign: "center", color: brand.red }}>{i + 1}</Box>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography sx={{ lineHeight: 1.45, ...WRAP }}>{byId.get(id)?.text}</Typography>
                            {revealed && !ok && <Box sx={{ fontSize: SMALL_TEXT, fontWeight: 700, color: COLORS.bad }}>Richtig wäre Position {correctPos}</Box>}
                        </Box>
                        {!revealed && (
                            <Box sx={{ display: "flex", flexDirection: { xs: "column", sm: "row" }, gap: { xs: 0, sm: 0.5 }, flexShrink: 0 }}>
                                <IconButton aria-label={`„${byId.get(id)?.text}“ nach oben`} onClick={() => move(i, i - 1)} disabled={i === 0} sx={{ width: 44, height: 44 }}>
                                    <ArrowUpwardIcon />
                                </IconButton>
                                <IconButton aria-label={`„${byId.get(id)?.text}“ nach unten`} onClick={() => move(i, i + 1)} disabled={i === order.length - 1} sx={{ width: 44, height: 44 }}>
                                    <ArrowDownwardIcon />
                                </IconButton>
                            </Box>
                        )}
                    </Box>
                );
            })}
        </Box>
    );
};

/* ------------------------------------------------------------ Zuordnung */

const MatchInput: React.FC<{ item: RunItem; revealed: boolean; onAnswer: (a: UserAnswer) => void }> = ({ item, revealed, onAnswer }) => {
    const q = item.question as MatchQuestion;
    const pairs = item.answer?.kind === "match" ? item.answer.pairs : {};
    const rightText = new Map(q.right.map((r) => [r.id, r.text]));
    return (
        <Box sx={{ display: "grid", gap: 1.25 }}>
            {q.left.map((l) => {
                const chosen = pairs[l.id] ?? "";
                const ok = revealed && chosen === q.correctPairs[l.id];
                return (
                    <Box
                        key={l.id}
                        sx={{
                            display: "grid",
                            gridTemplateColumns: { xs: "1fr", sm: "minmax(0, 1fr) minmax(0, 1.2fr)" },
                            gap: 1,
                            alignItems: "center",
                            p: 1.5,
                            border: "2px solid",
                            borderRadius: "14px 14px 14px 4px",
                            ...(revealed ? (ok ? { borderColor: COLORS.ok, backgroundColor: COLORS.okBg } : { borderColor: COLORS.bad, backgroundColor: COLORS.badBg }) : { borderColor: brand.line, backgroundColor: "#fff" }),
                        }}
                    >
                        <Typography sx={{ fontWeight: 700, ...WRAP }}>{l.text}</Typography>
                        <Box>
                            <TextField
                                select
                                fullWidth
                                size="small"
                                label="Zuordnung"
                                value={chosen}
                                disabled={revealed}
                                onChange={(e) => onAnswer({ kind: "match", pairs: { ...pairs, [l.id]: e.target.value } })}
                                sx={{ backgroundColor: "#fff", "& .MuiInputBase-root": { minHeight: 44 } }}
                            >
                                <MenuItem value="" disabled>
                                    – auswählen –
                                </MenuItem>
                                {q.right.map((r) => (
                                    <MenuItem key={r.id} value={r.id}>
                                        {r.text}
                                    </MenuItem>
                                ))}
                            </TextField>
                            {revealed && !ok && <Box sx={{ mt: 0.5, fontSize: SMALL_TEXT, fontWeight: 700, color: COLORS.ok }}>Richtig: {rightText.get(q.correctPairs[l.id])}</Box>}
                        </Box>
                    </Box>
                );
            })}
        </Box>
    );
};

/* ------------------------------------------------------- Selbstkontrolle */

const RevealInput: React.FC<{ item: RunItem; revealed: boolean; onAnswer: (a: UserAnswer) => void }> = ({ item, revealed, onAnswer }) => {
    const q = item.question as Extract<Question, { type: "reveal" }>;
    const [open, setOpen] = React.useState(revealed);
    if (!open) {
        return (
            <Button variant="outlined" size="large" startIcon={<VisibilityIcon />} onClick={() => setOpen(true)} sx={{ minHeight: 48, width: { xs: "100%", sm: "auto" } }}>
                Lösung anzeigen
            </Button>
        );
    }
    const knew = item.answer?.kind === "reveal" ? item.answer.knewIt : undefined;
    return (
        <Box>
            <Box sx={{ border: `1px solid ${brand.line}`, borderRadius: 2, p: 1, backgroundColor: "#fff" }}>
                <Img image={q.solutionImage} alt="Lösung aus dem Fragenkatalog" maxHeight={520} />
            </Box>
            {!revealed ? (
                <Box sx={{ mt: 2, ...RATING_ROW }}>
                    <Typography sx={{ gridColumn: "1 / -1", fontWeight: 600 }}>Hast du es gewusst?</Typography>
                    <Button variant="contained" color="success" startIcon={<CheckIcon />} onClick={() => onAnswer({ kind: "reveal", knewIt: true })} sx={{ minHeight: 48 }}>
                        Gewusst
                    </Button>
                    <Button variant="outlined" color="error" startIcon={<CloseIcon />} onClick={() => onAnswer({ kind: "reveal", knewIt: false })} sx={{ minHeight: 48 }}>
                        Nicht gewusst
                    </Button>
                </Box>
            ) : (
                <Box sx={{ mt: 1.5, fontWeight: 700, color: knew ? COLORS.ok : COLORS.bad }}>{knew ? "Als gewusst markiert" : "Als nicht gewusst markiert"}</Box>
            )}
        </Box>
    );
};

/* ------------------------------------------------------------ Freitext */

const SelfRating: React.FC<{ onRate: (knewIt: boolean) => void }> = ({ onRate }) => (
    <Box sx={{ mt: 2, ...RATING_ROW }}>
        <Typography sx={{ gridColumn: "1 / -1", fontWeight: 600 }}>Hast du es gewusst?</Typography>
        <Button variant="contained" color="success" startIcon={<CheckIcon />} onClick={() => onRate(true)} sx={{ minHeight: 48 }}>
            Gewusst
        </Button>
        <Button variant="outlined" color="error" startIcon={<CloseIcon />} onClick={() => onRate(false)} sx={{ minHeight: 48 }}>
            Nicht gewusst
        </Button>
    </Box>
);

const OpenInput: React.FC<{ item: RunItem; revealed: boolean; canReveal: boolean; onAnswer: (a: UserAnswer) => void }> = ({ item, revealed, canReveal, onAnswer }) => {
    const q = item.question as OpenQuestion;
    const current = item.answer?.kind === "open" ? item.answer : undefined;
    const text = current?.text ?? "";
    const knew = current?.knewIt;
    const [open, setOpen] = React.useState(false);
    const showSolution = revealed || open;
    return (
        <Box>
            {!revealed ? (
                <TextField
                    multiline
                    fullWidth
                    minRows={3}
                    label="Deine Antwort (optional)"
                    helperText="Nur zum Vergleichen – wird nirgends gespeichert."
                    slotProps={{ formHelperText: { sx: { fontSize: SMALL_TEXT, mx: 0.5 } } }}
                    value={text}
                    disabled={showSolution}
                    onChange={(e) => onAnswer({ kind: "open", text: e.target.value })}
                    sx={{ backgroundColor: "#fff" }}
                />
            ) : (
                text.trim() && (
                    <Box sx={{ mb: 2, p: 2, borderRadius: 2, border: `1px solid ${brand.line}` }}>
                        <Typography sx={{ fontWeight: 700, mb: 0.5, fontSize: "0.9rem" }}>Deine Antwort</Typography>
                        <Typography sx={{ whiteSpace: "pre-line", ...WRAP }}>{text}</Typography>
                    </Box>
                )
            )}
            {canReveal && !showSolution && (
                <Button variant="outlined" size="large" startIcon={<VisibilityIcon />} onClick={() => setOpen(true)} sx={{ mt: 2, minHeight: 48, width: { xs: "100%", sm: "auto" } }}>
                    Lösung anzeigen
                </Button>
            )}
            {showSolution && (
                <Box sx={{ mt: revealed ? 0 : 2, p: { xs: 1.5, sm: 2 }, borderRadius: "14px 14px 14px 4px", border: `2px solid ${COLORS.ok}`, backgroundColor: COLORS.okBg }}>
                    <Typography sx={{ fontWeight: 700, mb: 0.75, color: COLORS.ok }}>Lösung</Typography>
                    {q.answer && <Typography sx={{ whiteSpace: "pre-line", lineHeight: 1.55, ...WRAP }}>{q.answer}</Typography>}
                    {q.answerImages?.map((image) => (
                        <Box key={image.src} sx={{ mt: q.answer ? 1.5 : 0, p: 1, borderRadius: 2, backgroundColor: "#fff" }}>
                            <Img image={image} alt="Lösung aus der Unterlage" maxHeight={480} />
                        </Box>
                    ))}
                </Box>
            )}
            {showSolution && knew === undefined && (canReveal || revealed) && <SelfRating onRate={(knewIt) => onAnswer({ kind: "open", text, knewIt })} />}
            {knew !== undefined && revealed && <Box sx={{ mt: 1.5, fontWeight: 700, color: knew ? COLORS.ok : COLORS.bad }}>{knew ? "Als gewusst markiert" : "Als nicht gewusst markiert"}</Box>}
        </Box>
    );
};

/* ---------------------------------------------------------------- Karte */

interface QuestionCardProps {
    item: RunItem;
    index: number;
    total: number;
    /** Lösung anzeigen (Lernmodus nach dem Prüfen, Auswertung). */
    revealed: boolean;
    /** Freitext: Lösung schon vor dem Bewerten aufdeckbar (Lernmodus). */
    canReveal?: boolean;
    onAnswer: (answer: UserAnswer) => void;
}

const QuestionCard: React.FC<QuestionCardProps> = ({ item, index, total, revealed, canReveal = false, onAnswer }) => {
    const q = item.question;
    const headingId = `frage-${q.id}`;
    return (
        <Box component="article" aria-labelledby={headingId} sx={{ backgroundColor: "#fff", border: `1px solid ${brand.line}`, borderRadius: SHAPE, p: { xs: 2, sm: 3, md: 4 }, boxShadow: "0 18px 40px rgba(26,22,20,.07)" }}>
            <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, mb: 1 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="overline" component="p" sx={{ color: brand.red, letterSpacing: "0.14em", lineHeight: 1.6, fontSize: "0.85rem" }}>
                        Frage {index + 1} von {total}
                    </Typography>
                    <Typography sx={{ fontSize: "0.875rem", color: "text.secondary", fontWeight: 600 }}>{TYPE_HINT[q.type]}</Typography>
                </Box>
            </Box>

            <Typography id={headingId} component="h2" sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "clamp(1.4rem, 6.6vw, 1.6rem)", md: "1.95rem" }, lineHeight: 1.15, mb: q.instruction || q.image ? 1.5 : 2.5, ...WRAP }}>
                {q.question}
            </Typography>
            {q.instruction && <Typography sx={{ mb: 2, color: "text.secondary", fontSize: "0.95rem" }}>{q.instruction}</Typography>}
            {q.image && (
                <Box sx={{ mb: 2.5, p: 1, borderRadius: 2, backgroundColor: brand.ground }}>
                    <Img image={q.image} alt="Abbildung zur Frage" maxHeight={260} />
                </Box>
            )}

            {(q.type === "single" || q.type === "multiple") && <ChoiceInput item={item} revealed={revealed} onAnswer={onAnswer} />}
            {q.type === "order" && <OrderInput item={item} revealed={revealed} onAnswer={onAnswer} />}
            {q.type === "match" && <MatchInput item={item} revealed={revealed} onAnswer={onAnswer} />}
            {q.type === "reveal" && <RevealInput key={q.id} item={item} revealed={revealed} onAnswer={onAnswer} />}
            {q.type === "open" && <OpenInput key={q.id} item={item} revealed={revealed} canReveal={canReveal} onAnswer={onAnswer} />}

            {revealed && q.explanation && (
                <Box sx={{ mt: 2.5, p: 2, borderRadius: 2, backgroundColor: brand.ground }}>
                    <Typography sx={{ fontWeight: 700, mb: 0.5 }}>Erklärung</Typography>
                    <Typography sx={WRAP}>{q.explanation}</Typography>
                </Box>
            )}
        </Box>
    );
};

export default QuestionCard;
