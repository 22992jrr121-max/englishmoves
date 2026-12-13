import { normalize, type Exercise } from "./learning";

/** Extra practice built locally from a unit's own vocabulary and sentences — no AI, no new content. */
export type PracticeCard = { term: string; meaning: string; example?: string | null | undefined; mastery?: number | undefined };
export type PracticeQ = { ex: Exercise; term?: string };
export type PracticeInput = {
  cards: PracticeCard[];
  sentences: string[];
  /** Cards studied per round (weakest first, rotating each round). */
  perRound?: number;
  /** Exercise kinds each card gets in a round: 1 (rotating) to 3 (all). */
  kindsPerCard?: number;
  /** Sentence exercises (word order, dictation) per round. */
  sentenceCount?: number;
  round?: number;
  /** Start the round recognising each word (English → Spanish) before producing it. */
  recognise?: boolean;
};

const KINDS = ["produce", "choose", "dictation"] as const;

export function shuffled<T>(a: T[], rnd: () => number = Math.random): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Splits a text into clean sentences of 3–12 words, without speaker labels ("Ana: ..."). */
export function practiceSentences(texts: (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of texts) {
    for (const raw of (t ?? "").split(/(?<=[.!?])\s+|\n+/)) {
      const s = raw.replace(/^[A-Z][\w .'’-]{0,28}:\s+/, "").trim();
      const n = s.split(/\s+/).filter(Boolean).length;
      const key = normalize(s);
      if (n < 3 || n > 12 || !key || seen.has(key) || /[_@/]|\d{3,}/.test(s)) continue;
      seen.add(key);
      out.push(s);
    }
  }
  return out;
}

function gap(example: string, term: string): string | null {
  const re = new RegExp(`(^|[^A-Za-z])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z])`, "i");
  return re.test(example) ? example.replace(re, "$1_____") : null;
}

function orderWords(sentence: string, rnd: () => number): Exercise | null {
  const words = sentence.split(/\s+/).map((w) => w.replace(/^[“"‘'(]+|[.,!?;:”"’)]+$/g, "")).filter(Boolean);
  if (words.length < 3) return null;
  let mixed = shuffled(words, rnd);
  if (mixed.join(" ") === words.join(" ")) mixed = [...words.slice(1), words[0]!];
  return { type: "order_words", section: "Práctica extra · ordena la frase", instruction_es: "Toca las palabras en el orden correcto", prompt: mixed.join(" / "), options: [], answer: words.join(" "), explanation_es: sentence };
}

function cardExercise(kind: (typeof KINDS)[number], c: PracticeCard, all: PracticeCard[], rnd: () => number): Exercise {
  if (kind === "choose") {
    const others = shuffled(all.filter((o) => normalize(o.term) !== normalize(c.term)), rnd).slice(0, 3);
    if (others.length >= 2)
      return { type: "multiple_choice", section: "Práctica extra · del español al inglés", instruction_es: "¿Cómo se dice en inglés?", prompt: c.meaning, options: shuffled([c.term, ...others.map((o) => o.term)], rnd), answer: c.term, explanation_es: `«${c.term}» significa «${c.meaning}».`, silent: true };
  }
  if (kind === "dictation")
    return { type: "listening", section: "Práctica extra · dictado", instruction_es: "Escucha y escribe lo que oyes", prompt: c.term, options: [], answer: c.term, explanation_es: `${c.term} · ${c.meaning}` };
  const g = c.example ? gap(c.example, c.term) : null;
  if (g)
    return { type: "fill_blank", section: "Práctica extra · escribe la palabra", instruction_es: `Completa la frase con la palabra que significa «${c.meaning}»`, prompt: g, options: [], answer: c.term, explanation_es: c.example ?? "" };
  return { type: "fill_blank", section: "Práctica extra · escribe la palabra", instruction_es: "Escríbelo en inglés", prompt: c.meaning, options: [], answer: c.term, explanation_es: `«${c.term}» significa «${c.meaning}».`, silent: true };
}

/** One round of extra practice: weakest cards first, kinds rotating between rounds, plus sentence work. */
export function buildPractice(input: PracticeInput, rnd: () => number = Math.random): PracticeQ[] {
  const { cards, sentences, round = 0 } = input;
  const perRound = Math.min(input.perRound ?? 10, cards.length);
  const kinds = Math.max(1, Math.min(3, input.kindsPerCard ?? 1));
  const sorted = cards.map((c, i) => ({ c, i })).sort((a, b) => (a.c.mastery ?? 0) - (b.c.mastery ?? 0) || a.i - b.i).map((x) => x.c);
  const out: PracticeQ[] = [];
  if (input.recognise && cards.length >= 3)
    for (let i = 0; i < perRound; i++) {
      const c = sorted[(round * perRound + i) % sorted.length]!;
      const others = shuffled(cards.filter((o) => normalize(o.meaning) !== normalize(c.meaning)), rnd).slice(0, 2);
      out.push({ term: c.term, ex: { type: "multiple_choice", section: "Práctica extra · del inglés al español", instruction_es: "¿Qué significa?", prompt: c.term, options: shuffled([c.meaning, ...others.map((o) => o.meaning)], rnd), answer: c.meaning, explanation_es: `«${c.term}» significa «${c.meaning}».` } });
    }
  for (let k = 0; k < kinds; k++)
    for (let i = 0; i < perRound; i++) {
      const c = sorted[(round * perRound + i) % sorted.length]!;
      out.push({ term: c.term, ex: cardExercise(KINDS[(i + round + k) % 3]!, c, cards, rnd) });
    }
  const n = Math.min(input.sentenceCount ?? 4, sentences.length);
  for (let i = 0; i < n; i++) {
    const s = sentences[(round * n + i) % sentences.length]!;
    const order = (i + round) % 2 === 0 ? orderWords(s, rnd) : null;
    out.push({ ex: order ?? { type: "listening", section: "Práctica extra · dictado", instruction_es: "Escucha y escribe la frase", prompt: s, options: [], answer: s, explanation_es: s } });
  }
  return out;
}

/** A failed question comes back at the end of the round, at most twice. */
export const MAX_REPEATS = 2;
export function requeue<T>(queue: T[], item: T, correct: boolean): T[] {
  if (correct) return queue;
  return queue.filter((q) => q === item).length > MAX_REPEATS ? queue : [...queue, item];
}
