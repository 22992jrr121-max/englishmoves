import { describe, expect, it } from "vitest";
import packageA1 from "@/content/work/auditoria-crr3/A1.json";
import packageA2 from "@/content/work/auditoria-crr3/A2.json";
import packageB1 from "@/content/work/auditoria-crr3/B1.json";
import packageB2 from "@/content/work/auditoria-crr3/B2.json";
import packageC1 from "@/content/work/auditoria-crr3/C1.json";
import packageC2 from "@/content/work/auditoria-crr3/C2.json";
import { loadWorkUnit } from "@/lib/work";
import { checkDailyPractice } from "@/lib/daily-practice";
import { workKeys, workUnitProgress, type WorkState } from "@/lib/work-rules";

describe("uploaded Trabajo A1 practice", () => {
  it("provides 54 unique activities across the six real A1 units", async () => {
    const ids: string[] = [];
    for (let n = 1; n <= 6; n++) {
      const unit = await loadWorkUnit(`CRR3-A1-0${n}`);
      expect(unit?.extraPractice).toHaveLength(9);
      ids.push(...(unit?.extraPractice ?? []).map((item) => item.id));
    }
    expect(ids).toHaveLength(54);
    expect(new Set(ids).size).toBe(54);
    expect(packageA1.units).toHaveLength(6);
  });
  it("checks all 48 objective answers locally and rejects wrong answers", async () => {
    for (let n = 1; n <= 6; n++) {
      const unit = await loadWorkUnit(`CRR3-A1-0${n}`);
      for (const item of unit?.extraPractice ?? []) {
        if (item.type === "open_situation") continue;
        const answer = item.type === "multiple_choice" ? item.answer_index : item.type === "fill_blank" ? `  ${item.accepted_answers[0]?.toUpperCase()}  ` : item.correct_order;
        const wrong = item.type === "multiple_choice" ? -1 : item.type === "fill_blank" ? "incorrect" : [];
        expect(checkDailyPractice(item, answer)).toBe(true);
        expect(checkDailyPractice(item, wrong)).toBe(false);
      }
    }
  });
  it("keeps the six open situations optional and outside the mark", async () => {
    const unit = await loadWorkUnit("CRR3-A1-01");
    if (!unit) throw new Error("Missing unit");
    const keys = workKeys(unit);
    const required = [keys.quiz, keys.reading, keys.listening, keys.sentence, keys.email, ...keys.turns];
    const attempts = Object.fromEntries(required.map((id) => [id, { first: "saved", ok: true }]));
    const state: WorkState = { work: unit.id, attempts };
    const before = workUnitProgress(state, keys);
    expect(workUnitProgress({ ...state, attempts: { ...attempts, "CRR3-A1-01-P9": { first: "optional", ok: false } } }, keys)).toEqual(before);
    expect(unit.extraPractice?.filter((item) => !item.counts_toward_70_percent).map((item) => item.type)).toEqual(["open_situation"]);
  });
  it("requires all eight new objective questions for an unfinished unit", async () => {
    const unit = await loadWorkUnit("CRR3-A1-01");
    if (!unit) throw new Error("Missing unit");
    const keys = workKeys(unit);
    const extra = (unit.extraPractice ?? []).filter((item) => item.counts_toward_70_percent).map((item) => item.id);
    expect(extra).toHaveLength(8);
    const original = [keys.quiz, keys.reading, keys.listening, keys.sentence, keys.email, ...keys.turns];
    const attempts = Object.fromEntries(original.map((id) => [id, { first: "saved", ok: true }]));
    expect(workUnitProgress({ work: unit.id, attempts }, keys, extra).allTried).toBe(false);
    expect(workUnitProgress({ work: unit.id, attempts }, keys).done).toBe(true);
    const all = { ...attempts, ...Object.fromEntries(extra.map((id, i) => [id, { first: "answer", ok: i < 3 }])) };
    expect(workUnitProgress({ work: unit.id, attempts: all }, keys, extra)).toMatchObject({ allTried: true, done: false, score: 67 });
    const retry = extra[3];
    if (!retry) throw new Error("Missing question");
    expect(workUnitProgress({ work: unit.id, attempts: { ...all, [retry]: { first: "answer", second: "corrected", ok: true } } }, keys, extra)).toMatchObject({ done: true, score: 73 });
    expect(attempts[keys.reading]?.first).toBe("saved");
  });
});

describe("uploaded Trabajo A2 practice", () => {
  it("provides 54 unique activities across the six real A2 units", async () => {
    const ids: string[] = [];
    for (let n = 1; n <= 6; n++) {
      const unit = await loadWorkUnit(`CRR3-A2-0${n}`);
      expect(unit?.extraPractice).toHaveLength(9);
      ids.push(...(unit?.extraPractice ?? []).map((item) => item.id));
    }
    expect(ids).toHaveLength(54);
    expect(new Set(ids).size).toBe(54);
    expect(packageA2.units).toHaveLength(6);
  });
  it("checks all 48 objective answers locally and rejects wrong answers", async () => {
    for (let n = 1; n <= 6; n++) {
      const unit = await loadWorkUnit(`CRR3-A2-0${n}`);
      for (const item of unit?.extraPractice ?? []) {
        if (item.type === "open_situation") continue;
        const answer = item.type === "multiple_choice" ? item.answer_index : item.type === "fill_blank" ? `  ${item.accepted_answers[0]?.toUpperCase()}  ` : item.correct_order;
        const wrong = item.type === "multiple_choice" ? -1 : item.type === "fill_blank" ? "incorrect" : [];
        expect(checkDailyPractice(item, answer)).toBe(true);
        expect(checkDailyPractice(item, wrong)).toBe(false);
      }
    }
  });
  it("keeps the six open situations optional and outside the mark", async () => {
    const unit = await loadWorkUnit("CRR3-A2-01");
    if (!unit) throw new Error("Missing unit");
    const keys = workKeys(unit);
    const required = [keys.quiz, keys.reading, keys.listening, keys.sentence, keys.email, ...keys.turns];
    const attempts = Object.fromEntries(required.map((id) => [id, { first: "saved", ok: true }]));
    const state: WorkState = { work: unit.id, attempts };
    const before = workUnitProgress(state, keys);
    expect(workUnitProgress({ ...state, attempts: { ...attempts, "CRR3-A2-01-P9": { first: "optional", ok: false } } }, keys)).toEqual(before);
    expect(unit.extraPractice?.filter((item) => !item.counts_toward_70_percent).map((item) => item.type)).toEqual(["open_situation"]);
  });
  it("requires all eight new objective questions for an unfinished unit", async () => {
    const unit = await loadWorkUnit("CRR3-A2-01");
    if (!unit) throw new Error("Missing unit");
    const keys = workKeys(unit);
    const extra = (unit.extraPractice ?? []).filter((item) => item.counts_toward_70_percent).map((item) => item.id);
    expect(extra).toHaveLength(8);
    const original = [keys.quiz, keys.reading, keys.listening, keys.sentence, keys.email, ...keys.turns];
    const attempts = Object.fromEntries(original.map((id) => [id, { first: "saved", ok: true }]));
    expect(workUnitProgress({ work: unit.id, attempts }, keys, extra).allTried).toBe(false);
    expect(workUnitProgress({ work: unit.id, attempts }, keys).done).toBe(true);
    const all = { ...attempts, ...Object.fromEntries(extra.map((id, i) => [id, { first: "answer", ok: i < 3 }])) };
    expect(workUnitProgress({ work: unit.id, attempts: all }, keys, extra)).toMatchObject({ allTried: true, done: false, score: 67 });
    const retry = extra[3];
    if (!retry) throw new Error("Missing question");
    expect(workUnitProgress({ work: unit.id, attempts: { ...all, [retry]: { first: "answer", second: "corrected", ok: true } } }, keys, extra)).toMatchObject({ done: true, score: 73 });
    expect(attempts[keys.reading]?.first).toBe("saved");
  });
});

describe("uploaded Trabajo B1 practice", () => {
  it("provides 54 unique activities across the six real B1 units", async () => {
    const ids: string[] = [];
    for (let n = 1; n <= 6; n++) {
      const unit = await loadWorkUnit(`CRR3-B1-0${n}`);
      expect(unit?.extraPractice).toHaveLength(9);
      ids.push(...(unit?.extraPractice ?? []).map((item) => item.id));
    }
    expect(ids).toHaveLength(54);
    expect(new Set(ids).size).toBe(54);
    expect(packageB1.units).toHaveLength(6);
  });
  it("checks all 48 objective answers locally and rejects wrong answers", async () => {
    for (let n = 1; n <= 6; n++) {
      const unit = await loadWorkUnit(`CRR3-B1-0${n}`);
      for (const item of unit?.extraPractice ?? []) {
        if (item.type === "open_situation") continue;
        const answer = item.type === "multiple_choice" ? item.answer_index : item.type === "fill_blank" ? `  ${item.accepted_answers[0]?.toUpperCase()}  ` : item.correct_order;
        const wrong = item.type === "multiple_choice" ? -1 : item.type === "fill_blank" ? "incorrect" : [];
        expect(checkDailyPractice(item, answer)).toBe(true);
        expect(checkDailyPractice(item, wrong)).toBe(false);
      }
    }
  });
  it("keeps the six open situations optional and outside the mark", async () => {
    const unit = await loadWorkUnit("CRR3-B1-01");
    if (!unit) throw new Error("Missing unit");
    const keys = workKeys(unit);
    const required = [keys.quiz, keys.reading, keys.listening, keys.sentence, keys.email, ...keys.turns];
    const attempts = Object.fromEntries(required.map((id) => [id, { first: "saved", ok: true }]));
    const state: WorkState = { work: unit.id, attempts };
    const before = workUnitProgress(state, keys);
    expect(workUnitProgress({ ...state, attempts: { ...attempts, "CRR3-B1-01-P9": { first: "optional", ok: false } } }, keys)).toEqual(before);
    expect(unit.extraPractice?.filter((item) => !item.counts_toward_70_percent).map((item) => item.type)).toEqual(["open_situation"]);
  });
  it("requires all eight new objective questions for an unfinished unit", async () => {
    const unit = await loadWorkUnit("CRR3-B1-01");
    if (!unit) throw new Error("Missing unit");
    const keys = workKeys(unit);
    const extra = (unit.extraPractice ?? []).filter((item) => item.counts_toward_70_percent).map((item) => item.id);
    expect(extra).toHaveLength(8);
    const original = [keys.quiz, keys.reading, keys.listening, keys.sentence, keys.email, ...keys.turns];
    const attempts = Object.fromEntries(original.map((id) => [id, { first: "saved", ok: true }]));
    expect(workUnitProgress({ work: unit.id, attempts }, keys, extra).allTried).toBe(false);
    expect(workUnitProgress({ work: unit.id, attempts }, keys).done).toBe(true);
    const all = { ...attempts, ...Object.fromEntries(extra.map((id, i) => [id, { first: "answer", ok: i < 3 }])) };
    expect(workUnitProgress({ work: unit.id, attempts: all }, keys, extra)).toMatchObject({ allTried: true, done: false, score: 67 });
    const retry = extra[3];
    if (!retry) throw new Error("Missing question");
    expect(workUnitProgress({ work: unit.id, attempts: { ...all, [retry]: { first: "answer", second: "corrected", ok: true } } }, keys, extra)).toMatchObject({ done: true, score: 73 });
    expect(attempts[keys.reading]?.first).toBe("saved");
  });
});

describe("uploaded Trabajo B2 practice", () => {
  it("provides 54 unique activities across the six real B2 units", async () => {
    const ids: string[] = [];
    for (let n = 1; n <= 6; n++) {
      const unit = await loadWorkUnit(`CRR3-B2-0${n}`);
      expect(unit?.extraPractice).toHaveLength(9);
      ids.push(...(unit?.extraPractice ?? []).map((item) => item.id));
    }
    expect(ids).toHaveLength(54);
    expect(new Set(ids).size).toBe(54);
    expect(packageB2.units).toHaveLength(6);
  });
  it("checks all 48 objective answers locally and rejects wrong answers", async () => {
    for (let n = 1; n <= 6; n++) {
      const unit = await loadWorkUnit(`CRR3-B2-0${n}`);
      for (const item of unit?.extraPractice ?? []) {
        if (item.type === "open_situation") continue;
        const answer = item.type === "multiple_choice" ? item.answer_index : item.type === "fill_blank" ? `  ${item.accepted_answers[0]?.toUpperCase()}  ` : item.correct_order;
        const wrong = item.type === "multiple_choice" ? -1 : item.type === "fill_blank" ? "incorrect" : [];
        expect(checkDailyPractice(item, answer)).toBe(true);
        expect(checkDailyPractice(item, wrong)).toBe(false);
      }
    }
  });
  it("keeps the six open situations optional and outside the mark", async () => {
    const unit = await loadWorkUnit("CRR3-B2-01");
    if (!unit) throw new Error("Missing unit");
    const keys = workKeys(unit);
    const required = [keys.quiz, keys.reading, keys.listening, keys.sentence, keys.email, ...keys.turns];
    const attempts = Object.fromEntries(required.map((id) => [id, { first: "saved", ok: true }]));
    const state: WorkState = { work: unit.id, attempts };
    const before = workUnitProgress(state, keys);
    expect(workUnitProgress({ ...state, attempts: { ...attempts, "CRR3-B2-01-P9": { first: "optional", ok: false } } }, keys)).toEqual(before);
    expect(unit.extraPractice?.filter((item) => !item.counts_toward_70_percent).map((item) => item.type)).toEqual(["open_situation"]);
  });
  it("requires all eight new objective questions for an unfinished unit", async () => {
    const unit = await loadWorkUnit("CRR3-B2-01");
    if (!unit) throw new Error("Missing unit");
    const keys = workKeys(unit);
    const extra = (unit.extraPractice ?? []).filter((item) => item.counts_toward_70_percent).map((item) => item.id);
    expect(extra).toHaveLength(8);
    const original = [keys.quiz, keys.reading, keys.listening, keys.sentence, keys.email, ...keys.turns];
    const attempts = Object.fromEntries(original.map((id) => [id, { first: "saved", ok: true }]));
    expect(workUnitProgress({ work: unit.id, attempts }, keys, extra).allTried).toBe(false);
    expect(workUnitProgress({ work: unit.id, attempts }, keys).done).toBe(true);
    const all = { ...attempts, ...Object.fromEntries(extra.map((id, i) => [id, { first: "answer", ok: i < 3 }])) };
    expect(workUnitProgress({ work: unit.id, attempts: all }, keys, extra)).toMatchObject({ allTried: true, done: false, score: 67 });
    const retry = extra[3];
    if (!retry) throw new Error("Missing question");
    expect(workUnitProgress({ work: unit.id, attempts: { ...all, [retry]: { first: "answer", second: "corrected", ok: true } } }, keys, extra)).toMatchObject({ done: true, score: 73 });
    expect(attempts[keys.reading]?.first).toBe("saved");
  });
});

describe("uploaded Trabajo C1 practice", () => {
  it("provides 54 unique activities across the six real C1 units", async () => {
    const ids: string[] = [];
    for (let n = 1; n <= 6; n++) {
      const unit = await loadWorkUnit(`CRR3-C1-0${n}`);
      expect(unit?.extraPractice).toHaveLength(9);
      ids.push(...(unit?.extraPractice ?? []).map((item) => item.id));
    }
    expect(ids).toHaveLength(54);
    expect(new Set(ids).size).toBe(54);
    expect(packageC1.units).toHaveLength(6);
  });
  it("checks all 48 objective answers locally and rejects wrong answers", async () => {
    for (let n = 1; n <= 6; n++) {
      const unit = await loadWorkUnit(`CRR3-C1-0${n}`);
      for (const item of unit?.extraPractice ?? []) {
        if (item.type === "open_situation") continue;
        const answer = item.type === "multiple_choice" ? item.answer_index : item.type === "fill_blank" ? `  ${item.accepted_answers[0]?.toUpperCase()}  ` : item.correct_order;
        const wrong = item.type === "multiple_choice" ? -1 : item.type === "fill_blank" ? "incorrect" : [];
        expect(checkDailyPractice(item, answer)).toBe(true);
        expect(checkDailyPractice(item, wrong)).toBe(false);
      }
    }
  });
  it("keeps the six open situations optional and outside the mark", async () => {
    const unit = await loadWorkUnit("CRR3-C1-01");
    if (!unit) throw new Error("Missing unit");
    const keys = workKeys(unit);
    const required = [keys.quiz, keys.reading, keys.listening, keys.sentence, keys.email, ...keys.turns];
    const attempts = Object.fromEntries(required.map((id) => [id, { first: "saved", ok: true }]));
    const state: WorkState = { work: unit.id, attempts };
    const before = workUnitProgress(state, keys);
    expect(workUnitProgress({ ...state, attempts: { ...attempts, "CRR3-C1-01-P9": { first: "optional", ok: false } } }, keys)).toEqual(before);
    expect(unit.extraPractice?.filter((item) => !item.counts_toward_70_percent).map((item) => item.type)).toEqual(["open_situation"]);
  });
  it("requires all eight new objective questions for an unfinished unit", async () => {
    const unit = await loadWorkUnit("CRR3-C1-01");
    if (!unit) throw new Error("Missing unit");
    const keys = workKeys(unit);
    const extra = (unit.extraPractice ?? []).filter((item) => item.counts_toward_70_percent).map((item) => item.id);
    expect(extra).toHaveLength(8);
    const original = [keys.quiz, keys.reading, keys.listening, keys.sentence, keys.email, ...keys.turns];
    const attempts = Object.fromEntries(original.map((id) => [id, { first: "saved", ok: true }]));
    expect(workUnitProgress({ work: unit.id, attempts }, keys, extra).allTried).toBe(false);
    expect(workUnitProgress({ work: unit.id, attempts }, keys).done).toBe(true);
    const all = { ...attempts, ...Object.fromEntries(extra.map((id, i) => [id, { first: "answer", ok: i < 3 }])) };
    expect(workUnitProgress({ work: unit.id, attempts: all }, keys, extra)).toMatchObject({ allTried: true, done: false, score: 67 });
    const retry = extra[3];
    if (!retry) throw new Error("Missing question");
    expect(workUnitProgress({ work: unit.id, attempts: { ...all, [retry]: { first: "answer", second: "corrected", ok: true } } }, keys, extra)).toMatchObject({ done: true, score: 73 });
    expect(attempts[keys.reading]?.first).toBe("saved");
  });
});

describe("uploaded Trabajo C2 practice", () => {
  it("provides 54 unique activities across the six real C2 units", async () => {
    const ids: string[] = [];
    for (let n = 1; n <= 6; n++) {
      const unit = await loadWorkUnit(`CRR3-C2-0${n}`);
      expect(unit?.extraPractice).toHaveLength(9);
      ids.push(...(unit?.extraPractice ?? []).map((item) => item.id));
    }
    expect(ids).toHaveLength(54);
    expect(new Set(ids).size).toBe(54);
    expect(packageC2.units).toHaveLength(6);
  });
  it("checks all 48 objective answers locally and rejects wrong answers", async () => {
    for (let n = 1; n <= 6; n++) {
      const unit = await loadWorkUnit(`CRR3-C2-0${n}`);
      for (const item of unit?.extraPractice ?? []) {
        if (item.type === "open_situation") continue;
        const answer = item.type === "multiple_choice" ? item.answer_index : item.type === "fill_blank" ? `  ${item.accepted_answers[0]?.toUpperCase()}  ` : item.correct_order;
        const wrong = item.type === "multiple_choice" ? -1 : item.type === "fill_blank" ? "incorrect" : [];
        expect(checkDailyPractice(item, answer)).toBe(true);
        expect(checkDailyPractice(item, wrong)).toBe(false);
      }
    }
  });
  it("keeps the six open situations optional and outside the mark", async () => {
    const unit = await loadWorkUnit("CRR3-C2-01");
    if (!unit) throw new Error("Missing unit");
    const keys = workKeys(unit);
    const required = [keys.quiz, keys.reading, keys.listening, keys.sentence, keys.email, ...keys.turns];
    const attempts = Object.fromEntries(required.map((id) => [id, { first: "saved", ok: true }]));
    const state: WorkState = { work: unit.id, attempts };
    const before = workUnitProgress(state, keys);
    expect(workUnitProgress({ ...state, attempts: { ...attempts, "CRR3-C2-01-P9": { first: "optional", ok: false } } }, keys)).toEqual(before);
    expect(unit.extraPractice?.filter((item) => !item.counts_toward_70_percent).map((item) => item.type)).toEqual(["open_situation"]);
  });
  it("requires all eight new objective questions for an unfinished unit", async () => {
    const unit = await loadWorkUnit("CRR3-C2-01");
    if (!unit) throw new Error("Missing unit");
    const keys = workKeys(unit);
    const extra = (unit.extraPractice ?? []).filter((item) => item.counts_toward_70_percent).map((item) => item.id);
    expect(extra).toHaveLength(8);
    const original = [keys.quiz, keys.reading, keys.listening, keys.sentence, keys.email, ...keys.turns];
    const attempts = Object.fromEntries(original.map((id) => [id, { first: "saved", ok: true }]));
    expect(workUnitProgress({ work: unit.id, attempts }, keys, extra).allTried).toBe(false);
    expect(workUnitProgress({ work: unit.id, attempts }, keys).done).toBe(true);
    const all = { ...attempts, ...Object.fromEntries(extra.map((id, i) => [id, { first: "answer", ok: i < 3 }])) };
    expect(workUnitProgress({ work: unit.id, attempts: all }, keys, extra)).toMatchObject({ allTried: true, done: false, score: 67 });
    const retry = extra[3];
    if (!retry) throw new Error("Missing question");
    expect(workUnitProgress({ work: unit.id, attempts: { ...all, [retry]: { first: "answer", second: "corrected", ok: true } } }, keys, extra)).toMatchObject({ done: true, score: 73 });
    expect(attempts[keys.reading]?.first).toBe("saved");
  });
});
