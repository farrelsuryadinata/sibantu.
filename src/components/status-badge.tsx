import { Badge } from "@/components/ui/badge";
import { STATUS, type StatusPengajuan } from "@/lib/status";

export function StatusBadge({ status }: { status: StatusPengajuan }) {
  const s = STATUS[status];
  return (
    <Badge variant={s.warna} className="whitespace-nowrap">
      {s.label}
    </Badge>
  );
}
