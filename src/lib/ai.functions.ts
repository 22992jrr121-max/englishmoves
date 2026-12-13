import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAccess } from "./access-middleware";

const str = { type: "string" } as const;
const strArr = { type: "array", items: str } as const;
const obj = (properties: Record<string, unknown>) => ({
  type: "object",
  additionalProperties: false,
  properties,
  required: Object.keys(properties),
});

/** Gentle correction for one chat message; stored on the chat row. */
export const correctChatMessage = createServerFn({ method: "POST" })
  .middleware([requireAccess])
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
  .middleware([requireAccess])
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
  .middleware([requireAccess])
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
  .middleware([requireAccess])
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

/** Doubts tutor: one short answer about the exercise on screen, tuned to the study space, its level and (Trabajo) the job. Nothing is stored. */
export const askTutor = createServerFn({ method: "POST" })
  .middleware([requireAccess])
  .inputValidator((d) =>
    z
      .object({
        block: z.enum(["daily", "general", "work"]),
        question: z.string().trim().min(1).max(500),
        screen: z.string().max(3500),
        history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(1500) })).max(6),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { answerDoubt, tutorInstructions } = await import("./tutor.server");
    const { levelFor } = await import("./learning");
    const { jobOf } = await import("./work-job");
    const { data: profile } = await context.supabase
      .from("profiles")
      .select("level, level_daily, level_work, work_area, job_description")
      .eq("id", context.userId)
      .single();
    return answerDoubt({
      instructions: tutorInstructions({ block: data.block, level: levelFor(profile, data.block), job: jobOf(profile) }),
      screen: data.screen,
      history: data.history,
      question: data.question,
    });
  });

/** Optional review of one writing/speaking answer of a lesson by the tutor: AI runs only when the student asks. Nothing is stored. */
export const reviewAnswer = createServerFn({ method: "POST" })
  .middleware([requireAccess])
  .inputValidator((d) =>
    z
      .object({
        block: z.enum(["daily", "general", "work"]),
        kind: z.enum(["writing", "speaking"]),
        task: z.string().trim().min(1).max(1500),
        answer: z.string().trim().min(1).max(3000),
        model: z.string().max(3000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { reviewAnswerText, reviewInstructions } = await import("./tutor.server");
    const { levelFor } = await import("./learning");
    const { jobOf } = await import("./work-job");
    const { data: profile } = await context.supabase
      .from("profiles")
      .select("level, level_daily, level_work, work_area, job_description")
      .eq("id", context.userId)
      .single();
    return reviewAnswerText({
      instructions: reviewInstructions({ block: data.block, level: levelFor(profile, data.block), job: jobOf(profile), kind: data.kind }),
      task: data.task,
      answer: data.answer,
      model: data.model || undefined,
    });
  });
