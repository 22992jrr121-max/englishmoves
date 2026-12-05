// Server-only helper for Lovable AI Gateway text calls (Responses). Audio and microphone use the device, not AI.
const BASE = "https://ai.gateway.lovable.dev";
export const TEXT_MODEL = "openai/gpt-6-astra";

export class AiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function apiKey() {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) throw new AiError(401, "Falta la configuración de IA.");
  return key;
}

function friendly(status: number, body: string) {
  if (status === 402) return "Se han agotado los créditos de IA del espacio de trabajo.";
  if (status === 429) return "Demasiadas peticiones a la IA. Espera unos segundos y vuelve a intentarlo.";
  if (status === 403) return "La IA no está disponible ahora mismo para este espacio de trabajo.";
  try {
    const j = JSON.parse(body);
    return j?.error?.message || j?.message || `Error de IA (${status})`;
  } catch {
    return `Error de IA (${status})`;
  }
}

/** Streams a Responses call with a strict JSON schema and returns the parsed object. */
export async function generateJson<T>(opts: {
  instructions: string;
  input: string;
  schemaName: string;
  schema: Record<string, unknown>;
}): Promise<T> {
  const res = await fetch(`${BASE}/v1/responses`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey(),
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify({
      model: TEXT_MODEL,
      instructions: opts.instructions,
      input: opts.input,
      stream: true,
      store: false,
      reasoning: { effort: "low", summary: "auto" },
      include: ["reasoning.encrypted_content"],
      text: { format: { type: "json_schema", name: opts.schemaName, strict: true, schema: opts.schema } },
    }),
  });
  if (!res.ok || !res.body) throw new AiError(res.status, friendly(res.status, await res.text()));

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let text = "";
  let done = false;
  while (!done) {
    const r = await reader.read();
    if (r.done) break;
    buf += decoder.decode(r.value, { stream: true });
    let idx;
    while ((idx = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      let ev: { type?: string; delta?: string; response?: { error?: { message?: string } }; message?: string };
      try {
        ev = JSON.parse(data);
      } catch {
        continue;
      }
      if (ev.type === "response.output_text.delta" && ev.delta) text += ev.delta;
      else if (ev.type === "response.completed") done = true;
      else if (ev.type === "response.failed" || ev.type === "error")
        throw new AiError(500, ev.response?.error?.message || ev.message || "La IA no pudo completar la respuesta.");
      else if (ev.type === "response.incomplete") done = true;
    }
  }
  if (!text) throw new AiError(500, "La IA no devolvió contenido. Inténtalo de nuevo.");
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AiError(500, "La respuesta de la IA no tenía el formato esperado. Inténtalo de nuevo.");
  }
}
