import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Page, Loading, Empty } from "@/components/Page";
import { DictateButton, ListenButton } from "@/components/audio";
import { AudioPlayer, Choice } from "@/components/daily";
import { getDailyExam, submitDailyExam } from "@/lib/daily.functions";
import { DAILY_INDEX, type ExamResult, type PublicExam } from "@/lib/daily";
import { DAILY_EXAM, SKILLS, SKILL_LABEL } from "@/lib/daily-rules";
import { useProfile } from "@/lib/data";
import { LEVELS, type Level } from "@/lib/learning";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/daily-exam")({
  head: () => ({ meta: [{ title: "Examen de nivel de Cotidiano — English Moves" }, { name: "description", content: "Lectura, escucha, escritura y conversación para abrir el siguiente nivel de Inglés Cotidiano." }, { property: "og:title", content: "Examen de nivel de Cotidiano — English Moves" }, { property: "og:description", content: "Lectura, escucha, escritura y conversación para abrir el siguiente nivel de Inglés Cotidiano." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: DailyExamPage,
});

const WRITING_CRITERIA = ["Cumplimiento", "Organización", "Recursos lingüísticos", "Adecuación"];
const SPEAKING_CRITERIA = ["Cumplimiento", "Interacción", "Recursos lingüísticos", "Inteligibilidad"];

function DailyExamPage() {
  const profile = useProfile();
  const qc = useQueryClient();
  const open = useServerFn(getDailyExam);
  const send = useServerFn(submitDailyExam);
  const [exam, setExam] = useState<PublicExam | null>(null);
  const [closed, setClosed] = useState<Record<string, number>>({});
  const [writing, setWriting] = useState("");
  const [turn1, setTurn1] = useState("");
  const [turn2, setTurn2] = useState("");
  const [replied, setReplied] = useState(false);
  const [result, setResult] = useState<ExamResult | null>(null);

  const begin = useMutation({
    mutationFn: () => open(),
    onSuccess: (r) => {
      if (r.error || !r.exam) { toast.error(r.error ?? "No se pudo abrir el examen"); return; }
      setExam(r.exam);
      setClosed({}); setWriting(""); setTurn1(""); setTurn2(""); setReplied(false); setResult(null);
      window.scrollTo({ top: 0 });
    },
    onError: () => toast.error("No se pudo conectar. Inténtalo de nuevo."),
  });
  const finish = useMutation({
    mutationFn: () => send({ data: { closed, writing, turn1, turn2 } }),
    onSuccess: (r) => {
      if (r.error || !r.result) { toast.error(r.error ?? "No se pudo corregir el examen"); return; }
      setResult(r.result);
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["daily-attempts"] });
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    onError: () => toast.error("No se pudo conectar. Tus respuestas siguen aquí: vuelve a entregar."),
  });

  if (profile.isLoading) return <Loading />;
  const back = <Link to="/block/$block" params={{ block: "daily" }} className="mb-3 inline-flex items-center gap-1 text-sm font-bold text-primary"><ArrowLeft className="h-4 w-4" /> Inglés Cotidiano</Link>;
  const raw = profile.data?.level_daily;
  if (!exam && !(LEVELS as readonly string[]).includes(raw ?? ""))
    return <Page>{back}<Empty title="Primero, tu prueba de nivel" text="Necesitamos tu nivel de Cotidiano para darte el examen que te corresponde."><Link to="/daily-placement" className="inline-flex h-12 items-center rounded-full bg-primary px-6 font-bold text-primary-foreground">Hacer la prueba</Link></Empty></Page>;

  if (!exam) {
    const level = raw as Level;
    const next = LEVELS[LEVELS.indexOf(level) + 1];
    return (
      <Page>
        {back}
        <div className="mx-auto max-w-md rounded-3xl bg-cobalt-soft p-8 text-center">
          <Trophy className="mx-auto h-14 w-14 text-primary" />
          <h1 className="mt-3 text-xl font-extrabold text-navy">Examen de nivel {level}{next ? ` → ${next}` : ""}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Dos textos, dos audios, 12 preguntas, un mensaje escrito y una conversación de dos turnos.</p>
          <p className="mt-2 text-sm font-semibold text-navy">Apruebas con {DAILY_EXAM.passPercent} % en total y al menos {DAILY_EXAM.minPerSkill} % en cada destreza.</p>
          <p className="mt-2 text-xs text-muted-foreground">{next ? `Al aprobar se abren las unidades de ${next}.` : "C2 es el último nivel: este examen registra tu evaluación final."}</p>
          <button onClick={() => begin.mutate()} disabled={begin.isPending} className="mt-5 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-bold text-primary-foreground">
            {begin.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Empezar examen
          </button>
        </div>
      </Page>
    );
  }

  const groups = [...exam.reading, ...exam.listening];
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const answered = groups.reduce((n, g) => n + g.items.filter((i) => closed[i.id] !== undefined).length, 0);
  const pick = (id: string) => (v: number) => setClosed((a) => ({ ...a, [id]: v }));
  const locked = !!result || finish.isPending;
  const ready = answered === total && writing.trim() && turn1.trim() && turn2.trim();
  let n = 0;
  const question = (it: { id: string; prompt: string; options: string[] }) => {
    n++;
    return <Choice key={it.id} n={n} item={it} value={closed[it.id]} review={result?.review[it.id]} {...(locked ? {} : { onPick: pick(it.id) })} />;
  };

  return (
    <Page>
      {back}
      <div className="mx-auto max-w-2xl space-y-4">
        <div>
          <span className="rounded-full bg-cobalt-soft px-3 py-1 text-xs font-bold text-primary">Nivel {exam.level} · unos {exam.minutes} min</span>
          <h1 className="mt-2 text-2xl font-extrabold text-navy">Examen de nivel</h1>
        </div>

        {result && (
          <section className="space-y-4" aria-live="polite">
            <div className={cn("rounded-3xl p-6 text-center", result.passed ? "bg-mint-soft" : "bg-sun-soft")}>
              <p className="text-4xl font-extrabold text-navy">{result.overall} %</p>
              <p className="mt-1 text-lg font-extrabold text-navy">{result.passed ? (result.newLevel ? `¡Aprobado! Ahora estás en ${result.newLevel}` : "¡Aprobado! Has completado C2") : "Refuerzo recomendado"}</p>
              {!result.passed && <p className="mt-1 text-sm text-muted-foreground">Sigues en {result.level}. Practica las unidades recomendadas y vuelve a intentarlo: tendrás un examen distinto.</p>}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SKILLS.map((s) => (
                <div key={s} className="rounded-2xl bg-card p-3 text-center shadow-soft">
                  <p className="text-xs font-bold text-muted-foreground">{SKILL_LABEL[s]}</p>
                  <p className={cn("text-xl font-extrabold", result.skills[s] >= DAILY_EXAM.minPerSkill ? "text-navy" : "text-destructive")}>{result.skills[s]} %</p>
                </div>
              ))}
            </div>
            {!result.passed && (
              <div className="rounded-3xl bg-card p-5 shadow-soft">
                <h2 className="mb-2 font-extrabold text-navy">Unidades para reforzar</h2>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {DAILY_INDEX.filter((u) => result.focusUnitIds.includes(u.id)).map((u) => (
                    <li key={u.id}><Link to="/daily/$id" params={{ id: u.id }} className="block rounded-2xl bg-muted p-3 text-sm font-semibold">{u.title}</Link></li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Link to="/block/$block" params={{ block: "daily" }} className="inline-flex h-12 flex-1 items-center justify-center rounded-full bg-primary px-6 font-bold text-primary-foreground">Ver mis unidades</Link>
              {!result.passed && <button onClick={() => begin.mutate()} disabled={begin.isPending} className="h-12 flex-1 rounded-full bg-secondary px-6 font-bold text-secondary-foreground">Intentarlo con otro examen</button>}
            </div>
            <h2 className="pt-2 text-lg font-extrabold text-navy">Revisión de tus respuestas</h2>
          </section>
        )}

        <h2 className="text-lg font-extrabold text-navy">1 · Lectura</h2>
        {exam.reading.map((g) => (
          <div key={g.id} className="space-y-3">
            <section className="rounded-3xl bg-card p-5 shadow-soft">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">📖 {g.from}</p>
              <p lang="en" className="whitespace-pre-line leading-relaxed">{g.text}</p>
            </section>
            {g.items.map(question)}
          </div>
        ))}

        <h2 className="pt-2 text-lg font-extrabold text-navy">2 · Escucha</h2>
        {exam.listening.map((g, i) => (
          <div key={g.id} className="space-y-3">
            <AudioPlayer src={g.audio} label={`Audio ${i + 1}`} />
            {g.items.map(question)}
          </div>
        ))}

        <h2 className="pt-2 text-lg font-extrabold text-navy">3 · Escritura</h2>
        <section className="rounded-3xl bg-card p-5 shadow-soft">
          <label htmlFor="exam-writing" className="block font-bold text-navy">✍️ {exam.writing.prompt}</label>
          <textarea id="exam-writing" lang="en" value={writing} onChange={(e) => setWriting(e.target.value)} disabled={locked} rows={6} placeholder="Escribe en inglés…" className="mt-3 w-full rounded-2xl border-2 bg-background p-4 outline-hidden focus:border-primary disabled:opacity-70" />
        </section>
        {result && <Marks title="Corrección de la escritura" labels={WRITING_CRITERIA} marks={result.writing} />}

        <h2 className="pt-2 text-lg font-extrabold text-navy">4 · Conversación</h2>
        <section className="space-y-3 rounded-3xl bg-card p-5 shadow-soft">
          <p className="font-bold text-navy">🗣️ {exam.speaking.prompt}</p>
          <div className="flex items-center gap-2"><p lang="en" className="max-w-[90%] rounded-2xl bg-cobalt-soft px-4 py-3 font-medium">{exam.speaking.opening}</p><ListenButton text={exam.speaking.opening} size="sm" /></div>
          <label htmlFor="exam-turn1" className="block text-sm font-bold text-navy">Tu primer turno</label>
          <textarea id="exam-turn1" lang="en" value={turn1} onChange={(e) => setTurn1(e.target.value)} disabled={locked || replied} rows={2} placeholder="Dilo en voz alta y díctalo, o escríbelo…" className="w-full rounded-2xl border-2 bg-background p-3 outline-hidden focus:border-primary disabled:opacity-70" />
          {!replied && !locked && (
            <div className="flex flex-wrap gap-2">
              <DictateButton onText={(t) => setTurn1((x) => (x ? `${x} ${t}` : t))} />
              <button disabled={!turn1.trim()} onClick={() => setReplied(true)} className="h-11 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-40">Responder</button>
            </div>
          )}
          {(replied || result) && (
            <>
              <div className="flex items-center gap-2"><p lang="en" className="max-w-[90%] rounded-2xl bg-cobalt-soft px-4 py-3 font-medium">{exam.speaking.followup}</p><ListenButton text={exam.speaking.followup} size="sm" /></div>
              <label htmlFor="exam-turn2" className="block text-sm font-bold text-navy">Tu segundo turno</label>
              <textarea id="exam-turn2" lang="en" value={turn2} onChange={(e) => setTurn2(e.target.value)} disabled={locked} rows={2} placeholder="Dilo en voz alta y díctalo, o escríbelo…" className="w-full rounded-2xl border-2 bg-background p-3 outline-hidden focus:border-primary disabled:opacity-70" />
              {!locked && <DictateButton onText={(t) => setTurn2((x) => (x ? `${x} ${t}` : t))} />}
            </>
          )}
        </section>
        {result && <Marks title="Corrección de la conversación" labels={SPEAKING_CRITERIA} marks={result.speaking} />}

        {!result && (
          <div className="space-y-2 pb-4">
            <p className="text-center text-sm text-muted-foreground">{answered} de {total} preguntas respondidas{ready ? "" : " · completa también la escritura y los dos turnos de conversación"}</p>
            <button disabled={!ready || finish.isPending} onClick={() => finish.mutate()} className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-lg font-bold text-primary-foreground disabled:opacity-40">
              {finish.isPending ? <><Loader2 className="h-5 w-5 animate-spin" /> Corrigiendo tu examen…</> : "Entregar examen"}
            </button>
          </div>
        )}
      </div>
    </Page>
  );
}

function Marks({ title, labels, marks }: { title: string; labels: string[]; marks: { criteria: number[]; feedback: string; model: string } }) {
  return (
    <section className="space-y-3 rounded-3xl bg-card p-5 shadow-soft">
      <h3 className="font-extrabold text-navy">{title}</h3>
      <ul className="grid gap-2 sm:grid-cols-2">
        {labels.map((l, i) => (
          <li key={l} className="flex items-center justify-between gap-3 rounded-xl bg-muted px-3 py-2 text-sm"><span className="font-semibold">{l}</span><span className="font-extrabold text-navy">{marks.criteria[i] ?? 0}/4</span></li>
        ))}
      </ul>
      <p className="text-sm">{marks.feedback}</p>
      <div className="rounded-2xl bg-mint-soft p-3 text-sm">
        <p className="font-bold">Respuesta de referencia</p>
        <p lang="en" className="mt-1 whitespace-pre-line">{marks.model}</p>
      </div>
    </section>
  );
}
