import { useState } from "react";
import { Dumbbell } from "lucide-react";
import { normalize, type Block } from "@/lib/learning";
import { buildPractice, requeue, type PracticeCard, type PracticeQ } from "@/lib/practice";
import { useItems, useRecordAttempt } from "@/lib/data";
import { ExerciseCard, type Feedback } from "./lesson";
import { Reveal } from "./Page";

/** Optional extra rounds built from the unit's own words and sentences; failed questions come back before the round ends. */
export function ExtraPractice({ block, unitId, cards, sentences, perRound = 10, kindsPerCard = 1, sentenceCount = 4, recognise = false }: {
  block: Block;
  unitId: string;
  cards: PracticeCard[];
  sentences: string[];
  perRound?: number;
  kindsPerCard?: number;
  sentenceCount?: number;
  /** Start by recognising each word (English → Spanish) before producing it. */
  recognise?: boolean;
}) {
  const items = useItems();
  const record = useRecordAttempt();
  const [round, setRound] = useState(0);
  const [queue, setQueue] = useState<PracticeQ[] | null>(null);
  const [i, setI] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [first, setFirst] = useState({ right: 0, total: 0 });

  const unitItems = (items.data ?? []).filter((it) => it.unit_id === unitId);
  const size = Math.min(perRound, cards.length) * (kindsPerCard + (recognise && cards.length >= 3 ? 1 : 0)) + Math.min(sentenceCount, sentences.length);
  if (!size) return null;

  function start(r: number) {
    const withMastery = cards.map((c) => ({ ...c, mastery: unitItems.find((it) => normalize(it.term) === normalize(c.term))?.mastery ?? 0 }));
    const q = buildPractice({ cards: withMastery, sentences, perRound, kindsPerCard, sentenceCount, round: r, recognise });
    setRound(r);
    setQueue(q);
    setI(0);
    setAnswered(false);
    setFirst({ right: 0, total: q.length });
  }

  if (!queue)
    return (
      <section className="flex flex-col gap-3 rounded-3xl border-2 border-dashed border-primary/40 bg-card p-5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-navy"><Dumbbell className="h-5 w-5 shrink-0 text-primary" /> Práctica extra</h2>
          <p className="mt-1 text-sm text-muted-foreground">{size} ejercicios para fijarlo: escribir, elegir, dictado y ordenar frases. Lo que falles vuelve a salir.</p>
        </div>
        <button type="button" onClick={() => start(0)} className="h-12 shrink-0 rounded-full bg-primary px-6 font-bold text-primary-foreground">Empezar práctica extra</button>
      </section>
    );

  if (i >= queue.length)
    return (
      <section className="space-y-3 rounded-3xl bg-mint-soft p-5 text-center">
        <p className="text-lg font-extrabold text-navy">💪 Práctica extra terminada</p>
        <p className="text-sm text-muted-foreground">A la primera: {first.right} de {first.total}</p>
        <button type="button" onClick={() => start(round + 1)} className="h-12 rounded-full bg-primary px-6 font-bold text-primary-foreground">Otra ronda</button>
      </section>
    );

  const q = queue[i]!;
  const repeat = i >= first.total;
  return (
    <section className="space-y-4 rounded-3xl border bg-card p-5 shadow-soft" aria-label="Práctica extra">
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(i / queue.length) * 100}%` }} /></div>
        <span className="text-xs font-bold text-muted-foreground">{i + 1}/{queue.length}</span>
      </div>
      {repeat && <p className="rounded-2xl bg-sun-soft px-3 py-2 text-sm font-semibold text-navy">🔁 Otra vez: esta la fallaste antes.</p>}
      <ExerciseCard
        key={`${round}-${i}`}
        ex={q.ex}
        onDone={(answer: string, fb: Feedback) => {
          setAnswered(true);
          if (!repeat && fb.correct) setFirst((f) => ({ ...f, right: f.right + 1 }));
          setQueue((cur) => (cur ? requeue(cur, q, fb.correct) : cur));
          const it = q.term ? unitItems.find((x) => normalize(x.term) === normalize(q.term!)) : undefined;
          void record({ unit_id: unitId, block, item_id: it?.id, exercise_type: q.ex.type, prompt: q.ex.prompt, answer, expected: q.ex.answer, correct: fb.correct, score: fb.score, currentMastery: it?.mastery, itemAttempts: it?.attempts, itemCorrect: it?.correct });
        }}
      />
      {answered && (
        <Reveal><button type="button" onClick={() => { setI(i + 1); setAnswered(false); }} className="h-12 w-full rounded-full bg-navy font-bold text-navy-foreground">
          {i + 1 >= queue.length ? "Terminar práctica extra" : "Siguiente ejercicio"}
        </button></Reveal>
      )}
    </section>
  );
}
