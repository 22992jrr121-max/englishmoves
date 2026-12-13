import logo from "@/assets/english-moves-logo.png.asset.json";
import { cn } from "@/lib/utils";

/** `compact` is the small mark used on top of signed-in screens, so the content gets the phone screen. */
export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center", className)}>
      <img src={logo.url} alt="English Moves" width={1200} height={1200} className={cn("h-auto object-contain", compact ? "w-12 sm:w-16" : "w-32")} />
    </span>
  );
}
