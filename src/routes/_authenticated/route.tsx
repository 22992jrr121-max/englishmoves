import { useEffect } from "react";
import { createFileRoute, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Dock } from "@/components/Dock";
import { Logo } from "@/components/Logo";
import { NotesFab } from "@/components/NotesFab";
import { Loading } from "@/components/Page";
import { TutorFab } from "@/components/TutorFab";
import { SpaceBar } from "@/components/SpaceBar";
import { rememberSpace, useSpace } from "@/hooks/use-space";
import { hasAccess } from "@/lib/access";
import { useRoles } from "@/lib/data";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: Layout,
});

function Layout() {
  // The dock, the notebook and the top strip belong to a study space; outside one (picker, profile) none is shown.
  const space = useSpace();
  const roles = useRoles();
  useEffect(() => {
    if (space) rememberSpace(space);
  }, [space]);
  if (roles.isLoading) return <Loading />;
  // Signed in but not added by the administrator: nothing of the app is shown (the server refuses too).
  if (!hasAccess(roles.data)) return <NoAccess />;
  return (
    <div className="min-h-screen overflow-x-clip bg-background">
      {space && <SpaceBar block={space} />}
      <div data-tutor-screen className={space ? "pb-44" : "pb-10"}>
        <Outlet />
      </div>
      {space && <Dock block={space} />}
      {space && <NotesFab block={space} />}
      {space && <TutorFab block={space} />}
    </div>
  );
}

function NoAccess() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();
  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-4 rounded-3xl border bg-card p-6 text-center shadow-soft sm:p-8">
        <div className="flex justify-center"><Logo /></div>
        <h1 className="text-2xl font-extrabold text-navy">Tu correo todavía no tiene acceso</h1>
        <p className="text-muted-foreground">English Moves es solo para personas autorizadas. Has entrado con <b className="break-all">{user.email}</b>, que no está dado de alta.</p>
        <p className="text-sm text-muted-foreground">Si ya te han dado de alta con otro correo, sal y entra con ese.</p>
        <button onClick={signOut} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary font-bold text-primary-foreground"><LogOut className="h-4 w-4" /> Salir</button>
      </div>
    </div>
  );
}
