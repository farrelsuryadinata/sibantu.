import { HandHeart } from "lucide-react";

import { cn } from "@/lib/utils";

export function Logo({ terang = false }: { terang?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span
        className={cn(
          "grid size-9 place-items-center rounded-lg",
          terang
            ? "bg-sidebar-primary text-sidebar-primary-foreground"
            : "bg-primary text-primary-foreground",
        )}
      >
        <HandHeart className="size-5" />
      </span>
      <span className="leading-tight">
        <span className="block text-base font-extrabold tracking-tight">SiBantu</span>
        <span className={cn("block text-[11px]", terang ? "opacity-70" : "text-muted-foreground")}>
          Kelurahan Bojongsalaman
        </span>
      </span>
    </span>
  );
}
