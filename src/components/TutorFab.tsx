import { useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Lightbulb, Loader2, Send, X } from "lucide-react";
import { askTutor } from "@/lib/ai.functions";
import { BLOCKS, type Block } from "@/lib/learning";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { SaveNoteButton } from "./NotesFab";

type Turn = { role: "user" | "assistant"; text: string };

/** Screens with exercises. Exams and level tests are left out on purpose: no help while being assessed. */
export function isExerciseScreen(path: string) {
  return /^\/(course|daily|work|unit)\//.test(path) || /^\/block\/[a-z]+\/review$/.test(path);
}

/** Text the student has in view right now (plus what they typed), so they never have to copy the exercise. */
function readScreen(): string {
  const root = document.querySelector("[data-tutor-screen]");
  if (!root) return "";
  const h = window.innerHeight;
  const seen = (el: Element) => {
    const r = el.getBoundingClientRect();
    return r.height > 0 && r.bottom > 0 && r.top < h;
  };
  const parts: string[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let last: Element | null = null;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n.textContent?.replace(/\s+/g, " ").trim();
    const el = n.parentElement;
    if (!t || !el || !seen(el)) continue;
    parts.push(el === last ? t : `\n${t}`);
    last = el;
  }
  root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input[type=text], input:not([type]), textarea").forEach((f) => {
    if (f.value.trim() && seen(f)) parts.push(`\n[Respuesta escrita por el alumno: ${f.value.trim()}]`);
  });
  return parts.join(" ").trim().slice(0, 3500);
}

const QUICK = [
  { label: "¿Qué significa…?", fill: "¿Qué significa " },
  { label: "¿Por qué esta opción y no otra?", ask: "¿Por qué se usa esta opción y no otra en este ejercicio?" },
  { label: "Explícame la regla", ask: "Explícame la regla o el concepto que se practica en este ejercicio." },
];

/** Doubts tutor of the current study space: translate a word or explain an exercise without leaving it. The thread lives only while the screen is open. */
export function TutorFab({ block }: { block: Block }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [picked, setPicked] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const ask = useServerFn(askTutor);

  const send = useMutation({
    mutationFn: (v: { question: string; screen: string; history: Turn[] }) => ask({ data: { block, ...v } }),
    onSuccess: (r) => {
      if (r.error) setError(r.error);
      else setTurns((t) => [...t, { role: "assistant", text: r.answer }]);
    },
    onError: () => setError("El tutor no ha podido responder. Inténtalo de nuevo."),
  });

  // A new exercise screen starts a clean thread.
  useEffect(() => {
    setTurns([]);
    setError(null);
    setOpen(false);
  }, [path]);
  useEffect(() => {
    const scroll = scrollRef.current;
    if (scroll) scroll.scrollTop = scroll.scrollHeight;
  }, [turns, send.isPending]);

  useEffect(() => {
    if (!open) return;
    const viewport = window.visualViewport;
    const update = () => {
      panelRef.current?.style.setProperty("--tutor-height", `${viewport?.height ?? window.innerHeight}px`);
      panelRef.current?.style.setProperty("--tutor-top", `${viewport?.offsetTop ?? 0}px`);
    };
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [open]);

  if (!isExerciseScreen(path)) return null;

  function submit(question: string) {
    const q = question.trim().slice(0, 500);
    if (!q || send.isPending) return;
    setError(null);
    setText("");
    setPicked("");
    const history = turns.slice(-4).map((t) => ({ role: t.role, text: t.text.slice(0, 1500) }));
    setTurns((t) => [...t, { role: "user", text: q }]);
    send.mutate({ question: q, screen: readScreen(), history });
  }

  function toggle() {
    // A word the student has highlighted in the exercise becomes a one-tap question.
    const sel = window.getSelection()?.toString().replace(/\s+/g, " ").trim() ?? "";
    setPicked(!open && sel.length > 0 && sel.length <= 80 ? sel : "");
    setOpen((o) => !o);
  }

  return (
    <>
      <Button
        onMouseDown={(e) => e.preventDefault()}
        onClick={toggle}
        aria-label="Abrir el tutor de dudas"
        className="fixed bottom-28 right-3 z-40 flex h-12 w-12 items-center justify-center gap-1.5 rounded-full bg-navy text-sm font-extrabold text-navy-foreground shadow-float transition sm:bottom-[17.5rem] sm:right-0 sm:h-auto sm:w-auto sm:rounded-l-2xl sm:rounded-r-none sm:px-2.5 sm:py-3 sm:hover:pr-4"
      >
        <Lightbulb className="h-5 w-5 text-sun" />
        <span className="hidden rotate-180 [writing-mode:vertical-rl] sm:inline">Dudas</span>
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent
        ref={panelRef}
        className="top-[var(--tutor-top,0px)] bottom-auto flex h-[var(--tutor-height,100dvh)] max-h-dvh w-[min(24rem,calc(100vw-0.75rem))] min-h-0 flex-col gap-0 overflow-hidden border-l bg-card p-0 shadow-float sm:max-w-none [&>button]:hidden"
        onOpenAutoFocus={(e) => { e.preventDefault(); closeRef.current?.focus(); }}
        onCloseAutoFocus={(e) => { e.preventDefault(); document.querySelector<HTMLButtonElement>('[aria-label="Abrir el tutor de dudas"]')?.focus(); }}
      >
        <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="min-w-0">
            <SheetTitle className="flex items-center gap-2 text-base font-extrabold text-navy"><Lightbulb className="h-5 w-5 shrink-0 text-primary" /> Tutor de dudas</SheetTitle>
            <SheetDescription className="truncate text-xs text-muted-foreground">{BLOCKS[block].name} · sobre el ejercicio que tienes abierto</SheetDescription>
          </div>
          <Button ref={closeRef} variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Cerrar tutor de dudas" className="h-11 w-11 shrink-0 rounded-full"><X className="h-5 w-5" /></Button>
        </div>

        <div ref={scrollRef} role="log" aria-live="polite" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 [overflow-wrap:anywhere]">
          {turns.length === 0 && (
            <p className="rounded-2xl bg-cobalt-soft p-3 text-sm text-navy">
              Pregúntame una palabra que no entiendas o por qué se usa una cosa y no otra. Ya veo el ejercicio que tienes delante, no hace falta que lo copies.
            </p>
          )}
          {turns.map((t, i) =>
            t.role === "user" ? (
              <p key={i} className="ml-8 rounded-2xl rounded-br-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">{t.text}</p>
            ) : (
              <div key={i} className="mr-4 rounded-2xl rounded-bl-md bg-muted px-3 py-2 text-sm text-navy">
                <p className="whitespace-pre-wrap">{t.text}</p>
                <SaveNoteButton
                  text={`${turns[i - 1]?.text ?? "Duda"}\n${t.text}`}
                  source="tutor"
                  label="Tutor de dudas"
                  className="-ml-2 mt-1"
                />
              </div>
            ),
          )}
          {send.isPending && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Pensando…</p>}
          {error && <p role="alert" className="rounded-2xl bg-destructive/10 p-3 text-sm font-medium text-destructive">{error}</p>}
        </div>

        <div className="shrink-0 space-y-2 border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex gap-1.5 overflow-x-auto overscroll-contain pb-1">
            {picked && (
              <Button onClick={() => submit(`¿Qué significa «${picked}» aquí?`)} className="max-w-full shrink-0 truncate rounded-full bg-sun px-3 py-1.5 text-xs font-bold text-sun-foreground">
                ¿Qué significa «{picked}»?
              </Button>
            )}
            {QUICK.map((q) => (
              <Button
                key={q.label}
                onClick={() => {
                  if (q.ask) return submit(q.ask);
                  setText(q.fill ?? "");
                  inputRef.current?.focus();
                }}
                variant="outline"
                className="shrink-0 rounded-full border bg-background px-3 py-1.5 text-xs font-bold text-navy hover:bg-muted"
              >
                {q.label}
              </Button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit(text);
            }}
            className="flex items-end gap-2"
          >
            <textarea
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit(text);
                }
              }}
              rows={2}
              maxLength={500}
              placeholder="Escribe tu duda…"
              className="min-w-0 flex-1 resize-none rounded-2xl border-2 bg-background p-3 text-base outline-hidden focus:border-primary"
            />
            <Button type="submit" disabled={!text.trim() || send.isPending} aria-label="Enviar duda" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-50">
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </SheetContent>
      </Sheet>
    </>
  );
}
