import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import daily from "@/assets/block-daily.png";
import general from "@/assets/block-general.png";
import work from "@/assets/block-work.png";
import { BLOCKS, type Block } from "@/lib/learning";
import { cn } from "@/lib/utils";

export const blockStyle: Record<Block, { img: string; cls: string; soft: string; bar: string }> = {
  daily: { img: daily, cls: "bg-mint text-mint-foreground", soft: "bg-mint-soft", bar: "bg-mint" },
  general: { img: general, cls: "bg-primary text-primary-foreground", soft: "bg-cobalt-soft", bar: "bg-primary" },
  work: { img: work, cls: "bg-sun text-sun-foreground", soft: "bg-sun-soft", bar: "bg-sun" },
};

/** Top strip shown inside a study space: which space you are in and the way back to the picker. */
export function SpaceBar({ block }: { block: Block }) {
  return (
    <div className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur-md">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-2 sm:px-6">
        <Link to="/home" className="inline-flex min-w-0 items-center gap-1.5 text-sm font-bold text-primary">
          <ArrowLeft className="h-4 w-4 shrink-0" /> <span className="truncate">Cambiar de espacio</span>
        </Link>
        <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full py-1 pl-1.5 pr-3 text-xs font-extrabold", blockStyle[block].cls)}>
          <img src={blockStyle[block].img} alt="" width={24} height={24} className="h-6 w-6 object-contain" />
          {BLOCKS[block].name}
        </span>
      </div>
    </div>
  );
}
