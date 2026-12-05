import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdmin } from "./access-middleware";
import { accountState, grantsStudent, isValidEmail, normalizeEmail, removalBlocked, type AccountState } from "./access";

export type AllowedPerson = {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  note: string | null;
  created_at: string;
  state: AccountState;
  last_sign_in: string | null;
  admin: boolean;
};

const text = (max: number) => z.string().trim().max(max);
const details = { full_name: text(120), phone: text(40), note: text(500) };
const orNull = (s: string) => (s ? s : null);

/** Accounts by email (the allowed list is small: one page of the auth directory is enough). */
async function accounts() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw new Error("No se pudo leer el estado de las cuentas.");
  const byEmail = new Map(data.users.filter((u) => u.email).map((u) => [normalizeEmail(u.email!), { id: u.id, confirmed: !!u.email_confirmed_at, last_sign_in: u.last_sign_in_at ?? null }]));
  return { supabaseAdmin, byEmail };
}

export const listAllowed = createServerFn({ method: "GET" })
  .middleware([requireAdmin])
  .handler(async ({ context }): Promise<AllowedPerson[]> => {
    const { data: rows, error } = await context.supabase.from("allowed_emails").select("id, email, full_name, phone, note, created_at").order("created_at", { ascending: true });
    if (error) throw new Error("No se pudo cargar la lista.");
    const { supabaseAdmin, byEmail } = await accounts();
    const { data: admins } = await supabaseAdmin.from("user_roles").select("user_id").eq("role", "admin");
    const adminIds = new Set((admins ?? []).map((r) => r.user_id));
    return rows.map((r) => {
      const acc = byEmail.get(r.email);
      return { ...r, state: accountState(acc), last_sign_in: acc?.last_sign_in ?? null, admin: !!acc && adminIds.has(acc.id) };
    });
  });

export const addAllowed = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d) => z.object({ email: z.string().max(254).refine(isValidEmail, "Correo no válido"), ...details }).parse(d))
  .handler(async ({ data, context }) => {
    const email = normalizeEmail(data.email);
    const { error } = await context.supabase
      .from("allowed_emails")
      .insert({ email, full_name: orNull(data.full_name), phone: orNull(data.phone), note: orNull(data.note), added_by: context.userId });
    if (error) return { ok: false as const, error: error.code === "23505" ? "Ese correo ya está dado de alta." : "No se pudo dar de alta." };
    // Someone who already had a verified account gets access at once; otherwise the role arrives when they register or confirm.
    const { supabaseAdmin, byEmail } = await accounts();
    const acc = byEmail.get(email);
    if (acc && grantsStudent(acc, true)) await supabaseAdmin.from("user_roles").upsert({ user_id: acc.id, role: "student" }, { onConflict: "user_id,role", ignoreDuplicates: true });
    return { ok: true as const, error: null };
  });

export const updateAllowed = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d) => z.object({ id: z.string().uuid(), ...details }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("allowed_emails")
      .update({ full_name: orNull(data.full_name), phone: orNull(data.phone), note: orNull(data.note), updated_at: new Date().toISOString() })
      .eq("id", data.id);
    return error ? { ok: false as const, error: "No se pudo guardar." } : { ok: true as const, error: null };
  });

/** Removes the email from the list and takes the student role away; the person's progress stays. */
export const removeAllowed = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase.from("allowed_emails").select("email").eq("id", data.id).maybeSingle();
    if (!row) return { ok: false as const, error: "Ese correo ya no está en la lista." };
    const { supabaseAdmin, byEmail } = await accounts();
    const acc = byEmail.get(row.email);
    if (acc) {
      const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", acc.id);
      if (removalBlocked((roles ?? []).map((r) => r.role))) return { ok: false as const, error: "No se puede quitar el acceso a una administradora." };
    }
    const { error } = await context.supabase.from("allowed_emails").delete().eq("id", data.id);
    if (error) return { ok: false as const, error: "No se pudo quitar el acceso." };
    if (acc) await supabaseAdmin.from("user_roles").delete().eq("user_id", acc.id).eq("role", "student");
    return { ok: true as const, error: null };
  });
