import { describe, expect, it } from "vitest";
import a2 from "@/content/daily/A2.json";
import { bonusPractice, checkDailyPractice, expandedState, languagePractice, type ObjectivePracticeItem } from "@/lib/daily-practice";
import { variantPassed, type VariantState } from "@/lib/daily-rules";
import type { DailyUnit } from "@/lib/daily";

const units = a2.units as DailyUnit[];
const variants = units.flatMap((unit) => unit.variants);

describe("Uploaded Cotidiano A2 expansion", () => {
  it("covers 6 units and all 18 existing situations with 90 new items", () => {
    expect(units).toHaveLength(6);
    expect(variants).toHaveLength(18);
    const items = variants.flatMap((v) => v.extraPractice?.items ?? []);
    expect(items).toHaveLength(90);
    expect(new Set(items.map((item) => item.id)).size).toBe(90);
  });
  it("scores exactly seven objective questions in every situation", () => {
    for (const v of variants) expect(v.reading.items.length + v.listening.items.length + languagePractice(v).length).toBe(7);
    expect(variants.flatMap((v) => languagePractice(v).slice(v.language.items.length))).toHaveLength(63);
  });
  it("passes at five out of seven and not at four out of seven", () => {
    expect(variantPassed({ correct: 5, total: 7 })).toBe(true);
    expect(variantPassed({ correct: 4, total: 7 })).toBe(false);
  });
  it("excludes 18 open transfers and nine A2-5 bonus items from the score", () => {
    expect(variants.flatMap((v) => v.extraPractice?.items.filter((item) => item.type === "open_situation") ?? [])).toHaveLength(18);
    expect(variants.flatMap(bonusPractice)).toHaveLength(9);
    for (const unit of units) for (const v of unit.variants) expect(bonusPractice(v)).toHaveLength(unit.id === "a2-5" ? 3 : 0);
    for (const v of variants) expect(languagePractice(v).every((item) => item.counts_toward_70_percent && !item.bonus_reinforcement)).toBe(true);
  });
  it("retains working recorded audio pointers instead of uploaded WAV paths", () => {
    for (const v of variants) expect(v.listening.audio).toMatch(/^\/__l5e\/assets-v1\/.+\.mp3$/);
  });
  it("validates every multiple-choice key and ordered model in the new package", () => {
    for (const v of variants) for (const item of v.extraPractice?.items ?? []) {
      if (item.type === "multiple_choice") {
        expect(item.options).toHaveLength(4);
        expect(new Set(item.options).size).toBe(4);
        expect(item.options[item.answer_index]).toBe(item.model_answer_en);
        expect(checkDailyPractice(item, item.answer_index)).toBe(true);
        expect(checkDailyPractice(item, (item.answer_index + 1) % 4)).toBe(false);
      }
      if (item.type === "sentence_ordering") {
        expect(item.correct_order.map((index) => item.chunks[index]).join(" ")).toBe(item.model_answer_en);
        expect(checkDailyPractice(item, item.correct_order)).toBe(true);
        expect(checkDailyPractice(item, [])).toBe(false);
      }
    }
  });
  it("accepts case and surrounding spaces in typed answers but rejects wrong words", () => {
    const item = variants.flatMap((v) => v.extraPractice?.items ?? []).find((x): x is Extract<ObjectivePracticeItem, { type: "fill_blank" }> => x.type === "fill_blank");
    if (!item) throw new Error("Missing fill blank");
    expect(checkDailyPractice(item, `  ${item.model_answer_en.toUpperCase()}  `)).toBe(true);
    expect(checkDailyPractice(item, "incorrect-word")).toBe(false);
  });
  it("never reopens a completed situation", () => {
    const v = variants[0];
    if (!v) throw new Error("Missing variant");
    const done: VariantState = { done: true, step: 6, correct: 3, total: 3 };
    expect(expandedState(v, done)).toBe(done);
  });
  it("reopens only the old language step of an unfinished situation", () => {
    const v = variants[0];
    if (!v) throw new Error("Missing variant");
    const old: VariantState = { done: false, step: 5, correct: 3, total: 3, marks: { reading: [1, 1], listening: [1, 1], language: [1, 1] }, draft: "My saved answer" };
    expect(expandedState(v, old)).toMatchObject({ step: 2, correct: 2, total: 2, draft: "My saved answer", marks: { reading: [1, 1], listening: [1, 1] } });
    expect(expandedState(v, old).marks?.language).toBeUndefined();
  });
});