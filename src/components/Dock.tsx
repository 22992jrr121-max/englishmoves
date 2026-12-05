import { Link, useRouterState } from "@tanstack/react-router";
import { Phone } from "lucide-react";
import progress from "@/assets/dock-progress.png";
import review from "@/assets/dock-review.png";
import notes from "@/assets/dock-notes.png";
import emma from "@/assets/emma.png";
import { BLOCKS, type Block } from "@/lib/learning";
import { blockStyle } from "./SpaceBar";
import { cn } from "@/lib/utils";

const ITEMS = [
  { to: "/block/$block", key: "", label: "Lecciones", hint: "Las unidades de este espacio" },
  { to: "/block/$block/review", key: "review", label: "Repaso", hint: "Solo lo aprendido aquí", img: review },
  { to: "/block/$block/chat", key: "chat", label: "Emma", hint: "Chatea sobre este tema", img: emma },
  { to: "/block/$block/speaking", key: "speaking", label: "Llamar", hint: "Speaking en directo" },
  { to: "/block/$block/notes", key: "notes", label: "Libreta", hint: "Tus notas de este espacio", img: notes },
  { to: "/block/$block/progress", key: "progress", label: "Progreso", hint: "Tu avance en este espacio", img: progress },
] as const;

/** Floating bubble dock of the current study space: bubbles grow on hover (desktop); tap to navigate on mobile. */
export function Dock({ block }: { block: Block }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const section = path.match(/^\/block\/[a-z]+\/([a-z]+)/)?.[1] ?? "";
  const current = section === "history" ? "progress" : section;
  return (
    <nav
      aria-label={`Navegación de ${BLOCKS[block].name}`}
      className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-2 pb-[max(0.6rem,env(safe-area-inset-bottom))]"
    >
      <ul className="flex items-end gap-1 rounded-full border bg-card/90 px-2.5 py-2 shadow-float backdrop-blur-md sm:gap-3 sm:px-4">
        {ITEMS.map((it) => {
          const active = current === it.key;
          return (
            <li key={it.to} className="group relative flex flex-col items-center">
              <span className="pointer-events-none absolute bottom-full mb-3 hidden w-max max-w-44 scale-90 rounded-xl bg-navy px-3 py-2 text-center opacity-0 transition duration-200 group-hover:scale-100 group-hover:opacity-100 sm:block">
                <span className="block text-sm font-bold text-navy-foreground">{it.label}</span>
                <span className="block text-xs text-navy-foreground/75">{it.hint}</span>
              </span>
              <Link
                to={it.to}
                params={{ block }}
                aria-label={it.label}
                className={cn(
                  "flex h-12 w-12 origin-bottom items-center justify-center overflow-hidden rounded-full border-2 bg-background transition-all duration-300 ease-out sm:h-14 sm:w-14 sm:group-hover:-translate-y-2 sm:group-hover:scale-[1.45]",
                  active ? "border-primary bg-cobalt-soft" : "border-transparent",
                )}
              >
                {it.key === "speaking" ? (
                  <Phone className="h-6 w-6 text-primary" />
                ) : (
                  <img src={"img" in it ? it.img : blockStyle[block].img} alt="" width={192} height={192} className={cn("object-contain", it.key === "chat" ? "h-full w-full object-cover" : "h-9 w-9 sm:h-10 sm:w-10")} />
                )}
              </Link>
              <span className={cn("mt-0.5 text-[11px] font-semibold sm:hidden", active ? "text-primary" : "text-muted-foreground")}>
                {it.label}
              </span>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
