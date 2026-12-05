import { describe, expect, it } from "vitest";
import { DIAGNOSTIC, levelFromScore, nextMastery } from "@/lib/learning";

describe("diagnostic", () => {
  it("has exactly 10 questions", () => {
    expect(DIAGNOSTIC).toHaveLength(10);
  });
  it("maps scores to CEFR levels", () => {
    expect(levelFromScore(0)).toBe("A1");
    expect(levelFromScore(4)).toBe("A2");
    expect(levelFromScore(6)).toBe("B1");
    expect(levelFromScore(8)).toBe("B2");
    expect(levelFromScore(9)).toBe("C1");
    expect(levelFromScore(10)).toBe("C2");
  });
});

describe("mastery", () => {
  it("rises on correct and drops on wrong, clamped", () => {
    expect(nextMastery(50, true)).toBe(70);
    expect(nextMastery(10, false)).toBe(0);
    expect(nextMastery(95, true)).toBe(100);
  });
});

import { checkCourseAnswer, courseLevel, examPassed, examScore, examUnlocked, nextLevel, qualifyingUnits, unitUnlocked } from "@/lib/learning";
describe("level progression", () => {
  const u = (level: string, n: number, status = "done", block = "general") => ({ block, level, status, topic: `${level}-${String(n).padStart(2, "0")}` });
  const twelve = (level: string) => Array.from({ length: 12 }, (_, i) => u(level, i + 1));
  it("next level after A2 is B1 and C1 is the top", () => {
    expect(nextLevel("A2")).toBe("B1");
    expect(nextLevel("C1")).toBeNull();
    expect(courseLevel("C2")).toBe("C1");
  });
  it("only counts finished course units of the level", () => {
    expect(qualifyingUnits([u("A2", 1), u("A2", 2, "in_progress"), u("A2", 3, "done", "daily"), u("B1", 1), { block: "general", level: "A2", status: "done", topic: "Travel" }], "A2")).toBe(1);
  });
  it("unlocks the exam only with all 12 units of the level", () => {
    expect(examUnlocked(twelve("A2").slice(0, 11), "A2")).toBe(false);
    expect(examUnlocked(twelve("A2"), "A2")).toBe(true);
    expect(examUnlocked(twelve("C1"), "C1")).toBe(false);
  });
  it("opens units one after another within the student's level", () => {
    expect(unitUnlocked("B1-01", "B1", [])).toBe(true);
    expect(unitUnlocked("B1-03", "B1", ["B1-01"])).toBe(false);
    expect(unitUnlocked("B1-03", "B1", ["B1-01", "B1-02"])).toBe(true);
    expect(unitUnlocked("A2-12", "B1", [])).toBe(true);
    expect(unitUnlocked("B2-01", "B1", [])).toBe(false);
  });
  it("checks answers ignoring case/spaces and accepting variants", () => {
    expect(checkCourseAnswer("  Hello ", "hello")).toBe(true);
    expect(checkCourseAnswer("6", "six", ["6"])).toBe(true);
    expect(checkCourseAnswer("seven", "six", ["6"])).toBe(false);
  });
  it("passes the exam at 70%", () => {
    expect(examScore(10, 15)).toBe(67);
    expect(examPassed(examScore(10, 15))).toBe(false);
    expect(examPassed(examScore(11, 15))).toBe(true);
  });
});

import { ofBlock, scenariosFor, SCENARIOS as ALL_SCENARIOS } from "@/lib/learning";

describe("independent study spaces", () => {
  it("keeps only the rows of the space being studied", () => {
    const rows = [{ block: "daily", t: "sunbed" }, { block: "work", t: "deadline" }, { block: "general", t: "although" }, { block: null, t: "x" }];
    expect(ofBlock(rows, "work").map((r) => r.t)).toEqual(["deadline"]);
    expect(ofBlock(rows, "daily").map((r) => r.t)).toEqual(["sunbed"]);
    expect(ofBlock(undefined, "general")).toEqual([]);
  });

  it("offers each space only its own speaking situations", () => {
    expect(scenariosFor("daily")).toContain("holiday");
    expect(scenariosFor("daily")).not.toContain("meeting");
    expect(scenariosFor("work")).toContain("meeting");
    expect(scenariosFor("work")).not.toContain("holiday");
    for (const b of ["daily", "general", "work"] as const) {
      expect(scenariosFor(b).length).toBeGreaterThan(0);
      for (const id of scenariosFor(b)) expect(ALL_SCENARIOS[id].block).toBe(b);
    }
  });
});

import { levelFor, spaceLevelUp } from "@/lib/learning";

describe("one level per space", () => {
  const profile = { level: "B2", level_daily: "B1", level_work: "A2" };
  it("reads a different level in each space", () => {
    expect(levelFor(profile, "general")).toBe("B2");
    expect(levelFor(profile, "daily")).toBe("B1");
    expect(levelFor(profile, "work")).toBe("A2");
  });
  it("starts a space without its own level at the General level", () => {
    expect(levelFor({ level: "B1", level_daily: null, level_work: null }, "work")).toBe("B1");
  });
  it("moves a space up after 6 finished lessons of its level averaging 70% or more", () => {
    const lesson = (score: number, block = "work", level = "A2") => ({ block, level, status: "done", score });
    const six = [80, 70, 75, 90, 60, 70].map((s) => lesson(s));
    expect(spaceLevelUp(six, "work", "A2")).toMatchObject({ done: 6, next: "B1", ready: true });
    expect(spaceLevelUp(six.slice(0, 5), "work", "A2").ready).toBe(false);
    expect(spaceLevelUp([50, 60, 60, 70, 60, 60].map((s) => lesson(s)), "work", "A2").ready).toBe(false);
    // lessons of another space or another level do not count
    expect(spaceLevelUp([...six.slice(0, 5), lesson(90, "daily"), lesson(90, "work", "A1")], "work", "A2").ready).toBe(false);
  });
});

import { checkLocal } from "@/lib/learning";

describe("local answer check (no AI)", () => {
  it("ignores case, punctuation and extra spaces", () => {
    expect(checkLocal("  could WE move it to friday ", "Could we move it to Friday?")).toBe(true);
  });
  it("treats contractions and their full forms as the same answer", () => {
    expect(checkLocal("I am not sure we will arrive", "I'm not sure we'll arrive.")).toBe(true);
    expect(checkLocal("I can’t come and I won't call", "I cannot come and I will not call")).toBe(true);
    expect(checkLocal("It's ready", "It is ready")).toBe(true);
  });
  it("still rejects a different answer", () => {
    expect(checkLocal("Could we moved it to Friday", "Could we move it to Friday?")).toBe(false);
  });
});
