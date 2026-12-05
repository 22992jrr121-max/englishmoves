import { useRouterState } from "@tanstack/react-router";
import { useUnits } from "@/lib/data";
import { isBlock, type Block } from "@/lib/learning";

const KEY = "em-last-space";

/** The study space of the current screen, or null outside any space (home, profile, onboarding). */
export function useSpace(): Block | null {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const units = useUnits();
  const m = path.match(/^\/block\/([a-z]+)/);
  if (m && isBlock(m[1])) return m[1];
  if (path.startsWith("/course/") || path.startsWith("/exam")) return "general";
  if (path.startsWith("/daily/") || path.startsWith("/daily-")) return "daily";
  if (path.startsWith("/work/") || path.startsWith("/work-")) return "work";
  const u = path.match(/^\/unit\/([0-9a-f-]{36})/);
  if (u) {
    const b = units.data?.find((x) => x.id === u[1])?.block;
    return isBlock(b) ? b : null;
  }
  return null;
}

export function rememberSpace(block: Block) {
  try {
    localStorage.setItem(KEY, block);
  } catch {
    // storage unavailable: old links simply fall back to the space picker
  }
}

export function lastSpace(): Block | null {
  try {
    const b = localStorage.getItem(KEY);
    return isBlock(b) ? b : null;
  } catch {
    return null;
  }
}
