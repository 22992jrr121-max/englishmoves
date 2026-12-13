import { describe, expect, it } from "vitest";
import a1 from "@/content/course/A1.json";
import type { CourseUnit } from "@/lib/course";
import { PASS_MARK, greetingName, openInOrder, passes, progressiveVocab, recoveredScore, sectionPassed, unitOpenInLevel } from "@/lib/guided";

describe("pass mark", () => {
  it("is 70 %", () => {
    expect(PASS_MARK).toBe(70);
    expect(passes(69)).toBe(false);
    expect(passes(70)).toBe(true);
  });
  it("lets work without a mark (speaking, writing) pass", () => {
    expect(passes(null)).toBe(true);
  });
  it("recovers the mark with the failed questions answered right in the reinforcement round", () => {
    // 10 questions, 4 failed (60 %): recovering one reaches 70 %
    expect(recoveredScore(10, 4)).toBe(60);
    expect(recoveredScore(10, 3)).toBe(70);
    expect(recoveredScore(10, 0)).toBe(100);
  });
  it("counts a section only when finished with a pass", () => {
    const state = { done: ["vocabulary", "grammar", "speaking"], scores: { vocabulary: 90, grammar: 60 } };
    expect(sectionPassed(state, "vocabulary")).toBe(true);
    expect(sectionPassed(state, "grammar")).toBe(false);
    expect(sectionPassed(state, "speaking")).toBe(true);
    expect(sectionPassed(state, "reading")).toBe(false);
  });
});

describe("guided order", () => {
  const order = ["vocabulary", "grammar", "reading", "test"];
  it("opens each step only after the ones before it", () => {
    expect(openInOrder(order, [], "vocabulary")).toBe(true);
    expect(openInOrder(order, [], "grammar")).toBe(false);
    expect(openInOrder(order, ["vocabulary"], "grammar")).toBe(true);
    expect(openInOrder(order, ["vocabulary", "reading"], "test")).toBe(false);
  });
  it("opens the units of a level one after another, lower levels freely and higher levels never", () => {
    const levelIds = ["a2-1", "a2-2", "a2-3"];
    const base = { studentLevel: "A2", levelIds };
    expect(unitOpenInLevel({ ...base, id: "a2-1", unitLevel: "A2", doneIds: [] })).toBe(true);
    expect(unitOpenInLevel({ ...base, id: "a2-2", unitLevel: "A2", doneIds: [] })).toBe(false);
    expect(unitOpenInLevel({ ...base, id: "a2-2", unitLevel: "A2", doneIds: ["a2-1"] })).toBe(true);
    expect(unitOpenInLevel({ ...base, id: "a2-3", unitLevel: "A2", doneIds: ["a2-1"] })).toBe(false);
    expect(unitOpenInLevel({ ...base, id: "a1-5", unitLevel: "A1", levelIds: ["a1-1", "a1-5"], doneIds: [] })).toBe(true);
    expect(unitOpenInLevel({ ...base, id: "b1-1", unitLevel: "B1", levelIds: ["b1-1"], doneIds: [] })).toBe(false);
  });
});

describe("vocabulary: first English → Spanish, then Spanish → English", () => {
  const unit = (a1 as CourseUnit[])[0]!;
  const section = unit.sections.find((s) => s.key === "vocabulary")!;
  const raw = unit.exercises.filter((e) => e.section === "vocabulary");
  const out = progressiveVocab(raw, section.items!);
  const toSpanish = (p: string) => p.startsWith("Elige la traducción");

  it("keeps every question and every answer solvable", () => {
    expect(out).toHaveLength(raw.length);
    for (const e of out) if (e.format === "multiple_choice") expect(e.options).toContain(e.answer);
  });
  it("asks the meaning in the first half and the English word in the second half", () => {
    const half = Math.ceil(raw.filter((e) => e.format === "multiple_choice").length / 2);
    expect(out.slice(0, half).every((e) => toSpanish(e.prompt))).toBe(true);
    const rest = out.slice(half);
    expect(rest.some((e) => toSpanish(e.prompt))).toBe(false);
    const english = new Set(section.items!.map((i) => i.en));
    expect(rest.every((e) => english.has(e.answer!))).toBe(true);
    expect(rest.some((e) => e.format === "short_answer")).toBe(true);
    expect(rest.some((e) => e.format === "multiple_choice")).toBe(true);
  });
  it("asks what each phrasal verb means before completing it", () => {
    const ph = progressiveVocab(unit.exercises.filter((e) => e.section === "phrasal_verbs"), []);
    const firstWrite = ph.findIndex((e) => e.format === "short_answer");
    expect(ph.slice(firstWrite).every((e) => e.format === "short_answer")).toBe(true);
  });
  it("provides four distinct choices in both directions without changing exercise ids or answers", () => {
    for (const e of out.filter((e) => e.format === "multiple_choice")) {
      expect(e.options).toHaveLength(4);
      expect(new Set(e.options.map((o) => o.toLowerCase())).size).toBe(4);
      expect(e.options.filter((o) => o === e.answer)).toHaveLength(1);
      expect(raw.some((r) => e.id === r.id || e.id === `${r.id}-C`)).toBe(true);
    }
    expect(new Set(out.filter((e) => e.format === "multiple_choice").map((e) => e.options.indexOf(e.answer ?? ""))).size).toBeGreaterThan(1);
    expect(progressiveVocab(raw, section.items ?? [])).toEqual(out);
  });
  it("does not simply use the next two vocabulary entries as distractors", () => {
    const first = out[0];
    if (!first) throw new Error("Missing first exercise");
    expect(first.answer).toBe("hola");
    expect(first.options.filter((o) => o !== first.answer).every((o) => ["adiós", "por favor", "gracias", "lo siento", "sí", "no"].includes(o))).toBe(true);
    expect(first.options.filter((o) => o !== first.answer).sort()).not.toEqual(["adiós", "nombre", "país"].sort());
  });
});

describe("greeting", () => {
  it("never greets with the beginning of the email", () => {
    expect(greetingName("lucia22992", "lucia22992@hotmail.com")).toBeNull();
    expect(greetingName("Lucia22992", "lucia22992@hotmail.com")).toBeNull();
    expect(greetingName("lucia22992@hotmail.com", "lucia22992@hotmail.com")).toBeNull();
    expect(greetingName("", "a@b.com")).toBeNull();
    expect(greetingName("Lucía", "lucia22992@hotmail.com")).toBe("Lucía");
  });
});
