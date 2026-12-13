import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Sparkles } from "lucide-react";
import { reviewAnswer } from "@/lib/ai.functions";
import type { Block } from "@/lib/learning";

/** Optional button under a writing or speaking answer: the tutor reviews it only when the student asks (no AI otherwise). */
export function TutorReview({ block, kind, task, answer, model }: { block: Block; kind: "writing" | "speaking"; task: string; answer: string; model?: string | undefined }) {
  const review = useServerFn(reviewAnswer);
  const [reviewed, setReviewed] = useState<string | null>(null);
  const text = answer.trim();
  const m = useMutation({
    mutationFn: () => review({ data: { block, kind, task: task.slice(0, 1500), answer: text.slice(0, 3000), ...(model ? { model: model.slice(0, 3000) } : {}) } }),
    onSuccess: () => setReviewed(text),
  });
  if (!text) return null;
  const fresh = reviewed === text && !!m.data?.answer;
  return (
    <div className="space-y-3 rounded-3xl border-2 border-dashed border-primary/40 bg-card p-4">
      {fresh ? (
        <div aria-live="polite">
          <p className="mb-2 flex items-center gap-2 text-sm font-extrabold text-navy"><Sparkles className="h-4 w-4 text-primary" /> Revisión del Tutor</p>
          <p className="whitespace-pre-line text-sm leading-relaxed">{m.data?.answer}</p>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">¿Quieres saber cómo te ha quedado? El Tutor te da dos correcciones concretas y una versión más natural.</p>
          <button type="button" onClick={() => m.mutate()} disabled={m.isPending} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-navy px-5 font-bold text-navy-foreground disabled:opacity-60">
            {m.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {m.isPending ? "Revisando…" : reviewed ? "Revisar de nuevo con el Tutor" : "Revisar con el Tutor"}
          </button>
          {(m.data?.error || m.isError) && <p className="text-sm font-semibold text-destructive" role="alert">{m.data?.error ?? "El Tutor no ha podido responder. Inténtalo de nuevo."}</p>}
        </>
      )}
    </div>
  );
}
