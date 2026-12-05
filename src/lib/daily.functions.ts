import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { LEVELS, type Level } from "./learning";
import { chooseExamForm, planPlacement, promotionDecision, scoreClosed, type PlacementResults, type Rubric } from "./daily-rules";
import type { ExamResult, PlacementStep, PublicExam } from "./daily";

const isLevel = (x: unknown): x is Level => (LEVELS as readonly unknown[]).includes(x);
const choices = z.record(z.string().max(60), z.number().int().min(0).max(9));

/** Starts or resumes the Cotidiano placement test and, when a block of answers arrives, grades it and returns the next step. */
export const placementStep = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ answers: choices.optional(), restart: z.boolean().optional() }).parse(d ?? {}))
  .handler(async ({ data, context }): Promise<PlacementStep> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { placementBlocks, publicReading, publicListening } = await import("./daily.server");
    const userId = context.userId;
    const fail = (error: string): PlacementStep => ({ done: true, level: "A1", support: false, results: {}, error });

    const open = () => supabaseAdmin.from("daily_attempts").select("*").eq("user_id", userId).eq("kind", "placement").neq("status", "graded").maybeSingle();
    let { data: attempt } = await open();
    if (!attempt) {
      if (!data.restart) {
        const { data: last } = await supabaseAdmin.from("daily_attempts").select("*").eq("user_id", userId).eq("kind", "placement").eq("status", "graded").order("created_at", { ascending: false }).limit(1).maybeSingle();
        if (last && isLevel(last.result_level)) return { done: true, level: last.result_level, support: false, results: (last.scores ?? {}) as PlacementResults, error: null };
      }
      await supabaseAdmin.from("daily_attempts").insert({ user_id: userId, kind: "placement", level: "B1", answers: {} });
      attempt = (await open()).data;
    }
    if (!attempt) return fail("No se pudo abrir la prueba. Inténtalo de nuevo.");

    const results = { ...((attempt.answers ?? {}) as PlacementResults) };
    const blocks = await placementBlocks();
    let plan = planPlacement(results);

    if (data.answers && plan.action === "receptive") {
      const block = blocks.find((b) => b.level === plan.level);
      if (!block) return fail("Prueba no disponible.");
      const all = [...block.reading.items, ...block.listening.items];
      if (!all.every((i) => typeof data.answers![i.id] === "number")) {
        return { done: false, level: block.level, step: Object.keys(results).length + 1, reading: publicReading(block.reading), listening: publicListening(block.listening), error: "Responde todas las preguntas antes de continuar." };
      }
      results[block.level] = { reading: scoreClosed([block.reading], data.answers).correct, listening: scoreClosed([block.listening], data.answers).correct };
      await supabaseAdmin.from("daily_attempts").update({ answers: results }).eq("id", attempt.id);
      plan = planPlacement(results);
    }

    if (plan.action === "assign") {
      const { data: closed } = await supabaseAdmin
        .from("daily_attempts")
        .update({ status: "graded", scores: results, result_level: plan.level, submitted_at: new Date().toISOString() })
        .eq("id", attempt.id)
        .neq("status", "graded")
        .select("id");
      if (closed?.length) await supabaseAdmin.from("profiles").update({ level_daily: plan.level }).eq("id", userId);
      return { done: true, level: plan.level, support: plan.support, results, error: null };
    }
    const block = blocks.find((b) => b.level === plan.level);
    if (!block) return fail("Prueba no disponible.");
    return { done: false, level: block.level, step: Object.keys(results).length + 1, reading: publicReading(block.reading), listening: publicListening(block.listening), error: null };
  });

/** Opens the exam of the student's Cotidiano level; a retry gets the other form. Keys never leave the server. */
export const getDailyExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ exam: PublicExam | null; error: string | null }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { examForms, publicReading, publicListening } = await import("./daily.server");
    const userId = context.userId;
    const { data: profile } = await supabaseAdmin.from("profiles").select("level_daily").eq("id", userId).single();
    if (!isLevel(profile?.level_daily)) return { exam: null, error: "Haz primero la prueba de nivel de Cotidiano." };
    const level = profile.level_daily;
    const forms = (await examForms()).filter((f) => f.level === level);

    let { data: attempt } = await supabaseAdmin.from("daily_attempts").select("*").eq("user_id", userId).eq("kind", "exam").neq("status", "graded").maybeSingle();
    if (attempt?.status === "grading") {
      const age = Date.now() - new Date(attempt.submitted_at ?? attempt.created_at).getTime();
      if (age < 120_000) return { exam: null, error: "Tu examen se está corrigiendo. Espera un momento." };
      await supabaseAdmin.from("daily_attempts").update({ status: "in_progress" }).eq("id", attempt.id);
    }
    let form = forms.find((f) => f.id === attempt?.form_id);
    if (!attempt || !form) {
      const { data: past } = await supabaseAdmin.from("daily_attempts").select("form_id").eq("user_id", userId).eq("kind", "exam").eq("status", "graded").eq("level", level).order("created_at", { ascending: true });
      const id = chooseExamForm(forms.map((f) => f.id), (past ?? []).map((p) => p.form_id ?? ""));
      form = forms.find((f) => f.id === id);
      if (!form) return { exam: null, error: "No hay examen disponible para este nivel." };
      if (attempt) await supabaseAdmin.from("daily_attempts").update({ level, form_id: form.id, version: form.version }).eq("id", attempt.id);
      else await supabaseAdmin.from("daily_attempts").insert({ user_id: userId, kind: "exam", level, form_id: form.id, version: form.version });
    }
    return {
      exam: {
        level,
        nextLevel: form.nextLevel,
        minutes: form.estimatedMinutes,
        reading: form.reading.map(publicReading),
        listening: form.listening.map(publicListening),
        writing: { prompt: form.writing.prompt },
        speaking: { prompt: form.speaking.prompt, opening: form.speaking.opening, followup: form.speaking.followup },
      },
      error: null,
    };
  });

/** Grades the exam on the server (keys + AI rubric), records it once and opens the next level when passed. */
export const submitDailyExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ closed: choices, writing: z.string().max(4000), turn1: z.string().max(2000), turn2: z.string().max(2000) }).parse(d))
  .handler(async ({ data, context }): Promise<{ result: ExamResult | null; error: string | null }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { examForms, gradeProduction } = await import("./daily.server");
    const userId = context.userId;
    // Claim the attempt first so a double submit cannot grade or promote twice.
    const { data: claimed } = await supabaseAdmin
      .from("daily_attempts")
      .update({ status: "grading", submitted_at: new Date().toISOString() })
      .eq("user_id", userId)
      .eq("kind", "exam")
      .eq("status", "in_progress")
      .select("*");
    const attempt = claimed?.[0];
    if (!attempt) return { result: null, error: "Este examen ya se entregó o se está corrigiendo." };
    const release = () => supabaseAdmin.from("daily_attempts").update({ status: "in_progress" }).eq("id", attempt.id);
    const form = (await examForms()).find((f) => f.id === attempt.form_id);
    if (!form) {
      await release();
      return { result: null, error: "Examen no disponible." };
    }

    const writing = data.writing.trim();
    const turn1 = data.turn1.trim();
    const turn2 = data.turn2.trim();
    const zero: Rubric = [0, 0, 0, 0];
    let marks = { writing: { criteria: zero, feedback: "No has escrito ninguna respuesta." }, speaking: { criteria: zero, feedback: "No has respondido a la conversación." } };
    if (writing || turn1 || turn2) {
      try {
        marks = await gradeProduction(form, { writing, turn1, turn2 });
      } catch (e) {
        console.error("daily exam grading failed", e);
        await release();
        return { result: null, error: "No se pudo corregir la redacción y la conversación. Tus respuestas siguen aquí: vuelve a entregar en unos segundos." };
      }
    }

    const reading = scoreClosed(form.reading, data.closed).percent;
    const listening = scoreClosed(form.listening, data.closed).percent;
    const decision = promotionDecision(form.level, { reading, listening, writing: marks.writing.criteria, speaking: marks.speaking.criteria });
    const scores = { overall: decision.overall, skills: decision.skillScores, writing: marks.writing, speaking: marks.speaking };
    await supabaseAdmin
      .from("daily_attempts")
      .update({ status: "graded", answers: { closed: data.closed, writing, turn1, turn2 }, scores, passed: decision.passed, result_level: decision.nextLevel ?? form.level, submitted_at: new Date().toISOString() })
      .eq("id", attempt.id);
    if (decision.passed && decision.nextLevel) await supabaseAdmin.from("profiles").update({ level_daily: decision.nextLevel }).eq("id", userId).eq("level_daily", form.level);

    const review: ExamResult["review"] = {};
    for (const g of [...form.reading, ...form.listening]) for (const i of g.items) review[i.id] = { correct: data.closed[i.id] === i.answer, answer: i.answer, why: i.why };
    return {
      result: {
        passed: decision.passed,
        newLevel: decision.nextLevel,
        level: form.level,
        overall: Math.round(decision.overall),
        skills: { reading: Math.round(reading), listening: Math.round(listening), writing: Math.round(decision.skillScores.writing), speaking: Math.round(decision.skillScores.speaking) },
        review,
        writing: { criteria: [...marks.writing.criteria], feedback: marks.writing.feedback, model: form.writing.model },
        speaking: { criteria: [...marks.speaking.criteria], feedback: marks.speaking.feedback, model: form.speaking.model },
        focusUnitIds: form.focusUnitIds,
      },
      error: null,
    };
  });
