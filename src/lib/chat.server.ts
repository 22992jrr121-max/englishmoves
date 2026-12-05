// Server-only: WhatsApp-style chat with "Emma". Streams via AI SDK Responses and persists UIMessages.
import { createOpenAI } from "@ai-sdk/openai";
import { jobOf } from "./work-job";
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { bearer, verifyAccessToken } from "./server-auth.server";
import { createLovableAiGatewayRunIdFetch, getLovableAiGatewayRunId, withLovableAiGatewayRunIdHeader } from "./run-id.server";
import type { Json } from "@/integrations/supabase/types";
import { isBlock, levelFor, type Block } from "./learning";

const BASE = "https://ai.gateway.lovable.dev";
const MODEL = "openai/gpt-6-astra";

/** What Emma talks about in each study space; the spaces never mix topics or vocabulary. */
const FOCUS: Record<Block, string> = {
  daily:
    "This is the everyday-English space. Keep the conversation going with one question at a time about daily life only: their day, plans, hobbies, holidays and travel, food, shopping, family and friends. Do not bring up work or grammar theory; if they mention work, answer briefly and return to everyday topics.",
  work:
    "This is the English-for-work space. Keep the conversation going with one question at a time about their job only: tasks, meetings, colleagues, clients, emails, projects and problems at work. Use and introduce professional vocabulary of their sector. Do not drift to holidays or leisure small talk.",
  general:
    "This is the general-English course space. Act as a study partner: help them practise the grammar and vocabulary of their level and typical exam topics. When they ask a grammar or vocabulary question, give one short clear explanation with an example, then invite them to write their own sentence. Do not steer the chat to their job or their daily plans.",
};

function json(status: number, message: string) {
  return new Response(JSON.stringify({ message }), { status, headers: { "content-type": "application/json" } });
}

export async function handleChat(request: Request) {
  const auth = await verifyAccessToken(bearer(request));
  if (!auth) return json(401, "Inicia sesión de nuevo.");
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return json(500, "Falta la configuración de IA.");

  let messages: UIMessage[];
  let block: Block;
  try {
    const body = (await request.json()) as { messages?: UIMessage[]; block?: unknown };
    if (!isBlock(body.block)) return json(400, "Falta el espacio de estudio.");
    block = body.block;
    messages = Array.isArray(body.messages) ? body.messages.slice(-60) : [];
  } catch {
    return json(400, "Petición no válida.");
  }
  const last = messages[messages.length - 1];
  if (!last || last.role !== "user") return json(400, "Falta tu mensaje.");

  const { supabase, userId } = auth;
  const { error: saveErr } = await supabase
    .from("chat_messages")
    .upsert({ user_id: userId, message_id: last.id, role: "user", block, message: last as unknown as NonNullable<Json> }, { onConflict: "user_id,message_id" });
  if (saveErr) return json(500, "No se pudo guardar tu mensaje.");

  const { data: profile } = await supabase.from("profiles").select("display_name, level, level_daily, level_work, job_description, work_area").eq("id", userId).maybeSingle();
  const level = levelFor(profile, block);
  const instructions = `You are Emma, a warm, curious English-speaking friend chatting with ${profile?.display_name ?? "the student"} on a WhatsApp-like app.
The student is a Spanish speaker learning English at CEFR level ${level}. Their job: "${jobOf(profile)}".
- Write like a real chat: short messages (1-3 sentences), casual, friendly, an occasional emoji.
- Use English suited to level ${level}; simpler for A1-A2, richer for C1-C2.
- ${FOCUS[block]}
- Never list corrections of their messages (another system corrects them). If they write in Spanish, reply in simple English and gently encourage English.`;

  const runIdFetch = createLovableAiGatewayRunIdFetch(getLovableAiGatewayRunId(request));
  const provider = createOpenAI({
    baseURL: `${BASE}/v1`,
    apiKey: key,
    headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });
  const result = streamText({
    model: provider.responses(MODEL),
    instructions,
    messages: await convertToModelMessages(messages),
    abortSignal: request.signal,
    providerOptions: {
      openai: {
        store: false,
        forceReasoning: true,
        reasoningEffort: "low",
        reasoningSummary: "auto",
        include: ["reasoning.encrypted_content"],
      },
    },
  });
  return withLovableAiGatewayRunIdHeader(
    result.toUIMessageStreamResponse({
      originalMessages: messages,
      onFinish: async ({ responseMessage }) => {
        const { error } = await supabase.from("chat_messages").upsert(
          { user_id: userId, message_id: responseMessage.id, role: "assistant", block, message: responseMessage as unknown as NonNullable<Json> },
          { onConflict: "user_id,message_id" },
        );
        if (error) console.error("chat persist failed", error.message);
      },
    }),
    runIdFetch,
  );
}
