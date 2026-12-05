// Server-side gates for server functions: signed in AND allowed by an administrator (the page guard alone protects nothing).
import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { hasAccess, isAdmin } from "./access";

/** Student or administrator. */
export const requireAccess = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const { data } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    const roles = (data ?? []).map((r) => r.role as string);
    if (!hasAccess(roles)) throw new Error("Tu correo todavía no tiene acceso a English Moves.");
    return next({ context: { roles } });
  });

/** Administrator only. */
export const requireAdmin = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const { data } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    const roles = (data ?? []).map((r) => r.role as string);
    if (!isAdmin(roles)) throw new Error("Solo la administradora puede hacer esto.");
    return next({ context: { roles } });
  });
