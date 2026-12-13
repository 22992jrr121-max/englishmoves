// Cotidiano = the static "Vida cotidiana" package: 36 units (6 per level A1–C2), 3 situations each. No AI.
import index from "@/content/daily/index.json";
import type { Level } from "./learning";
import type { DailyContext } from "./daily-rules";
import type { DailyExpansion } from "./daily-practice";

export type DailyIndexEntry = { id: string; level: Level; order: number; title: string; objective: string; scenes: Record<DailyContext, string> };
export const DAILY_INDEX = index as DailyIndexEntry[];

export type DailyItem = { prompt: string; options: string[]; answer: number; why: string };
export type DailyVariant = {
  context: DailyContext;
  label: string;
  scene: string;
  mission: string;
  reading: { from: string; text: string; items: DailyItem[] };
  listening: { audio: string; transcript: string; items: DailyItem[] };
  language: { tip: string; items: DailyItem[] };
  writing: { prompt: string; checks: string[]; model: string };
  speaking: { role: string; opening: string; first: string; followup: string; second: string; model: string; checks: string[] };
  extraPractice?: DailyExpansion;
};
export type DailyUnit = { id: string; level: Level; order: number; title: string; objective: string; variants: DailyVariant[] };

const loaders: Record<Level, () => Promise<{ default: unknown }>> = {
  A1: () => import("@/content/daily/A1.json"),
  A2: () => import("@/content/daily/A2.json"),
  B1: () => import("@/content/daily/B1.json"),
  B2: () => import("@/content/daily/B2.json"),
  C1: () => import("@/content/daily/C1.json"),
  C2: () => import("@/content/daily/C2.json"),
};

export async function loadDailyUnit(id: string): Promise<DailyUnit | null> {
  const entry = DAILY_INDEX.find((u) => u.id === id);
  if (!entry) return null;
  const file = (await loaders[entry.level]()).default as { units: DailyUnit[] };
  return file.units.find((u) => u.id === id) ?? null;
}

/** Review cards of a unit: the English expressions quoted in each "lengua en contexto" tip, with what they are for. */
export function expressionsOf(unit: DailyUnit) {
  const seen = new Set<string>();
  const out: { term: string; meaning: string; example: string | null }[] = [];
  for (const v of unit.variants) {
    for (const sentence of v.language.tip.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚ“‘])/)) {
      let found = [...sentence.matchAll(/“([^”]+)”/g)];
      if (!found.length) found = [...sentence.matchAll(/‘([^’]+)’/g)];
      for (const m of found) {
        const term = m[1]!.trim();
        if (!term || seen.has(term.toLowerCase())) continue;
        seen.add(term.toLowerCase());
        out.push({ term, meaning: sentence.replace(m[0], "esta expresión").trim(), example: null });
      }
    }
  }
  return out;
}

// ---------- Shapes the server sends for the placement test and the level exam (never with answers) ----------
export type PublicItem = { id: string; prompt: string; options: string[] };
export type PublicReading = { id: string; from: string; text: string; items: PublicItem[] };
export type PublicListening = { id: string; audio: string; items: PublicItem[] };
export type PlacementStep =
  | { done: false; level: Level; step: number; reading: PublicReading; listening: PublicListening; error: string | null }
  | { done: true; level: Level; support: boolean; results: Partial<Record<Level, { reading: number; listening: number }>>; error: string | null };
export type PublicExam = {
  level: Level;
  nextLevel: Level | null;
  minutes: number;
  reading: PublicReading[];
  listening: PublicListening[];
  writing: { prompt: string };
  speaking: { prompt: string; opening: string; followup: string };
};
export type ExamResult = {
  passed: boolean;
  newLevel: Level | null;
  level: Level;
  overall: number;
  skills: Record<"reading" | "listening" | "writing" | "speaking", number>;
  review: Record<string, { correct: boolean; answer: number; why: string }>;
  writing: { criteria: number[]; feedback: string; model: string };
  speaking: { criteria: number[]; feedback: string; model: string };
  focusUnitIds: string[];
};
