import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, LogOut, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Page, Loading } from "@/components/Page";
import { useProfile, useRoles } from "@/lib/data";
import { isAdmin } from "@/lib/access";
import { BLOCKS, COURSE_LEVELS, LEVELS, levelFor, type Block } from "@/lib/learning";
import { WORK_AREAS } from "@/lib/work";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Perfil — English Moves" }, { name: "description", content: "Edita tu nivel, tu trabajo y tus preferencias." }, { property: "og:title", content: "Perfil — English Moves" }, { property: "og:description", content: "Edita tu nivel, tu trabajo y tus preferencias." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Profile,
});

function Profile() {
  const profile = useProfile();
  const roles = useRoles();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [levels, setLevels] = useState<Record<Block, string>>({ daily: "A2", general: "A2", work: "A2" });
  const [area, setArea] = useState("");
  const [goal, setGoal] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile.data) return;
    setName(profile.data.display_name ?? "");
    setLevels({ daily: levelFor(profile.data, "daily"), general: levelFor(profile.data, "general"), work: levelFor(profile.data, "work") });
    setArea(profile.data.work_area ?? "");
    setGoal(profile.data.goal ?? "");
  }, [profile.data]);

  if (profile.isLoading) return <Loading />;

  async function save() {
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: name, level: levels.general, level_work: levels.work, ...(area ? { work_area: area } : {}), goal: goal || null, updated_at: new Date().toISOString() })
      .eq("id", profile.data!.id);
    setSaving(false);
    if (error) {
      toast.error("No se pudo guardar");
      return;
    }
    qc.invalidateQueries({ queryKey: ["profile"] });
    toast.success("Perfil guardado");
  }

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <Page title="Tu perfil" back action={<button onClick={signOut} className="inline-flex h-10 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-bold"><LogOut className="h-4 w-4" /> Salir</button>}>
      <div className="mx-auto max-w-xl space-y-4 rounded-3xl bg-card p-5 shadow-soft sm:p-6">
        <label className="block text-sm font-semibold">Nombre
          <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 h-12 w-full rounded-2xl border-2 bg-background px-4 outline-none focus:border-primary" />
        </label>
        <div>
          <p className="text-sm font-semibold">Tu nivel en cada espacio</p>
          {(Object.keys(BLOCKS) as Block[]).map((b) => (
            <div key={b} className="mt-3">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{BLOCKS[b].name}</p>
              {b === "daily" ? (
                <p className="mt-1.5 text-sm text-muted-foreground">
                  {profile.data?.level_daily ? <>Nivel <span className="font-extrabold text-navy">{profile.data.level_daily}</span>. Lo fijan la prueba de nivel y el examen de Cotidiano. </> : "Todavía sin nivel. "}
                  <Link to="/daily-placement" className="font-bold text-primary">{profile.data?.level_daily ? "Repetir la prueba" : "Hacer la prueba de nivel"}</Link>
                </p>
              ) : (
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {(b === "general" ? COURSE_LEVELS : LEVELS).map((l) => (
                    <button key={l} onClick={() => setLevels((v) => ({ ...v, [b]: l }))} aria-pressed={l === levels[b]} className={cn("h-11 w-14 rounded-full border-2 font-bold", l === levels[b] && "border-primary bg-cobalt-soft text-primary")}>{l}</button>
                  ))}
                </div>
              )}
            </div>
          ))}
          <button onClick={() => navigate({ to: "/onboarding" })} className="mt-2 text-sm font-bold text-primary">Repetir el test de nivel</button>
        </div>
        <div>
          <p className="text-sm font-semibold">Tu área en {BLOCKS.work.name}</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {WORK_AREAS.map((a) => (
              <button key={a.id} onClick={() => setArea(a.id)} aria-pressed={a.id === area} className={cn("min-h-11 rounded-full border-2 px-4 text-sm font-bold", a.id === area && "border-primary bg-cobalt-soft text-primary")}>{a.emoji} {a.title}</button>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Pronto habrá más áreas profesionales.</p>
        </div>
        <label className="block text-sm font-semibold">Objetivo
          <input value={goal} onChange={(e) => setGoal(e.target.value)} className="mt-1 h-12 w-full rounded-2xl border-2 bg-background px-4 outline-none focus:border-primary" />
        </label>
        <button onClick={save} disabled={saving} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary font-bold text-primary-foreground">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Guardar cambios
        </button>
        {isAdmin(roles.data) && <Link to="/admin" className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-navy font-bold text-navy-foreground"><ShieldCheck className="h-4 w-4" /> Administración: correos autorizados</Link>}
        <p className="text-xs text-muted-foreground">Plan actual: gratuito.</p>
      </div>
    </Page>
  );
}
