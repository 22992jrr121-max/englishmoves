import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Page, Loading, Empty } from "@/components/Page";
import { isAdmin, isValidEmail } from "@/lib/access";
import { addAllowed, listAllowed, removeAllowed, updateAllowed, type AllowedPerson } from "@/lib/admin.functions";
import { useRoles } from "@/lib/data";
import { cn } from "@/lib/utils";

const TITLE = "Administración — English Moves";
const DESC = "Da de alta, edita y quita los correos que pueden usar English Moves.";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: TITLE }, { name: "description", content: DESC }, { property: "og:title", content: TITLE }, { property: "og:description", content: DESC }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: AdminPage,
});

const input = "mt-1 h-12 w-full rounded-2xl border-2 bg-background px-4 outline-hidden focus:border-primary";
const STATE: Record<AllowedPerson["state"], { label: string; cls: string }> = {
  pending: { label: "Pendiente de entrar", cls: "bg-sun-soft text-sun-foreground" },
  unconfirmed: { label: "Falta confirmar el correo", cls: "bg-sun-soft text-sun-foreground" },
  active: { label: "Activa", cls: "bg-mint-soft text-accent-foreground" },
};
const date = (d: string) => new Date(d).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });

function AdminPage() {
  const roles = useRoles();
  if (roles.isLoading) return <Loading />;
  if (!isAdmin(roles.data)) return <Navigate to="/home" replace />;
  return <Panel />;
}

type Details = { full_name: string; phone: string; note: string };

function Panel() {
  const qc = useQueryClient();
  const list = useServerFn(listAllowed);
  const add = useServerFn(addAllowed);
  const update = useServerFn(updateAllowed);
  const remove = useServerFn(removeAllowed);
  const people = useQuery({ queryKey: ["allowed"], queryFn: () => list() });
  const [email, setEmail] = useState("");
  const [form, setForm] = useState<Details>({ full_name: "", phone: "", note: "" });
  const [editing, setEditing] = useState<string | null>(null);
  const [edit, setEdit] = useState<Details>({ full_name: "", phone: "", note: "" });
  const [removing, setRemoving] = useState<string | null>(null);

  const done = (ok: string) => (r: { ok: boolean; error: string | null }) => {
    if (!r.ok) return void toast.error(r.error ?? "No se pudo completar");
    toast.success(ok);
    qc.invalidateQueries({ queryKey: ["allowed"] });
  };
  const fail = () => toast.error("No se pudo completar. Inténtalo de nuevo.");
  const addM = useMutation({
    mutationFn: () => add({ data: { email, ...form } }),
    onSuccess: (r) => {
      done("Correo dado de alta")(r);
      if (r.ok) {
        setEmail("");
        setForm({ full_name: "", phone: "", note: "" });
      }
    },
    onError: fail,
  });
  const updateM = useMutation({
    mutationFn: (id: string) => update({ data: { id, ...edit } }),
    onSuccess: (r) => {
      done("Datos guardados")(r);
      if (r.ok) setEditing(null);
    },
    onError: fail,
  });
  const removeM = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: (r) => {
      done("Acceso quitado")(r);
      setRemoving(null);
    },
    onError: fail,
  });

  const rows = people.data ?? [];
  return (
    <Page title="Administración" subtitle="Solo pueden entrar en English Moves los correos de esta lista." back>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!isValidEmail(email)) return void toast.error("Escribe un correo válido");
          addM.mutate();
        }}
        className="rounded-3xl bg-card p-5 shadow-soft sm:p-6"
      >
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-navy"><UserPlus className="h-5 w-5" /> Dar de alta</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Correo electrónico
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="persona@correo.com" className={input} />
          </label>
          <label className="block text-sm font-semibold">Nombre
            <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} maxLength={120} className={input} />
          </label>
          <label className="block text-sm font-semibold">Teléfono
            <input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} maxLength={40} className={input} />
          </label>
          <label className="block text-sm font-semibold">Nota (opcional)
            <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={500} className={input} />
          </label>
        </div>
        <button disabled={addM.isPending} className="mt-4 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-bold text-primary-foreground disabled:opacity-60">
          {addM.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Dar de alta
        </button>
        <p className="mt-2 text-xs text-muted-foreground">La persona entra en la app, elige «Crear cuenta» con este correo (o Google) y pone su propia contraseña.</p>
      </form>

      <h2 className="mb-3 mt-6 text-lg font-extrabold text-navy">Personas autorizadas ({rows.length})</h2>
      {people.isLoading ? <Loading /> : people.isError ? <Empty title="No se pudo cargar la lista" text="Vuelve a intentarlo en unos segundos." /> : (
        <ul className="space-y-3">
          {rows.map((p) => (
            <li key={p.id} className="rounded-3xl bg-card p-4 shadow-soft sm:p-5">
              {editing === p.id ? (
                <form onSubmit={(e) => { e.preventDefault(); updateM.mutate(p.id); }} className="space-y-3">
                  <p className="break-all font-extrabold text-navy">{p.email}</p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="block text-sm font-semibold">Nombre<input value={edit.full_name} onChange={(e) => setEdit({ ...edit, full_name: e.target.value })} maxLength={120} className={input} /></label>
                    <label className="block text-sm font-semibold">Teléfono<input type="tel" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} maxLength={40} className={input} /></label>
                    <label className="block text-sm font-semibold">Nota<input value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} maxLength={500} className={input} /></label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button disabled={updateM.isPending} className="h-11 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-60">Guardar</button>
                    <button type="button" onClick={() => setEditing(null)} className="h-11 rounded-full bg-secondary px-5 text-sm font-bold text-secondary-foreground">Cancelar</button>
                  </div>
                </form>
              ) : (
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-navy">{p.full_name ?? "Sin nombre"}</span>
                      {p.admin && <span className="inline-flex items-center gap-1 rounded-full bg-navy px-2 py-0.5 text-xs font-bold text-navy-foreground"><ShieldCheck className="h-3 w-3" /> Administradora</span>}
                      <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", STATE[p.state].cls)}>{STATE[p.state].label}</span>
                    </p>
                    <p className="mt-1 break-all text-sm text-muted-foreground">{p.email}{p.phone ? ` · ${p.phone}` : ""}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Alta: {date(p.created_at)}{p.last_sign_in ? ` · Último acceso: ${date(p.last_sign_in)}` : ""}{p.note ? ` · ${p.note}` : ""}</p>
                  </div>
                  {removing === p.id ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-navy">¿Quitar el acceso?</span>
                      <button onClick={() => removeM.mutate(p.id)} disabled={removeM.isPending} className="h-11 rounded-full bg-destructive px-5 text-sm font-bold text-destructive-foreground disabled:opacity-60">Sí, quitar</button>
                      <button onClick={() => setRemoving(null)} className="h-11 rounded-full bg-secondary px-5 text-sm font-bold text-secondary-foreground">No</button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <button onClick={() => { setEditing(p.id); setEdit({ full_name: p.full_name ?? "", phone: p.phone ?? "", note: p.note ?? "" }); }} aria-label={`Editar ${p.email}`} className="inline-flex h-11 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-bold text-secondary-foreground"><Pencil className="h-4 w-4" /> Editar</button>
                      {!p.admin && <button onClick={() => setRemoving(p.id)} aria-label={`Quitar acceso a ${p.email}`} className="inline-flex h-11 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-bold text-destructive"><Trash2 className="h-4 w-4" /> Quitar</button>}
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-muted-foreground">Al quitar el acceso, la persona deja de poder entrar pero su progreso se conserva por si vuelves a darla de alta.</p>
    </Page>
  );
}
