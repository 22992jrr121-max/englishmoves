import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/Logo";

const TITLE = "Nueva contraseña — English Moves";
const DESC = "Elige una contraseña nueva para tu cuenta de English Moves.";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({ meta: [{ title: TITLE }, { name: "description", content: DESC }, { property: "og:title", content: TITLE }, { property: "og:description", content: DESC }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // The link in the email opens a recovery session; without one there is nothing to change here.
    const recovery = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((e, s) => {
      if (e === "PASSWORD_RECOVERY" || (s && recovery)) setReady(true);
    });
    supabase.auth.getSession().then(({ data: d }) => setReady((v) => v ?? (d.session ? true : recovery ? null : false)));
    const t = window.setTimeout(() => setReady((v) => v ?? false), 4000);
    return () => {
      data.subscription.unsubscribe();
      window.clearTimeout(t);
    };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return void toast.error("No se pudo cambiar la contraseña. Pide un enlace nuevo.");
    toast.success("Contraseña cambiada");
    navigate({ to: "/home", replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-grid-soft px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border bg-card p-6 shadow-soft sm:p-8">
        <Logo />
        <h1 className="mt-8 text-2xl font-extrabold text-navy">Elige una contraseña nueva</h1>
        {ready === null ? (
          <p className="mt-4 flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Comprobando el enlace…</p>
        ) : ready ? (
          <form onSubmit={submit} className="mt-4 space-y-3">
            <label className="block text-sm font-semibold">Nueva contraseña
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} autoComplete="new-password" className="mt-1 h-12 w-full rounded-2xl border-2 bg-background px-4 outline-hidden focus:border-primary" />
            </label>
            <button disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary font-bold text-primary-foreground disabled:opacity-60">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Guardar contraseña
            </button>
          </form>
        ) : (
          <div className="mt-4 space-y-3">
            <p className="text-muted-foreground">Este enlace no es válido o ha caducado. Pide uno nuevo desde la pantalla de entrada.</p>
            <Link to="/auth" className="inline-flex h-12 items-center rounded-full bg-primary px-6 font-bold text-primary-foreground">Ir a entrar</Link>
          </div>
        )}
      </div>
    </div>
  );
}
