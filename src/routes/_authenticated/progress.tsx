import { createFileRoute, redirect } from "@tanstack/react-router";
import { lastSpace } from "@/hooks/use-space";

// Old address: each study space now has its own page; send the student to their last space.
export const Route = createFileRoute("/_authenticated/progress")({
  beforeLoad: () => {
    const block = lastSpace();
    throw block ? redirect({ to: "/block/$block/progress", params: { block } }) : redirect({ to: "/home" });
  },
});
