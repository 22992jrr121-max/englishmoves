import { describe, expect, it } from "vitest";
import a1 from "@/content/daily/A1.json";
import a2 from "@/content/daily/A2.json";
import b1 from "@/content/daily/B1.json";
import b2 from "@/content/daily/B2.json";
import c1 from "@/content/daily/C1.json";
import c2 from "@/content/daily/C2.json";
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

const b1Units = b1.units as DailyUnit[];
const b1Variants = b1Units.flatMap((unit) => unit.variants);
const b1Items = b1Variants.flatMap((v) => v.extraPractice?.items ?? []);

describe("Uploaded Cotidiano B1 expansion", () => {
  it("adds 108 new items to the 18 existing situations", () => {
    expect(b1Variants).toHaveLength(18);
    expect(b1Items).toHaveLength(108);
    expect(new Set(b1Items.map((item) => item.id)).size).toBe(108);
  });
  it("scores eight objective questions per situation: six pass, five do not", () => {
    for (const v of b1Variants) expect(v.reading.items.length + v.listening.items.length + languagePractice(v).length).toBe(8);
    expect(variantPassed({ correct: 6, total: 8 })).toBe(true);
    expect(variantPassed({ correct: 5, total: 8 })).toBe(false);
  });
  it("keeps one optional open task per situation out of the score", () => {
    for (const v of b1Variants) {
      expect(v.extraPractice?.items.filter((item) => item.type === "open_situation")).toHaveLength(1);
      expect(bonusPractice(v)).toHaveLength(0);
    }
  });
  it("keeps the recorded audio and the original headphones model", () => {
    for (const v of b1Variants) expect(v.listening.audio).toMatch(/^\/__l5e\/assets-v1\/.+\.mp3$/);
    const headphones = b1Variants.find((v) => v.reading.text.includes("Aero"));
    expect(headphones?.reading.text).toContain("Move: £44");
    expect(JSON.stringify(headphones?.extraPractice)).not.toMatch(/Max|£45/);
  });
  it("has a valid key for every new question", () => {
    for (const item of b1Items) {
      if (item.type === "multiple_choice") {
        expect(new Set(item.options).size).toBe(4);
        expect(item.options[item.answer_index]).toBe(item.model_answer_en);
      }
      if (item.type === "fill_blank") {
        expect(item.sentence?.match(/__/g)).toHaveLength(1);
        for (const answer of item.accepted_answers) expect(checkDailyPractice(item, answer)).toBe(true);
        expect(checkDailyPractice(item, "incorrect-word")).toBe(false);
      }
      if (item.type === "sentence_ordering") {
        expect(item.correct_order.map((index) => item.chunks[index]).join(" ")).toBe(item.model_answer_en);
        expect(checkDailyPractice(item, item.chunks.map((_, i) => i))).toBe(false);
      }
    }
  });
  it("accepts a two-word answer typed with extra spaces", () => {
    const item = b1Items.find((x): x is Extract<ObjectivePracticeItem, { type: "fill_blank" }> => x.type === "fill_blank" && x.accepted_answers.includes("next to"));
    if (!item) throw new Error("Missing two-word answer");
    expect(checkDailyPractice(item, "  Next   to ")).toBe(true);
  });
});

const b2Units = b2.units as DailyUnit[];
const b2Variants = b2Units.flatMap((unit) => unit.variants);

describe("Uploaded Cotidiano B2 expansion", () => {
  it("adds 108 uniquely identified items to all 18 real situations", () => {
    expect(b2Units).toHaveLength(6);
    expect(b2Variants).toHaveLength(18);
    const items = b2Variants.flatMap((v) => v.extraPractice?.items ?? []);
    expect(items).toHaveLength(108);
    expect(new Set(items.map((item) => item.id)).size).toBe(108);
    for (const unit of b2Units) expect(unit.variants.map((v) => v.context)).toEqual(["work", "travel", "daily"]);
  });
  it("scores eight questions per situation and requires six correct answers", () => {
    for (const v of b2Variants) expect(v.reading.items.length + v.listening.items.length + languagePractice(v).length).toBe(8);
    expect(variantPassed({ correct: 6, total: 8 })).toBe(true);
    expect(variantPassed({ correct: 5, total: 8 })).toBe(false);
  });
  it("keeps one optional transfer outside the score and preserves guided order", () => {
    for (const v of b2Variants) {
      const items = v.extraPractice?.items ?? [];
      expect(items.map((item) => item.type)).toEqual(["multiple_choice", "multiple_choice", "fill_blank", "fill_blank", "sentence_ordering", "open_situation"]);
      expect(v.extraPractice?.guided_order).toEqual(items.map((item) => item.id));
      expect(items.filter((item) => !item.counts_toward_70_percent).map((item) => item.type)).toEqual(["open_situation"]);
      expect(bonusPractice(v)).toHaveLength(0);
    }
  });
  it("retains all 18 recorded MP3 audio references", () => {
    for (const v of b2Variants) expect(v.listening.audio).toMatch(/^\/__l5e\/assets-v1\/.+\.mp3$/);
  });
  it("checks every uploaded answer locally and rejects incorrect responses", () => {
    for (const v of b2Variants) for (const item of v.extraPractice?.items ?? []) {
      if (item.type === "multiple_choice") {
        expect(new Set(item.options).size).toBe(4);
        expect(item.options[item.answer_index]).toBe(item.model_answer_en);
        expect(checkDailyPractice(item, item.answer_index)).toBe(true);
        expect(checkDailyPractice(item, (item.answer_index + 1) % 4)).toBe(false);
      }
      if (item.type === "fill_blank") {
        expect(item.sentence?.match(/__/g)).toHaveLength(1);
        for (const answer of item.accepted_answers) expect(checkDailyPractice(item, `  ${answer.toUpperCase().replaceAll(" ", "   ")}  `)).toBe(true);
        expect(checkDailyPractice(item, "incorrect-word")).toBe(false);
      }
      if (item.type === "sentence_ordering") {
        expect(item.correct_order.map((index) => item.chunks[index]).join(" ")).toBe(item.model_answer_en);
        expect(checkDailyPractice(item, item.correct_order)).toBe(true);
        expect(checkDailyPractice(item, [])).toBe(false);
      }
    }
  });
  it("preserves completed progress and reopens only outdated unfinished language", () => {
    for (const v of b2Variants) {
      const done: VariantState = { done: true, step: 6, correct: 3, total: 3 };
      expect(expandedState(v, done)).toBe(done);
      const old: VariantState = { done: false, step: 5, correct: 3, total: 3, marks: { reading: [1, 1], listening: [1, 1], language: [1, 1] }, draft: "My saved B2 answer" };
      expect(expandedState(v, old)).toMatchObject({ step: 2, correct: 2, total: 2, draft: "My saved B2 answer", marks: { reading: [1, 1], listening: [1, 1] } });
      expect(expandedState(v, old).marks?.language).toBeUndefined();
    }
  });
});

const c1Units = c1.units as DailyUnit[];
const c1Variants = c1Units.flatMap((unit) => unit.variants);

describe("Uploaded Cotidiano C1 expansion", () => {
  it("adds 108 unique items across the 18 real situations", () => {
    expect(c1Units).toHaveLength(6);
    expect(c1Variants).toHaveLength(18);
    const items = c1Variants.flatMap((v) => v.extraPractice?.items ?? []);
    expect(items).toHaveLength(108);
    expect(new Set(items.map((item) => item.id)).size).toBe(108);
    for (const unit of c1Units) expect(unit.variants.map((v) => v.context)).toEqual(["work", "travel", "daily"]);
  });
  it("scores eight questions per situation with six required to pass", () => {
    for (const v of c1Variants) expect(v.reading.items.length + v.listening.items.length + languagePractice(v).length).toBe(8);
    expect(variantPassed({ correct: 6, total: 8 })).toBe(true);
    expect(variantPassed({ correct: 5, total: 8 })).toBe(false);
  });
  it("keeps the open task optional and outside scoring, in guided order", () => {
    for (const v of c1Variants) {
      const items = v.extraPractice?.items ?? [];
      expect(items.map((item) => item.type)).toEqual(["multiple_choice", "multiple_choice", "fill_blank", "fill_blank", "sentence_ordering", "open_situation"]);
      expect(v.extraPractice?.guided_order).toEqual(items.map((item) => item.id));
      expect(items.filter((item) => !item.counts_toward_70_percent).map((item) => item.type)).toEqual(["open_situation"]);
      expect(bonusPractice(v)).toHaveLength(0);
    }
  });
  it("retains the 18 recorded MP3 references", () => {
    for (const v of c1Variants) expect(v.listening.audio).toMatch(/^\/__l5e\/assets-v1\/.+\.mp3$/);
  });
  it("checks all answers locally and rejects incorrect responses", () => {
    for (const v of c1Variants) for (const item of v.extraPractice?.items ?? []) {
      if (item.type === "multiple_choice") {
        expect(new Set(item.options).size).toBe(4);
        expect(item.options[item.answer_index]).toBe(item.model_answer_en);
        expect(checkDailyPractice(item, item.answer_index)).toBe(true);
        expect(checkDailyPractice(item, (item.answer_index + 1) % 4)).toBe(false);
      }
      if (item.type === "fill_blank") {
        expect(item.sentence?.match(/__/g)).toHaveLength(1);
        for (const answer of item.accepted_answers) expect(checkDailyPractice(item, `  ${answer.toUpperCase().replaceAll(" ", "   ")}  `)).toBe(true);
        expect(checkDailyPractice(item, "incorrect-word")).toBe(false);
      }
      if (item.type === "sentence_ordering") {
        expect(item.correct_order.map((index) => item.chunks[index]).join(" ")).toBe(item.model_answer_en);
        expect(checkDailyPractice(item, item.correct_order)).toBe(true);
        expect(checkDailyPractice(item, [])).toBe(false);
      }
    }
  });
  it("preserves completed progress and saved answers when reopening old unfinished language", () => {
    for (const v of c1Variants) {
      const done: VariantState = { done: true, step: 6, correct: 3, total: 3 };
      expect(expandedState(v, done)).toBe(done);
      const old: VariantState = { done: false, step: 5, correct: 3, total: 3, marks: { reading: [1, 1], listening: [1, 1], language: [1, 1] }, draft: "My saved C1 answer" };
      expect(expandedState(v, old)).toMatchObject({ step: 2, correct: 2, total: 2, draft: "My saved C1 answer", marks: { reading: [1, 1], listening: [1, 1] } });
      expect(expandedState(v, old).marks?.language).toBeUndefined();
      const current: VariantState = { ...old, marks: { language: [5, 6] } };
      expect(expandedState(v, current)).toBe(current);
    }
  });
});

const c2Units = c2.units as DailyUnit[];
const c2Variants = c2Units.flatMap((unit) => unit.variants);

describe("Uploaded Cotidiano C2 expansion", () => {
  it("adds 108 unique items across the 18 real situations", () => {
    expect(c2Units).toHaveLength(6);
    expect(c2Variants).toHaveLength(18);
    const items = c2Variants.flatMap((v) => v.extraPractice?.items ?? []);
    expect(items).toHaveLength(108);
    expect(new Set(items.map((item) => item.id)).size).toBe(108);
    for (const unit of c2Units) expect(unit.variants.map((v) => v.context)).toEqual(["work", "travel", "daily"]);
  });
  it("scores eight questions per situation with six required to pass", () => {
    for (const v of c2Variants) expect(v.reading.items.length + v.listening.items.length + languagePractice(v).length).toBe(8);
    expect(variantPassed({ correct: 6, total: 8 })).toBe(true);
    expect(variantPassed({ correct: 5, total: 8 })).toBe(false);
  });
  it("keeps the open task optional and outside scoring, in guided order", () => {
    for (const v of c2Variants) {
      const items = v.extraPractice?.items ?? [];
      expect(items.map((item) => item.type)).toEqual(["multiple_choice", "multiple_choice", "fill_blank", "fill_blank", "sentence_ordering", "open_situation"]);
      expect(v.extraPractice?.guided_order).toEqual(items.map((item) => item.id));
      expect(items.filter((item) => !item.counts_toward_70_percent).map((item) => item.type)).toEqual(["open_situation"]);
      expect(bonusPractice(v)).toHaveLength(0);
    }
  });
  it("retains the 18 recorded MP3 references", () => {
    for (const v of c2Variants) expect(v.listening.audio).toMatch(/^\/__l5e\/assets-v1\/.+\.mp3$/);
  });
  it("checks all answers locally and rejects incorrect responses", () => {
    for (const v of c2Variants) for (const item of v.extraPractice?.items ?? []) {
      if (item.type === "multiple_choice") {
        expect(new Set(item.options).size).toBe(4);
        expect(item.options[item.answer_index]).toBe(item.model_answer_en);
        expect(checkDailyPractice(item, item.answer_index)).toBe(true);
        expect(checkDailyPractice(item, (item.answer_index + 1) % 4)).toBe(false);
      }
      if (item.type === "fill_blank") {
        expect(item.sentence?.match(/__/g)).toHaveLength(1);
        for (const answer of item.accepted_answers) expect(checkDailyPractice(item, `  ${answer.toUpperCase().replaceAll(" ", "   ")}  `)).toBe(true);
        expect(checkDailyPractice(item, "incorrect-word")).toBe(false);
      }
      if (item.type === "sentence_ordering") {
        expect(item.correct_order.map((index) => item.chunks[index]).join(" ")).toBe(item.model_answer_en);
        expect(checkDailyPractice(item, item.correct_order)).toBe(true);
        expect(checkDailyPractice(item, [])).toBe(false);
      }
    }
  });
  it("preserves completed progress and saved answers when reopening old unfinished language", () => {
    for (const v of c2Variants) {
      const done: VariantState = { done: true, step: 6, correct: 3, total: 3 };
      expect(expandedState(v, done)).toBe(done);
      const old: VariantState = { done: false, step: 5, correct: 3, total: 3, marks: { reading: [1, 1], listening: [1, 1], language: [1, 1] }, draft: "My saved C2 answer" };
      expect(expandedState(v, old)).toMatchObject({ step: 2, correct: 2, total: 2, draft: "My saved C2 answer", marks: { reading: [1, 1], listening: [1, 1] } });
      expect(expandedState(v, old).marks?.language).toBeUndefined();
      const current: VariantState = { ...old, marks: { language: [5, 6] } };
      expect(expandedState(v, current)).toBe(current);
    }
  });
});

const a1Units = a1.units as DailyUnit[];
const a1Variants = a1Units.flatMap((unit) => unit.variants);

describe("Uploaded Cotidiano A1 expansion", () => {
  it("adds 108 unique items across the 18 real situations", () => {
    expect(a1Units).toHaveLength(6);
    expect(a1Variants).toHaveLength(18);
    const items = a1Variants.flatMap((v) => v.extraPractice?.items ?? []);
    expect(items).toHaveLength(108);
    expect(new Set(items.map((item) => item.id)).size).toBe(108);
    for (const unit of a1Units) expect(unit.variants.map((v) => v.context)).toEqual(["work", "travel", "daily"]);
  });
  it("scores eight questions per situation with six required to pass", () => {
    for (const v of a1Variants) expect(v.reading.items.length + v.listening.items.length + languagePractice(v).length).toBe(8);
    expect(variantPassed({ correct: 6, total: 8 })).toBe(true);
    expect(variantPassed({ correct: 5, total: 8 })).toBe(false);
  });
  it("keeps the open task optional and outside scoring, in guided order", () => {
    for (const v of a1Variants) {
      const items = v.extraPractice?.items ?? [];
      expect(items.map((item) => item.type)).toEqual(["multiple_choice", "multiple_choice", "fill_blank", "fill_blank", "sentence_ordering", "open_situation"]);
      expect(v.extraPractice?.guided_order).toEqual(items.map((item) => item.id));
      expect(items.filter((item) => !item.counts_toward_70_percent).map((item) => item.type)).toEqual(["open_situation"]);
      expect(bonusPractice(v)).toHaveLength(0);
    }
  });
  it("retains the 18 recorded MP3 references", () => {
    for (const v of a1Variants) expect(v.listening.audio).toMatch(/^\/__l5e\/assets-v1\/.+\.mp3$/);
  });
  it("checks all answers locally and rejects incorrect responses", () => {
    for (const v of a1Variants) for (const item of v.extraPractice?.items ?? []) {
      if (item.type === "multiple_choice") {
        expect(new Set(item.options).size).toBe(4);
        expect(item.options[item.answer_index]).toBe(item.model_answer_en);
        expect(checkDailyPractice(item, item.answer_index)).toBe(true);
        expect(checkDailyPractice(item, (item.answer_index + 1) % 4)).toBe(false);
      }
      if (item.type === "fill_blank") {
        expect(item.sentence?.match(/__/g)).toHaveLength(1);
        for (const answer of item.accepted_answers) expect(checkDailyPractice(item, `  ${answer.toUpperCase().replaceAll(" ", "   ")}  `)).toBe(true);
        expect(checkDailyPractice(item, "incorrect-word")).toBe(false);
      }
      if (item.type === "sentence_ordering") {
        expect(item.correct_order.map((index) => item.chunks[index]).join(" ")).toBe(item.model_answer_en);
        expect(checkDailyPractice(item, item.correct_order)).toBe(true);
        expect(checkDailyPractice(item, [])).toBe(false);
      }
    }
  });
  it("preserves completed progress and saved answers when reopening old unfinished language", () => {
    for (const v of a1Variants) {
      const done: VariantState = { done: true, step: 6, correct: 3, total: 3 };
      expect(expandedState(v, done)).toBe(done);
      const old: VariantState = { done: false, step: 5, correct: 3, total: 3, marks: { reading: [1, 1], listening: [1, 1], language: [1, 1] }, draft: "My saved A1 answer" };
      expect(expandedState(v, old)).toMatchObject({ step: 2, correct: 2, total: 2, draft: "My saved A1 answer", marks: { reading: [1, 1], listening: [1, 1] } });
      expect(expandedState(v, old).marks?.language).toBeUndefined();
      const current: VariantState = { ...old, marks: { language: [5, 6] } };
      expect(expandedState(v, current)).toBe(current);
    }
  });
});
