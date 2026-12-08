import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function PageHeader({
  judul,
  deskripsi,
  aksi,
}: {
  judul: string;
  deskripsi?: string;
  aksi?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold text-foreground md:text-3xl">{judul}</h1>
        {deskripsi ? <p className="mt-1 text-sm text-muted-foreground">{deskripsi}</p> : null}
      </div>
      {aksi ? <div className="flex flex-wrap gap-2 print:hidden">{aksi}</div> : null}
    </div>
  );
}

const NADA = {
  biru: "bg-info-soft text-info-ink",
  hijau: "bg-success-soft text-success-ink",
  merah: "bg-destructive-soft text-destructive-ink",
  kuning: "bg-warning-soft text-warning-ink",
} as const;

export function StatCard({
  label,
  nilai,
  keterangan,
  ikon: Ikon,
  nada = "biru",
}: {
  label: string;
  nilai: string | number;
  keterangan?: string;
  ikon: LucideIcon;
  nada?: keyof typeof NADA;
}) {
  return (
    <Card className="shadow-card">
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p className="mt-2 text-2xl font-bold text-foreground">{nilai}</p>
          {keterangan ? (
            <p className="mt-1 truncate text-xs text-muted-foreground">{keterangan}</p>
          ) : null}
        </div>
        <div className={cn("grid size-10 shrink-0 place-items-center rounded-lg", NADA[nada])}>
          <Ikon className="size-5" />
        </div>
      </CardContent>
    </Card>
  );
}

export function Kosong({ ikon: Ikon, teks }: { ikon: LucideIcon; teks: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center">
      <Ikon className="size-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{teks}</p>
    </div>
  );
}

export function Memuat() {
  return (
    <div className="space-y-3" aria-busy="true">
      <div className="h-10 animate-pulse rounded-md bg-muted" />
      <div className="h-10 animate-pulse rounded-md bg-muted" />
      <div className="h-10 animate-pulse rounded-md bg-muted" />
    </div>
  );
}

export function Galat({ pesan }: { pesan: string }) {
  return (
    <div className="rounded-lg border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive-ink">
      Data gagal dimuat: {pesan}
    </div>
  );
}
