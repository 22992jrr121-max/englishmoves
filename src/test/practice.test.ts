import { describe, expect, it } from "vitest";
import { buildPractice, practiceSentences, requeue, MAX_REPEATS } from "@/lib/practice";
import { checkLocal } from "@/lib/learning";

const cards = [
  { term: "hello", meaning: "hola", example: "Hello, my name is Ana." },
  { term: "name", meaning: "nombre", example: "My name is Ben." },
  { term: "city", meaning: "ciudad", example: "London is a big city." },
  { term: "country", meaning: "país", example: null },
];
const rnd = () => 0.42;

describe("extra practice built from the unit's own content", () => {
  it("makes the student produce the English word, not only recognise it", () => {
    const qs = buildPractice({ cards, sentences: [], perRound: 4, kindsPerCard: 3 }, rnd);
    expect(qs).toHaveLength(12);
    for (const c of cards) {
      const mine = qs.filter((q) => q.term === c.term);
      expect(mine.map((q) => q.ex.type).sort()).toEqual(["fill_blank", "listening", "multiple_choice"]);
      for (const q of mine) expect(q.ex.answer).toBe(c.term);
    }
  });

  it("hides the word in its example sentence and never shows the answer in the prompt", () => {
    const qs = buildPractice({ cards, sentences: [], perRound: 4, kindsPerCard: 3 }, rnd);
    const gap = qs.find((q) => q.term === "hello" && q.ex.type === "fill_blank")!;
    expect(gap.ex.prompt).toBe("_____, my name is Ana.");
    const noExample = qs.find((q) => q.term === "country" && q.ex.type === "fill_blank")!;
    expect(noExample.ex.prompt).toBe("país");
  });

  it("offers English options that include the right one when choosing from Spanish", () => {
    const qs = buildPractice({ cards, sentences: [], perRound: 4, kindsPerCard: 3 }, rnd);
    for (const q of qs.filter((x) => x.ex.type === "multiple_choice")) {
      expect(q.ex.options).toContain(q.ex.answer);
      expect(new Set(q.ex.options).size).toBe(q.ex.options.length);
    }
  });

  it("starts with the weakest words and changes the exercise kind in the next round", () => {
    const withMastery = cards.map((c, i) => ({ ...c, mastery: i === 2 ? 0 : 80 }));
    const r0 = buildPractice({ cards: withMastery, sentences: [], perRound: 1 }, rnd);
    const r1 = buildPractice({ cards: withMastery, sentences: [], perRound: 1, round: 1 }, rnd);
    expect(r0[0]!.term).toBe("city");
    expect(r1[0]!.term).not.toBe("city");
    expect(r1[0]!.ex.type).not.toBe(r0[0]!.ex.type);
  });

  it("turns sentences into word-order and dictation exercises that the real sentence solves", () => {
    const sentences = practiceSentences(["Ana: Hello, I am Ana. I work in internal audit. OK.", "I work in internal audit."]);
    expect(sentences).toEqual(["Hello, I am Ana.", "I work in internal audit."]);
    const qs = buildPractice({ cards: [], sentences, sentenceCount: 2 }, rnd);
    expect(qs.map((q) => q.ex.type)).toEqual(["order_words", "listening"]);
    const order = qs[0]!.ex;
    expect(order.prompt.split(" / ").sort()).toEqual(["Ana", "Hello", "I", "am"]);
    expect(order.prompt.split(" / ").join(" ")).not.toBe(order.answer);
    expect(checkLocal("Hello I am Ana", order.answer)).toBe(true);
  });

  it("can start by recognising each word in Spanish before producing it in English", () => {
    const q = buildPractice({ cards, sentences: [], perRound: 4, kindsPerCard: 1, recognise: true }, rnd);
    expect(q).toHaveLength(8);
    for (const x of q.slice(0, 4)) {
      expect(x.ex.section).toContain("del inglés al español");
      expect(x.ex.options).toContain(x.ex.answer);
      expect(cards.find((c) => c.term === x.ex.prompt)?.meaning).toBe(x.ex.answer);
    }
    expect(q.slice(4).every((x) => !x.ex.section.includes("del inglés al español"))).toBe(true);
  });
  it("asks a failed question again, but not for ever", () => {
    const q = { id: 1 };
    let queue = [q];
    expect(requeue(queue, q, true)).toHaveLength(1);
    for (let i = 0; i < 6; i++) queue = requeue(queue, q, false);
    expect(queue).toHaveLength(1 + MAX_REPEATS);
  });
});
