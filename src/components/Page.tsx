import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Logo } from "./Logo";
import { useSpace } from "@/hooks/use-space";
import { cn } from "@/lib/utils";

export function Page({ title, subtitle, children, action, back }: { title?: string; subtitle?: string; children: ReactNode; action?: ReactNode; back?: boolean }) {
  // Inside a study space the top strip already says where you are: no logo, the lesson gets the screen.
  const space = useSpace();
  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-6">
      {space ? (
        action && <div className="mb-2 flex justify-end">{action}</div>
      ) : (
        <div className="mb-4 flex items-center justify-between gap-3">
          <Logo compact />
          {action}
        </div>
      )}
      {back && <Link to="/home" className="mb-3 inline-flex items-center gap-1 text-sm font-bold text-primary"><ArrowLeft className="h-4 w-4" /> Volver al inicio</Link>}
      {title && (
        <div className="mb-5">
          <h1 className="text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted-foreground sm:text-base">{subtitle}</p>}
        </div>
      )}
      {children}
    </div>
  );
}

export function Loading({ label = "Cargando…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-20 text-muted-foreground">
      <Loader2 className="h-5 w-5 animate-spin" /> {label}
    </div>
  );
}

export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="rounded-3xl border-2 border-dashed p-8 text-center">
      <p className="text-lg font-bold text-navy">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

/**
 * Wraps the action that appears after answering ("Siguiente", "Continuar"): it scrolls into view above the
 * bottom dock, so on a phone the student never has to hunt for it.
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, []);
  return <div ref={ref} className={cn("scroll-mb-40 scroll-mt-32", className)}>{children}</div>;
}
