import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Check, CheckCircle2, Compass, Lock, RotateCcw, Trophy, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Page, Loading, Empty } from "@/components/Page";
import { useDailyAttempts, useProfile, useUnits } from "@/lib/data";
import { DAILY_INDEX } from "@/lib/daily";
import { CONTEXT_LABEL, isDailyPreference, isDailyUnitId, suggestedContext, type DailyPreference } from "@/lib/daily-rules";
import { BLOCKS, LEVELS, type Level } from "@/lib/learning";
import { unitOpenInLevel } from "@/lib/guided";
import { cn } from "@/lib/utils";

const CONTEXT_EMOJI: Record<string, string> = { mixed: "🔀", work: "💼", travel: "🧳", daily: "🛒" };
export const contextEmoji = (c: string) => CONTEXT_EMOJI[c] ?? "💬";

/** Recorded audio of the package with the browser's own controls: pause, repeat and volume. */
export function AudioPlayer({ src, label = "Audio" }: { src: string; label?: string }) {
  return (
    <div className="rounded-2xl bg-cobalt-soft p-3">
      <p className="mb-2 text-sm font-bold text-navy">🎧 {label}</p>
      <audio controls preload="metadata" src={src} className="w-full" aria-label={label} />
    </div>
  );
}

export type ChoiceItem = { prompt: string; options: string[] };

/** One multiple-choice question. With `review` it shows the key and the reason; otherwise it only marks the selection. */
export function Choice({ n, item, value, onPick, review }: { n: number; item: ChoiceItem; value: number | undefined; onPick?: (i: number) => void; review?: { answer: number; why: string } | undefined }) {
  return (
    <fieldset className="rounded-3xl bg-card p-4 shadow-soft">
      <legend className="sr-only">Pregunta {n}</legend>
      <p className="mb-3 font-bold text-navy">{n}. {item.prompt}</p>
      <div className="grid gap-2">
        {item.options.map((o, i) => {
          const picked = value === i;
          const right = review && i === review.answer;
          const wrong = review && picked && i !== review.answer;
          return (
            <button
              key={i}
              type="button"
              disabled={!onPick}
              aria-pressed={picked}
              onClick={() => onPick?.(i)}
              className={cn(
                "flex min-h-12 items-center gap-3 rounded-2xl border-2 px-4 py-2 text-left font-medium transition",
                !review && picked && "border-primary bg-cobalt-soft",
                right && "border-success bg-mint-soft",
                wrong && "border-destructive bg-destructive/10",
                onPick && "active:scale-[0.99]",
              )}
            >
              <span className="min-w-0 flex-1">{o}</span>
              {right && <Check className="h-5 w-5 shrink-0 text-success" />}
              {wrong && <X className="h-5 w-5 shrink-0 text-destructive" />}
            </button>
          );
        })}
      </div>
      {review && value !== undefined && (
        <p className="mt-3 rounded-2xl bg-muted p-3 text-sm" aria-live="polite">
          <span className="font-bold">{value === review.answer ? "¡Correcto! " : "No es esa. "}</span>{review.why}
        </p>
      )}
    </fieldset>
  );
}

type Item = ChoiceItem & { answer: number; why: string };

/** Practice questions: instant correction with the reason, retry allowed; only the first try counts for the score. */
export function QuestionSet({ items, onFirstTry, onDone, doneLabel = "Continuar" }: { items: Item[]; onFirstTry?: (item: Item, picked: number) => void; onDone: (correct: number, total: number, missed: number[]) => void; doneLabel?: string }) {
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [first, setFirst] = useState<Record<number, boolean>>({});
  const all = items.every((_, i) => picks[i] !== undefined);
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="space-y-2">
          <Choice
            n={i + 1}
            item={it}
            value={picks[i]}
            review={picks[i] !== undefined ? it : undefined}
            {...(picks[i] === undefined
              ? {
                  onPick: (v: number) => {
                    setPicks((p) => ({ ...p, [i]: v }));
                    if (first[i] === undefined) {
                      setFirst((f) => ({ ...f, [i]: v === it.answer }));
                      onFirstTry?.(it, v);
                    }
                  },
                }
              : {})}
          />
          {picks[i] !== undefined && picks[i] !== it.answer && (
            <button type="button" onClick={() => setPicks((p) => { const q = { ...p }; delete q[i]; return q; })} className="inline-flex h-10 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-semibold text-secondary-foreground">
              <RotateCcw className="h-4 w-4" /> Reintentar
            </button>
          )}
        </div>
      ))}
      <button type="button" disabled={!all} onClick={() => onDone(Object.values(first).filter(Boolean).length, items.length, items.map((_, i) => i).filter((i) => !first[i]))} className="h-14 w-full rounded-full bg-primary text-lg font-bold text-primary-foreground disabled:opacity-40">
        {doneLabel}
      </button>
    </div>
  );
}

/** Cotidiano home: the six units of the student's level, opened one after another, with the suggested situation and the level exam. */
export function DailyCatalog() {
  const profile = useProfile();
  const units = useUnits();
  const attempts = useDailyAttempts();
  const qc = useQueryClient();
  const [shown, setShown] = useState<Level | null>(null);
  if (profile.isLoading || units.isLoading) return <Loading />;

  const raw = profile.data?.level_daily;
  const level = (LEVELS as readonly string[]).includes(raw ?? "") ? (raw as Level) : null;
  if (!level)
    return (
      <Page title={BLOCKS.daily.name} subtitle={BLOCKS.daily.tagline}>
        <Empty title="Primero, tu prueba de nivel" text="Unas preguntas de lectura y escucha para abrirte las unidades que mejor encajan contigo. Puedes dejarla a medias y retomarla.">
          <Link to="/daily-placement" className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-bold text-primary-foreground"><Compass className="h-4 w-4" /> Hacer la prueba de nivel</Link>
        </Empty>
      </Page>
    );

  const pref: DailyPreference = isDailyPreference(profile.data?.daily_context) ? profile.data.daily_context : "mixed";
  const view = shown ?? level;
  const mine = (units.data ?? []).filter((u) => u.block === "daily");
  const byId = new Map(mine.map((u) => [u.topic, u]));
  const old = mine.filter((u) => !isDailyUnitId(u.topic));
  const list = DAILY_INDEX.filter((u) => u.level === view).sort((a, b) => a.order - b.order);
  const next = list.find((u) => byId.get(u.id)?.status !== "done");
  const doneIds = mine.filter((u) => u.status === "done").map((u) => u.topic);
  const levelIds = list.map((u) => u.id);
  const nextLevel = LEVELS[LEVELS.indexOf(level) + 1] ?? null;
  const placed = (attempts.data ?? []).some((a) => a.kind === "placement" && a.status === "graded");

  async function setPref(p: DailyPreference) {
    if (!profile.data || p === pref) return;
    const { error } = await supabase.from("profiles").update({ daily_context: p }).eq("id", profile.data.id);
    if (error) toast.error("No se pudo guardar tu preferencia");
    else qc.invalidateQueries({ queryKey: ["profile"] });
  }

  return (
    <Page title={BLOCKS.daily.name} subtitle="Situaciones reales de trabajo, viajes, compras y vida diaria" action={<span className="rounded-full bg-navy px-3 py-1.5 text-sm font-extrabold text-navy-foreground">Nivel {level}</span>}>
      <section className="mb-4 rounded-3xl bg-card p-4 shadow-soft" aria-label="Contexto preferido">
        <p className="mb-2 text-sm font-bold text-navy">¿Qué situaciones te interesan más?</p>
        <div className="flex flex-wrap gap-2">
          {(["mixed", "work", "travel", "daily"] as const).map((p) => (
            <button key={p} onClick={() => setPref(p)} aria-pressed={p === pref} className={cn("inline-flex h-11 items-center gap-2 rounded-full border-2 px-4 text-sm font-bold", p === pref ? "border-primary bg-cobalt-soft text-primary" : "bg-card")}>
              <span aria-hidden>{contextEmoji(p)}</span> {CONTEXT_LABEL[p]}
            </button>
          ))}
        </div>
      </section>

      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {LEVELS.map((l) => {
          const locked = LEVELS.indexOf(l) > LEVELS.indexOf(level);
          return (
            <button key={l} onClick={() => setShown(l)} className={cn("inline-flex h-11 shrink-0 items-center gap-1 rounded-full border-2 px-5 font-bold", l === view ? "border-primary bg-primary text-primary-foreground" : "bg-card", l === level && l !== view && "border-primary")}>
              {locked && <Lock className="h-3.5 w-3.5" />}{l}{l === level && " ★"}
            </button>
          );
        })}
      </div>
      {LEVELS.indexOf(view) > LEVELS.indexOf(level) && (
        <p className="mb-4 rounded-2xl bg-sun-soft p-3 text-sm font-semibold text-navy">🔒 Se abre al aprobar el examen de nivel {level}. <Link to="/daily-exam" className="font-bold text-primary">Ver examen</Link></p>
      )}

      {view === level && <p className="mb-3 text-sm text-muted-foreground">Las unidades se abren una tras otra: supera una (70 % o más) para abrir la siguiente.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((t) => {
          const u = byId.get(t.id);
          const open = unitOpenInLevel({ id: t.id, unitLevel: t.level, studentLevel: level, levelIds, doneIds });
          const ctx = suggestedContext(pref, t.order);
          const inner = (
            <>
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-muted text-2xl" aria-hidden>{open ? contextEmoji(ctx) : <Lock className="h-5 w-5 text-muted-foreground" />}</span>
              <span className="min-w-0 flex-1">
                {open && next?.id === t.id && view === level && <span className="mb-1 inline-block rounded-full bg-sun px-2 py-0.5 text-xs font-extrabold text-sun-foreground">Siguiente</span>}
                <span className="block font-extrabold text-navy">{t.title}</span>
                <span className="line-clamp-2 block text-sm text-muted-foreground">{t.objective}</span>
                <span className="mt-1 block text-xs font-semibold text-primary">{CONTEXT_LABEL[ctx]}: {t.scenes[ctx]}</span>
                {u && (
                  <span className={cn("mt-1 inline-flex items-center gap-1 text-xs font-bold", u.status === "done" ? "text-success" : "text-primary")}>
                    {u.status === "done" ? <><CheckCircle2 className="h-3.5 w-3.5" /> Completada{u.score !== null ? ` · ${u.score}%` : ""}</> : `En curso · ${u.progress}%`}
                  </span>
                )}
              </span>
            </>
          );
          return open ? (
            <Link key={t.id} to="/daily/$id" params={{ id: t.id }} className="flex items-start gap-4 rounded-3xl bg-card p-4 text-left shadow-soft transition hover:-translate-y-0.5 active:scale-[0.98]">{inner}</Link>
          ) : (
            <div key={t.id} className="flex items-start gap-4 rounded-3xl bg-card/60 p-4 text-left opacity-70">{inner}</div>
          );
        })}
      </div>

      <Link to="/daily-exam" className="mt-5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl bg-navy p-5 text-navy-foreground shadow-soft">
        <Trophy className="h-9 w-9 shrink-0 text-sun" />
        <span className="min-w-0">
          <span className="block font-extrabold">Examen de nivel {level}{nextLevel ? ` → ${nextLevel}` : ""}</span>
          <span className="block text-sm opacity-80">{nextLevel ? `Apruébalo para abrir las unidades de ${nextLevel}.` : "La evaluación final de Cotidiano."}</span>
        </span>
        <ArrowRight className="h-5 w-5 shrink-0" />
      </Link>
      <p className="mt-3 text-center text-sm">
        <Link to="/daily-placement" className="font-bold text-primary">{placed ? "Ver o repetir mi prueba de nivel" : "¿No es tu nivel? Haz la prueba de nivel"}</Link>
      </p>

      {old.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 font-extrabold text-navy">Tus lecciones anteriores</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {old.map((u) => (
              <li key={u.id}><Link to="/unit/$id" params={{ id: u.id }} className="block rounded-2xl bg-card p-3 text-sm font-semibold shadow-soft">{u.title}</Link></li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
