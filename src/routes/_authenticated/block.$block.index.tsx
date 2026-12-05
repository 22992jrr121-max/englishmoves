import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2, Lock } from "lucide-react";
import { Page, Loading } from "@/components/Page";
import { useProfile, useUnits } from "@/lib/data";
import { BLOCKS, COURSE_LEVELS, courseLevel, isCourseCode, unitUnlocked, type Block, type CourseLevel } from "@/lib/learning";
import { COURSE_INDEX } from "@/lib/course";
import { DailyCatalog } from "@/components/daily";
import { WorkCatalog } from "@/components/work";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/block/$block/")({
  head: ({ params }) => ({ meta: [{ title: `${BLOCKS[params.block as Block]?.name ?? "Bloque"} — English Moves` }, { name: "description", content: "Elige una unidad y empieza a practicar." }, { property: "og:title", content: `${BLOCKS[params.block as Block]?.name ?? "Bloque"} — English Moves` }, { property: "og:description", content: "Elige una unidad y empieza a practicar." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: BlockPage,
});

function BlockPage() {
  const { block } = Route.useParams() as { block: Block };
  const profile = useProfile();
  const units = useUnits();

  if (block === "daily") return <DailyCatalog />;
  if (block === "work") return <WorkCatalog />;
  if (profile.isLoading || units.isLoading) return <Loading />;
  return <CourseList studentLevel={profile.data?.level ?? "A1"} units={units.data ?? []} />;
}

function CourseList({ studentLevel, units }: { studentLevel: string; units: { block: string; topic: string; status: string; progress: number; score: number | null }[] }) {
  const cur = courseLevel(studentLevel);
  const [level, setLevel] = useState<CourseLevel>(cur);
  const general = units.filter((u) => u.block === "general" && isCourseCode(u.topic));
  const byCode = new Map(general.map((u) => [u.topic, u]));
  const done = general.filter((u) => u.status === "done").map((u) => u.topic);
  const list = COURSE_INDEX.filter((u) => u.level === level);
  const emojis = ["📘", "🗣️", "🎧", "✍️", "📖", "💡"];
  return (
    <Page title={BLOCKS.general.name} subtitle="Tu curso A1–C1: vocabulario, gramática, phrasal verbs, listening, speaking, reading y writing">
      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {COURSE_LEVELS.map((l) => {
          const locked = COURSE_LEVELS.indexOf(l) > COURSE_LEVELS.indexOf(cur);
          return (
            <button key={l} onClick={() => setLevel(l)} className={cn("inline-flex h-11 shrink-0 items-center gap-1 rounded-full border-2 px-5 font-bold", l === level ? "border-primary bg-primary text-primary-foreground" : "bg-card", l === cur && l !== level && "border-primary")}>
              {locked && <Lock className="h-3.5 w-3.5" />}{l}{l === cur && " ★"}
            </button>
          );
        })}
      </div>
      {COURSE_LEVELS.indexOf(level) > COURSE_LEVELS.indexOf(cur) && (
        <p className="mb-4 rounded-2xl bg-sun-soft p-3 text-sm font-semibold text-navy">🔒 Se abre al aprobar el examen de nivel {cur}. <Link to="/exam" className="font-bold text-primary">Ver examen</Link></p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((t, i) => {
          const u = byCode.get(t.id);
          const open = unitUnlocked(t.id, studentLevel, done);
          const inner = (
            <>
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-muted text-2xl">{open ? emojis[i % 6] : <Lock className="h-5 w-5 text-muted-foreground" />}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-muted-foreground">Unidad {t.sequence}</span>
                <span className="block font-extrabold text-navy">{t.title}</span>
                <span className="line-clamp-2 block text-sm text-muted-foreground">{t.objective}</span>
                {u && (
                  <span className={cn("mt-1 inline-flex items-center gap-1 text-xs font-bold", u.status === "done" ? "text-success" : "text-primary")}>
                    {u.status === "done" ? <><CheckCircle2 className="h-3.5 w-3.5" /> Completada · {u.score}%</> : `En curso · ${u.progress}%`}
                  </span>
                )}
              </span>
            </>
          );
          return open ? (
            <Link key={t.id} to="/course/$code" params={{ code: t.id }} className="flex items-center gap-4 rounded-3xl bg-card p-4 text-left shadow-soft transition hover:-translate-y-0.5 active:scale-[0.98]">{inner}</Link>
          ) : (
            <div key={t.id} className="flex items-center gap-4 rounded-3xl bg-card/60 p-4 text-left opacity-70">{inner}</div>
          );
        })}
      </div>
      <p className="mt-6 text-center text-xs text-muted-foreground">Las unidades se abren una tras otra. Práctica original inspirada en los formatos Cambridge; no es material oficial.</p>
    </Page>
  );
}
