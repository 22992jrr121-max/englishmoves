// Pure rules of the Cotidiano ("Vida cotidiana") package: placement routing, exam scoring, promotion, unit progress.
import { LEVELS, type Level } from "./learning";
import { PASS_MARK, percent } from "./guided";

export const DAILY_CONTEXTS = ["work", "travel", "daily"] as const;
export type DailyContext = (typeof DAILY_CONTEXTS)[number];
export type DailyPreference = DailyContext | "mixed";
export const CONTEXT_LABEL: Record<DailyPreference, string> = { mixed: "Variado", work: "Trabajo", travel: "Viajes", daily: "Compras y vida diaria" };

export function isDailyPreference(x: unknown): x is DailyPreference {
  return x === "mixed" || (DAILY_CONTEXTS as readonly unknown[]).includes(x);
}

/** Situation suggested first for a unit: the student's preference, or a stable rotation of the three in "Variado". */
export function suggestedContext(pref: DailyPreference, order: number): DailyContext {
  if (pref !== "mixed") return pref;
  return DAILY_CONTEXTS[(((order - 1) % 3) + 3) % 3]!;
}

// ---------- Placement test (reading + listening only) ----------
export const PLACEMENT = { startLevel: "B1" as Level, itemsPerSkill: 3, passTotal: 5, passPerSkill: 2, borderlineTotal: 4, borderlinePerSkill: 2 };
export type Receptive = { reading: number; listening: number };
export type PlacementResults = Partial<Record<Level, Receptive>>;

export function receptiveStatus({ reading, listening }: Receptive): "pass" | "borderline" | "fail" {
  const min = Math.min(reading, listening);
  const total = reading + listening;
  if (total >= PLACEMENT.passTotal && min >= PLACEMENT.passPerSkill) return "pass";
  if (total === PLACEMENT.borderlineTotal && min >= PLACEMENT.borderlinePerSkill) return "borderline";
  return "fail";
}

export type PlacementPlan = { action: "receptive"; level: Level } | { action: "assign"; level: Level; support: boolean };

/** Next step of the placement: starts at B1, climbs while the student passes, steps down otherwise; A1 is the floor. */
export function planPlacement(results: PlacementResults): PlacementPlan {
  const status = (l: Level) => (results[l] ? receptiveStatus(results[l]!) : undefined);
  if (!results[PLACEMENT.startLevel]) return { action: "receptive", level: PLACEMENT.startLevel };
  const passes = LEVELS.filter((l) => status(l) === "pass");
  if (passes.length) {
    const highest = passes[passes.length - 1]!;
    const higher = LEVELS[LEVELS.indexOf(highest) + 1];
    if (higher && !results[higher]) return { action: "receptive", level: higher };
    return { action: "assign", level: higher && status(higher) === "borderline" ? higher : highest, support: false };
  }
  const lowest = LEVELS.find((l) => results[l])!;
  if (status(lowest) === "borderline") return { action: "assign", level: lowest, support: false };
  const lower = LEVELS[LEVELS.indexOf(lowest) - 1];
  return lower ? { action: "receptive", level: lower } : { action: "assign", level: "A1", support: true };
}

// ---------- Level exam ----------
export const DAILY_EXAM = { passPercent: 70, minPerSkill: 50, minTaskCriterion: 2, criteria: 4, maxPerCriterion: 4 };
export type Rubric = [number, number, number, number];
export const SKILLS = ["reading", "listening", "writing", "speaking"] as const;
export type Skill = (typeof SKILLS)[number];
export const SKILL_LABEL: Record<Skill, string> = { reading: "Lectura", listening: "Escucha", writing: "Escritura", speaking: "Conversación" };

type ClosedItem = { id: string; options: string[]; answer: number };

/** Percentage of right answers in multiple-choice groups; unanswered counts as wrong. */
export function scoreClosed(groups: { items: ClosedItem[] }[], responses: Record<string, number>) {
  const items = groups.flatMap((g) => g.items);
  const correct = items.filter((i) => responses[i.id] === i.answer).length;
  return { correct, total: items.length, percent: items.length ? (100 * correct) / items.length : 0 };
}

export function rubricPercent(r: Rubric) {
  const sum = r.reduce((s, v) => s + Math.max(0, Math.min(DAILY_EXAM.maxPerCriterion, Math.round(v))), 0);
  return (100 * sum) / (DAILY_EXAM.criteria * DAILY_EXAM.maxPerCriterion);
}

/** Pass = 70 % overall (each skill weighs 25 %), 50 % or more in every skill and at least 2/4 in task fulfilment of both productions. */
export function promotionDecision(level: Level, s: { reading: number; listening: number; writing: Rubric; speaking: Rubric }) {
  const skillScores: Record<Skill, number> = { reading: s.reading, listening: s.listening, writing: rubricPercent(s.writing), speaking: rubricPercent(s.speaking) };
  const scores = Object.values(skillScores);
  const overall = scores.reduce((a, b) => a + b, 0) / scores.length;
  const taskMet = s.writing[0] >= DAILY_EXAM.minTaskCriterion && s.speaking[0] >= DAILY_EXAM.minTaskCriterion;
  const passed = taskMet && overall >= DAILY_EXAM.passPercent && scores.every((v) => v >= DAILY_EXAM.minPerSkill);
  const next = LEVELS[LEVELS.indexOf(level) + 1] ?? null;
  return { passed, nextLevel: passed ? next : null, overall, skillScores };
}

/** A retry uses the other form: the first one not used yet, otherwise any form different from the last one. */
export function chooseExamForm(formIds: string[], usedIds: string[]) {
  const fresh = formIds.find((id) => !usedIds.includes(id));
  if (fresh) return fresh;
  const last = usedIds[usedIds.length - 1];
  return formIds.find((id) => id !== last) ?? formIds[0] ?? null;
}

// ---------- Unit progress (kept per situation) ----------
export const DAILY_STEPS = ["reading", "listening", "language", "writing", "speaking", "review"] as const;
export type DailyStep = (typeof DAILY_STEPS)[number];
export const STEP_LABEL: Record<DailyStep, string> = { reading: "Lectura", listening: "Escucha", language: "Lengua", writing: "Escritura", speaking: "Conversación", review: "Revisión" };
/** `missed` keeps, per step, the questions failed at the first try and not recovered yet in a reinforcement round. */
export type VariantState = { step: number; done: boolean; correct: number; total: number; marks?: Partial<Record<DailyStep, [number, number]>>; missed?: Partial<Record<DailyStep, number[]>>; draft?: string; turns?: [string, string] };

/** Mark of a situation: its reading, listening and language questions (first try, plus the ones recovered). */
export function variantScore(v: Pick<VariantState, "correct" | "total">) {
  return percent(v.correct, v.total);
}

/** A situation can be finished only with 70 % or more; below it the student does a reinforcement round. */
export function variantPassed(v: Pick<VariantState, "correct" | "total">) {
  return variantScore(v) >= PASS_MARK;
}
export type DailyState = { daily: string; variants: Partial<Record<DailyContext, VariantState>> };

/** A unit is completed as soon as one of its three situations is finished; progress follows the most advanced one. */
export function unitProgress(state: DailyState) {
  const vs = Object.values(state.variants).filter((v): v is VariantState => !!v);
  const finished = vs.filter((v) => v.done);
  const best = finished[0] ?? null;
  const progress = finished.length ? 100 : Math.round((Math.max(0, ...vs.map((v) => v.step)) / DAILY_STEPS.length) * 100);
  const score = best ? (best.total ? Math.round((best.correct / best.total) * 100) : 100) : null;
  return { done: finished.length > 0, progress, score };
}

export function isDailyUnitId(topic: string) {
  return /^(a1|a2|b1|b2|c1|c2)-[1-6]$/.test(topic);
}

/** A unit can be opened when it belongs to the student's Cotidiano level or to one already passed. */
export function dailyUnitOpen(unitLevel: string, studentLevel: Level) {
  const i = (LEVELS as readonly string[]).indexOf(unitLevel);
  return i >= 0 && i <= LEVELS.indexOf(studentLevel);
}
