// Free, on-device English voice and speech recognition (no AI calls). Browser only: call from event handlers or effects.

const PREFERRED = [/natural/i, /neural/i, /premium/i, /enhanced/i, /siri/i, /google us english/i, /google uk english female/i, /samantha/i, /ava/i, /allison/i, /aria/i, /jenny/i, /libby/i, /sonia/i, /daniel/i, /karen/i, /google/i];

/** Best English voice the device offers: natural/neural voices first, then well-known system voices, US before UK. */
export function pickEnglishVoice(voices: SpeechSynthesisVoice[], accent: "US" | "GB" = "US") {
  const en = voices.filter((v) => /^en([-_]|$)/i.test(v.lang));
  if (!en.length) return null;
  const rank = (v: SpeechSynthesisVoice) => {
    const i = PREFERRED.findIndex((re) => re.test(v.name));
    const quality = i < 0 ? PREFERRED.length : i;
    const [first, second] = accent === "GB" ? [/en[-_]GB/i, /en[-_]US/i] : [/en[-_]US/i, /en[-_]GB/i];
    const place = first!.test(v.lang) ? 0 : second!.test(v.lang) ? 1 : 2;
    // Asked for British: the accent decides first, then the quality of the voice.
    return accent === "GB" ? place * 100 + quality : quality * 10 + place;
  };
  return [...en].sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const ss = window.speechSynthesis;
  const now = ss.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => resolve(ss.getVoices());
    ss.addEventListener("voiceschanged", done, { once: true });
    window.setTimeout(done, 700);
  });
}

let token = 0;
let currentEnd: (() => void) | undefined;

/** Tells whoever was speaking that it has stopped (finished, stopped or replaced by another button). */
function release() {
  const end = currentEnd;
  currentEnd = undefined;
  end?.();
}

export function canSpeak() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function stopSpeaking() {
  token++;
  release();
  if (canSpeak()) window.speechSynthesis.cancel();
}

/** Reads English text aloud sentence by sentence (long single utterances get cut off on some browsers). */
export async function speakEnglish(text: string, opts: { rate?: number; onEnd?: () => void; accent?: "US" | "GB" } = {}) {
  if (!canSpeak()) {
    opts.onEnd?.();
    return false;
  }
  const ss = window.speechSynthesis;
  const mine = ++token;
  release();
  currentEnd = opts.onEnd;
  ss.cancel();
  const voice = pickEnglishVoice(await loadVoices(), opts.accent ?? "US");
  if (mine !== token) return false;
  const parts = text.replace(/\s+/g, " ").match(/[^.!?…]+[.!?…]*\s*/g)?.map((p) => p.trim()).filter(Boolean) ?? [text];
  let i = 0;
  const next = () => {
    if (mine !== token) return;
    const part = parts[i++];
    if (!part) {
      release();
      return;
    }
    const u = new SpeechSynthesisUtterance(part);
    u.lang = voice?.lang ?? (opts.accent === "GB" ? "en-GB" : "en-US");
    if (voice) u.voice = voice;
    u.rate = opts.rate ?? 0.95;
    u.onend = next;
    u.onerror = () => {
      if (mine === token) release();
    };
    ss.speak(u);
  };
  next();
  return true;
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
