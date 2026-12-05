import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Compass, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/Page";
import { AudioPlayer, Choice } from "@/components/daily";
import { placementStep } from "@/lib/daily.functions";
import type { PlacementStep } from "@/lib/daily";
import { LEVELS } from "@/lib/learning";

export const Route = createFileRoute("/_authenticated/daily-placement")({
  head: () => ({ meta: [{ title: "Prueba de nivel de Cotidiano — English Moves" }, { name: "description", content: "Lectura y escucha para encontrar tu nivel de Inglés Cotidiano." }, { property: "og:title", content: "Prueba de nivel de Cotidiano — English Moves" }, { property: "og:description", content: "Lectura y escucha para encontrar tu nivel de Inglés Cotidiano." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: PlacementPage,
});

function PlacementPage() {
  const qc = useQueryClient();
  const call = useServerFn(placementStep);
  const [step, setStep] = useState<PlacementStep | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const run = useMutation({
    mutationFn: (data: { answers?: Record<string, number>; restart?: boolean }) => call({ data }),
    onSuccess: (r) => {
      if (r.error) toast.error(r.error);
      if (r.error && r.done) return;
      setStep(r);
      if (!r.error) setAnswers({});
      if (r.done) {
        qc.invalidateQueries({ queryKey: ["profile"] });
        qc.invalidateQueries({ queryKey: ["daily-attempts"] });
      }
      if (!r.error) window.scrollTo({ top: 0, behavior: "smooth" });
    },
    onError: () => toast.error("No se pudo conectar. Inténtalo de nuevo."),
  });
  const back = <Link to="/block/$block" params={{ block: "daily" }} className="mb-3 inline-flex items-center gap-1 text-sm font-bold text-primary"><ArrowLeft className="h-4 w-4" /> Inglés Cotidiano</Link>;

  if (!step)
    return (
      <Page>
        {back}
        <div className="mx-auto max-w-md rounded-3xl bg-cobalt-soft p-8 text-center">
          <Compass className="mx-auto h-14 w-14 text-primary" />
          <h1 className="mt-3 text-xl font-extrabold text-navy">Prueba de nivel de Cotidiano</h1>
          <p className="mt-2 text-sm text-muted-foreground">Bloques cortos con un texto, un audio y seis preguntas. Empezamos en B1 y subimos o bajamos según tus respuestas. Si la dejas a medias, la retomas donde estabas.</p>
          <button onClick={() => run.mutate({})} disabled={run.isPending} className="mt-5 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-bold text-primary-foreground">
            {run.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Empezar o continuar
          </button>
        </div>
      </Page>
    );

  if (step.done)
    return (
      <Page>
        {back}
        <div className="mx-auto max-w-md space-y-4">
          <div className="rounded-3xl bg-mint-soft p-8 text-center" aria-live="polite">
            <p className="text-sm font-bold text-muted-foreground">Tu nivel de inicio en Cotidiano</p>
            <p className="mt-1 text-6xl font-extrabold text-navy">{step.level}</p>
            {step.support && <p className="mt-2 text-sm text-muted-foreground">Empezamos por lo más básico, con apoyo en lectura y escucha.</p>}
          </div>
          <div className="rounded-3xl bg-card p-5 shadow-soft">
            <h2 className="mb-2 font-extrabold text-navy">Tu perfil por destreza</h2>
            <ul className="space-y-1 text-sm">
              {LEVELS.filter((l) => step.results[l]).map((l) => (
                <li key={l} className="flex justify-between gap-3 rounded-xl bg-muted px-3 py-2"><span className="font-bold">{l}</span><span>Lectura {step.results[l]!.reading}/3 · Escucha {step.results[l]!.listening}/3</span></li>
              ))}
            </ul>
          </div>
          <Link to="/block/$block" params={{ block: "daily" }} className="flex h-14 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">Ver mis unidades de {step.level}</Link>
          <button onClick={() => run.mutate({ restart: true })} disabled={run.isPending} className="h-12 w-full rounded-full bg-secondary font-bold text-secondary-foreground">Repetir la prueba</button>
        </div>
      </Page>
    );

  const items = [...step.reading.items, ...step.listening.items];
  const all = items.every((i) => answers[i.id] !== undefined);
  const pick = (id: string) => (v: number) => setAnswers((a) => ({ ...a, [id]: v }));
  return (
    <Page>
      {back}
      <div className="mx-auto max-w-2xl space-y-4">
        <div>
          <span className="rounded-full bg-cobalt-soft px-3 py-1 text-xs font-bold text-primary">Bloque {step.step} · Nivel {step.level}</span>
          <h1 className="mt-2 text-2xl font-extrabold text-navy">Prueba de nivel</h1>
        </div>
        <section className="rounded-3xl bg-card p-5 shadow-soft">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">📖 {step.reading.from}</p>
          <p lang="en" className="whitespace-pre-line leading-relaxed">{step.reading.text}</p>
        </section>
        {step.reading.items.map((it, i) => <Choice key={it.id} n={i + 1} item={it} value={answers[it.id]} onPick={pick(it.id)} />)}
        <AudioPlayer src={step.listening.audio} label="Escucha y responde" />
        {step.listening.items.map((it, i) => <Choice key={it.id} n={i + 4} item={it} value={answers[it.id]} onPick={pick(it.id)} />)}
        <button disabled={!all || run.isPending} onClick={() => run.mutate({ answers })} className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-lg font-bold text-primary-foreground disabled:opacity-40">
          {run.isPending && <Loader2 className="h-5 w-5 animate-spin" />} Continuar
        </button>
      </div>
    </Page>
  );
}
