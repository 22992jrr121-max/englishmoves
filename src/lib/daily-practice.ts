import type { DailyVariant } from "./daily";
import type { VariantState } from "./daily-rules";

type Base = { id: string; prompt_es: string; prompt_en: string; model_answer_en: string; explanation_es: string; counts_toward_70_percent: boolean; bonus_reinforcement: boolean };
export type DailyPracticeItem = Base & (
  | { type: "multiple_choice"; options: string[]; answer_index: number }
  | { type: "fill_blank"; accepted_answers: string[]; sentence?: string }
  | { type: "sentence_ordering"; chunks: string[]; correct_order: number[] }
  | { type: "open_situation" }
);
export type DailyExpansion = { items: DailyPracticeItem[]; guided_order: string[]; bonus_reinforcement_ids: string[] };
export type ObjectivePracticeItem = Exclude<DailyPracticeItem, { type: "open_situation" }>;

export function originalPractice(items: DailyVariant["language"]["items"]): ObjectivePracticeItem[] {
  return items.map((item, i) => ({ id: `original-${i}`, type: "multiple_choice", prompt_es: item.prompt, prompt_en: "", options: item.options, answer_index: item.answer, model_answer_en: item.options[item.answer] ?? "", explanation_es: item.why, counts_toward_70_percent: true, bonus_reinforcement: false }));
}

/** Append scored expansion items to language; reading/listening retain their original steps and indices. */
export function languagePractice(v: DailyVariant): ObjectivePracticeItem[] {
  const extras = (v.extraPractice?.items ?? []).filter((item): item is ObjectivePracticeItem => item.type !== "open_situation" && item.counts_toward_70_percent && !item.bonus_reinforcement);
  return [...originalPractice(v.language.items), ...extras];
}

export function bonusPractice(v: DailyVariant): ObjectivePracticeItem[] {
  return (v.extraPractice?.items ?? []).filter((item): item is ObjectivePracticeItem => item.type !== "open_situation" && item.bonus_reinforcement);
}

/** Typed answers ignore case, outer spaces and repeated spaces ("next  to" = "next to"). */
const typed = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ");

export function checkDailyPractice(item: ObjectivePracticeItem, response: number | string | number[]): boolean {
  if (item.type === "multiple_choice") return typeof response === "number" && response === item.answer_index;
  if (item.type === "fill_blank") return typeof response === "string" && item.accepted_answers.some((answer) => typed(answer) === typed(response));
  return Array.isArray(response) && response.length === item.correct_order.length && response.every((index, i) => index === item.correct_order[i]);
}

/** Never undo completed situations. An unfinished old run reopens only the expanded language step. */
export function expandedState(v: DailyVariant, state: VariantState): VariantState {
  if (!v.extraPractice || state.done || state.step < 3 || state.marks?.language?.[1] === languagePractice(v).length) return state;
  const marks = { ...state.marks };
  const missed = { ...state.missed };
  delete marks.language;
  delete missed.language;
  const correct = Object.values(marks).reduce((sum, mark) => sum + (mark?.[0] ?? 0), 0);
  const total = Object.values(marks).reduce((sum, mark) => sum + (mark?.[1] ?? 0), 0);
  return { ...state, step: 2, marks, missed, correct, total };
}