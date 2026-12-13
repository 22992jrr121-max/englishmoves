import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Headphones, Mic, Target } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import daily from "@/assets/block-daily.png";
import general from "@/assets/block-general.png";
import work from "@/assets/block-work.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "English Moves — Inglés para tu vida y tu trabajo" },
      { name: "description", content: "English Moves: acceso por invitación a Inglés Cotidiano A1–C2, General A1–C1 y Trabajo, con ejercicios, audio y repaso independiente en cada espacio." },
      { property: "og:title", content: "English Moves — Inglés para tu vida y tu trabajo" },
      { property: "og:description", content: "Estudia con cursos y ejercicios preparados, audio y repaso en tres espacios independientes. Acceso solo para correos autorizados." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const blocks = [
  { img: daily, title: "Inglés Cotidiano", text: "Tarjetas en contexto y diálogos reales: restaurante, médico, compras…", cls: "bg-mint-soft" },
  { img: general, title: "Inglés General", text: "Unidades estilo Cambridge con gramática, phrasal verbs, listening y reading.", cls: "bg-cobalt-soft" },
  { img: work, title: "Para tu Trabajo", text: "Auditoría interna · CRR3 de A1 a C2: vocabulario técnico, correos y conversaciones profesionales.", cls: "bg-sun-soft" },
];

function Landing() {
  return (
    <div className="min-h-screen bg-grid-soft">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <Button asChild variant="ghost"><Link to="/auth">Entrar</Link></Button>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20">
        <section className="py-8 md:py-16">
          <div className="space-y-6">
            <span className="inline-flex rounded-full bg-sun-soft px-3 py-1 text-xs font-bold text-sun-foreground">Acceso por invitación</span>
            <h1 className="text-4xl font-extrabold leading-tight text-navy sm:text-6xl">English <span className="text-primary">Moves</span></h1>
            <p className="max-w-lg text-lg text-muted-foreground">
              Inglés para tu vida y tu trabajo. Tres espacios con cursos y ejercicios preparados, audio y repaso según tu progreso.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild className="h-14 rounded-full px-7 text-base font-bold"><Link to="/auth">Entrar con mi correo autorizado <ArrowRight className="h-5 w-5" /></Link></Button>
            </div>
            <p className="max-w-lg text-sm text-muted-foreground">Solo puedes acceder si la administradora ha añadido tu correo. Si es tu primera vez, crea tu contraseña en la pantalla de acceso.</p>
            <div className="flex flex-wrap gap-4 text-sm font-semibold text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><Headphones className="h-4 w-4 text-primary" /> Escucha y repite</span>
              <span className="inline-flex items-center gap-1.5"><Mic className="h-4 w-4 text-mint" /> Practica con Emma</span>
              <span className="inline-flex items-center gap-1.5"><Target className="h-4 w-4 text-sun" /> Repaso inteligente</span>
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {blocks.map((b) => (
            <article key={b.title} className={`rounded-3xl p-6 ${b.cls}`}>
              <img src={b.img} alt="" width={420} height={420} loading="lazy" className="mx-auto h-36 w-36 object-contain" />
              <h2 className="mt-3 text-xl font-extrabold text-navy">{b.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{b.text}</p>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
