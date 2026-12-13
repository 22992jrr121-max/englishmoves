// Pure rules of the Trabajo space (static packages per professional area): unit progress, level choice, orientation test.
import { LEVELS, type Level } from "./learning";
import { PASS_MARK, percent } from "./guided";

export const WORK_STEPS = ["case", "vocabulary", "reading", "listening", "sentence", "email", "roleplay", "practice", "official"] as const;
export type WorkStep = (typeof WORK_STEPS)[number];
export const WORK_STEP_LABEL: Record<WorkStep, string> = { case: "Caso", vocabulary: "Vocabulario", reading: "Lectura", listening: "Escucha", sentence: "Frase", email: "Correo", roleplay: "Conversación", practice: "Práctica", official: "Lectura oficial" };

/** One answer of the student: the first try, the optional second try after seeing the model, and whether it matched the model (locally or self-assessed). */
export type WorkAttempt = { first: string; second?: string; ok: boolean };
export type WorkState = { work: string; attempts: Record<string, WorkAttempt> };

type UnitIds = { quiz: { id: string }; reading: { id: string }; listening: { id: string }; sentence: { id: string }; email: { id: string }; roleplay: { id: string } };
export type WorkKeys = { quiz: string; reading: string; listening: string; sentence: string; email: string; turns: [string, string] };

/** Keys under which attempts are stored: the package's exercise ids; the conversation keeps one per turn. */
export function workKeys(u: UnitIds): WorkKeys {
  return { quiz: u.quiz.id, reading: u.reading.id, listening: u.listening.id, sentence: u.sentence.id, email: u.email.id, turns: [`${u.roleplay.id}#1`, `${u.roleplay.id}#2`] };
}

/**
 * A unit is completed once reading, listening, sentence, email and both conversation turns have been attempted
 * AND 70 % or more of the answers match the model; below that the student improves the failed answers.
 */
export function workUnitProgress(state: WorkState, keys: WorkKeys, practiceIds: string[] = []) {
  const required = [keys.reading, keys.listening, keys.sentence, keys.email, ...keys.turns, ...practiceIds];
  const attempted = required.filter((k) => state.attempts[k]).length;
  const allTried = attempted === required.length;
  const all = [keys.quiz, ...required].flatMap((key) => state.attempts[key] ? [state.attempts[key]] : []);
  const score = allTried ? percent(all.filter((a) => a.ok).length, all.length) : null;
  const done = score !== null && score >= PASS_MARK;
  const toImprove = required.filter((k) => state.attempts[k]?.ok === false);
  return { done, allTried, toImprove, progress: done ? 100 : Math.min(95, Math.round((100 * attempted) / required.length)), score };
}

export function isWorkUnitId(topic: string) {
  return /^[A-Z0-9]+-(A1|A2|B1|B2|C1|C2)-\d{2}$/.test(topic);
}

/** A unit can be opened when it belongs to the student's Trabajo level or a lower one. */
export function workUnitOpen(unitLevel: string, studentLevel: Level) {
  const i = (LEVELS as readonly string[]).indexOf(unitLevel);
  return i >= 0 && i <= LEVELS.indexOf(studentLevel);
}

// ---------- Orientation test: one situation per level, from A1 upwards, self-assessed ----------
export type PlacementMark = "easy" | "ok" | "hard";

/** Next level to try: the test climbs from A1 and stops at the first level that felt clearly hard. */
export function placementNext(marks: Partial<Record<Level, PlacementMark>>): Level | null {
  for (const l of LEVELS) {
    if (!marks[l]) return l;
    if (marks[l] === "hard") return null;
  }
  return null;
}

/** Suggested starting level: the highest one handled (easily or with some support) before the first hard one; A1 at least. */
export function suggestWorkLevel(marks: Partial<Record<Level, PlacementMark>>): Level {
  let level: Level = "A1";
  for (const l of LEVELS) {
    if (!marks[l] || marks[l] === "hard") break;
    level = l;
  }
  return level;
}

// ---------- Level progress ----------
/** The next level opens when every unit of the current level is completed. */
export function workLevelStatus(levelUnitIds: string[], doneIds: string[], level: Level) {
  const done = levelUnitIds.filter((id) => doneIds.includes(id)).length;
  const next = LEVELS[LEVELS.indexOf(level) + 1] ?? null;
  return { done, total: levelUnitIds.length, complete: levelUnitIds.length > 0 && done === levelUnitIds.length, next };
}

/** After this many completed units of a level the app asks whether the level still fits. */
export const REASSESS_AFTER = 2;
export function shouldReassess(doneAtLevel: number) {
  return doneAtLevel === REASSESS_AFTER;
}

export type WorkSkill = "vocabulary" | "reading" | "listening" | "sentence" | "email" | "roleplay";
export const WORK_SKILL_LABEL: Record<WorkSkill, string> = { vocabulary: "Vocabulario", reading: "Lectura", listening: "Escucha", sentence: "Frase", email: "Correo", roleplay: "Conversación" };
const SKILL_BY_SUFFIX: Record<string, WorkSkill> = { V: "vocabulary", R: "reading", L: "listening", T: "sentence", W: "email", S: "roleplay" };

export function skillOfKey(key: string): WorkSkill | null {
  const m = /-([VRLTWS])\d+(#\d)?$/.exec(key);
  return m ? (SKILL_BY_SUFFIX[m[1]!] ?? null) : null;
}

/** Recurring errors of a level: skills where two or more answers did not match the model, worst first. */
export function recurringErrors(states: WorkState[]) {
  const tally = new Map<WorkSkill, { missed: number; total: number }>();
  for (const s of states)
    for (const [key, a] of Object.entries(s.attempts)) {
      const skill = skillOfKey(key);
      if (!skill) continue;
      const t = tally.get(skill) ?? { missed: 0, total: 0 };
      t.total++;
      if (!a.ok) t.missed++;
      tally.set(skill, t);
    }
  return [...tally.entries()].map(([skill, t]) => ({ skill, ...t })).filter((t) => t.missed >= 2).sort((a, b) => b.missed - a.missed);
}
