import { useState } from "react";
import { ArrowRight, RotateCcw, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/Page";
import { TutorReview } from "@/components/TutorReview";
import { DictateButton } from "@/components/audio";
import { checkDailyPractice, type DailyPracticeItem, type ObjectivePracticeItem } from "@/lib/daily-practice";
import { cn } from "@/lib/utils";
import type { DailyVariant } from "@/lib/daily";
import { languagePractice } from "@/lib/daily-practice";

export function ExpandedLanguage({ variant, onAnswer, onDone }: { variant: DailyVariant; onAnswer: (item: ObjectivePracticeItem, answer: string, correct: boolean) => void; onDone: (correct: number, total: number, missed: number[]) => void }) {
  const [result, setResult] = useState<{ correct: number; total: number; missed: number[] } | null>(null);
  const transfer = variant.extraPractice?.items.find((item): item is Extract<DailyPracticeItem, { type: "open_situation" }> => item.type === "open_situation");
  if (result && transfer) return <DailyTransfer item={transfer} onDone={() => onDone(result.correct, result.total, result.missed)} />;
  return <DailyPractice items={languagePractice(variant)} onAnswer={onAnswer} onDone={(correct, total, missed) => { if (transfer) setResult({ correct, total, missed }); else onDone(correct, total, missed); }} />;
}

export function DailyPractice({ items, onAnswer, onDone, doneLabel = "Continuar" }: { items: ObjectivePracticeItem[]; onAnswer: (item: ObjectivePracticeItem, answer: string, correct: boolean) => void; onDone: (correct: number, total: number, missed: number[]) => void; doneLabel?: string }) {
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const item = items[index];
  if (!item) return <Button className="min-h-12 w-full" onClick={() => onDone(0, 0, [])}>{doneLabel}</Button>;
  return (
    <DailyQuestion key={item.id} item={item} number={index + 1} total={items.length} onAnswer={onAnswer} onNext={(correct) => {
      const next = [...results, correct];
      if (index + 1 === items.length) onDone(next.filter(Boolean).length, items.length, next.flatMap((right, i) => right ? [] : [i]));
      else { setResults(next); setIndex(index + 1); }
    }} nextLabel={index + 1 === items.length ? doneLabel : "Siguiente"} />
  );
}

function DailyQuestion({ item, number, total, onAnswer, onNext, nextLabel }: { item: ObjectivePracticeItem; number: number; total: number; onAnswer: (item: ObjectivePracticeItem, answer: string, correct: boolean) => void; onNext: (correct: boolean) => void; nextLabel: string }) {
  const [pick, setPick] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [order, setOrder] = useState<number[]>([]);
  const [result, setResult] = useState<boolean | null>(null);
  const ready = item.type === "multiple_choice" ? pick !== null : item.type === "fill_blank" ? Boolean(text.trim()) : order.length === item.chunks.length;
  function submit() {
    if (!ready || result !== null) return;
    const response = item.type === "multiple_choice" ? pick ?? -1 : item.type === "fill_blank" ? text : order;
    const correct = checkDailyPractice(item, response);
    const answer = item.type === "multiple_choice" ? item.options[pick ?? -1] ?? "" : item.type === "fill_blank" ? text.trim() : order.map((i) => item.chunks[i]).join(" ");
    setResult(correct);
    onAnswer(item, answer, correct);
  }
  return (
    <section className="space-y-4" aria-label="Práctica de lengua">
      <p className="text-sm font-semibold text-muted-foreground">Pregunta {number} de {total}</p>
      <h2 className="text-lg font-bold text-navy">{item.prompt_es}</h2>
      {item.type === "fill_blank" && item.sentence
        ? <p lang="en" className="rounded-lg bg-cobalt-soft p-4 text-base font-semibold text-navy">{item.sentence.replace(/_{2,}/, "_____")}</p>
        : item.prompt_en && <p lang="en" className="text-sm text-muted-foreground">{item.prompt_en}</p>}
      {item.type === "multiple_choice" && <div className="grid gap-2">{item.options.map((option, i) => <Button key={i} variant="outline" disabled={result !== null} aria-pressed={pick === i} onClick={() => setPick(i)} className={cn("min-h-12 h-auto w-full justify-start whitespace-normal px-4 py-3 text-left", pick === i && "border-primary bg-cobalt-soft", result !== null && i === item.answer_index && "border-success bg-mint-soft")}><span className="min-w-0">{option}</span></Button>)}</div>}
      {item.type === "fill_blank" && <input aria-label="Tu respuesta" lang="en" autoComplete="off" value={text} disabled={result !== null} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") submit(); }} className="min-h-12 w-full rounded-lg border-2 bg-card px-4 text-base focus:border-primary" />}
      {item.type === "sentence_ordering" && <>
        <div className="min-h-24 rounded-lg border-2 border-dashed p-3" aria-label="Frase ordenada"><div className="flex flex-wrap gap-2">{order.map((i) => <Button key={i} variant="secondary" disabled={result !== null} onClick={() => setOrder(order.filter((x) => x !== i))} className="min-h-11 h-auto whitespace-normal text-left">{item.chunks[i]}</Button>)}</div></div>
        <div className="flex flex-wrap gap-2" aria-label="Fragmentos disponibles">{item.chunks.map((chunk, i) => <Button key={i} variant="outline" disabled={result !== null || order.includes(i)} onClick={() => setOrder([...order, i])} className="min-h-11 h-auto whitespace-normal text-left">{chunk}</Button>)}</div>
        <Button variant="ghost" size="icon" title="Deshacer último fragmento" aria-label="Deshacer último fragmento" disabled={result !== null || !order.length} onClick={() => setOrder(order.slice(0, -1))}><Undo2 /></Button>
      </>}
      {result === null ? <Button disabled={!ready} onClick={submit} className="min-h-12 w-full">Comprobar</Button> : <Reveal className="space-y-3">
        <div role="status" className={cn("rounded-lg p-4", result ? "bg-mint-soft" : "bg-sun-soft")}><p className="font-bold">{result ? "¡Correcto!" : "Vamos a reforzarlo"}</p><p lang="en" className="mt-2">{item.model_answer_en}</p><p className="mt-2 text-sm">{item.explanation_es}</p></div>
        <Button onClick={() => onNext(result)} className="min-h-12 w-full">{nextLabel}<ArrowRight /></Button>
      </Reveal>}
    </section>
  );
}

export function DailyTransfer({ item, onDone }: { item: Extract<DailyPracticeItem, { type: "open_situation" }>; onDone: () => void }) {
  const [text, setText] = useState("");
  const [shown, setShown] = useState(false);
  return <section className="space-y-4">
    <h2 className="text-lg font-bold text-navy">Ponlo en práctica · Opcional</h2>
    <label htmlFor="daily-transfer" className="block font-semibold">{item.prompt_es}</label>
    <p lang="en" className="text-sm text-muted-foreground">{item.prompt_en}</p>
    <textarea id="daily-transfer" lang="en" rows={3} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded-lg border-2 bg-card p-3 text-base" />
    <DictateButton onText={(t) => setText((prev) => prev ? `${prev} ${t}` : t)} />
    {!shown && <Button variant="secondary" disabled={!text.trim()} onClick={() => setShown(true)} className="min-h-12 w-full">Ver respuesta modelo</Button>}
    {shown && <Reveal className="space-y-3"><div className="rounded-lg bg-mint-soft p-4"><p lang="en">{item.model_answer_en}</p><p className="mt-2 text-sm">{item.explanation_es}</p></div><TutorReview block="daily" kind="writing" task={item.prompt_es} answer={text} model={item.model_answer_en} /></Reveal>}
    <Button onClick={onDone} className="min-h-12 w-full">{shown ? "Continuar" : "Omitir y continuar"}<ArrowRight /></Button>
  </section>;
}

export function DailyBonus({ items, onAnswer }: { items: ObjectivePracticeItem[]; onAnswer: (item: ObjectivePracticeItem, answer: string, correct: boolean) => void }) {
  const [round, setRound] = useState(0);
  const [done, setDone] = useState(false);
  if (!items.length) return null;
  return <div className="space-y-3"><h2 className="font-bold text-navy">Más práctica · Sin nota</h2>{done ? <Button variant="secondary" onClick={() => { setRound(round + 1); setDone(false); }}><RotateCcw />Otra ronda</Button> : <DailyPractice key={round} items={items} onAnswer={onAnswer} onDone={() => setDone(true)} doneLabel="Terminar práctica" />}</div>;
}