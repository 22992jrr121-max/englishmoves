import { describe, expect, it } from "vitest";
import { isWorkUnitId, placementNext, recurringErrors, shouldReassess, skillOfKey, suggestWorkLevel, workKeys, workLevelStatus, workUnitOpen, workUnitProgress, type WorkAttempt, type WorkState } from "@/lib/work-rules";
import { WORK_AREAS, WORK_INDEX, loadWorkUnit, spokenScript, unitsOf } from "@/lib/work";
import { LEVELS } from "@/lib/learning";

const id = (s: string) => ({ id: `CRR3-A1-01-${s}` });
const keys = workKeys({ quiz: id("V1"), reading: id("R1"), listening: id("L1"), sentence: id("T1"), email: id("W1"), roleplay: id("S1") });
const a = (ok: boolean): WorkAttempt => ({ first: "x", ok });
const state = (attempts: Record<string, WorkAttempt>): WorkState => ({ work: "CRR3-A1-01", attempts });

describe("Trabajo package", () => {
  it("has 36 units, six per level from A1 to C2, in the first area of the catalogue", () => {
    expect(WORK_AREAS.map((x) => x.id)).toEqual(["auditoria-crr3"]);
    expect(WORK_INDEX).toHaveLength(36);
    for (const l of LEVELS) expect(unitsOf("auditoria-crr3", l).map((u) => u.order)).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it("loads a unit with its stable id, two conversation turns and the answer of the vocabulary question", async () => {
    const u = await loadWorkUnit("CRR3-C2-06");
    expect(u?.level).toBe("C2");
    expect(u?.roleplay.turns).toHaveLength(2);
    expect(u?.vocabulary).toHaveLength(5);
    expect(u?.quiz.options[u.quiz.answer]).toBeTruthy();
  });
  it("speaks the dialogue without the speaker labels", () => {
    expect(spokenScript("Model owner: What is your role? Internal auditor: I work in internal audit.")).toBe("What is your role? I work in internal audit.");
  });
});

describe("unit completion", () => {
  const required = [keys.reading, keys.listening, keys.sentence, keys.email, ...keys.turns];
  it("needs reading, listening, sentence, email and both conversation turns attempted", () => {
    const five = { [keys.reading]: a(true), [keys.listening]: a(true), [keys.sentence]: a(true), [keys.email]: a(false), [keys.turns[0]]: a(true) };
    expect(workUnitProgress(state(five), keys)).toMatchObject({ done: false, progress: 83, score: null });
    expect(workUnitProgress(state({ ...five, [keys.turns[1]]: a(true) }), keys)).toMatchObject({ done: true, progress: 100, score: 83 });
  });
  it("is not completed below 70 % and says which answers to improve", () => {
    const four = Object.fromEntries(required.map((k, i) => [k, a(i < 4)]));
    const p = workUnitProgress(state(four), keys);
    expect(p).toMatchObject({ done: false, allTried: true, score: 67 });
    expect(p.progress).toBeLessThan(100);
    expect(p.toImprove).toEqual([keys.turns[0], keys.turns[1]]);
    // improving one of them reaches the pass mark
    expect(workUnitProgress(state({ ...four, [keys.turns[0]]: a(true) }), keys)).toMatchObject({ done: true, score: 83 });
  });
  it("does not open with the vocabulary question alone", () => {
    expect(workUnitProgress(state({ [keys.quiz]: a(true) }), keys)).toMatchObject({ done: false, progress: 0 });
  });
  it("requires the confirmed 70 % mark with extra practice before a unit counts toward the six-unit level", () => {
    const practice = ["P1", "P2", "P3"];
    const all = [keys.quiz, ...required, ...practice];
    const attempts = Object.fromEntries(all.map((k, i) => [k, a(i < 7)]));
    expect(workUnitProgress(state(attempts), keys, practice)).toMatchObject({ score: 70, done: true });
    expect(workUnitProgress(state({ ...attempts, [keys.quiz]: a(false) }), keys, practice)).toMatchObject({ score: 60, done: false });
  });
});

describe("level", () => {
  it("opens units of the student's level and below", () => {
    expect(workUnitOpen("A2", "B1")).toBe(true);
    expect(workUnitOpen("B1", "B1")).toBe(true);
    expect(workUnitOpen("B2", "B1")).toBe(false);
  });
  it("opens the next level only when the six units of the level are completed", () => {
    const ids = unitsOf("auditoria-crr3", "A2").map((u) => u.id);
    expect(workLevelStatus(ids, ids.slice(0, 5), "A2")).toMatchObject({ done: 5, total: 6, complete: false, next: "B1" });
    expect(workLevelStatus(ids, [...ids, "CRR3-A1-01"], "A2")).toMatchObject({ done: 6, complete: true, next: "B1" });
    expect(workLevelStatus(unitsOf("auditoria-crr3", "C2").map((u) => u.id), [], "C2").next).toBeNull();
  });
  it("asks whether the level fits after two completed units", () => {
    expect([0, 1, 2, 3, 6].map(shouldReassess)).toEqual([false, false, true, false, false]);
  });
  it("recognises package unit ids and not older lesson titles", () => {
    expect(isWorkUnitId("CRR3-B2-03")).toBe(true);
    expect(isWorkUnitId("Negociar con proveedores")).toBe(false);
  });
});

describe("orientation test", () => {
  it("starts at A1 and stops at the first level that is clearly hard", () => {
    expect(placementNext({})).toBe("A1");
    expect(placementNext({ A1: "easy", A2: "ok" })).toBe("B1");
    expect(placementNext({ A1: "easy", A2: "hard" })).toBeNull();
    expect(placementNext({ A1: "easy", A2: "easy", B1: "easy", B2: "easy", C1: "easy", C2: "ok" })).toBeNull();
  });
  it("suggests the highest level handled with moderate support", () => {
    expect(suggestWorkLevel({ A1: "hard" })).toBe("A1");
    expect(suggestWorkLevel({ A1: "easy", A2: "ok", B1: "hard" })).toBe("A2");
    expect(suggestWorkLevel({ A1: "easy", A2: "easy", B1: "easy", B2: "easy", C1: "ok", C2: "ok" })).toBe("C2");
  });
});

describe("end-of-level summary", () => {
  it("lists the skills with two or more answers to improve, worst first", () => {
    expect(skillOfKey("CRR3-A1-01-S1#2")).toBe("roleplay");
    const s1 = state({ "CRR3-A1-01-W1": a(false), "CRR3-A1-01-R1": a(false), "CRR3-A1-01-T1": a(true) });
    const s2 = state({ "CRR3-A1-02-W1": a(false), "CRR3-A1-02-R1": a(true), "CRR3-A1-02-S1#1": a(false), "CRR3-A1-02-S1#2": a(false) });
    const s3 = state({ "CRR3-A1-03-W1": a(false) });
    expect(recurringErrors([s1, s2, s3])).toEqual([{ skill: "email", missed: 3, total: 3 }, { skill: "roleplay", missed: 2, total: 2 }]);
  });
});
