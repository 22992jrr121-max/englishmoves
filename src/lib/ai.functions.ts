import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { levelFor, type Block, type UnitContent } from "./learning";

const str = { type: "string" } as const;
const strArr = { type: "array", items: str } as const;
const obj = (properties: Record<string, unknown>) => ({
  type: "object",
  additionalProperties: false,
  properties,
  required: Object.keys(properties),
});

const UNIT_SCHEMA = obj({
  title: str,
  objective_es: str,
  intro_es: str,
  cards: { type: "array", items: obj({ term: str, meaning_es: str, example_en: str, example_es: str }) },
  grammar: obj({ title: str, explanation_es: str, examples: strArr }),
  dialogue: { type: "array", items: obj({ speaker: str, es: str, en: str }) },
  reading: obj({ title: str, text: str }),
  exercises: {
    type: "array",
    items: obj({
      type: {
        type: "string",
        enum: ["multiple_choice", "fill_blank", "order_words", "translate", "open_question", "listening", "read_aloud"],
      },
      section: str,
      instruction_es: str,
      prompt: str,
      options: strArr,
      answer: str,
      explanation_es: str,
    }),
  },
});

const EXERCISE_RULES = `Exercise field rules:
- multiple_choice: prompt = question in English; options = 3-4 choices; answer = the exact correct option text.
- fill_blank: prompt = English sentence with "___" for the gap; options = []; answer = the missing word(s) only.
- order_words: prompt = the words of an English sentence shuffled, separated by " / "; options = []; answer = the full correct sentence.
- translate: prompt = a sentence in Spanish; options = []; answer = a natural English translation.
- open_question: prompt = an English question; options = []; answer = a model answer in English.
- listening: prompt = an English sentence that will be played as audio (student types what they hear); options = []; answer = same sentence.
- read_aloud: prompt = an English sentence or short passage to read aloud; options = []; answer = same text.
- section: short label in Spanish (e.g. "Vocabulario", "Phrasal verbs", "Gramática", "Listening", "Reading", "Speaking", "Writing", "Diálogo", "Práctica").
- instruction_es and explanation_es are always in Spanish. All English must match the CEFR level.`;

function blockBrief(level: string, topic: string, job: string) {
  return `Block: English for the student's job. Job description: "${job}". Topic: "${topic}". Level ${level}.
- cards: 10 technical terms/expressions this person really uses at work, with examples set in their daily tasks.
- grammar: one structure useful at work (e.g. polite requests, reporting), short Spanish explanation, 3 examples.
- dialogue: [] (empty). reading: a short work document (email, report, procedure) using the vocabulary.
- exercises: 12 total: 3 practice exercises (multiple_choice/fill_blank), 4 translate (Spanish work sentences → English), 4 open_question (English questions about their own job that must be answered using the vocabulary), 1 read_aloud.`;
}

export const generateUnit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ block: z.enum(["work"]), topic: z.string().min(1).max(200) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { generateJson } = await import("./ai.server");
    const { supabase, userId } = context;
    const { data: profile } = await supabase.from("profiles").select("level, level_daily, level_work, job_description").eq("id", userId).single();
    const level = levelFor(profile, data.block as Block);
    const job = profile?.job_description ?? "general office worker";
    try {
      const content = await generateJson<UnitContent>({
        instructions: `You are an expert ESL teacher and Cambridge materials writer creating lessons for Spanish speakers. Return only the requested JSON.\n${EXERCISE_RULES}`,
        input: blockBrief(level, data.topic, job),
        schemaName: "unit",
        schema: UNIT_SCHEMA,
      });
      const { data: unit, error } = await supabase
        .from("units")
        .insert({ user_id: userId, block: data.block, level, topic: data.topic, title: content.title, content })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      const items = content.cards.map((c) => ({
        user_id: userId,
        unit_id: unit.id,
        block: data.block,
        term: c.term,
        meaning: c.meaning_es,
        example: c.example_en,
      }));
      if (items.length) await supabase.from("learned_items").insert(items);
      return { id: unit.id as string, error: null as string | null };
    } catch (e) {
      return { id: null, error: e instanceof Error ? e.message : "No se pudo crear la unidad." };
    }
  });

export const generateWorkTopics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { generateJson } = await import("./ai.server");
    const { supabase, userId } = context;
    const { data: profile } = await supabase.from("profiles").select("level, level_work, job_description").eq("id", userId).single();
    if (!profile?.job_description) return { topics: [], error: "Describe tu trabajo en tu perfil primero." };
    try {
      const out = await generateJson<{ topics: { title: string; description: string; emoji: string }[] }>({
        instructions:
          "You design workplace English syllabi for Spanish speakers. Titles and descriptions in Spanish, short. One emoji each.",
        input: `Job: "${profile.job_description}". Level ${profile.level_work ?? profile.level ?? "A2"}. Propose 8 practical topics ordered from most to least frequent in this person's daily work.`,
        schemaName: "topics",
        schema: obj({ topics: { type: "array", items: obj({ title: str, description: str, emoji: str }) } }),
      });
      await supabase.from("profiles").update({ work_topics: out.topics }).eq("id", userId);
      return { topics: out.topics, error: null as string | null };
    } catch (e) {
      return { topics: [], error: e instanceof Error ? e.message : "No se pudo generar el temario." };
    }
  });

/** Gentle correction for one chat message; stored on the chat row. */
export const correctChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ messageId: z.string().min(1).max(200), text: z.string().min(1).max(2000) }).parse(d))
  .handler(async ({ data, context }) => {
    const { generateJson } = await import("./ai.server");
    const { data: profile } = await context.supabase.from("profiles").select("level").eq("id", context.userId).single();
    try {
      const out = await generateJson<{ ok: boolean; corrected: string; note_es: string }>({
        instructions:
          "You check a Spanish-speaking English learner's chat message. ok=true if it is natural and correct for casual chat (ignore capitalization and missing final punctuation). Otherwise corrected = the minimally fixed natural English version, note_es = one short Spanish sentence explaining the main fix. If ok, corrected = the same text and note_es = ''.",
        input: `Level ${profile?.level ?? "A2"}. Message: ${data.text}`,
        schemaName: "chat_correction",
        schema: obj({ ok: { type: "boolean" }, corrected: str, note_es: str }),
      });
      await context.supabase.from("chat_messages").update({ correction: out }).eq("user_id", context.userId).eq("message_id", data.messageId);
      return { ...out, error: null as string | null };
    } catch (e) {
      return { ok: true, corrected: "", note_es: "", error: e instanceof Error ? e.message : "Error" };
    }
  });

/** Post-call feedback for a live speaking session. */
export const summarizeCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ scenario: z.string().max(80), transcript: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(2000) })).max(200) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { generateJson } = await import("./ai.server");
    const { data: profile } = await context.supabase.from("profiles").select("level").eq("id", context.userId).single();
    const convo = data.transcript.map((t) => `${t.role === "user" ? "Student" : "Tutor"}: ${t.text}`).join("\n").slice(-12000);
    try {
      return await generateJson<{ fluency: number; strengths_es: string[]; improvements: { said: string; better: string; note_es: string }[]; new_words: string[] }>({
        instructions:
          "You are an English speaking coach. Review a spoken role-play transcript (student speech is auto-transcribed, ignore transcription noise). fluency 0-100. strengths_es: 2-3 short Spanish bullet points. improvements: up to 5 items quoting what the student said and a better natural version, with a short Spanish note. new_words: up to 6 useful English words/expressions from the conversation the student should keep.",
        input: `Level ${profile?.level ?? "A2"}. Scenario: ${data.scenario}\n${convo}`,
        schemaName: "call_summary",
        schema: obj({
          fluency: { type: "integer" },
          strengths_es: strArr,
          improvements: { type: "array", items: obj({ said: str, better: str, note_es: str }) },
          new_words: strArr,
        }),
      });
    } catch (e) {
      return { fluency: 0, strengths_es: [], improvements: [], new_words: [], error: e instanceof Error ? e.message : "Error" };
    }
  });

type RawItem = { n: number; answer?: string | null; explanation?: string; response_type?: string; [k: string]: unknown };
type RawTask = { id: string; level: string; items: RawItem[]; accepted_answers?: Record<string, string[]>; teacher_key?: unknown; [k: string]: unknown };

async function examTasksFor(level: string) {
  const mod = await import("@/content/course/exam-tasks.json");
  return (mod.default as unknown as RawTask[]).filter((t) => t.level === level);
}
const gradable = (it: RawItem) => it.answer != null && !it.response_type;

async function examGate(supabase: import("@supabase/supabase-js").SupabaseClient<import("@/integrations/supabase/types").Database>, userId: string) {
  const { examUnlocked } = await import("./learning");
  const { data: profile } = await supabase.from("profiles").select("level").eq("id", userId).single();
  const level = (profile?.level ?? "A1") as import("./learning").Level;
  const { data: units } = await supabase.from("units").select("block, level, status, topic").eq("user_id", userId);
  return { level, unlocked: examUnlocked(units ?? [], level) };
}

/** Level exam built from the course's exam-practice tasks (answers never leave the server). */
export const generateExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { level, unlocked } = await examGate(context.supabase, context.userId);
    if (!unlocked) return { level, tasks: [] as import("./course").ExamTask[], error: "Aún no has desbloqueado el examen de este nivel." };
    const tasks = (await examTasksFor(level)).map((t) => {
      const { accepted_answers: _a, teacher_key: _k, ...rest } = t;
      const clean = { ...rest, items: t.items.map(({ answer: _x, explanation: _e, ...it }) => ({ ...it, gradable: gradable({ ...it, answer: _x } as RawItem) })) };
      if ((clean as Record<string, unknown>)["segments"]) delete (clean as Record<string, unknown>)["script"];
      return clean as unknown as import("./course").ExamTask;
    });
    return { level, tasks, error: null as string | null };
  });

/** Grades the exam on the server, records it and moves the student up a level when passed. */
export const submitExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ answers: z.record(z.string(), z.record(z.string(), z.string().max(500))) }).parse(d))
  .handler(async ({ data, context }) => {
    const { examScore, examPassed, nextLevel, checkCourseAnswer } = await import("./learning");
    const { level, unlocked } = await examGate(context.supabase, context.userId);
    if (!unlocked) return { passed: false, score: 0, newLevel: null, review: {}, error: "Examen no disponible." };
    const review: import("./course").ExamReview = {};
    let correct = 0;
    let total = 0;
    for (const t of await examTasksFor(level)) {
      review[t.id] = {};
      for (const it of t.items) {
        if (!gradable(it)) continue;
        total++;
        const given = data.answers[t.id]?.[String(it.n)] ?? "";
        const ok = checkCourseAnswer(given, it.answer, t.accepted_answers?.[String(it.n)] ?? []);
        if (ok) correct++;
        review[t.id]![String(it.n)] = { correct: ok, answer: String(it.answer), explanation: it.explanation || undefined };
      }
    }
    const score = examScore(correct, total);
    const passed = examPassed(score);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("level_exams").insert({ user_id: context.userId, level, score, passed });
    if (error) return { passed: false, score, newLevel: null, review, error: "No se pudo guardar el resultado." };
    const up = passed ? nextLevel(level) : null;
    if (up) await supabaseAdmin.from("profiles").update({ level: up }).eq("id", context.userId);
    return { passed, score, newLevel: up, review, error: null as string | null };
  });
