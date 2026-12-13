import { describe, expect, it } from "vitest";
import { chooseExamForm, dailyUnitOpen, planPlacement, promotionDecision, receptiveStatus, scoreClosed, suggestedContext, unitProgress, variantPassed, variantScore } from "@/lib/daily-rules";

describe("Cotidiano placement test", () => {
  it("starts at B1", () => {
    expect(planPlacement({})).toEqual({ action: "receptive", level: "B1" });
  });
  it("needs 5/6 with at least 2/3 in each skill to pass a block", () => {
    expect(receptiveStatus({ reading: 3, listening: 2 })).toBe("pass");
    expect(receptiveStatus({ reading: 3, listening: 1 })).toBe("fail");
    expect(receptiveStatus({ reading: 2, listening: 2 })).toBe("borderline");
  });
  it("climbs while the student passes and assigns the highest level passed", () => {
    expect(planPlacement({ B1: { reading: 3, listening: 3 } })).toEqual({ action: "receptive", level: "B2" });
    expect(planPlacement({ B1: { reading: 3, listening: 3 }, B2: { reading: 1, listening: 1 } })).toEqual({ action: "assign", level: "B1", support: false });
    expect(planPlacement({ B1: { reading: 3, listening: 3 }, B2: { reading: 2, listening: 2 } })).toEqual({ action: "assign", level: "B2", support: false });
  });
  it("steps down after a failed block and never goes below A1", () => {
    expect(planPlacement({ B1: { reading: 1, listening: 1 } })).toEqual({ action: "receptive", level: "A2" });
    expect(planPlacement({ B1: { reading: 1, listening: 1 }, A2: { reading: 0, listening: 1 }, A1: { reading: 0, listening: 0 } })).toEqual({ action: "assign", level: "A1", support: true });
  });
  it("reaches C2 when every block is passed", () => {
    const ok = { reading: 3, listening: 3 };
    expect(planPlacement({ B1: ok, B2: ok, C1: ok, C2: ok })).toEqual({ action: "assign", level: "C2", support: false });
  });
});

describe("Cotidiano level exam", () => {
  it("passes with 70 % overall and 50 % or more in every skill", () => {
    const r = promotionDecision("B1", { reading: 100, listening: 66.7, writing: [3, 3, 2, 3], speaking: [3, 2, 3, 3] });
    expect(r.passed).toBe(true);
    expect(r.nextLevel).toBe("B2");
  });
  it("fails below 70 % overall", () => {
    expect(promotionDecision("B1", { reading: 66.7, listening: 66.7, writing: [2, 2, 2, 2], speaking: [3, 3, 3, 2] }).passed).toBe(false);
  });
  it("fails when one skill is under 50 % even with a high total", () => {
    const r = promotionDecision("A2", { reading: 100, listening: 33.3, writing: [4, 4, 4, 4], speaking: [4, 4, 4, 4] });
    expect(r.overall).toBeGreaterThan(70);
    expect(r.passed).toBe(false);
    expect(r.nextLevel).toBeNull();
  });
  it("fails when a production does not fulfil the task (under 2/4)", () => {
    expect(promotionDecision("A2", { reading: 100, listening: 100, writing: [1, 4, 4, 4], speaking: [4, 4, 4, 4] }).passed).toBe(false);
  });
  it("C2 can be passed but has no next level", () => {
    const r = promotionDecision("C2", { reading: 100, listening: 100, writing: [4, 4, 4, 4], speaking: [4, 4, 4, 4] });
    expect(r).toMatchObject({ passed: true, nextLevel: null });
  });
  it("counts unanswered questions as wrong", () => {
    const groups = [{ items: [{ id: "a", options: ["x", "y"], answer: 1 }, { id: "b", options: ["x", "y"], answer: 0 }] }];
    expect(scoreClosed(groups, { a: 1 })).toMatchObject({ correct: 1, total: 2, percent: 50 });
  });
  it("gives the other form on a retry", () => {
    expect(chooseExamForm(["a", "b"], [])).toBe("a");
    expect(chooseExamForm(["a", "b"], ["a"])).toBe("b");
    expect(chooseExamForm(["a", "b"], ["a", "b"])).toBe("a");
    expect(chooseExamForm(["a", "b"], ["a", "b", "a"])).toBe("b");
  });
});

describe("Cotidiano units", () => {
  it("opens units of the student's level and of lower levels only", () => {
    expect(dailyUnitOpen("B1", "B1")).toBe(true);
    expect(dailyUnitOpen("A2", "B1")).toBe(true);
    expect(dailyUnitOpen("B2", "B1")).toBe(false);
  });
  it("is completed when one situation is finished", () => {
    expect(unitProgress({ daily: "a2-5", variants: { travel: { step: 3, done: false, correct: 2, total: 3 } } })).toMatchObject({ done: false, progress: 50 });
    expect(unitProgress({ daily: "a2-5", variants: { travel: { step: 3, done: false, correct: 2, total: 3 }, work: { step: 6, done: true, correct: 2, total: 3 } } })).toMatchObject({ done: true, progress: 100, score: 67 });
  });
  it("lets a situation be finished only from 70 %", () => {
    expect(variantScore({ correct: 6, total: 9 })).toBe(67);
    expect(variantPassed({ correct: 6, total: 9 })).toBe(false);
    expect(variantPassed({ correct: 7, total: 9 })).toBe(true);
  });
  it("suggests the preferred context, or rotates the three in Variado", () => {
    expect(suggestedContext("travel", 4)).toBe("travel");
    expect([1, 2, 3, 4, 5, 6].map((o) => suggestedContext("mixed", o))).toEqual(["work", "travel", "daily", "work", "travel", "daily"]);
  });
});
