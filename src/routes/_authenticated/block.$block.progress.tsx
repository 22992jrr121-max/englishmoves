import { createFileRoute, Link } from "@tanstack/react-router";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { ArrowRight } from "lucide-react";
import { Page, Loading } from "@/components/Page";
import { useAttempts, useItems, useProfile, useUnits, streakFrom } from "@/lib/data";
import { BLOCKS, CONSOLIDATED, COURSE_LEVELS, REQUIRED_UNITS, courseLevel, examUnlocked, levelFor, nextLevel, ofBlock, LEVELS, type Block, type Level } from "@/lib/learning";
import { isDailyUnitId } from "@/lib/daily-rules";
import { COURSE_INDEX } from "@/lib/course";
import { areaById, unitsOf } from "@/lib/work";
import { workLevelStatus } from "@/lib/work-rules";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/block/$block/progress")({
  head: () => ({ meta: [{ title: "Progreso — English Moves" }, { name: "description", content: "Tu avance, aciertos y nivel en este espacio de estudio." }, { property: "og:title", content: "Progreso — English Moves" }, { property: "og:description", content: "Tu avance, aciertos y nivel en este espacio de estudio." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Progress,
});

/** Progress of one study space only: its attempts, words, lessons and level. */
function Progress() {
  const { block } = Route.useParams() as { block: Block };
  const profile = useProfile();
  const units = useUnits();
  const items = useItems();
  const attempts = useAttempts();
  if (units.isLoading || attempts.isLoading || items.isLoading || profile.isLoading) return <Loading />;
  const att = ofBlock(attempts.data, block);
  const words = ofBlock(items.data, block);
  const us = ofBlock(units.data, block);
  const level = levelFor(profile.data, block);
  const accuracy = att.length ? Math.round((att.filter((a) => a.correct).length / att.length) * 100) : 0;
  const consolidated = words.filter((i) => i.mastery >= CONSOLIDATED).length;
  const days = Array.from({ length: 14 }, (_, k) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - k));
    const key = d.toDateString();
    return { day: d.toLocaleDateString("es", { day: "numeric", month: "short" }), ejercicios: att.filter((a) => new Date(a.created_at).toDateString() === key).length };
  });

  return (
    <Page title={`Progreso en ${BLOCKS[block].short}`} subtitle={`${block === "daily" && !profile.data?.level_daily ? "Sin nivel todavía" : `Nivel ${level}`} · solo cuenta lo que haces en ${BLOCKS[block].name}`}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["🔥", streakFrom(att.map((a) => a.created_at)), "Días de racha"],
          ["🎯", `${accuracy}%`, "Aciertos"],
          ["🧠", `${consolidated}/${words.length}`, "Consolidadas"],
          ["✅", att.length, "Ejercicios"],
        ].map(([e, v, l]) => (
          <div key={l as string} className="rounded-3xl bg-card p-4 shadow-soft">
            <p className="text-2xl">{e}</p>
            <p className="mt-1 text-2xl font-extrabold text-navy">{v}</p>
            <p className="text-xs text-muted-foreground">{l}</p>
          </div>
        ))}
      </div>

      {block === "general" ? <LevelPath level={level} units={units.data ?? []} /> : block === "daily" ? <DailyLevel level={profile.data?.level_daily ?? null} units={us} /> : <WorkLevel level={level} areaId={profile.data?.work_area} units={us} />}

      <section className="mt-6 border-t pt-5">
        <h2 className="mb-3 font-extrabold text-navy">Actividad (14 días)</h2>
        {days.some((d) => d.ejercicios > 0) ? <div className="h-40 sm:h-48">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={days}>
              <XAxis dataKey="day" tick={{ fontSize: 11 }} interval={2} axisLine={false} tickLine={false} />
              <Tooltip />
              <Area type="monotone" dataKey="ejercicios" stroke="var(--color-primary)" fill="var(--color-cobalt-soft)" strokeWidth={3} />
            </AreaChart>
          </ResponsiveContainer>
        </div> : <div className="flex flex-wrap items-center justify-between gap-3 py-2">
          <p className="text-sm text-muted-foreground">No hay ejercicios registrados en los últimos 14 días.</p>
          <Link to="/block/$block" params={{ block }} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary">Ir a mis unidades <ArrowRight className="h-4 w-4" /></Link>
        </div>}
      </section>

      <Link to="/block/$block/history" params={{ block }} className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-3xl bg-card p-5 shadow-soft">
        <span className="min-w-0">
          <span className="block font-extrabold text-navy">Todo lo aprendido aquí</span>
          <span className="block text-sm text-muted-foreground">{words.length} palabras y {us.length} lecciones de este espacio</span>
        </span>
        <ArrowRight className="h-5 w-5 shrink-0 text-primary" />
      </Link>
    </Page>
  );
}

/** Cotidiano moves up only with its level exam; the six units of the level are free practice. */
function DailyLevel({ level, units }: { level: string | null; units: U[] }) {
  const done = units.filter((u) => u.level === level && u.status === "done" && isDailyUnitId(u.topic)).length;
  const i = (LEVELS as readonly string[]).indexOf(level ?? "");
  const next = i >= 0 ? LEVELS[i + 1] : undefined;
  return (
    <section className="mt-4 rounded-3xl bg-card p-5 shadow-soft">
      <h2 className="font-extrabold text-navy">{level ? `Tu nivel aquí: ${level}${next ? ` → ${next}` : ""}` : "Aún sin nivel en Cotidiano"}</h2>
      {level ? (
        <>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-mint" style={{ width: `${Math.min(100, (done / 6) * 100)}%` }} /></div>
          <p className="mt-2 text-sm text-muted-foreground">{done} de 6 unidades de nivel {level} completadas. {next ? `Subes a ${next} aprobando el examen de nivel.` : "Estás en el último nivel."}</p>
          <Link to="/daily-exam" className="mt-3 inline-flex h-12 items-center gap-2 rounded-full bg-sun px-6 font-extrabold text-sun-foreground">Ir al examen de nivel <ArrowRight className="h-4 w-4" /></Link>
        </>
      ) : (
        <Link to="/daily-placement" className="mt-3 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-bold text-primary-foreground">Hacer la prueba de nivel</Link>
      )}
    </section>
  );
}

type U = { id: string; block: string; level: string | null; topic: string; title: string; status: string; score: number | null; progress: number };

/** Level of Trabajo: the student's own choice; the next level opens when the six units of the current one are completed. */
function WorkLevel({ level, areaId, units }: { level: Level; areaId: string | null | undefined; units: U[] }) {
  const area = areaById(areaId);
  const list = area ? unitsOf(area.id, level) : [];
  const status = workLevelStatus(list.map((u) => u.id), units.filter((u) => u.status === "done").map((u) => u.topic), level);
  return (
    <section className="mt-4 rounded-3xl bg-card p-5 shadow-soft">
      <h2 className="font-extrabold text-navy">Tu nivel aquí: {level}{status.next ? ` → ${status.next}` : ""}</h2>
      {area ? (
        <>
          <p className="mt-1 text-sm text-muted-foreground">{area.emoji} {area.title}</p>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-mint" style={{ width: `${status.total ? (status.done / status.total) * 100 : 0}%` }} /></div>
          <p className="mt-2 text-sm text-muted-foreground">{status.done} de {status.total} unidades de nivel {level} completadas. {status.next ? `Al completarlas se abre ${status.next}.` : "Estás en el último nivel."}</p>
          <ul className="mt-4 space-y-2">
            {list.map((t) => {
              const u = units.find((x) => x.topic === t.id);
              return (
                <li key={t.id}>
                  <Link to="/work/$id" params={{ id: t.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-background px-4 py-2.5">
                    <span className="truncate text-sm font-bold text-navy">{t.order}. {t.title}</span>
                    <span className={cn("shrink-0 text-xs font-bold", u?.status === "done" ? "text-success" : "text-primary")}>{u?.status === "done" ? "Completada" : u ? `En curso ${u.progress}%` : "Pendiente"}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">Elige tu área profesional para abrir el temario.</p>
      )}
      <Link to="/block/$block" params={{ block: "work" }} className="mt-4 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-bold text-primary-foreground">Ir a mi temario <ArrowRight className="h-4 w-4" /></Link>
    </section>
  );
}

function LevelPath({ level, units }: { level: Level; units: U[] }) {
  const next = nextLevel(level);
  const general = units.filter((u) => u.block === "general" && u.level === level);
  const stations = COURSE_INDEX.filter((c) => c.level === courseLevel(level)).map((c) => ({ topic: c.id, title: c.title, unit: general.find((u) => u.topic === c.id) }));
  const unlocked = examUnlocked(units, level);
  return (
    <section className="mt-4 rounded-3xl bg-card p-5 shadow-soft">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-extrabold text-navy">Tu camino {level}{next ? ` → ${next}` : ""}</h2>
        <div className="flex gap-1">{COURSE_LEVELS.map((l) => <span key={l} className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", l === courseLevel(level) ? "bg-primary text-primary-foreground" : COURSE_LEVELS.indexOf(l) < COURSE_LEVELS.indexOf(courseLevel(level)) ? "bg-mint text-mint-foreground" : "bg-muted text-muted-foreground")}>{l}</span>)}</div>
      </div>
      <ol className="relative space-y-3 pl-8 before:absolute before:left-3 before:top-2 before:h-[calc(100%-1rem)] before:w-1 before:rounded-full before:bg-muted">
        {stations.map(({ topic, title, unit }, i) => {
          const ok = unit?.status === "done";
          return (
            <li key={topic} className="relative">
              <span className={cn("absolute -left-8 top-1 flex h-7 w-7 items-center justify-center rounded-full border-4 border-card text-[11px] font-extrabold", ok ? "bg-mint text-mint-foreground" : unit ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{i + 1}</span>
              <Link to="/block/$block" params={{ block: "general" }} className="block rounded-2xl bg-background px-4 py-2.5">
                <p className="text-sm font-bold text-navy">{title}</p>
                <p className="text-xs text-muted-foreground">{ok ? `Completada · ${unit?.score}%` : unit ? "En curso" : "Pendiente"}</p>
              </Link>
            </li>
          );
        })}
        {next && (
          <li className="relative">
            <span className={cn("absolute -left-8 top-1 flex h-7 w-7 items-center justify-center rounded-full border-4 border-card text-sm", unlocked ? "bg-sun" : "bg-muted")}>🏆</span>
            <Link to="/exam" className={cn("block rounded-2xl px-4 py-3", unlocked ? "bg-sun text-sun-foreground" : "bg-sun-soft text-navy")}>
              <p className="text-sm font-extrabold">Examen de nivel {level} → {next}</p>
              <p className="text-xs opacity-80">{unlocked ? "¡Desbloqueado! Pulsa para hacerlo" : `Se desbloquea al terminar las ${REQUIRED_UNITS} unidades`}</p>
            </Link>
          </li>
        )}
      </ol>
    </section>
  );
}
