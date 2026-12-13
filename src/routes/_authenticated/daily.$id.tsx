import { ExtraPractice } from "@/components/ExtraPractice";
import { practiceSentences } from "@/lib/practice";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Compass, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Page, Loading, Empty } from "@/components/Page";
import { TutorReview } from "@/components/TutorReview";
import { DictateButton, ListenButton } from "@/components/audio";
import { AudioPlayer, QuestionSet, contextEmoji } from "@/components/daily";
import { DailyBonus, DailyPractice, ExpandedLanguage } from "@/components/DailyPractice";
import { bonusPractice, expandedState, languagePractice, originalPractice, type ObjectivePracticeItem } from "@/lib/daily-practice";
import { ensureDailyUnit, useProfile, useRecordAttempt, useUnits } from "@/lib/data";
import { DAILY_INDEX, loadDailyUnit, type DailyUnit, type DailyVariant } from "@/lib/daily";
import { DAILY_STEPS, STEP_LABEL, dailyUnitOpen, isDailyPreference, suggestedContext, unitProgress, variantPassed, variantScore, type DailyContext, type DailyState, type DailyStep, type VariantState } from "@/lib/daily-rules";
import { LEVELS, type Level } from "@/lib/learning";
import { PASS_MARK, unitOpenInLevel } from "@/lib/guided";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/daily/$id")({
  head: () => ({ meta: [{ title: "Unidad de Inglés Cotidiano — English Moves" }, { name: "description", content: "Lectura, escucha, lengua en contexto, escritura y conversación en una situación real." }, { property: "og:title", content: "Unidad de Inglés Cotidiano — English Moves" }, { property: "og:description", content: "Lectura, escucha, lengua en contexto, escritura y conversación en una situación real." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: DailyUnitPage,
});

const EMPTY: VariantState = { step: 0, done: false, correct: 0, total: 0 };

function DailyUnitPage() {
  const { id } = Route.useParams();
  const profile = useProfile();
  const units = useUnits();
  const unit = useQuery({ queryKey: ["daily-unit", id], queryFn: () => loadDailyUnit(id), staleTime: Infinity });
  if (profile.isLoading || unit.isLoading || units.isLoading) return <Loading />;
  if (!unit.data) return <Page><Empty title="Unidad no encontrada" text="Vuelve a Inglés Cotidiano y elige otra unidad." /></Page>;
  const raw = profile.data?.level_daily;
  if (!(LEVELS as readonly string[]).includes(raw ?? ""))
    return (
      <Page>
        <Empty title="Primero, tu prueba de nivel" text="Con ella abrimos las unidades de Cotidiano que encajan contigo.">
          <Link to="/daily-placement" className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-bold text-primary-foreground"><Compass className="h-4 w-4" /> Hacer la prueba</Link>
        </Empty>
      </Page>
    );
  if (!dailyUnitOpen(unit.data.level, raw as Level))
    return (
      <Page>
        <Empty title="Unidad de otro nivel" text={`Esta unidad es de nivel ${unit.data.level}. Se abre cuando apruebes el examen de tu nivel actual.`}>
          <Link to="/block/$block" params={{ block: "daily" }} className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-bold text-primary-foreground"><Lock className="h-4 w-4" /> Ver mis unidades</Link>
        </Empty>
      </Page>
    );
  const levelIds = DAILY_INDEX.filter((x) => x.level === unit.data!.level).sort((x, y) => x.order - y.order).map((x) => x.id);
  const doneIds = (units.data ?? []).filter((x) => x.block === "daily" && x.status === "done").map((x) => x.topic);
  if (!unitOpenInLevel({ id, unitLevel: unit.data.level, studentLevel: raw as Level, levelIds, doneIds }))
    return (
      <Page>
        <Empty title="Unidad bloqueada" text="Las unidades se abren una tras otra: supera primero las anteriores de tu nivel.">
          <Link to="/block/$block" params={{ block: "daily" }} className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-bold text-primary-foreground"><Lock className="h-4 w-4" /> Ver mis unidades</Link>
        </Empty>
      </Page>
    );
  const pref = isDailyPreference(profile.data?.daily_context) ? profile.data.daily_context : "mixed";
  return <UnitView unit={unit.data} suggested={suggestedContext(pref, unit.data.order)} />;
}

function UnitView({ unit: u, suggested }: { unit: DailyUnit; suggested: DailyContext }) {
  const qc = useQueryClient();
  const record = useRecordAttempt();
  const row = useQuery({ queryKey: ["daily-row", u.id], queryFn: async () => { const r = await ensureDailyUnit(u); await qc.invalidateQueries({ queryKey: ["items"] }); return r; } });
  const [ctxSel, setCtxSel] = useState<DailyContext | null>(null);
  const [stepSel, setStepSel] = useState<number | null>(null);
  const [reinforce, setReinforce] = useState(false);

  if (row.isLoading) return <Loading />;
  if (!row.data) return <Page><Empty title="No se pudo abrir la unidad" text="Inténtalo de nuevo en unos segundos." /></Page>;
  const r = row.data;
  const state = ((r.content as unknown as DailyState | null)?.variants ? (r.content as unknown as DailyState) : { daily: u.id, variants: {} }) as DailyState;
  const inProgress = u.variants.find((v) => { const s = state.variants[v.context]; return s && !s.done && s.step > 0; })?.context;
  const ctx = ctxSel ?? inProgress ?? suggested;
  const variant = u.variants.find((v) => v.context === ctx) ?? u.variants[0]!;
  const vs = expandedState(variant, state.variants[variant.context] ?? EMPTY);
  const reached = vs.done ? DAILY_STEPS.length - 1 : Math.min(vs.step, DAILY_STEPS.length - 1);
  const stepIdx = Math.min(stepSel ?? reached, reached);
  const step = DAILY_STEPS[stepIdx]!;

  async function save(patch: Partial<VariantState>, goTo?: number) {
    const marks = { ...vs.marks, ...patch.marks };
    const missed = { ...vs.missed, ...patch.missed };
    const sums = Object.values(marks).reduce((a, m) => [a[0]! + (m?.[0] ?? 0), a[1]! + (m?.[1] ?? 0)], [0, 0]);
    const nextVs: VariantState = { ...vs, ...patch, marks, missed, correct: sums[0]!, total: sums[1]!, step: Math.max(vs.step, patch.step ?? 0) };
    const content: DailyState = { daily: u.id, variants: { ...state.variants, [variant.context]: nextVs } };
    const p = unitProgress(content);
    await supabase
      .from("units")
      .update({ content, progress: r.status === "done" ? 100 : p.progress, status: p.done || r.status === "done" ? "done" : "in_progress", score: p.done ? p.score : r.score, updated_at: new Date().toISOString() })
      .eq("id", r.id);
    await qc.invalidateQueries({ queryKey: ["daily-row", u.id] });
    qc.invalidateQueries({ queryKey: ["units"] });
    if (goTo !== undefined) {
      setStepSel(goTo);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  const finishQuestions = (s: DailyStep, i: number) => (correct: number, total: number, missed: number[]) => save({ step: i + 1, marks: { [s]: [correct, total] }, missed: { [s]: missed } }, i + 1);
  // Reinforcement round: only the questions failed at the first try (older progress without that detail repeats the whole step).
  const QUESTION_STEPS = ["reading", "listening", "language"] as const;
  const questions = { reading: originalPractice(variant.reading.items), listening: originalPractice(variant.listening.items), language: languagePractice(variant) };
  const pending = QUESTION_STEPS.flatMap((st) => {
    const items = questions[st];
    const mark = vs.marks?.[st];
    const idxs = vs.missed?.[st] ?? (mark && mark[0] < mark[1] ? items.map((_, i) => i) : []);
    return idxs.flatMap((i) => { const item = items[i]; return item ? [{ step: st, i, item }] : []; });
  });
  const score = variantScore(vs);
  const passed = variantPassed(vs);
  async function finishReinforce(_c: number, _t: number, still: number[]) {
    const patch: Pick<VariantState, "marks" | "missed"> = { marks: {}, missed: {} };
    for (const st of QUESTION_STEPS) {
      const left = pending.filter((p, n) => p.step === st && still.includes(n)).map((p) => p.i);
      const total = questions[st].length;
      if (patch.marks) patch.marks[st] = [total - left.length, total];
      if (patch.missed) patch.missed[st] = left;
    }
    setReinforce(false);
    await save(patch);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  const log = (type: string) => (item: { prompt: string; options: string[]; answer: number }, picked: number) =>
    record({ unit_id: r.id, block: "daily", exercise_type: type, prompt: item.prompt, answer: item.options[picked] ?? "", expected: item.options[item.answer] ?? "", correct: picked === item.answer, score: picked === item.answer ? 100 : 0 });
  const logPractice = (type: string) => (item: ObjectivePracticeItem, answer: string, correct: boolean) =>
    record({ unit_id: r.id, block: "daily", exercise_type: `${type}_${item.type}`, prompt: item.prompt_es, answer, expected: item.model_answer_en, correct, score: correct ? 100 : 0 });

  return (
    <Page>
      <Link to="/block/$block" params={{ block: "daily" }} className="mb-3 inline-flex items-center gap-1 text-sm font-bold text-primary"><ArrowLeft className="h-4 w-4" /> Inglés Cotidiano</Link>
      <div className="mb-4">
        <span className="rounded-full bg-cobalt-soft px-3 py-1 text-xs font-bold text-primary">{u.level} · Unidad {u.order}</span>
        <h1 className="mt-2 text-2xl font-extrabold text-navy sm:text-3xl">{u.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">🎯 {u.objective}</p>
      </div>

      <div className="mb-3 grid grid-cols-3 gap-2" role="group" aria-label="Elige la situación">
        {u.variants.map((v) => {
          const s = state.variants[v.context];
          return (
            <button key={v.context} onClick={() => { setCtxSel(v.context); setStepSel(null); }} aria-pressed={v.context === variant.context} className={cn("flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-2 py-2 text-xs font-bold sm:text-sm", v.context === variant.context ? "border-primary bg-cobalt-soft text-primary" : "bg-card")}>
              <span><span aria-hidden>{contextEmoji(v.context)}</span> {v.label}</span>
              {s?.done ? <span className="inline-flex items-center gap-1 text-[11px] text-success"><CheckCircle2 className="h-3 w-3" /> Hecha</span> : s && s.step > 0 ? <span className="text-[11px] text-muted-foreground">Paso {Math.min(s.step + 1, 6)} de 6</span> : null}
            </button>
          );
        })}
      </div>

      <div className="sticky top-12 z-20 -mx-4 mb-5 bg-background/90 px-4 py-2 backdrop-blur">
        <ol className="flex gap-1 overflow-x-auto rounded-full bg-muted p-1" aria-label="Pasos de la unidad">
          {DAILY_STEPS.map((s, i) => (
            <li key={s} className="shrink-0">
              <button disabled={i > reached} onClick={() => setStepSel(i)} aria-current={i === stepIdx ? "step" : undefined} className={cn("flex h-10 items-center gap-1 rounded-full px-3 text-xs font-bold transition disabled:opacity-40 sm:text-sm", i === stepIdx ? "bg-card text-navy shadow-soft" : "text-muted-foreground")}>
                {(i < vs.step || vs.done) && <CheckCircle2 className="h-3.5 w-3.5 text-success" />}{i + 1}. {STEP_LABEL[s]}
              </button>
            </li>
          ))}
        </ol>
      </div>

      <div className="mx-auto max-w-2xl space-y-4" key={`${variant.context}-${step}`}>
        <div className="rounded-3xl bg-cobalt-soft p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">{variant.scene}</p>
          <p className="mt-1 font-semibold text-navy">{variant.mission}</p>
        </div>

        {step === "reading" && (
          <>
            <section className="rounded-3xl bg-card p-5 shadow-soft">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">📖 {variant.reading.from}</p>
              <p lang="en" className="whitespace-pre-line leading-relaxed">{variant.reading.text}</p>
            </section>
            <QuestionSet items={variant.reading.items} onFirstTry={log("reading")} onDone={finishQuestions("reading", 0)} />
          </>
        )}

        {step === "listening" && (
          <>
            <AudioPlayer src={variant.listening.audio} label="Escucha el audio las veces que necesites" />
            <details className="rounded-2xl bg-card p-4 shadow-soft">
              <summary className="cursor-pointer font-bold text-primary">Ver la transcripción (solo como apoyo)</summary>
              <p lang="en" className="mt-2 whitespace-pre-line text-sm leading-relaxed">{variant.listening.transcript}</p>
            </details>
            <QuestionSet items={variant.listening.items} onFirstTry={log("listening")} onDone={finishQuestions("listening", 1)} />
          </>
        )}

        {step === "language" && (
          <>
            <p className="rounded-3xl bg-card p-5 leading-relaxed shadow-soft">💡 {variant.language.tip}</p>
            {variant.extraPractice ? <ExpandedLanguage variant={variant} onAnswer={logPractice("language")} onDone={finishQuestions("language", 2)} /> : <QuestionSet items={variant.language.items} onFirstTry={log("language")} onDone={finishQuestions("language", 2)} />}
          </>
        )}

        {step === "writing" && <WritingStep v={variant} draft={vs.draft ?? ""} onDone={(draft) => save({ step: 4, draft }, 4)} />}
        {step === "speaking" && <SpeakingStep v={variant} turns={vs.turns} onDone={(turns) => save({ step: 5, turns }, 5)} />}

        {step === "review" && (
          <section className="space-y-4">
            <div className="rounded-3xl bg-card p-5 shadow-soft">
              <h2 className="text-lg font-extrabold text-navy">Tus aciertos</h2>
              <p className="mt-1 text-sm text-muted-foreground">Preguntas de lectura, escucha y lengua acertadas a la primera o recuperadas en el refuerzo.</p>
              <p className="mt-3 text-3xl font-extrabold text-primary">{vs.correct} de {vs.total} <span className="text-base text-muted-foreground">· {score}%</span></p>
            </div>
            <div className="rounded-3xl bg-card p-5 shadow-soft">
              <h2 className="text-lg font-extrabold text-navy">Tu autoevaluación</h2>
              <p className="mt-1 text-sm text-muted-foreground">La escritura y la conversación las valoras tú con el modelo. No cuentan para la nota.</p>
              {vs.draft && <p lang="en" className="mt-3 whitespace-pre-line rounded-2xl bg-muted p-3 text-sm"><span className="font-bold">Tu texto: </span>{vs.draft}</p>}
              {vs.turns && <p lang="en" className="mt-2 whitespace-pre-line rounded-2xl bg-muted p-3 text-sm"><span className="font-bold">Tu conversación: </span>{vs.turns.join(" / ")}</p>}
            </div>
            {!vs.done && !passed && !reinforce && (
              <div className="space-y-3 rounded-3xl bg-sun-soft p-5 text-center">
                <p className="text-lg font-extrabold text-navy">💪 Te has quedado en un {score}%</p>
                <p className="text-sm text-navy">Para superar la situación necesitas un {PASS_MARK}%. Haz una ronda rápida con {pending.length === 1 ? "la pregunta que has fallado" : `las ${pending.length} preguntas que has fallado`} y recupera la nota.</p>
                <button onClick={() => setReinforce(true)} className="h-12 rounded-full bg-primary px-6 font-bold text-primary-foreground">Ronda de refuerzo ({pending.length})</button>
              </div>
            )}
            {!vs.done && !passed && reinforce && (
              <div className="space-y-3">
                <p className="rounded-2xl bg-sun-soft px-4 py-3 text-sm font-semibold text-navy">💪 Ronda de refuerzo: solo lo que has fallado. Cada acierto a la primera recupera nota.</p>
                {pending.some((p) => p.step === "reading") && (
                  <details className="rounded-2xl bg-card p-4 shadow-soft"><summary className="cursor-pointer font-bold text-primary">Ver el texto de lectura</summary><p lang="en" className="mt-2 whitespace-pre-line text-sm leading-relaxed">{variant.reading.text}</p></details>
                )}
                {pending.some((p) => p.step === "listening") && <AudioPlayer src={variant.listening.audio} label="Audio de la escucha" />}
                <DailyPractice key={`reinforce-${pending.map((p) => `${p.step}-${p.i}`).join("-")}`} items={pending.map((p) => p.item)} onAnswer={logPractice("reinforce")} onDone={finishReinforce} doneLabel="Terminar el refuerzo" />
              </div>
            )}
            {(vs.done || passed) && <ExtraPractice block="daily" unitId={r.id} cards={[]} sentences={practiceSentences([variant.reading.text, variant.listening.transcript, variant.writing.model, variant.speaking.opening, variant.speaking.followup, variant.speaking.model])} sentenceCount={8} />}
            <DailyBonus items={bonusPractice(variant)} onAnswer={logPractice("bonus")} />
            {vs.done ? (
              <div className="rounded-3xl bg-mint-soft p-5 text-center">
                <p className="font-extrabold text-navy">🏆 Situación completada</p>
                <p className="mt-1 text-sm text-muted-foreground">Puedes practicar las otras dos situaciones o pasar a la siguiente unidad.</p>
                <Link to="/block/$block" params={{ block: "daily" }} className="mt-3 inline-flex h-12 items-center rounded-full bg-primary px-6 font-bold text-primary-foreground">Volver a las unidades</Link>
              </div>
            ) : passed ? (
              <button onClick={() => save({ step: 6, done: true })} className="h-14 w-full rounded-full bg-primary text-lg font-bold text-primary-foreground">Terminar esta situación</button>
            ) : null}
          </section>
        )}
      </div>
    </Page>
  );
}

function Checklist({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((c) => (
        <li key={c}>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl bg-muted px-3 py-2 text-sm font-medium">
            <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--color-primary)]" /> {c}
          </label>
        </li>
      ))}
    </ul>
  );
}

function WritingStep({ v, draft, onDone }: { v: DailyVariant; draft: string; onDone: (draft: string) => void }) {
  const [text, setText] = useState(draft);
  const [shown, setShown] = useState(false);
  return (
    <section className="space-y-4">
      <div className="rounded-3xl bg-card p-5 shadow-soft">
        <label htmlFor="daily-writing" className="block font-bold text-navy">✍️ {v.writing.prompt}</label>
        <textarea id="daily-writing" lang="en" value={text} onChange={(e) => setText(e.target.value)} rows={5} placeholder="Escribe en inglés…" className="mt-3 w-full rounded-2xl border-2 bg-background p-4 text-base outline-hidden focus:border-primary" />
        {!shown && <button disabled={!text.trim()} onClick={() => setShown(true)} className="mt-2 h-12 w-full rounded-full bg-navy font-bold text-navy-foreground disabled:opacity-40">Ver el modelo y revisar mi texto</button>}
      </div>
      {shown && (
        <>
          <div className="rounded-3xl bg-mint-soft p-5">
            <div className="flex items-center justify-between gap-3"><h2 className="font-extrabold text-navy">Modelo</h2><ListenButton text={v.writing.model} size="sm" /></div>
            <p lang="en" className="mt-2 whitespace-pre-line leading-relaxed">{v.writing.model}</p>
          </div>
          <div className="rounded-3xl bg-card p-5 shadow-soft">
            <h2 className="mb-3 font-extrabold text-navy">Comprueba tu texto</h2>
            <Checklist items={v.writing.checks} />
          </div>
          <TutorReview block="daily" kind="writing" task={v.writing.prompt} answer={text} model={v.writing.model} />
          <button onClick={() => onDone(text.trim())} className="h-14 w-full rounded-full bg-primary text-lg font-bold text-primary-foreground">Continuar</button>
        </>
      )}
    </section>
  );
}

function SpeakingStep({ v, turns, onDone }: { v: DailyVariant; turns: [string, string] | undefined; onDone: (turns: [string, string]) => void }) {
  const [t1, setT1] = useState(turns?.[0] ?? "");
  const [t2, setT2] = useState(turns?.[1] ?? "");
  const [phase, setPhase] = useState<1 | 2 | 3>(1);
  const s = v.speaking;
  const bubble = "max-w-[90%] rounded-2xl px-4 py-3";
  return (
    <section className="space-y-4">
      <div className="space-y-3 rounded-3xl bg-card p-5 shadow-soft">
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">🗣️ Hablas con: {s.role}</p>
        <div className="flex items-center gap-2"><p lang="en" className={cn(bubble, "bg-cobalt-soft font-medium")}>{s.opening}</p><ListenButton text={s.opening} size="sm" /></div>
        <label htmlFor="daily-turn1" className="block text-sm font-bold text-navy">{s.first}</label>
        <textarea id="daily-turn1" lang="en" value={t1} onChange={(e) => setT1(e.target.value)} disabled={phase > 1} rows={2} placeholder="Dilo en voz alta y escríbelo o díctalo…" className="w-full rounded-2xl border-2 bg-background p-3 outline-hidden focus:border-primary disabled:opacity-70" />
        {phase === 1 && (
          <div className="flex flex-wrap gap-2">
            <DictateButton onText={(t) => setT1((x) => (x ? `${x} ${t}` : t))} />
            <button disabled={!t1.trim()} onClick={() => setPhase(2)} className="h-11 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-40">Responder</button>
          </div>
        )}
        {phase >= 2 && (
          <>
            <div className="flex items-center gap-2"><p lang="en" className={cn(bubble, "bg-cobalt-soft font-medium")}>{s.followup}</p><ListenButton text={s.followup} size="sm" /></div>
            <label htmlFor="daily-turn2" className="block text-sm font-bold text-navy">{s.second}</label>
            <textarea id="daily-turn2" lang="en" value={t2} onChange={(e) => setT2(e.target.value)} disabled={phase > 2} rows={2} placeholder="Dilo en voz alta y escríbelo o díctalo…" className="w-full rounded-2xl border-2 bg-background p-3 outline-hidden focus:border-primary disabled:opacity-70" />
            {phase === 2 && (
              <div className="flex flex-wrap gap-2">
                <DictateButton onText={(t) => setT2((x) => (x ? `${x} ${t}` : t))} />
                <button disabled={!t2.trim()} onClick={() => setPhase(3)} className="h-11 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-40">Responder y ver el modelo</button>
              </div>
            )}
          </>
        )}
      </div>
      {phase === 3 && (
        <>
          <div className="rounded-3xl bg-mint-soft p-5">
            <div className="flex items-center justify-between gap-3"><h2 className="font-extrabold text-navy">Modelo</h2><ListenButton text={s.model} size="sm" /></div>
            <p lang="en" className="mt-2 whitespace-pre-line leading-relaxed">{s.model}</p>
          </div>
          <div className="rounded-3xl bg-card p-5 shadow-soft">
            <h2 className="mb-3 font-extrabold text-navy">Comprueba tu conversación</h2>
            <Checklist items={s.checks} />
          </div>
          <TutorReview block="daily" kind="speaking" task={`${s.role}. A: ${s.opening} (${s.first}) A: ${s.followup} (${s.second})`} answer={`${t1.trim()}\n${t2.trim()}`} model={s.model} />
          <button onClick={() => onDone([t1.trim(), t2.trim()])} className="h-14 w-full rounded-full bg-primary text-lg font-bold text-primary-foreground">Continuar</button>
        </>
      )}
    </section>
  );
}
