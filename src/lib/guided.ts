// Pure rules of the guided mode (three spaces): things open in order, a 70 % pass mark, and a reinforcement round with only the failed questions.
import type { CourseExercise, VocabItem } from "./course";
import { LEVELS } from "./learning";

/** Mark (%) needed to pass a section, a situation or a unit. */
export const PASS_MARK = 70;

export function percent(right: number, total: number) {
  return total ? Math.round((100 * right) / total) : 100;
}

/** Ungraded work (speaking, writing: no mark) passes; a mark passes from 70 %. */
export function passes(score: number | null | undefined) {
  return score == null || score >= PASS_MARK;
}

/** Mark after a reinforcement round: a failed question answered right there is recovered. */
export function recoveredScore(total: number, stillMissed: number) {
  return percent(Math.max(0, total - stillMissed), total);
}

/** Something is open only when everything before it, in order, is done. */
export function openInOrder(ordered: readonly string[], done: readonly string[], id: string) {
  const i = ordered.indexOf(id);
  return i >= 0 && ordered.slice(0, i).every((x) => done.includes(x));
}

/** A unit of a lower level is open, one of the student's level opens after the previous ones, a higher level stays closed. */
export function unitOpenInLevel(o: { id: string; unitLevel: string; studentLevel: string; levelIds: readonly string[]; doneIds: readonly string[] }) {
  const u = (LEVELS as readonly string[]).indexOf(o.unitLevel);
  const s = (LEVELS as readonly string[]).indexOf(o.studentLevel);
  if (u < 0 || s < 0 || u > s) return false;
  return u < s || openInOrder(o.levelIds, o.doneIds, o.id);
}

/** A section of a General unit counts once finished with a pass (sections without a mark pass when finished). */
export function sectionPassed(state: { done: string[]; scores: Record<string, number> }, key: string) {
  return state.done.includes(key) && passes(state.scores[key]);
}

const EN_TO_ES = /^Elige la traducción de «(.+)»\.$/;

/**
 * Vocabulary goes from recognising to producing: the first half of the words is asked English → Spanish,
 * the second half Spanish → English (choosing, then writing); questions that already ask for the English word go last.
 * Phrasal verbs: first what each one means, then completing them.
 */
export function progressiveVocab(exs: CourseExercise[], items: VocabItem[]): CourseExercise[] {
  const recognise = exs.filter((e) => e.format === "multiple_choice");
  const produce = exs.filter((e) => e.format !== "multiple_choice");
  const half = Math.ceil(recognise.length / 2);
  const flipped = recognise.slice(half).map((e, n): CourseExercise => {
    const term = EN_TO_ES.exec(e.prompt)?.[1];
    const i = items.findIndex((it) => it.en === term && it.es === e.answer);
    const item = items[i];
    if (!item) return e;
    if (n % 2 === 1 || items.length < 3)
      return { ...e, id: `${e.id}-W`, format: "short_answer", prompt: `Escribe en inglés: ${item.es}`, options: [], answer: item.en, explanation: `«${item.es}» se dice «${item.en}». ${item.example}` };
    const others = [items[(i + 1) % items.length]!, items[(i + 2) % items.length]!].map((o) => o.en);
    return { ...e, id: `${e.id}-C`, prompt: `¿Cómo se dice «${item.es}» en inglés?`, options: [item.en, ...others].sort((a, b) => a.localeCompare(b)), answer: item.en, explanation: `«${item.es}» se dice «${item.en}». ${item.example}` };
  });
  return [...recognise.slice(0, half), ...flipped, ...produce];
}

/** Name used to greet the student: never the beginning of the email address. */
export function greetingName(displayName: string | null | undefined, email: string | null | undefined) {
  const n = (displayName ?? "").trim();
  if (!n || n.includes("@")) return null;
  const local = (email ?? "").split("@")[0]?.toLowerCase();
  return local && n.toLowerCase() === local ? null : n;
}
