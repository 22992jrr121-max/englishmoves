import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DailyPractice } from "@/components/DailyPractice";
import { OpenTask } from "@/components/work";
import type { DailyPracticeItem, ObjectivePracticeItem } from "@/lib/daily-practice";
import type { WorkAttempt } from "@/lib/work-rules";
import { PASS_MARK, percent } from "@/lib/guided";

/** Uses the shared local checker; stable item ids save each answer in the work unit. */
export function WorkPractice({ items, attempts, onSave, onNext }: {
  items: DailyPracticeItem[];
  attempts: Record<string, WorkAttempt>;
  onSave: (item: DailyPracticeItem, answer: WorkAttempt, firstTime: boolean) => Promise<void>;
  onNext: () => void;
}) {
  const objective = items.filter((item): item is ObjectivePracticeItem => item.type !== "open_situation" && item.counts_toward_70_percent);
  const [round, setRound] = useState(0);
  const [finished, setFinished] = useState(false);
  const [batch, setBatch] = useState(() => objective.filter((item) => !attempts[item.id]));
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const total = objective.length;
  const tried = objective.filter((item) => attempts[item.id]).length;
  const correct = objective.filter((item) => attempts[item.id]?.ok).length;
  const score = percent(correct, total);
  const transfer = items.find((item) => item.type === "open_situation");
  async function save(item: DailyPracticeItem, answer: WorkAttempt, firstTime: boolean) {
    setSaving(true);
    setError(false);
    try { await onSave(item, answer, firstTime); }
    catch { setError(true); }
    finally { setSaving(false); }
  }
  return <section className="space-y-4" aria-label="Práctica laboral">
    <h2 className="text-xl font-extrabold text-navy">Práctica laboral</h2>
    {error && <p role="alert" className="text-destructive">No se pudo guardar. Repite la respuesta antes de continuar.</p>}
    {batch.length > 0 && !finished ? <DailyPractice key={round} items={batch}
      onAnswer={(item, answer, ok) => { void save(item, { first: attempts[item.id]?.first ?? answer, ...(attempts[item.id] ? { second: answer } : {}), ok }, !attempts[item.id]); }}
      onDone={() => setFinished(true)} doneLabel="Ver resultado" /> : <>
      <p role="status" className="rounded-lg bg-cobalt-soft p-4 font-bold text-navy">{correct} de {total} · {score}%</p>
      {(tried < total || score < PASS_MARK || error) && <Button variant="secondary" className="min-h-12 w-full" disabled={saving} onClick={() => { setBatch(objective.filter((item) => !attempts[item.id]?.ok)); setFinished(false); setRound(round + 1); }}><RotateCcw />Reforzar las preguntas pendientes</Button>}
      {transfer && <>
        <h3 className="font-bold text-navy">Ponlo en práctica · Opcional</h3>
        <p className="text-sm text-muted-foreground">{transfer.prompt_en}</p>
        <OpenTask key={transfer.id} taskId={transfer.id} prompt={transfer.prompt_es} model={transfer.model_answer_en} dictate review={{ kind: "writing", task: transfer.prompt_es }} saved={attempts[transfer.id]} onSave={(answer, firstTime) => save(transfer, answer, firstTime)} />
      </>}
      <Button className="min-h-12 w-full" disabled={saving || error || tried < total} onClick={onNext}>Continuar</Button>
    </>}
  </section>;
}