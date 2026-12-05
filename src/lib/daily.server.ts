// Server-only side of Cotidiano: private placement/exam bank and AI grading of the exam's writing and conversation.
import type { Level } from "./learning";
import type { Rubric } from "./daily-rules";
import type { PublicListening, PublicReading } from "./daily";

type Item = { id: string; prompt: string; options: string[]; answer: number; why: string };
export type ReadingGroup = { id: string; from: string; text: string; items: Item[] };
export type ListeningGroup = { id: string; audio: string; transcript: string; items: Item[] };
export type PlacementBlock = { id: string; level: Level; reading: ReadingGroup; listening: ListeningGroup };
export type ExamForm = {
  id: string;
  level: Level;
  version: string;
  estimatedMinutes: number;
  nextLevel: Level | null;
  focusUnitIds: string[];
  reading: ReadingGroup[];
  listening: ListeningGroup[];
  writing: { prompt: string; targets: string[]; model: string };
  speaking: { prompt: string; opening: string; followup: string; targets: string[]; model: string };
};

export async function placementBlocks() {
  const mod = await import("@/content/daily/placement.private.json");
  return (mod.default as unknown as { blocks: PlacementBlock[] }).blocks;
}

export async function examForms() {
  const mod = await import("@/content/daily/exams.private.json");
  return (mod.default as unknown as { forms: ExamForm[] }).forms;
}

const publicItems = (items: Item[]) => items.map(({ id, prompt, options }) => ({ id, prompt, options: [...options] }));
/** Only what the student needs to answer: no keys, explanations or transcripts. */
export const publicReading = (g: ReadingGroup): PublicReading => ({ id: g.id, from: g.from, text: g.text, items: publicItems(g.items) });
export const publicListening = (g: ListeningGroup): PublicListening => ({ id: g.id, audio: g.audio, items: publicItems(g.items) });

const int = { type: "integer" } as const;
const str = { type: "string" } as const;
const obj = (properties: Record<string, unknown>) => ({ type: "object", additionalProperties: false, properties, required: Object.keys(properties) });

/** One AI call per exam: four 0–4 criteria for the written task and four for the two-turn conversation. */
export async function gradeProduction(form: ExamForm, answers: { writing: string; turn1: string; turn2: string }) {
  const { generateJson } = await import("./ai.server");
  const out = await generateJson<{
    writing: { task: number; organisation: number; language: number; register: number; feedback_es: string };
    speaking: { task: number; interaction: number; language: number; intelligibility: number; feedback_es: string };
  }>({
    instructions: `You are a calibrated CEFR examiner marking a level ${form.level} everyday-English exam taken by a Spanish speaker. Mark each criterion with an integer from 0 to 4:
0 = no evidence or off-task. 1 = minimal evidence; omissions prevent meeting the criterion. 2 = partial; the intention is clear but an important element is missing. 3 = adequate for the level; minor inaccuracies still complete the task. 4 = clear and sustained at the level.
Judge against level ${form.level}, not against native perfection. Accept any valid wording or variety of English; the model answer is only a reference. An empty or Spanish-only answer scores 0 in every criterion.
Writing criteria: task (communicates the requested data, decisions and steps), organisation (orders and connects information so the reader can act), language (vocabulary and structures with the control expected at the level), register (tone, genre and certainty fit the context).
Conversation criteria: the student answered two turns, typed or dictated, so ignore spelling and punctuation. task (does the requested action and covers the key data across the turns), interaction (the second turn responds to the partner's reply and clarifies or closes), language, intelligibility (the message would be understood when spoken: clear, complete, well-formed phrasing).
feedback_es: 2-3 short sentences in Spanish addressed to the student: what worked and the main thing to improve.`,
    input: `WRITING TASK: ${form.writing.prompt}
Targets: ${form.writing.targets.join(" | ")}
Model answer: ${form.writing.model}
STUDENT WRITING: ${answers.writing || "(empty)"}

CONVERSATION TASK: ${form.speaking.prompt}
Targets: ${form.speaking.targets.join(" | ")}
Partner opens: ${form.speaking.opening}
STUDENT TURN 1: ${answers.turn1 || "(empty)"}
Partner replies: ${form.speaking.followup}
STUDENT TURN 2: ${answers.turn2 || "(empty)"}
Model answer: ${form.speaking.model}`,
    schemaName: "daily_exam_marks",
    schema: obj({
      writing: obj({ task: int, organisation: int, language: int, register: int, feedback_es: str }),
      speaking: obj({ task: int, interaction: int, language: int, intelligibility: int, feedback_es: str }),
    }),
  });
  const clamp = (n: number) => Math.max(0, Math.min(4, Math.round(Number(n) || 0)));
  const w = out.writing;
  const s = out.speaking;
  return {
    writing: { criteria: [clamp(w.task), clamp(w.organisation), clamp(w.language), clamp(w.register)] as Rubric, feedback: w.feedback_es },
    speaking: { criteria: [clamp(s.task), clamp(s.interaction), clamp(s.language), clamp(s.intelligibility)] as Rubric, feedback: s.feedback_es },
  };
}
