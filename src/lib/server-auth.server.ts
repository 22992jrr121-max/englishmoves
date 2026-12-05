// Verifies a Supabase access token from a raw request/WebSocket, checks the user is allowed in, and returns an RLS-scoped client.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { hasAccess } from "./access";

export async function verifyAccessToken(token: string | null | undefined) {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key || !token || token.split(".").length !== 3) return null;
  const supabase = createClient<Database>(url, key, {
    global: {
      headers: { Authorization: `Bearer ${token}` },
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return null;
  // Signed in is not enough: the email must have been allowed by an administrator (student or admin role).
  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
  if (!hasAccess((roles ?? []).map((r) => r.role))) return null;
  return { supabase, userId: data.user.id };
}

export function bearer(request: Request) {
  const h = request.headers.get("authorization") ?? "";
  return h.startsWith("Bearer ") ? h.slice(7) : null;
}
