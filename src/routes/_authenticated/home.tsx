import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { ArrowRight, Flame, ShieldCheck, UserRound } from "lucide-react";
import { Page, Loading } from "@/components/Page";
import { blockStyle } from "@/components/SpaceBar";
import { useAttempts, useItems, useNotes, useProfile, useRoles, useUnits, streakFrom } from "@/lib/data";
import { isAdmin } from "@/lib/access";
import { BLOCKS, CONSOLIDATED, LEVELS, levelFor, ofBlock, type Block } from "@/lib/learning";
import { greetingName } from "@/lib/guided";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({ meta: [{ title: "Inicio — English Moves" }, { name: "description", content: "Elige qué quieres estudiar hoy: inglés cotidiano, general o para tu trabajo." }, { property: "og:title", content: "Inicio — English Moves" }, { property: "og:description", content: "Elige qué quieres estudiar hoy: inglés cotidiano, general o para tu trabajo." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Home,
});

const ABOUT: Record<Block, string> = {
  daily: "Viajes, vacaciones, restaurantes, compras y vida diaria.",
  general: "Tu curso por unidades: gramática, vocabulario, listening, reading y examen de nivel.",
  work: "Reuniones, clientes, correos y el vocabulario de tu puesto.",
};

/** Space picker: three independent study spaces, each with its own level, lessons, review, Emma, notebook and progress. */
function Home() {
  const profile = useProfile();
  const units = useUnits();
  const items = useItems();
  const attempts = useAttempts();
  const notes = useNotes();
  const roles = useRoles();
  const { user } = Route.useRouteContext();
  if (profile.isLoading) return <Loading />;
  if (profile.data && !profile.data.onboarded) return <Navigate to="/onboarding" />;
  const p = profile.data;
  const name = greetingName(p?.display_name, user.email);
  // Cotidiano has no level until its own placement test is done.
  const placed = (LEVELS as readonly string[]).includes(p?.level_daily ?? "");
  const streak = streakFrom((attempts.data ?? []).map((a) => a.created_at));

  return (
    <Page
      action={
        <div className="flex gap-2">
          {isAdmin(roles.data) && (
            <Link to="/admin" className="inline-flex h-10 items-center gap-2 rounded-full bg-navy px-4 text-sm font-bold text-navy-foreground">
              <ShieldCheck className="h-4 w-4" /> Administración
            </Link>
          )}
          <Link to="/profile" className="inline-flex h-10 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-bold">
            <UserRound className="h-4 w-4" /> Perfil
          </Link>
        </div>
      }
    >
      <section className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-3xl bg-navy p-5 text-navy-foreground sm:p-7">
        <div className="min-w-0">
          <p className="text-sm opacity-75">{name ? `¡Hola, ${name}!` : "¡Hola!"} 👋</p>
          <h1 className="mt-1 text-2xl font-extrabold sm:text-4xl">¿En qué nos enfocamos hoy?</h1>
          <p className="mt-2 text-sm opacity-75">Cada espacio va por separado: su nivel, sus lecciones, su repaso, su Emma y su libreta.</p>
        </div>
        <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-primary">
          <Flame className="h-5 w-5 text-sun" />
          <span className="text-xl font-extrabold leading-none">{streak}</span>
          <span className="text-[10px] font-bold uppercase opacity-80">días</span>
        </div>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-3">
        {(Object.keys(BLOCKS) as Block[]).map((b) => {
          const us = ofBlock(units.data, b);
          const words = ofBlock(items.data, b);
          const weak = words.filter((i) => i.mastery < CONSOLIDATED).length;
          const done = us.filter((u) => u.status === "done").length;
          const current = us.find((u) => u.status !== "done");
          return (
            <Link key={b} to="/block/$block" params={{ block: b }} className="group flex flex-col overflow-hidden rounded-3xl bg-card shadow-soft transition hover:-translate-y-1">
              <div className={cn("relative min-h-40 p-5", blockStyle[b].cls)}>
                <img src={blockStyle[b].img} alt="" width={420} height={420} className="absolute -bottom-4 -right-3 h-32 w-32 object-contain transition group-hover:scale-110" />
                <span className="inline-flex rounded-full bg-card/25 px-2.5 py-1 text-xs font-extrabold">{b === "daily" && !placed ? "Pendiente de prueba de nivel" : `Nivel ${levelFor(p, b)}`}</span>
                <h2 className="relative mt-3 max-w-[70%] text-xl font-extrabold leading-tight">{BLOCKS[b].name}</h2>
                <p className="relative mt-1 max-w-[65%] text-xs opacity-90">{ABOUT[b]}</p>
              </div>
              <div className="flex flex-1 flex-col gap-3 p-5">
                <dl className="grid grid-cols-4 gap-2 text-center">
                  {[
                    [done, "Lecciones"],
                    [words.length, "Palabras"],
                    [weak, "Por repasar"],
                    [ofBlock(notes.data, b).length, "Notas"],
                  ].map(([v, l]) => (
                    <div key={l} className={cn("rounded-2xl px-1 py-2", blockStyle[b].soft)}>
                      <dd className="text-lg font-extrabold text-navy">{v}</dd>
                      <dt className="text-[10px] font-semibold text-muted-foreground">{l}</dt>
                    </div>
                  ))}
                </dl>
                <p className="min-h-10 text-sm text-muted-foreground">
                  {current ? <>Sigues con <span className="font-bold text-navy">{current.title}</span></> : done ? "Elige tu siguiente lección." : "Aún no has empezado este espacio."}
                </p>
                <span className="mt-auto inline-flex items-center gap-1 text-sm font-extrabold text-primary">Entrar <ArrowRight className="h-4 w-4" /></span>
              </div>
            </Link>
          );
        })}
      </section>
    </Page>
  );
}
