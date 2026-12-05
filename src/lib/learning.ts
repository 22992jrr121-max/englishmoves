// Shared, browser-safe learning logic: levels, diagnostic, catalogs, answer checking.
export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Level = (typeof LEVELS)[number];
export type Block = "daily" | "general" | "work";

export const BLOCKS: Record<Block, { name: string; short: string; tagline: string }> = {
  daily: { name: "Inglés Cotidiano", short: "Cotidiano", tagline: "Expresiones reales para el día a día" },
  general: { name: "Inglés General", short: "General", tagline: "Tu curso por unidades de A1 a C1" },
  work: { name: "Inglés para tu Trabajo", short: "Trabajo", tagline: "Vocabulario a medida de tu puesto" },
};

export function isBlock(x: unknown): x is Block {
  return x === "daily" || x === "general" || x === "work";
}

/** Each study space is independent: only the rows of that space count in its review, notebook, history and progress. */
export function ofBlock<T extends { block: string | null }>(rows: T[] | null | undefined, block: Block): T[] {
  return (rows ?? []).filter((r) => r.block === block);
}

export type DiagnosticQuestion = { level: Level; q: string; options: string[]; answer: number };

/** 10 questions, two per band, increasing difficulty A1 → C2. */
export const DIAGNOSTIC: DiagnosticQuestion[] = [
  { level: "A1", q: "She ___ a teacher.", options: ["is", "are", "am", "be"], answer: 0 },
  { level: "A1", q: "I ___ coffee every morning.", options: ["drinks", "drink", "drinking", "am drink"], answer: 1 },
  { level: "A2", q: "Yesterday we ___ to the cinema.", options: ["go", "gone", "went", "going"], answer: 2 },
  { level: "A2", q: "This bag is ___ than that one.", options: ["more cheap", "cheapest", "cheaper", "cheap"], answer: 2 },
  { level: "B1", q: "I ___ here since 2019.", options: ["live", "have lived", "am living", "lived"], answer: 1 },
  { level: "B1", q: "If it rains, we ___ at home.", options: ["stay", "would stay", "will stay", "stayed"], answer: 2 },
  { level: "B2", q: "The report ___ by the time the meeting starts.", options: ["will have been finished", "will finish", "has finished", "is finishing"], answer: 0 },
  { level: "B2", q: "I wish I ___ more time to travel.", options: ["have", "had", "will have", "am having"], answer: 1 },
  { level: "C1", q: "Not only ___ late, but he also forgot the documents.", options: ["he arrived", "did he arrive", "he did arrive", "arrived he"], answer: 1 },
  { level: "C2", q: "Her argument, ___ compelling, failed to sway the board.", options: ["albeit", "despite", "whereas", "notwithstanding of"], answer: 0 },
];

/** Maps diagnostic correct answers (0–10) to a suggested CEFR level. */
export function levelFromScore(correct: number): Level {
  if (correct <= 2) return "A1";
  if (correct <= 4) return "A2";
  if (correct <= 6) return "B1";
  if (correct <= 8) return "B2";
  if (correct === 9) return "C1";
  return "C2";
}

export const DAILY_TOPICS = [
  { title: "En el restaurante", emoji: "🍝", description: "Pedir, preguntar por platos y pagar" },
  { title: "De compras", emoji: "🛍️", description: "Tallas, precios, devoluciones" },
  { title: "Transporte y viajes", emoji: "🚆", description: "Billetes, horarios, aeropuerto" },
  { title: "En el médico", emoji: "🩺", description: "Síntomas, citas, farmacia" },
  { title: "Vivienda y alquiler", emoji: "🏠", description: "Buscar piso, averías, vecinos" },
  { title: "Llamadas y citas", emoji: "📞", description: "Reservar, cambiar o cancelar" },
  { title: "Hacer amigos", emoji: "👋", description: "Presentarse, planes, small talk" },
  { title: "Gestiones y banco", emoji: "🏦", description: "Cuentas, trámites, oficinas" },
];

export const GENERAL_UNITS: Record<Level, string[]> = {
  A1: ["Hello! Personal information", "Family and friends", "Daily routines", "Food and drink", "My home", "Free time"],
  A2: ["Past experiences", "Travel and holidays", "Shopping and money", "Health and body", "Jobs and work", "Plans for the future"],
  B1: ["Life stories", "The world of work", "Technology today", "Environment", "Entertainment and media", "Relationships"],
  B2: ["Changing lifestyles", "Science and discovery", "Crime and justice", "Global issues", "Communication skills", "Arts and culture"],
  C1: ["Identity and society", "Persuasion and influence", "Innovation and ethics", "Language and thought", "Risk and reward", "The economy"],
  C2: ["Nuance and connotation", "Power and politics", "Philosophy of mind", "Literary styles", "Rhetoric in debate", "Futures and forecasting"],
};

export type Card = { term: string; meaning_es: string; example_en: string; example_es: string };
export type ExerciseType =
  | "multiple_choice"
  | "fill_blank"
  | "order_words"
  | "translate"
  | "open_question"
  | "listening"
  | "read_aloud"
  | "listening_choice";
export type Exercise = {
  type: ExerciseType;
  section: string;
  instruction_es: string;
  prompt: string;
  options: string[];
  answer: string;
  explanation_es: string;
};
export type UnitContent = {
  title: string;
  objective_es: string;
  intro_es: string;
  cards: Card[];
  grammar: { title: string; explanation_es: string; examples: string[] };
  dialogue: { speaker: string; es: string; en: string }[];
  reading: { title: string; text: string };
  exercises: Exercise[];
};

export function normalize(s: string) {
  return s
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Exercises that can be checked exactly without AI. */
export function isLocallyChecked(t: ExerciseType) {
  return t === "multiple_choice" || t === "fill_blank" || t === "order_words" || t === "listening" || t === "listening_choice";
}

export function checkLocal(answer: string, expected: string) {
  return normalize(answer) === normalize(expected);
}

/** Word overlap (0–100) between what was said and the expected text. */
export function pronunciationScore(said: string, expected: string) {
  const exp = normalize(expected).split(" ").filter(Boolean);
  const got = new Set(normalize(said).split(" ").filter(Boolean));
  if (!exp.length) return 0;
  const hit = exp.filter((w) => got.has(w)).length;
  return Math.round((hit / exp.length) * 100);
}

/** Mastery 0–100 after an attempt: +20 when right, −25 when wrong. */
export function nextMastery(current: number, correct: boolean) {
  return Math.max(0, Math.min(100, current + (correct ? 20 : -25)));
}

export const CONSOLIDATED = 70;

// ---------- Level progression (General = the student's own course A1–C1) ----------
/** Levels covered by the General English course; C1 is the top level. */
export const COURSE_LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;
export type CourseLevel = (typeof COURSE_LEVELS)[number];
/** Course units per level; all must be finished before the level exam unlocks. */
export const REQUIRED_UNITS = 12;
/** Kept for display only; course units count once finished. */
export const MIN_UNIT_SCORE = 0;
/** Exam score (%) needed to pass and move up a level. */
export const EXAM_PASS = 70;
export const EXAM_QUESTIONS = 15;

/** Course level shown for a profile level (C2 students see C1). */
export function courseLevel(level: string | null | undefined): CourseLevel {
  return (COURSE_LEVELS as readonly string[]).includes(level ?? "") ? (level as CourseLevel) : level === "C2" ? "C1" : "A1";
}

export function isCourseCode(topic: string) {
  return /^(A1|A2|B1|B2|C1)-\d{2}$/.test(topic);
}

/** Next level reachable through the course exam (none after C1). */
export function nextLevel(level: Level): Level | null {
  const i = (COURSE_LEVELS as readonly string[]).indexOf(level);
  return i >= 0 && i < COURSE_LEVELS.length - 1 ? (COURSE_LEVELS[i + 1] as Level) : null;
}

/** Counts finished course units of this level. */
export function qualifyingUnits(units: { block: string; level: string | null; status: string; topic?: string }[], level: Level) {
  return units.filter((u) => u.block === "general" && u.level === level && u.status === "done" && isCourseCode(u.topic ?? "")).length;
}

export function examUnlocked(units: Parameters<typeof qualifyingUnits>[0], level: Level) {
  return nextLevel(level) !== null && qualifyingUnits(units, level) >= REQUIRED_UNITS;
}

/**
 * A course unit is open when its level is below the student's level, or it is in the
 * student's level and every earlier unit of that level is finished (one after another).
 */
export function unitUnlocked(code: string, studentLevel: string | null | undefined, doneCodes: string[]) {
  const lvl = code.slice(0, 2);
  const cur = courseLevel(studentLevel);
  const li = (COURSE_LEVELS as readonly string[]).indexOf(lvl);
  const ci = COURSE_LEVELS.indexOf(cur);
  if (li < 0 || li > ci) return false;
  if (li < ci) return true;
  const seq = Number(code.slice(3));
  for (let s = 1; s < seq; s++) if (!doneCodes.includes(`${lvl}-${String(s).padStart(2, "0")}`)) return false;
  return true;
}

/** Case/space/punctuation-insensitive check against the answer and accepted variants. */
export function checkCourseAnswer(answer: string, expected: string | null | undefined, accepted: string[] = []) {
  const a = normalize(answer);
  if (!a || expected == null) return false;
  return [expected, ...accepted].some((e) => normalize(e) === a);
}

export function examScore(correct: number, total: number) {
  return total ? Math.round((correct / total) * 100) : 0;
}

export function examPassed(score: number) {
  return score >= EXAM_PASS;
}

// ---------- One level per study space ----------
type ProfileLevels = { level: string | null; level_daily: string | null; level_work: string | null } | null | undefined;

/** The student's level inside one space: General uses the course level; Cotidiano and Trabajo keep their own. */
export function levelFor(profile: ProfileLevels, block: Block): Level {
  const raw = block === "daily" ? profile?.level_daily : block === "work" ? profile?.level_work : profile?.level;
  const v = raw ?? profile?.level ?? "A2";
  return (LEVELS as readonly string[]).includes(v) ? (v as Level) : "A2";
}

/** Lessons to finish at the current level of Cotidiano or Trabajo before moving up there. */
export const SPACE_UNITS_TO_LEVEL_UP = 6;
/** Average score (%) those lessons need. */
export const SPACE_MIN_AVERAGE = 70;

/** Level-up status of Cotidiano or Trabajo: counts only finished lessons of that space at its current level. */
export function spaceLevelUp(units: { block: string; level: string | null; status: string; score: number | null }[], block: Block, level: Level) {
  const done = units.filter((u) => u.block === block && u.level === level && u.status === "done");
  const average = done.length ? Math.round(done.reduce((s, u) => s + (u.score ?? 0), 0) / done.length) : 0;
  const i = LEVELS.indexOf(level);
  const next = i >= 0 && i < LEVELS.length - 1 ? LEVELS[i + 1]! : null;
  return { done: done.length, average, next, ready: next !== null && done.length >= SPACE_UNITS_TO_LEVEL_UP && average >= SPACE_MIN_AVERAGE };
}

// ---------- Live speaking scenarios (each belongs to one study space) ----------
export const SCENARIOS = {
  day: { block: "daily", title: "Cuéntame tu día", emoji: "🌤️", role: "a friendly English friend asking how the student's day went" },
  holiday: { block: "daily", title: "De vacaciones", emoji: "🏖️", role: "a hotel receptionist at a beach resort checking the student in and recommending things to do on holiday" },
  restaurant: { block: "daily", title: "En el restaurante", emoji: "🍝", role: "a waiter in a restaurant taking the student's order and answering questions about the menu" },
  cafe: { block: "daily", title: "En la cafetería", emoji: "☕", role: "a friendly barista in a busy coffee shop taking the student's order" },
  shopping: { block: "daily", title: "De compras", emoji: "🛍️", role: "a shop assistant in a clothes shop helping the student with sizes, prices and returns" },
  doctor: { block: "daily", title: "En el médico", emoji: "🩺", role: "a doctor asking the student about their symptoms" },
  meeting: { block: "work", title: "Reunión de equipo", emoji: "🧑‍💻", role: "a colleague in a work meeting discussing the student's current projects, deadlines and next steps" },
  client: { block: "work", title: "Llamada con un cliente", emoji: "📞", role: "a client of the student's company on a call, asking about a service, a delay and the next steps" },
  presentation: { block: "work", title: "Presentar tu trabajo", emoji: "📊", role: "a manager listening to the student present a project update from their job and asking follow-up questions" },
  interview: { block: "work", title: "Entrevista de trabajo", emoji: "💼", role: "a recruiter interviewing the student for a job related to their profession" },
  smalltalk: { block: "work", title: "Café con un compañero", emoji: "🤝", role: "an English-speaking colleague making small talk in the office kitchen about work, the week and the team" },
  exam: { block: "general", title: "Speaking de examen", emoji: "🎓", role: "an examiner running a Cambridge-style speaking interview suited to the student's level: personal questions first, then asking for opinions on a general topic" },
  opinion: { block: "general", title: "Dar tu opinión", emoji: "💬", role: "a study partner discussing a general topic (technology, travel, education or the environment), asking the student to give and justify opinions" },
  grammar: { block: "general", title: "Dudas de gramática", emoji: "📘", role: "a patient English tutor who answers the student's grammar and vocabulary questions with one short explanation and an example, then asks them to try a sentence" },
} as const satisfies Record<string, { block: Block; title: string; emoji: string; role: string }>;
export type ScenarioId = keyof typeof SCENARIOS;

/** Speaking situations offered inside one study space. */
export function scenariosFor(block: Block): ScenarioId[] {
  return (Object.keys(SCENARIOS) as ScenarioId[]).filter((id) => SCENARIOS[id].block === block);
}
