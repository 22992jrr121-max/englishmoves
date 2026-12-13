// Trabajo = static packages per professional area (catalogue in content/work/index.json), 6 units per level A1–C2. No AI.
import index from "@/content/work/index.json";
import type { Level } from "./learning";
import type { DailyPracticeItem } from "./daily-practice";

export type WorkArea = {
  id: string;
  prefix: string;
  title: string;
  emoji: string;
  audience: string;
  scope: string;
  /** Short English description of the job, given to Emma and to the live calls. */
  job_en: string;
  privacy: string;
  placement: { purpose: string; method: string; tasks: { level: Level; prompt: string; minimum: string }[] };
};
export type WorkIndexEntry = { id: string; area: string; level: Level; order: number; title: string; scenario: string; minutes: number };
export const WORK_AREAS = index.areas as WorkArea[];
export const WORK_INDEX = index.units as WorkIndexEntry[];

export function areaById(id: string | null | undefined) {
  return WORK_AREAS.find((a) => a.id === id) ?? null;
}

export function unitsOf(area: string, level: Level) {
  return WORK_INDEX.filter((u) => u.area === area && u.level === level).sort((a, b) => a.order - b.order);
}

type Open = { id: string; model: string };
export type WorkUnit = WorkIndexEntry & {
  goal: string;
  focus: string;
  vocabulary: { en: string; es: string }[];
  quiz: { id: string; prompt: string; options: string[]; answer: number };
  reading: Open & { text: string; question: string };
  listening: Open & { script: string; question: string };
  sentence: Open & { prompt: string };
  email: Open & { prompt: string; words: string; rubric: string[] };
  roleplay: { id: string; prompt: string; turns: { teacher: string; model: string }[]; rubric: string[] };
  official: { title: string; url: string; task: string; note: string };
  extraPractice?: DailyPracticeItem[];
};

// One file per area and level, loaded on demand; a new area only needs its folder and its entries in index.json.
const files = import.meta.glob<{ default: { units: WorkUnit[] } }>("../content/work/*/*.json");

export async function loadWorkUnit(id: string): Promise<WorkUnit | null> {
  const entry = WORK_INDEX.find((u) => u.id === id);
  if (!entry) return null;
  const load = files[`../content/work/${entry.area}/${entry.level}.json`];
  if (!load) return null;
  return (await load()).default.units.find((u) => u.id === id) ?? null;
}

/** Text for the device voice: the dialogue without the speaker labels ("Model owner:"). */
export function spokenScript(script: string) {
  return script.replace(/(^|[.?!]\s+)[A-Z][A-Za-z]*(?: [a-z]+){0,2}:\s/g, "$1").trim();
}
