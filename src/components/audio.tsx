import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, RotateCcw, Square, Volume2, AlertTriangle, ThumbsUp, Repeat } from "lucide-react";
import { pronunciationScore } from "@/lib/learning";
import { listenEnglish, recognitionSupported, speakEnglish, stopSpeaking } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

/** Big, thumb-friendly "listen" button. Uses the best English voice of the device (free, no AI). */
export function ListenButton({
  text,
  label,
  size = "md",
  className,
  accent,
}: {
  text: string;
  label?: string;
  accent?: "US" | "GB";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const [playing, setPlaying] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  function play(e?: React.MouseEvent) {
    e?.stopPropagation();
    if (playing) {
      stopSpeaking();
      setPlaying(false);
      return;
    }
    setPlaying(true);
    void speakEnglish(text, { onEnd: () => alive.current && setPlaying(false), onError: (message) => { if (alive.current) toast.error(message); }, ...(accent ? { accent } : {}) }).then((ok) => {
      if (!ok && alive.current) setPlaying(false);
    });
  }

  const dims = size === "sm" ? "h-9 w-9" : size === "lg" ? "h-14 w-14" : "h-11 w-11";
  return (
    <Button
      type="button"
      onClick={play}
      aria-label={label ?? `Escuchar: ${text}`}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-primary text-primary-foreground shadow-soft transition active:scale-95",
        label ? "h-11 px-4 text-sm font-semibold" : dims,
        playing && "bg-mint",
        className,
      )}
    >
      <Volume2 className={cn("h-5 w-5", playing && "animate-pulse")} />
      {label && <span>{label}</span>}
    </Button>
  );
}

type MicState = "idle" | "recording" | "done" | "denied" | "unsupported" | "error";

/** Read-aloud check with the browser's own speech recognition (free). Without it, the student rates the reading. */
export function ReadAloud({
  expected,
  onResult,
  className,
}: {
  expected: string;
  onResult?: (r: { text: string; score: number }) => void;
  className?: string;
}) {
  const [state, setState] = useState<MicState>("idle");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ text: string; score: number } | null>(null);
  const rec = useRef<{ stop: () => void; abort: () => void } | null>(null);
  const got = useRef(false);

  useEffect(() => {
    if (!recognitionSupported()) setState("unsupported");
    return () => rec.current?.abort();
  }, []);

  function finish(res: { text: string; score: number }) {
    setResult(res);
    setState("done");
    onResult?.(res);
  }

  function start() {
    setError("");
    setResult(null);
    got.current = false;
    stopSpeaking();
    try {
      rec.current = listenEnglish({
        onResult: (alts) => {
          got.current = true;
          const best = alts.map((text) => ({ text, score: pronunciationScore(text, expected) })).sort((a, b) => b.score - a.score)[0]!;
          finish(best);
        },
        onError: (code) => {
          got.current = true;
          if (code === "not-allowed" || code === "service-not-allowed") setState("denied");
          else if (code === "no-speech") {
            setError("No hemos oído nada. Habla más cerca del micrófono.");
            setState("error");
          } else if (code === "audio-capture") {
            setError("No encontramos ningún micrófono en este dispositivo.");
            setState("error");
          } else if (code === "aborted") setState("idle");
          else {
            setError("No se pudo reconocer la voz. Comprueba tu conexión e inténtalo de nuevo.");
            setState("error");
          }
        },
        onEnd: () => {
          if (!got.current) {
            setError("No hemos oído nada. Habla más cerca del micrófono.");
            setState("error");
          }
        },
      });
      if (!rec.current) setState("unsupported");
      else setState("recording");
    } catch {
      setError("No se pudo acceder al micrófono. Puede que otra app lo esté usando.");
      setState("error");
    }
  }

  const retry = (
    <button type="button" onClick={start} className="inline-flex h-11 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-semibold text-secondary-foreground active:scale-95">
      <RotateCcw className="h-4 w-4" /> Reintentar
    </button>
  );

  return (
    <div className={cn("rounded-2xl border bg-card p-4", className)} aria-live="polite">
      {state === "idle" && (
        <button type="button" onClick={start} className="flex w-full items-center justify-center gap-3 rounded-2xl bg-navy py-4 text-base font-bold text-navy-foreground active:scale-[0.98]">
          <Mic className="h-6 w-6" /> Pulsa y lee en voz alta
        </button>
      )}
      {state === "recording" && (
        <button type="button" onClick={() => rec.current?.stop()} className="flex w-full items-center justify-center gap-3 rounded-2xl bg-destructive py-4 text-base font-bold text-destructive-foreground active:scale-[0.98]">
          <span className="relative flex h-3 w-3"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive-foreground opacity-75" /><span className="relative inline-flex h-3 w-3 rounded-full bg-destructive-foreground" /></span>
          Te escucho… Pulsa para terminar <Square className="h-5 w-5" />
        </button>
      )}
      {state === "denied" && (
        <div className="space-y-3 text-sm">
          <p className="flex items-start gap-2 font-semibold text-destructive"><MicOff className="mt-0.5 h-5 w-5 shrink-0" /> Permiso de micrófono denegado</p>
          <p className="text-muted-foreground">Activa el micrófono para esta web: toca el icono del candado o “aA” junto a la dirección, permite el micrófono y vuelve a intentarlo.</p>
          {retry}
        </div>
      )}
      {state === "unsupported" && (
        <div className="space-y-3 text-sm">
          <p className="flex items-start gap-2 text-muted-foreground"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-sun" /> Este navegador no reconoce la voz. Léelo en voz alta, compáralo con el audio y dinos cómo te ha salido.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => finish({ text: expected, score: 100 })} className="inline-flex h-11 items-center gap-2 rounded-full bg-mint-soft px-4 font-semibold text-accent-foreground"><ThumbsUp className="h-4 w-4" /> Me ha salido bien</button>
            <button type="button" onClick={() => finish({ text: "", score: 40 })} className="inline-flex h-11 items-center gap-2 rounded-full bg-sun-soft px-4 font-semibold text-sun-foreground"><Repeat className="h-4 w-4" /> Tengo que repetirlo</button>
          </div>
        </div>
      )}
      {state === "error" && (
        <div className="space-y-3 text-sm">
          <p className="flex items-start gap-2 font-semibold text-destructive"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /> {error}</p>
          {retry}
        </div>
      )}
      {state === "done" && result && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold">Pronunciación</p>
            <span className={cn("rounded-full px-3 py-1 text-sm font-bold", result.score >= 80 ? "bg-mint-soft text-accent-foreground" : result.score >= 50 ? "bg-sun-soft text-sun-foreground" : "bg-destructive/10 text-destructive")}>
              {result.score}%
            </span>
          </div>
          {result.text && <p className="text-sm text-muted-foreground">Hemos entendido: <span className="font-medium text-foreground">“{result.text}”</span></p>}
          <p className="text-sm">{result.score >= 80 ? "¡Muy bien! Se te entiende perfectamente." : result.score >= 50 ? "Bien, pero algunas palabras no se reconocieron. Escucha y repite." : "Vuelve a escuchar el modelo e inténtalo otra vez despacio."}</p>
          {recognitionSupported() && retry}
        </div>
      )}
    </div>
  );
}

/** Small microphone button that dictates English into a text field; hidden where the browser cannot recognise speech. */
export function DictateButton({ onText, className }: { onText: (text: string) => void; className?: string }) {
  const [ok, setOk] = useState(false);
  const [on, setOn] = useState(false);
  const rec = useRef<{ stop: () => void; abort: () => void } | null>(null);
  useEffect(() => {
    setOk(recognitionSupported());
    return () => rec.current?.abort();
  }, []);
  if (!ok) return null;
  function toggle() {
    if (on) {
      rec.current?.stop();
      return;
    }
    stopSpeaking();
    try {
      rec.current = listenEnglish({ onResult: (alts) => alts[0] && onText(alts[0]), onError: () => setOn(false), onEnd: () => setOn(false) });
      setOn(!!rec.current);
    } catch {
      setOn(false);
    }
  }
  return (
    <button type="button" onClick={toggle} aria-pressed={on} className={cn("inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-bold active:scale-95", on ? "bg-destructive text-destructive-foreground" : "bg-navy text-navy-foreground", className)}>
      <Mic className={cn("h-4 w-4", on && "animate-pulse")} /> {on ? "Te escucho… pulsa para parar" : "Dictar en voz alta"}
    </button>
  );
}
