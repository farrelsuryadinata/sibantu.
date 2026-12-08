import type { ReactNode } from "react";

import { Label } from "@/components/ui/label";

export function Field({
  id,
  label,
  galat,
  children,
  className,
}: {
  id: string;
  label: string;
  galat?: string | undefined;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <Label htmlFor={id} className="mb-1.5 block">
        {label}
      </Label>
      {children}
      {galat ? <p className="mt-1 text-xs text-destructive">{galat}</p> : null}
    </div>
  );
}

/** First validation message per field from a zod error. */
export function galatPerKolom(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>) {
  const hasil: Record<string, string> = {};
  for (const i of issues) {
    const k = String(i.path[0] ?? "");
    if (!(k in hasil)) hasil[k] = i.message;
  }
  return hasil;
}
