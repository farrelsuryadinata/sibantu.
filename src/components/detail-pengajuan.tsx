import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { riwayatQuery, ubahStatus, type Pengajuan } from "@/lib/data";
import { pesanGalat, rupiah, tanggal, tanggalWaktu } from "@/lib/format";
import { STATUS, statusBolehDipilih, type Peran, type StatusPengajuan } from "@/lib/status";

export function useUbahStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; status: StatusPengajuan; catatan: string }) =>
      ubahStatus(v.id, v.status, v.catatan),
    onSuccess: (_d, v) => {
      toast.success(`Status diubah menjadi "${STATUS[v.status].label}"`);
      void qc.invalidateQueries({ queryKey: ["pengajuan"] });
      void qc.invalidateQueries({ queryKey: ["penerima"] });
      void qc.invalidateQueries({ queryKey: ["riwayat"] });
    },
    onError: (e) => toast.error(`Gagal mengubah status: ${pesanGalat(e)}`),
  });
}

function Baris({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground">{nilai || "–"}</dd>
    </div>
  );
}

export function LinimasaRiwayat({ pengajuan }: { pengajuan: Pengajuan }) {
  const { data, isLoading } = useQuery(riwayatQuery(pengajuan.id));
  return (
    <ol className="space-y-4 border-l border-border pl-5">
      <li className="relative">
        <span className="absolute -left-[26px] top-1 size-3 rounded-full bg-primary" />
        <p className="text-sm font-medium">Pengajuan dikirim</p>
        <p className="text-xs text-muted-foreground">{tanggalWaktu(pengajuan.created_at)}</p>
      </li>
      {isLoading ? <li className="text-xs text-muted-foreground">Memuat riwayat…</li> : null}
      {(data ?? []).map((r) => (
        <li key={r.id} className="relative">
          <span className="absolute -left-[26px] top-1 size-3 rounded-full bg-success" />
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={r.status_baru} />
            <span className="text-xs text-muted-foreground">{tanggalWaktu(r.created_at)}</span>
          </div>
          {r.nama_petugas ? (
            <p className="mt-1 text-xs text-muted-foreground">oleh {r.nama_petugas}</p>
          ) : null}
          {r.catatan ? <p className="mt-1 text-sm">{r.catatan}</p> : null}
        </li>
      ))}
    </ol>
  );
}

function Isi({ p, peran, onClose }: { p: Pengajuan; peran: Peran; onClose: () => void }) {
  const pilihan = statusBolehDipilih(peran, p.status);
  const [status, setStatus] = useState<StatusPengajuan | "">("");
  const [catatan, setCatatan] = useState("");
  const ubah = useUbahStatus();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={p.status} />
        <span className="text-sm text-muted-foreground">Diajukan {tanggal(p.created_at)}</span>
      </div>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Baris label="Jenis bantuan" nilai={p.jenis_bantuan?.nama ?? ""} />
        <Baris label="Nilai bantuan" nilai={rupiah(p.jenis_bantuan?.nominal)} />
        <Baris label="Nama pemohon" nilai={p.nama_pemohon} />
        <Baris label="NIK" nilai={p.nik} />
        <Baris label="No. KK" nilai={p.no_kk} />
        <Baris label="No. HP" nilai={p.no_hp} />
        <Baris label="Alamat" nilai={p.alamat} />
        <Baris label="RT/RW" nilai={p.rt_rw} />
        <Baris label="Pekerjaan" nilai={p.pekerjaan} />
        <Baris label="Penghasilan per bulan" nilai={rupiah(p.penghasilan)} />
        <Baris label="Jumlah tanggungan" nilai={`${p.jumlah_tanggungan} orang`} />
      </dl>
      <div>
        <p className="text-xs text-muted-foreground">Alasan pengajuan</p>
        <p className="mt-1 text-sm">{p.alasan || "–"}</p>
      </div>
      {p.catatan_petugas ? (
        <div className="rounded-lg bg-muted px-4 py-3">
          <p className="text-xs text-muted-foreground">Catatan petugas</p>
          <p className="mt-1 text-sm">{p.catatan_petugas}</p>
        </div>
      ) : null}
      <div>
        <h3 className="mb-3 text-sm font-semibold">Riwayat verifikasi</h3>
        <LinimasaRiwayat pengajuan={p} />
      </div>
      {pilihan.length > 0 ? (
        <form
          className="space-y-3 rounded-lg border bg-secondary/50 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!status) {
              toast.error("Pilih status baru terlebih dahulu");
              return;
            }
            ubah.mutate({ id: p.id, status, catatan }, { onSuccess: onClose });
          }}
        >
          <h3 className="text-sm font-semibold">Ubah status</h3>
          <div className="space-y-1.5">
            <Label htmlFor="status-baru">Status baru</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as StatusPengajuan)}>
              <SelectTrigger id="status-baru" className="bg-background">
                <SelectValue placeholder="Pilih status" />
              </SelectTrigger>
              <SelectContent>
                {pilihan.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS[s].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="catatan-status">Catatan (opsional)</Label>
            <Textarea
              id="catatan-status"
              value={catatan}
              maxLength={1000}
              onChange={(e) => setCatatan(e.target.value)}
              className="bg-background"
              placeholder="Contoh: data lengkap dan sesuai persyaratan"
            />
          </div>
          <Button type="submit" disabled={ubah.isPending}>
            {ubah.isPending ? "Menyimpan…" : "Simpan status"}
          </Button>
        </form>
      ) : null}
    </div>
  );
}

export function DetailPengajuan({
  pengajuan,
  peran,
  onClose,
}: {
  pengajuan: Pengajuan | null;
  peran: Peran;
  onClose: () => void;
}) {
  return (
    <Dialog open={pengajuan !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Pengajuan {pengajuan?.nomor}</DialogTitle>
          <DialogDescription>Rincian data pemohon dan perjalanan statusnya.</DialogDescription>
        </DialogHeader>
        {pengajuan ? (
          <Isi key={pengajuan.id} p={pengajuan} peran={peran} onClose={onClose} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
