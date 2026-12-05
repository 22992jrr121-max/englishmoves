// Server-safe (relative imports only: the dev voice relay loads this outside the app bundle).
import index from "../content/work/index.json";

/** What Emma and the live calls are told about the student's job: the chosen area, or the older free-text description. */
export function jobOf(profile: { work_area?: string | null; job_description?: string | null } | null | undefined) {
  return index.areas.find((a) => a.id === profile?.work_area)?.job_en ?? (profile?.job_description || "unknown");
}
