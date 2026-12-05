import { useEffect } from "react";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Dock } from "@/components/Dock";
import { NotesFab } from "@/components/NotesFab";
import { SpaceBar } from "@/components/SpaceBar";
import { rememberSpace, useSpace } from "@/hooks/use-space";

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
  useEffect(() => {
    if (space) rememberSpace(space);
  }, [space]);
  return (
    <div className="min-h-screen overflow-x-clip bg-background">
      {space && <SpaceBar block={space} />}
      <div className={space ? "pb-44" : "pb-10"}>
        <Outlet />
      </div>
      {space && <Dock block={space} />}
      {space && <NotesFab block={space} />}
    </div>
  );
}
