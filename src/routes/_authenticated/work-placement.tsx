import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Page, Loading, Empty } from "@/components/Page";
import { DictateButton, ListenButton } from "@/components/audio";
import { LevelButtons, useSaveWork } from "@/components/work";
import { useProfile } from "@/lib/data";
import { BLOCKS, LEVELS, type Level } from "@/lib/learning";
import { areaById } from "@/lib/work";
import { placementNext, suggestWorkLevel, type PlacementMark } from "@/lib/work-rules";

const TITLE = "Diagnóstico de nivel de Trabajo — English Moves";
const DESC = "Una situación por nivel para orientar por dónde empezar en el inglés de tu trabajo.";

export const Route = createFileRoute("/_authenticated/work-placement")({
  head: () => ({ meta: [{ title: TITLE }, { name: "description", content: DESC }, { property: "og:title", content: TITLE }, { property: "og:description", content: DESC }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: WorkPlacement,
});

const MARKS: [PlacementMark, string][] = [["easy", "😀 Lo resolví con soltura"], ["ok", "🙂 Lo resolví con algo de apoyo"], ["hard", "😓 Me costó mucho"]];

function WorkPlacement() {
  const profile = useProfile();
  const saveWork = useSaveWork();
  const navigate = useNavigate();
  const [marks, setMarks] = useState<Partial<Record<Level, PlacementMark>>>({});
  const [text, setText] = useState("");
  const [shown, setShown] = useState(false);
  const [chosen, setChosen] = useState<Level | null>(null);
  const [busy, setBusy] = useState(false);

  if (profile.isLoading) return <Loading />;
  const area = areaById(profile.data?.work_area);
  const home = <Link to="/block/$block" params={{ block: "work" }} className="inline-flex h-12 items-center rounded-full bg-primary px-6 font-bold text-primary-foreground">Ir a {BLOCKS.work.short}</Link>;
  if (!area) return <Page><Empty title="Primero, elige tu área" text="El diagnóstico usa situaciones de tu área profesional.">{home}</Empty></Page>;

  const current = placementNext(marks);
  const task = area.placement.tasks.find((t) => t.level === current);

  if (!current || !task) {
    const suggested = suggestWorkLevel(marks);
    const level = chosen ?? suggested;
    return (
      <Page title="Tu nivel sugerido" subtitle={area.placement.purpose}>
        <div className="mx-auto max-w-xl space-y-5 rounded-3xl bg-card p-6 text-center shadow-soft">
          <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-full bg-primary text-4xl font-extrabold text-primary-foreground">{suggested}</div>
          <p className="text-sm text-muted-foreground">Es el nivel más alto que manejas con apoyo moderado. Puedes ajustarlo; te volveremos a preguntar tras dos unidades.</p>
          <div className="flex justify-center"><LevelButtons value={level} onPick={setChosen} /></div>
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const ok = await saveWork({ level_work: level });
              setBusy(false);
              if (ok) navigate({ to: "/block/$block", params: { block: "work" } });
            }}
            className="h-14 w-full rounded-full bg-primary text-lg font-bold text-primary-foreground disabled:opacity-40"
          >
            Empezar en {level}
          </button>
        </div>
      </Page>
    );
  }

  function mark(m: PlacementMark) {
    setMarks((v) => ({ ...v, [task!.level]: m }));
    setText("");
    setShown(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <Page title="Diagnóstico orientativo" subtitle={`${area.title} · ${area.placement.method}`}>
      <div className="mx-auto max-w-2xl space-y-4" key={task.level}>
        <p className="text-sm font-bold text-muted-foreground">Situación {LEVELS.indexOf(task.level) + 1} de {area.placement.tasks.length} · nivel {task.level}</p>
        <section className="rounded-3xl bg-card p-5 shadow-soft">
          <div className="flex items-center gap-3"><ListenButton text={task.prompt} size="sm" accent="GB" /><label htmlFor="work-placement-answer" lang="en" className="min-w-0 flex-1 font-bold text-navy">{task.prompt}</label></div>
          <textarea id="work-placement-answer" lang="en" value={text} onChange={(e) => setText(e.target.value)} disabled={shown} rows={5} placeholder="Responde en inglés, sin consultar nada…" className="mt-3 w-full rounded-2xl border-2 bg-background p-4 text-base outline-hidden focus:border-primary disabled:opacity-70" />
          {!shown && (
            <div className="mt-2 flex flex-wrap gap-2">
              <DictateButton onText={(t) => setText((x) => (x ? `${x} ${t}` : t))} />
              <button disabled={!text.trim()} onClick={() => setShown(true)} className="h-11 rounded-full bg-navy px-5 text-sm font-bold text-navy-foreground disabled:opacity-40">Ver qué debe contener</button>
              <button onClick={() => mark("hard")} className="h-11 rounded-full bg-secondary px-5 text-sm font-bold text-secondary-foreground">No sé responder</button>
            </div>
          )}
        </section>
        {shown && (
          <>
            <div className="rounded-3xl bg-mint-soft p-5">
              <h2 className="font-extrabold text-navy">Qué debe contener</h2>
              <p className="mt-1">{task.minimum}</p>
            </div>
            <div className="rounded-3xl bg-card p-5 shadow-soft">
              <p className="font-bold text-navy">¿Cómo te ha resultado?</p>
              <div className="mt-3 grid gap-2">
                {MARKS.map(([m, label]) => <button key={m} onClick={() => mark(m)} className="min-h-12 rounded-2xl border-2 bg-background px-4 text-left font-semibold hover:border-primary">{label}</button>)}
              </div>
            </div>
          </>
        )}
        <p className="text-xs text-muted-foreground">{area.placement.purpose} Tus respuestas no se guardan. {area.privacy}</p>
      </div>
    </Page>
  );
}
