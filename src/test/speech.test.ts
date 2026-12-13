import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pickEnglishVoice, speakEnglish, stopSpeaking } from "@/lib/speech";

class Utterance {
  lang = "";
  rate = 1;
  voice: SpeechSynthesisVoice | null = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}
let spoken: Utterance[];
const synthesis = { getVoices: vi.fn((): SpeechSynthesisVoice[] => []), speak: vi.fn((u: Utterance) => spoken.push(u)), cancel: vi.fn(), resume: vi.fn(), paused: false };

beforeEach(() => {
  vi.useFakeTimers();
  spoken = [];
  vi.clearAllMocks();
  synthesis.paused = false;
  synthesis.getVoices.mockReturnValue([]);
  vi.stubGlobal("speechSynthesis", synthesis);
  vi.stubGlobal("SpeechSynthesisUtterance", Utterance);
});
afterEach(() => { stopSpeaking(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("Device pronunciation", () => {
  it("starts inside the tap even when the mobile voice list is empty", async () => {
    const result = speakEnglish("career", { accent: "GB" });
    expect(synthesis.speak).toHaveBeenCalledTimes(1);
    expect(spoken[0]?.text).toBe("career");
    expect(spoken[0]?.lang).toBe("en-GB");
    expect(await result).toBe(true);
  });
  it("reports engine failure and allows another tap", async () => {
    const onError = vi.fn();
    const onEnd = vi.fn();
    await speakEnglish("career", { onError, onEnd });
    spoken[0]?.onerror?.();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith(false);
    await speakEnglish("career");
    expect(synthesis.speak).toHaveBeenCalledTimes(2);
  });
  it("reports a silent engine that never starts", async () => {
    const onError = vi.fn();
    await speakEnglish("career", { onError });
    vi.advanceTimersByTime(8000);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(synthesis.cancel).toHaveBeenCalledTimes(2);
  });
  it("does not report failure after playback has started", async () => {
    const onError = vi.fn();
    await speakEnglish("career", { onError });
    spoken[0]?.onstart?.();
    vi.advanceTimersByTime(10000);
    expect(onError).not.toHaveBeenCalled();
  });
  it("stopping prevents late callbacks from speaking the next sentence", async () => {
    const onEnd = vi.fn();
    await speakEnglish("First sentence. Second sentence.", { onEnd });
    const first = spoken[0];
    stopSpeaking();
    first?.onend?.();
    expect(synthesis.speak).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith(false);
  });
  it("marks completion only after every sentence finishes", async () => {
    const onEnd = vi.fn();
    await speakEnglish("First sentence. Second sentence.", { onEnd });
    spoken[0]?.onend?.();
    expect(onEnd).not.toHaveBeenCalled();
    expect(spoken[1]?.text).toBe("Second sentence.");
    spoken[1]?.onend?.();
    expect(onEnd).toHaveBeenCalledWith(true);
  });
  it("prefers a British voice for British listening", () => {
    const gb = { lang: "en-GB", name: "Daniel" } as SpeechSynthesisVoice;
    const us = { lang: "en-US", name: "Google US English" } as SpeechSynthesisVoice;
    expect(pickEnglishVoice([us, gb], "GB")).toBe(gb);
  });
});
