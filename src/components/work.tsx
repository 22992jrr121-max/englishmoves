import { Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, Compass, Lock, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Page, Loading, Reveal } from "@/components/Page";
import { TutorReview } from "@/components/TutorReview";
import { unitOpenInLevel } from "@/lib/guided";
import { DictateButton, ListenButton } from "@/components/audio";
import { useItems, useProfile, useUnits } from "@/lib/data";
import { BLOCKS, CONSOLIDATED, LEVELS, checkLocal, levelFor, type Level } from "@/lib/learning";
import { WORK_AREAS, areaById, unitsOf, type WorkArea } from "@/lib/work";
import { WORK_SKILL_LABEL, isWorkUnitId, recurringErrors, shouldReassess, workLevelStatus, workUnitOpen, type WorkAttempt, type WorkState } from "@/lib/work-rules";
import { cn } from "@/lib/utils";

const primaryBtn = "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 font-bold text-primary-foreground disabled:opacity-40";
const softBtn = "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-secondary px-5 text-sm font-bold text-secondary-foreground disabled:opacity-40";

/** Saves the chosen area and/or level of the Trabajo space on the student's profile. */
export function useSaveWork() {
  const qc = useQueryClient();
  return async (patch: { work_area?: string; level_work?: Level }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return false;
    const { error } = await supabase.from("profiles").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", data.user.id);
    if (error) {
      toast.error("No se pudo guardar. Inténtalo de nuevo.");
      return false;
    }
    await qc.invalidateQueries({ queryKey: ["profile"] });
    return true;
  };
}

export function LevelButtons({ value, onPick }: { value: Level; onPick: (l: Level) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Nivel">
      {LEVELS.map((l) => (
        <button key={l} type="button" onClick={() => onPick(l)} aria-pressed={l === value} className={cn("h-11 w-14 rounded-full border-2 font-bold", l === value ? "border-primary bg-cobalt-soft text-primary" : "bg-card")}>{l}</button>
      ))}
    </div>
  );
}

/** First visit to Trabajo: choose the professional area, then the starting level (directly or with the orientation test). */
function WorkSetup({ current }: { current: Level }) {
  const saveWork = useSaveWork();
  const navigate = useNavigate();
  const [area, setArea] = useState<WorkArea | null>(null);
  const [level, setLevel] = useState<Level>(current);
  const [busy, setBusy] = useState(false);

  async function start(toPlacement: boolean) {
    if (!area) return;
    setBusy(true);
    const ok = await saveWork({ work_area: area.id, level_work: level });
    setBusy(false);
    if (ok && toPlacement) navigate({ to: "/work-placement" });
  }

  if (!area)
    return (
      <Page title={BLOCKS.work.name} subtitle="Elige tu área profesional. Cada área tiene su propio temario, de A1 a C2.">
        <div className="grid gap-3 sm:grid-cols-2">
          {WORK_AREAS.map((a) => (
            <button key={a.id} onClick={() => setArea(a)} className="flex items-start gap-4 rounded-3xl bg-card p-5 text-left shadow-soft transition hover:-translate-y-0.5 active:scale-[0.98]">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-muted text-2xl" aria-hidden>{a.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-extrabold text-navy">{a.title}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{a.audience}</span>
              </span>
            </button>
          ))}
          <div className="rounded-3xl border-2 border-dashed p-5 text-sm text-muted-foreground">Pronto habrá más áreas profesionales.</div>
        </div>
      </Page>
    );

  return (
    <Page title={area.title} subtitle={area.scope}>
      <div className="mx-auto max-w-xl space-y-4 rounded-3xl bg-card p-5 shadow-soft sm:p-6">
        <h2 className="text-xl font-extrabold text-navy">¿Por qué nivel empiezas?</h2>
        <p className="text-sm text-muted-foreground">Elige tu nivel directamente. Podrás cambiarlo cuando quieras.</p>
        <LevelButtons value={level} onPick={setLevel} />
        <button onClick={() => start(false)} disabled={busy} className={cn(primaryBtn, "w-full")}>Empezar en {level} <ArrowRight className="h-4 w-4" /></button>
        <button onClick={() => start(true)} disabled={busy} className={cn(softBtn, "w-full")}><Compass className="h-4 w-4" /> No lo tengo claro: hacer el diagnóstico</button>
        <button onClick={() => setArea(null)} className="text-sm font-bold text-primary">Cambiar de área</button>
      </div>
    </Page>
  );
}

/** Trabajo home: the six units of each level of the chosen area, the level prompts and the end-of-level summary. */
export function WorkCatalog() {
  const profile = useProfile();
  const units = useUnits();
  const items = useItems();
  const saveWork = useSaveWork();
  const [shown, setShown] = useState<Level | null>(null);
  const [fits, setFits] = useState(false);
  const area = areaById(profile.data?.work_area);
  const level = levelFor(profile.data, "work");
  const mine = (units.data ?? []).filter((u) => u.block === "work");
  const doneIds = mine.filter((u) => u.status === "done").map((u) => u.topic);
  const status = workLevelStatus(area ? unitsOf(area.id, level).map((u) => u.id) : [], doneIds, level);
  const levelRowIds = mine.filter((u) => u.level === level && isWorkUnitId(u.topic)).map((u) => u.id);
  const states = useQuery({
    queryKey: ["work-states", area?.id, level],
    enabled: status.complete,
    queryFn: async () => {
      const { data, error } = await supabase.from("units").select("content").in("id", levelRowIds);
      if (error) throw error;
      return data.map((r) => r.content as unknown as WorkState).filter((s) => s?.attempts);
    },
  });

  if (profile.isLoading || units.isLoading) return <Loading />;
  if (!area) return <WorkSetup current={level} />;

  const view = shown ?? level;
  const byId = new Map(mine.map((u) => [u.topic, u]));
  const old = mine.filter((u) => !isWorkUnitId(u.topic));
  const list = unitsOf(area.id, view);
  const locked = !workUnitOpen(view, level);
  const prev = LEVELS[LEVELS.indexOf(level) - 1] ?? null;
  const levelWords = (items.data ?? []).filter((i) => i.unit_id && levelRowIds.includes(i.unit_id));
  const mastered = levelWords.filter((i) => i.mastery >= CONSOLIDATED).length;
  const errors = recurringErrors(states.data ?? []);

  async function changeLevel(l: Level) {
    if (await saveWork({ level_work: l })) {
      setShown(null);
      toast.success(`Ahora estudias en ${l} en ${BLOCKS.work.short}`);
    }
  }

  return (
    <Page title={BLOCKS.work.name} subtitle={`${area.emoji} ${area.title} · casos ficticios de tu día a día`} action={<span className="rounded-full bg-navy px-3 py-1.5 text-sm font-extrabold text-navy-foreground">Nivel {level}</span>}>
      {status.complete && (
        <section className="mb-4 rounded-3xl bg-mint-soft p-5">
          <h2 className="text-lg font-extrabold text-navy">🏆 Nivel {level} completado</h2>
          <p className="mt-1 text-sm text-navy">Términos dominados en el repaso: <span className="font-extrabold">{mastered} de {levelWords.length}</span>.</p>
          <p className="mt-1 text-sm text-navy">
            {errors.length ? <>Para repasar: {errors.map((e) => `${WORK_SKILL_LABEL[e.skill]} (${e.missed} de ${e.total} respuestas por mejorar)`).join(" · ")}.</> : "Sin fallos repetidos en este nivel."}
          </p>
          {status.next ? <button onClick={() => changeLevel(status.next!)} className={cn(primaryBtn, "mt-3")}>Pasar a {status.next} <ArrowRight className="h-4 w-4" /></button> : <p className="mt-2 text-sm font-bold text-navy">Has completado el último nivel 🎉</p>}
        </section>
      )}

      {shouldReassess(status.done) && !fits && (
        <section className="mb-4 rounded-3xl bg-sun-soft p-5">
          <h2 className="font-extrabold text-navy">Llevas {status.done} unidades de {level}. ¿Te encaja este nivel?</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => setFits(true)} className={softBtn}>Me va bien</button>
            {prev && <button onClick={() => changeLevel(prev)} className={softBtn}>Es difícil: bajar a {prev}</button>}
            {status.next && <button onClick={() => changeLevel(status.next!)} className={softBtn}>Es fácil: subir a {status.next}</button>}
          </div>
        </section>
      )}

      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {LEVELS.map((l) => (
          <button key={l} onClick={() => setShown(l)} aria-pressed={l === view} className={cn("inline-flex h-11 shrink-0 items-center gap-1 rounded-full border-2 px-5 font-bold", l === view ? "border-primary bg-primary text-primary-foreground" : "bg-card", l === level && l !== view && "border-primary")}>
            {!workUnitOpen(l, level) && <Lock className="h-3.5 w-3.5" />}{l}{l === level && " ★"}
          </button>
        ))}
      </div>

      {locked && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-sun-soft p-3 text-sm font-semibold text-navy">
          <span className="min-w-0 flex-1">🔒 Se abre al completar las 6 unidades de {level}. Si tu nivel es más alto, puedes cambiarlo ya.</span>
          <button onClick={() => changeLevel(view)} className={softBtn}>Estudiar en {view}</button>
        </div>
      )}

      {!locked && view === level && <p className="mb-3 text-sm text-muted-foreground">Las unidades se abren una tras otra: supera una (70 % o más) para abrir la siguiente.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((t) => {
          const u = byId.get(t.id);
          const closed = !unitOpenInLevel({ id: t.id, unitLevel: t.level, studentLevel: level, levelIds: list.map((x) => x.id), doneIds });
          const inner = (
            <>
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-muted text-xl font-extrabold text-navy">{closed ? <Lock className="h-5 w-5 text-muted-foreground" /> : t.order}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-muted-foreground">Unidad {t.order} · {t.minutes} min</span>
                <span className="block font-extrabold text-navy">{t.title}</span>
                <span className="line-clamp-2 block text-sm text-muted-foreground">{t.scenario}</span>
                {u && (
                  <span className={cn("mt-1 inline-flex items-center gap-1 text-xs font-bold", u.status === "done" ? "text-success" : "text-primary")}>
                    {u.status === "done" ? <><CheckCircle2 className="h-3.5 w-3.5" /> Completada{u.score !== null ? ` · ${u.score}%` : ""}</> : `En curso · ${u.progress}%`}
                  </span>
                )}
              </span>
            </>
          );
          return closed ? (
            <div key={t.id} className="flex items-center gap-4 rounded-3xl bg-card/60 p-4 opacity-70">{inner}</div>
          ) : (
            <Link key={t.id} to="/work/$id" params={{ id: t.id }} className="flex items-center gap-4 rounded-3xl bg-card p-4 shadow-soft transition hover:-translate-y-0.5 active:scale-[0.98]">{inner}</Link>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <Link to="/work-placement" className="inline-flex items-center gap-1 font-bold text-primary"><Compass className="h-4 w-4" /> Diagnóstico orientativo de nivel</Link>
        <Link to="/profile" className="font-bold text-primary">Cambiar de área o de nivel</Link>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{area.privacy} {area.scope}</p>

      {old.length > 0 && (
        <details className="mt-6 rounded-3xl bg-card p-4 shadow-soft">
          <summary className="cursor-pointer font-bold text-navy">Lecciones anteriores ({old.length})</summary>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {old.map((u) => (
              <li key={u.id}><Link to="/unit/$id" params={{ id: u.id }} className="block rounded-2xl bg-background p-3 text-sm font-semibold">{u.title}</Link></li>
            ))}
          </ul>
        </details>
      )}
    </Page>
  );
}

/**
 * An open answer corrected without AI: exact match against the model (ignoring case, punctuation and contractions);
 * otherwise the student compares with the model and marks it, and may write a second attempt.
 */
export function OpenTask({ taskId, prompt, listen, model, rubric, words, rows = 3, dictate, review, saved, after, onSave, onNext, nextLabel = "Continuar" }: {
  taskId: string;
  prompt: ReactNode;
  /** English text of the prompt, to offer it read aloud next to the label. */
  listen?: string;
  model: string;
  rubric?: string[];
  words?: string;
  rows?: number;
  dictate?: boolean;
  /** Offers the optional "Revisar con el Tutor" (AI only when pressed) for this writing or speaking answer. */
  review?: { kind: "writing" | "speaking"; task: string };
  saved: WorkAttempt | undefined;
  after?: ReactNode;
  onSave: (a: WorkAttempt, firstTime: boolean) => Promise<void>;
  onNext?: () => void;
  nextLabel?: string;
}) {
  const [text, setText] = useState(saved?.first ?? "");
  const [revealed, setRevealed] = useState(!!saved);
  const [ok, setOk] = useState<boolean | null>(saved ? saved.ok : null);
  const [matched, setMatched] = useState(false);
  const [retry, setRetry] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [second, setSecond] = useState(saved?.second ?? "");
  const logged = useRef(!!saved);
  const count = text.trim() ? text.trim().split(/\s+/).length : 0;

  async function store(a: WorkAttempt) {
    const first = !logged.current;
    logged.current = true;
    await onSave(a, first);
  }
  async function check() {
    setRevealed(true);
    if (checkLocal(text, model)) {
      setMatched(true);
      setOk(true);
      await store({ first: text.trim(), ok: true });
    }
  }
  async function assess(v: boolean) {
    setOk(v);
    await store({ first: text.trim(), ...(second ? { second } : {}), ok: v });
  }
  async function saveRetry() {
    const s = retry.trim();
    const match = checkLocal(s, model);
    setSecond(s);
    setRetrying(false);
    setRetry("");
    if (match || ok) {
      setOk(true);
      await store({ first: text.trim(), second: s, ok: true });
    } else {
      // The second attempt is compared with the model again: a better answer recovers the mark.
      setOk(null);
      await store({ first: text.trim(), second: s, ok: false });
    }
  }

  return (
    <section className="space-y-4">
      <div className="rounded-3xl bg-card p-5 shadow-soft">
        <div className="flex items-center gap-3">
          {listen && <ListenButton text={listen} size="sm" accent="GB" />}
          <label htmlFor={taskId} className="min-w-0 flex-1 font-bold text-navy">{prompt}</label>
        </div>
        <textarea id={taskId} lang="en" value={text} onChange={(e) => setText(e.target.value)} disabled={revealed} rows={rows} placeholder="Escribe en inglés…" className="mt-3 w-full rounded-2xl border-2 bg-background p-4 text-base outline-hidden focus:border-primary disabled:opacity-70" />
        {words && <p className="mt-1 text-xs text-muted-foreground">Extensión orientativa: {words} palabras · llevas {count}</p>}
        {!revealed && (
          <div className="mt-2 flex flex-wrap gap-2">
            {dictate && <DictateButton onText={(t) => setText((x) => (x ? `${x} ${t}` : t))} />}
            <button type="button" disabled={!text.trim()} onClick={check} className="h-11 rounded-full bg-navy px-5 text-sm font-bold text-navy-foreground disabled:opacity-40">Comprobar con el modelo</button>
          </div>
        )}
      </div>

      {revealed && (
        <>
          <div className="rounded-3xl bg-mint-soft p-5">
            <div className="flex items-center justify-between gap-3"><h3 className="font-extrabold text-navy">Respuesta modelo</h3><ListenButton text={model} size="sm" accent="GB" /></div>
            <p lang="en" className="mt-2 whitespace-pre-line leading-relaxed">{model}</p>
            <p className="mt-2 text-xs text-muted-foreground">Es un ejemplo: otras formulaciones con el mismo sentido también valen.</p>
          </div>

          {rubric && (
            <div className="rounded-3xl bg-card p-5 shadow-soft">
              <h3 className="mb-2 font-extrabold text-navy">Revisa tu respuesta</h3>
              <ul className="space-y-2 text-sm">
                {["Claridad", "Inglés", "Terminología", "Criterio de auditoría"].map((name, i) => (
                  <li key={name} className="rounded-2xl bg-muted px-3 py-2"><span className="font-bold">{name}: </span>{rubric[i]}</li>
                ))}
              </ul>
            </div>
          )}

          {review && <TutorReview block="work" kind={review.kind} task={review.task} answer={second || text} model={model} />}

          {ok === null ? (
            <Reveal className="rounded-3xl bg-card p-5 shadow-soft">
              {second && <p lang="en" className="mb-3 whitespace-pre-line rounded-2xl bg-muted p-3 text-sm"><span className="font-bold">Tu segundo intento: </span>{second}</p>}
              <p className="font-bold text-navy">Compara con el modelo: ¿tu respuesta dice lo mismo?</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => assess(true)} className={softBtn}>✅ Sí, es equivalente</button>
                <button type="button" onClick={() => assess(false)} className={softBtn}>✏️ Tengo que mejorarla</button>
              </div>
            </Reveal>
          ) : (
            <>
              <p className={cn("rounded-2xl p-3 text-sm font-bold", ok ? "bg-mint-soft text-navy" : "bg-sun-soft text-navy")} aria-live="polite">
                {matched ? "¡Coincide con el modelo!" : ok ? "Marcada como equivalente al modelo." : "Marcada para mejorar. Inténtalo de nuevo en una o dos frases: repetir no penaliza."}
              </p>
              {second && <p lang="en" className="whitespace-pre-line rounded-2xl bg-muted p-3 text-sm"><span className="font-bold">Tu segundo intento: </span>{second}</p>}
              {after}
              {retrying ? (
                <div className="rounded-3xl bg-card p-5 shadow-soft">
                  <label htmlFor={`${taskId}-retry`} className="block text-sm font-bold text-navy">Segundo intento</label>
                  <textarea id={`${taskId}-retry`} lang="en" value={retry} onChange={(e) => setRetry(e.target.value)} rows={rows} className="mt-2 w-full rounded-2xl border-2 bg-background p-4 text-base outline-hidden focus:border-primary" />
                  <div className="mt-2 flex flex-wrap gap-2">
                    {dictate && <DictateButton onText={(t) => setRetry((x) => (x ? `${x} ${t}` : t))} />}
                    <button type="button" disabled={!retry.trim()} onClick={saveRetry} className="h-11 rounded-full bg-navy px-5 text-sm font-bold text-navy-foreground disabled:opacity-40">Guardar segundo intento</button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setRetrying(true)} className={softBtn}><RotateCcw className="h-4 w-4" /> Intentarlo de nuevo</button>
              )}
              {onNext && <Reveal><button type="button" onClick={onNext} className="h-14 w-full rounded-full bg-primary text-lg font-bold text-primary-foreground">{nextLabel}</button></Reveal>}
            </>
          )}
        </>
      )}
    </section>
  );
}
