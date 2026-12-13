// Free, on-device English voice and speech recognition (no AI calls). Browser only: call from event handlers or effects.

const PREFERRED = [/natural/i, /neural/i, /premium/i, /enhanced/i, /siri/i, /google us english/i, /google uk english female/i, /samantha/i, /ava/i, /allison/i, /aria/i, /jenny/i, /libby/i, /sonia/i, /daniel/i, /karen/i, /google/i];

/** Best English voice the device offers: natural/neural voices first, then well-known system voices, US before UK. */
export function pickEnglishVoice(voices: SpeechSynthesisVoice[], accent: "US" | "GB" = "US") {
  const en = voices.filter((v) => /^en([-_]|$)/i.test(v.lang));
  if (!en.length) return null;
  const rank = (v: SpeechSynthesisVoice) => {
    const i = PREFERRED.findIndex((re) => re.test(v.name));
    const quality = i < 0 ? PREFERRED.length : i;
    const first = accent === "GB" ? /en[-_]GB/i : /en[-_]US/i;
    const second = accent === "GB" ? /en[-_]US/i : /en[-_]GB/i;
    const place = first.test(v.lang) ? 0 : second.test(v.lang) ? 1 : 2;
    // Asked for British: the accent decides first, then the quality of the voice.
    return accent === "GB" ? place * 100 + quality : quality * 10 + place;
  };
  return [...en].sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

let token = 0;
let currentEnd: ((completed: boolean) => void) | undefined;
// Keep the utterance alive: some mobile engines lose callbacks if it is collected.
let currentUtterance: SpeechSynthesisUtterance | undefined;
let startTimer: number | undefined;

function release(completed = false) {
  if (startTimer !== undefined) window.clearTimeout(startTimer);
  startTimer = undefined;
  currentUtterance = undefined;
  const end = currentEnd;
  currentEnd = undefined;
  end?.(completed);
}

export function canSpeak() {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

export function stopSpeaking() {
  token++;
  release();
  if (canSpeak()) window.speechSynthesis.cancel();
}

type SpeakOptions = {
  rate?: number;
  onStart?: () => void;
  onEnd?: (completed: boolean) => void;
  onError?: (message: string) => void;
  accent?: "US" | "GB";
};

/** Start synchronously inside the tap, even before voiceschanged (required by mobile browsers). */
export async function speakEnglish(text: string, opts: SpeakOptions = {}) {
  if (!canSpeak()) {
    opts.onError?.("Este navegador no permite reproducir la voz. Prueba a abrir English Moves en Safari o Chrome.");
    opts.onEnd?.(false);
    return false;
  }
  const ss = window.speechSynthesis;
  const mine = ++token;
  release();
  currentEnd = opts.onEnd;
  const parts = text.replace(/\s+/g, " ").match(/[^.!?…]+[.!?…]*\s*/g)?.map((p) => p.trim()).filter(Boolean) ?? [];
  let i = 0;
  let failed = false;
  const fail = () => {
    if (mine !== token || failed) return;
    failed = true;
    token++;
    release();
    ss.cancel();
    opts.onError?.("No se ha podido iniciar el sonido. Comprueba el volumen multimedia y vuelve a pulsar Escuchar.");
  };
  const next = () => {
    if (mine !== token) return;
    const part = parts[i++];
    if (!part) {
      release(true);
      return;
    }
    // Use available voices without awaiting: lang lets the device choose when the list is still empty.
    const voice = pickEnglishVoice(ss.getVoices(), opts.accent ?? "US");
    const u = new SpeechSynthesisUtterance(part);
    currentUtterance = u;
    u.lang = voice?.lang ?? (opts.accent === "GB" ? "en-GB" : "en-US");
    if (voice) u.voice = voice;
    u.rate = opts.rate ?? 0.95;
    u.onstart = () => {
      if (mine !== token) return;
      if (startTimer !== undefined) window.clearTimeout(startTimer);
      startTimer = undefined;
      opts.onStart?.();
    };
    u.onend = () => {
      if (mine !== token) return;
      if (startTimer !== undefined) window.clearTimeout(startTimer);
      startTimer = undefined;
      try { next(); } catch { fail(); }
    };
    u.onerror = fail;
    startTimer = window.setTimeout(fail, 8000);
    ss.speak(currentUtterance);
  };
  try {
    ss.cancel();
    if (ss.paused) ss.resume();
    next();
    return !failed;
  } catch {
    fail();
    return false;
  }
}

type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

export function recognitionSupported() {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return !!(w["SpeechRecognition"] ?? w["webkitSpeechRecognition"]);
}

/** Listens once in English with the browser's own recognition and reports every alternative it heard. */
export function listenEnglish(handlers: { onResult: (alternatives: string[]) => void; onError: (code: string) => void; onEnd: () => void }) {
  const w = window as unknown as Record<string, unknown>;
  const Ctor = (w["SpeechRecognition"] ?? w["webkitSpeechRecognition"]) as (new () => Recognition) | undefined;
  if (!Ctor) return null;
  const r = new Ctor();
  r.lang = "en-US";
  r.interimResults = false;
  r.maxAlternatives = 3;
  r.continuous = false;
  r.onresult = (e) => {
    const out: string[] = [];
    for (let i = 0; i < e.results.length; i++) {
      const res = e.results[i];
      if (!res) continue;
      for (let k = 0; k < res.length; k++) {
        const t = res[k]?.transcript?.trim();
        if (t) out.push(t);
      }
    }
    if (out.length) handlers.onResult(out);
  };
  r.onerror = (e) => handlers.onError(e.error);
  r.onend = handlers.onEnd;
  r.start();
  return r;
}
