import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { isBlock } from "@/lib/learning";

// Layout of one study space; its lessons, review, Emma, notebook and progress are child pages.
export const Route = createFileRoute("/_authenticated/block/$block")({
  beforeLoad: ({ params }) => {
    if (!isBlock(params.block)) throw notFound();
  },
  component: SpaceLayout,
});

function SpaceLayout() {
  return <Outlet />;
}
