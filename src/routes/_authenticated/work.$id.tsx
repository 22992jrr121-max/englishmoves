import { ExtraPractice } from "@/components/ExtraPractice";
import { WorkPractice } from "@/components/WorkPractice";
import { Button } from "@/components/ui/button";
import { practiceSentences } from "@/lib/practice";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, ExternalLink, Lock, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { Page, Loading, Empty } from "@/components/Page";
import { ListenButton } from "@/components/audio";
import { QuestionSet } from "@/components/daily";
import { OpenTask } from "@/components/work";
import { ensureWorkUnit, useProfile, useRecordAttempt, useUnits } from "@/lib/data";
import { BLOCKS, levelFor } from "@/lib/learning";
import { areaById, loadWorkUnit, spokenScript, unitsOf, type WorkUnit } from "@/lib/work";
import { PASS_MARK, unitOpenInLevel } from "@/lib/guided";
import { WORK_STEPS, WORK_STEP_LABEL, workKeys, workUnitOpen, workUnitProgress, type WorkAttempt, type WorkState, type WorkStep } from "@/lib/work-rules";
import { cn } from "@/lib/utils";

const TITLE = "Unidad de Inglés para tu trabajo — English Moves";
const DESC = "Caso, vocabulario, lectura, escucha, frase, correo y conversación sobre una situación real de tu trabajo.";

export const Route = createFileRoute("/_authenticated/work/$id")({
  head: () => ({ meta: [{ title: TITLE }, { name: "description", content: DESC }, { property: "og:title", content: TITLE }, { property: "og:description", content: DESC }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: WorkUnitPage,
});

const backLink = "inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-bold text-primary-foreground";

function WorkUnitPage() {
  const { id } = Route.useParams();
  const profile = useProfile();
  const units = useUnits();
  const unit = useQuery({ queryKey: ["work-unit", id], queryFn: () => loadWorkUnit(id), staleTime: Infinity });
  if (profile.isLoading || unit.isLoading || units.isLoading) return <Loading />;
  const back = <Link to="/block/$block" params={{ block: "work" }} className={backLink}>Ir a {BLOCKS.work.short}</Link>;
  if (!unit.data) return <Page><Empty title="Unidad no encontrada" text="Vuelve a tu temario y elige otra unidad.">{back}</Empty></Page>;
  if (profile.data?.work_area !== unit.data.area) return <Page><Empty title="Unidad de otra área" text="Esta unidad pertenece a un área profesional que no es la que tienes elegida.">{back}</Empty></Page>;
  const level = levelFor(profile.data, "work");
  if (!workUnitOpen(unit.data.level, level))
    return <Page><Empty title={`Unidad de nivel ${unit.data.level}`} text={`Ahora estudias en ${level}. Se abre al completar tu nivel o si cambias de nivel en tu temario.`}>{back}</Empty></Page>;
  const doneIds = (units.data ?? []).filter((x) => x.block === "work" && x.status === "done").map((x) => x.topic);
  if (!unitOpenInLevel({ id, unitLevel: unit.data.level, studentLevel: level, levelIds: unitsOf(unit.data.area, unit.data.level).map((x) => x.id), doneIds }))
    return <Page><Empty title="Unidad bloqueada" text="Las unidades se abren una tras otra: supera primero las anteriores de tu nivel.">{back}</Empty></Page>;
  return <UnitView unit={unit.data} />;
}

function UnitView({ unit: u }: { unit: WorkUnit }) {
  const qc = useQueryClient();
  const record = useRecordAttempt();
  const row = useQuery({ queryKey: ["work-row", u.id], queryFn: async () => { const r = await ensureWorkUnit(u); await qc.invalidateQueries({ queryKey: ["items"] }); return r; } });
  const [stepSel, setStepSel] = useState<number | null>(null);
  // Answers saved in this visit: they win over the loaded row, so two quick saves never overwrite each other.
  const fresh = useRef<Record<string, WorkAttempt>>({});
  const [, setTick] = useState(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const area = areaById(u.area);

  if (row.isLoading) return <Loading />;
  if (!row.data) return <Page><Empty title="No se pudo abrir la unidad" text="Inténtalo de nuevo en unos segundos." /></Page>;
  const r = row.data;
  const raw = r.content as unknown as WorkState | null;
  const state: WorkState = { work: u.id, attempts: { ...raw?.attempts, ...fresh.current } };
  const keys = workKeys(u);
  const practiceIds = (u.extraPractice ?? []).filter((item) => item.counts_toward_70_percent && item.type !== "open_situation").map((item) => item.id);
  const steps = WORK_STEPS.filter((s) => s !== "practice" || practiceIds.length > 0);
  const at = (k: string) => state.attempts[k];
  const progress = workUnitProgress(state, keys, r.status === "done" ? [] : practiceIds);

  const stepDone: Record<WorkStep, boolean> = {
    case: Object.keys(state.attempts).length > 0,
    vocabulary: !!at(keys.quiz),
    reading: !!at(keys.reading),
    listening: !!at(keys.listening),
    sentence: !!at(keys.sentence),
    email: !!at(keys.email),
    roleplay: !!at(keys.turns[0]) && !!at(keys.turns[1]),
    practice: r.status === "done" || practiceIds.every((id) => !!at(id)),
    official: progress.done,
  };
  const firstOpen = steps.findIndex((s) => !stepDone[s]);
  // Guided mode: a step opens only when the ones before it are done (the case is just the introduction).
  const canGo = (i: number) => steps.slice(1, i).every((s) => stepDone[s]);
  const start = firstOpen < 0 ? steps.length - 1 : firstOpen;
  const stepIdx = stepSel !== null && canGo(stepSel) ? stepSel : start;
  const step = steps[stepIdx] ?? "case";
  const go = (i: number) => {
    setStepSel(i);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const next = () => go(Math.min(stepIdx + 1, steps.length - 1));

  const saver = (key: string, skill: string, prompt: string, model: string) => async (a: WorkAttempt, firstTime: boolean) => {
    fresh.current = { ...fresh.current, [key]: a };
    setTick((n) => n + 1);
    const content: WorkState = { work: u.id, attempts: { ...raw?.attempts, ...fresh.current } };
    const p = workUnitProgress(content, keys, r.status === "done" ? [] : practiceIds);
    const write = () =>
      supabase
        .from("units")
        .update({ content: content as unknown as NonNullable<Json>, progress: p.progress, status: p.done || r.status === "done" ? "done" : "in_progress", score: p.score ?? r.score, updated_at: new Date().toISOString() })
        .eq("id", r.id);
    queue.current = queue.current.then(write, write);
    const result = await queue.current as { error?: unknown };
    if (result?.error) throw result.error;
    if (firstTime) void record({ unit_id: r.id, block: "work", exercise_type: skill, prompt, answer: a.first, expected: model, correct: a.ok, score: a.ok ? 100 : 0 });
    await qc.invalidateQueries({ queryKey: ["work-row", u.id] });
    qc.invalidateQueries({ queryKey: ["units"] });
  };
  const missing = steps.filter((s) => ["reading", "listening", "sentence", "email", "roleplay", "practice"].includes(s) && !stepDone[s]);
  const stepOfKey: Record<string, WorkStep> = { [keys.reading]: "reading", [keys.listening]: "listening", [keys.sentence]: "sentence", [keys.email]: "email", [keys.turns[0]]: "roleplay", [keys.turns[1]]: "roleplay", ...Object.fromEntries(practiceIds.map((id) => [id, "practice" as const])) };
  const toImprove = [...new Set(progress.toImprove.flatMap((k) => stepOfKey[k] ? [stepOfKey[k]] : []))];

  return (
    <Page>
      <Link to="/block/$block" params={{ block: "work" }} className="mb-3 inline-flex items-center gap-1 text-sm font-bold text-primary"><ArrowLeft className="h-4 w-4" /> {BLOCKS.work.name}</Link>
      <div className="mb-4">
        <span className="rounded-full bg-cobalt-soft px-3 py-1 text-xs font-bold text-primary">{u.level} · Unidad {u.order} · {u.minutes} min</span>
        <h1 className="mt-2 text-2xl font-extrabold text-navy sm:text-3xl">{u.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{u.scenario}</p>
      </div>

      <div className="sticky top-12 z-20 -mx-4 mb-5 bg-background/90 px-4 py-2 backdrop-blur">
        <ol className="flex gap-1 overflow-x-auto rounded-full bg-muted p-1" aria-label="Pasos de la unidad">
          {steps.map((s, i) => (
            <li key={s} className="shrink-0">
              <Button variant="ghost" disabled={!canGo(i)} onClick={() => setStepSel(i)} aria-current={i === stepIdx ? "step" : undefined} className={cn("flex h-10 items-center gap-1 rounded-full px-3 text-xs font-bold transition disabled:opacity-50 sm:text-sm", i === stepIdx ? "bg-card text-navy shadow-soft" : "text-muted-foreground")}>
                {stepDone[s] ? <CheckCircle2 className="h-3.5 w-3.5 text-success" /> : !canGo(i) ? <Lock className="h-3 w-3" /> : null}{i + 1}. {WORK_STEP_LABEL[s]}
              </Button>
            </li>
          ))}
        </ol>
      </div>

      <div className="mx-auto max-w-2xl space-y-4" key={step}>
        {step === "case" && (
          <>
            <section className="space-y-3 rounded-3xl bg-card p-5 shadow-soft">
              <p className="text-xs font-bold uppercase tracking-wider text-primary">El caso</p>
              <p className="text-lg font-bold text-navy">{u.scenario}</p>
              <p className="text-sm"><span className="font-bold">🎯 Objetivo: </span>{u.goal}</p>
              <p className="text-sm"><span className="font-bold">💡 Lengua: </span>{u.focus}</p>
            </section>
            {area && <p className="flex items-start gap-2 rounded-2xl bg-sun-soft p-3 text-sm font-medium text-navy"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> {area.privacy}</p>}
            <button onClick={next} className="h-14 w-full rounded-full bg-primary text-lg font-bold text-primary-foreground">Empezar</button>
          </>
        )}

        {step === "vocabulary" && (
          <>
            <ul className="space-y-2">
              {u.vocabulary.map((v) => (
                <li key={v.en} className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-soft">
                  <ListenButton text={v.en} size="sm" accent="GB" />
                  <div className="min-w-0 flex-1">
                    <p lang="en" className="font-bold text-navy">{v.en}</p>
                    <p className="text-sm text-muted-foreground">{v.es}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">Estos términos entran en tu repaso de {BLOCKS.work.short}.</p>
            <ExtraPractice block="work" unitId={r.id} cards={u.vocabulary.map((v) => ({ term: v.en, meaning: v.es }))} sentences={practiceSentences([u.reading.text, u.sentence.model])} perRound={5} kindsPerCard={3} sentenceCount={4} recognise />
            <QuestionSet
              items={[{ ...u.quiz, why: "" }]}
              onFirstTry={(item, picked) => void saver(keys.quiz, "vocabulary", item.prompt, item.options[item.answer] ?? "")({ first: item.options[picked] ?? "", ok: picked === item.answer }, true)}
              onDone={next}
            />
          </>
        )}

        {step === "reading" && (
          <>
            <section className="rounded-3xl bg-card p-5 shadow-soft">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">📖 Lectura</p>
              <p lang="en" className="whitespace-pre-line leading-relaxed">{u.reading.text}</p>
            </section>
            <OpenTask taskId={u.reading.id} prompt={<span lang="en">{u.reading.question}</span>} model={u.reading.model} saved={at(keys.reading)} onSave={saver(keys.reading, "reading", u.reading.question, u.reading.model)} onNext={next} />
          </>
        )}

        {step === "listening" && (
          <>
            <section className="flex items-center gap-4 rounded-3xl bg-card p-5 shadow-soft">
              <ListenButton text={spokenScript(u.listening.script)} size="lg" accent="GB" label="Escuchar el diálogo" />
              <p className="min-w-0 flex-1 text-sm text-muted-foreground">Escúchalo las veces que necesites. El guion se muestra después de responder.</p>
            </section>
            <OpenTask
              taskId={u.listening.id}
              prompt={<span lang="en">{u.listening.question}</span>}
              model={u.listening.model}
              saved={at(keys.listening)}
              onSave={saver(keys.listening, "listening", u.listening.question, u.listening.model)}
              onNext={next}
              after={
                <details className="rounded-2xl bg-card p-4 shadow-soft">
                  <summary className="cursor-pointer font-bold text-primary">Ver el guion</summary>
                  <p lang="en" className="mt-2 whitespace-pre-line text-sm leading-relaxed">{u.listening.script.replace(/([.?!])\s+(?=[A-Z][A-Za-z]*(?: [a-z]+){0,2}:\s)/g, "$1\n")}</p>
                </details>
              }
            />
          </>
        )}

        {step === "sentence" && <OpenTask review={{ kind: "writing", task: u.sentence.prompt }} taskId={u.sentence.id} prompt={u.sentence.prompt} model={u.sentence.model} saved={at(keys.sentence)} onSave={saver(keys.sentence, "sentence", u.sentence.prompt, u.sentence.model)} onNext={next} />}

        {step === "email" && <OpenTask review={{ kind: "writing", task: `Write an email. ${u.email.prompt}` }} taskId={u.email.id} prompt={<>✉️ Escribe un correo en inglés. {u.email.prompt}</>} model={u.email.model} rubric={u.email.rubric} words={u.email.words} rows={8} saved={at(keys.email)} onSave={saver(keys.email, "email", u.email.prompt, u.email.model)} onNext={next} />}

        {step === "roleplay" && (
          <>
            <p className="rounded-3xl bg-cobalt-soft p-4 text-sm font-semibold text-navy">🗣️ {u.roleplay.prompt} Las preguntas llegan de una en una.</p>
            {u.roleplay.turns.slice(0, 2).map((t, i) => {
              const key = keys.turns[i as 0 | 1];
              if (i === 1 && !at(keys.turns[0])) return null;
              return (
                <OpenTask
                  key={key}
                  taskId={key}
                  dictate
                  review={{ kind: "speaking", task: `${u.roleplay.prompt} Question: ${t.teacher}` }}
                  listen={t.teacher}
                  prompt={<span lang="en">{t.teacher}</span>}
                  model={t.model}
                  {...(i === 1 ? { rubric: u.roleplay.rubric, onNext: next } : {})}
                  saved={at(key)}
                  onSave={saver(key, "roleplay", t.teacher, t.model)}
                />
              );
            })}
            {at(keys.turns[0]) && !at(keys.turns[1]) && <p className="text-center text-xs text-muted-foreground">Responde a la segunda pregunta para terminar la conversación.</p>}
          </>
        )}

        {step === "practice" && <WorkPractice items={u.extraPractice ?? []} attempts={state.attempts} onSave={(item, answer, firstTime) => saver(item.id, item.type === "open_situation" ? "sentence" : "vocabulary", item.prompt_es, item.model_answer_en)(answer, firstTime)} onNext={next} />}

        {step === "official" && (
          <>
            <section className="space-y-3 rounded-3xl bg-card p-5 shadow-soft">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">📚 Lectura oficial (opcional)</p>
              <h2 lang="en" className="text-lg font-extrabold text-navy">{u.official.title}</h2>
              <p className="text-sm">{u.official.task}</p>
              <a href={u.official.url} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-secondary px-5 text-sm font-bold text-secondary-foreground">Abrir la fuente <ExternalLink className="h-4 w-4" /></a>
              <p className="text-xs text-muted-foreground">{u.official.note} Es práctica de lectura, no un dictamen de cumplimiento.</p>
            </section>
            {progress.done ? (
              <div className="rounded-3xl bg-mint-soft p-5 text-center">
                <p className="font-extrabold text-navy">🏆 Unidad completada</p>
                <p className="mt-1 text-sm text-muted-foreground">Nota: {progress.score}%. Puedes repetir cualquier paso cuando quieras: repetir no penaliza.</p>
                <Link to="/block/$block" params={{ block: "work" }} className={cn(backLink, "mt-3")}>Volver a las unidades</Link>
              </div>
            ) : progress.allTried ? (
              <div className="rounded-3xl bg-sun-soft p-5">
                <p className="font-extrabold text-navy">💪 Te has quedado en un {progress.score}%</p>
                <p className="mt-1 text-sm text-navy">Para superar la unidad necesitas un {PASS_MARK}%. Mejora solo estas respuestas con un segundo intento y recupera la nota:</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {toImprove.map((s) => <Button variant="secondary" key={s} onClick={() => go(steps.indexOf(s))} className="h-11 rounded-full px-5 text-sm font-bold">{WORK_STEP_LABEL[s]}</Button>)}
                </div>
              </div>
            ) : (
              <div className="rounded-3xl bg-sun-soft p-5">
                <p className="font-extrabold text-navy">Te falta para completar la unidad:</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {missing.map((s) => <Button variant="secondary" key={s} onClick={() => go(steps.indexOf(s))} className="h-11 rounded-full px-5 text-sm font-bold">{WORK_STEP_LABEL[s]}</Button>)}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Page>
  );
}
