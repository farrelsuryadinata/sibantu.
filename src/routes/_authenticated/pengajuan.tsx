import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Eye, Inbox, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Galat, Kosong, Memuat, PageHeader } from "@/components/bagian";
import { DetailPengajuan } from "@/components/detail-pengajuan";
import { StatusBadge } from "@/components/status-badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { jenisQuery, pengajuanQuery, type Pengajuan } from "@/lib/data";
import { pesanGalat, tanggal } from "@/lib/format";
import { jaga } from "@/lib/jaga";
import { STATUS, URUTAN_STATUS } from "@/lib/status";

export const Route = createFileRoute("/_authenticated/pengajuan")({
  beforeLoad: jaga("/pengajuan"),
  head: () => ({ meta: [{ title: "Data Pengajuan Bantuan – SiBantu" }] }),
  component: Halaman,
});

function Halaman() {
  const { role } = Route.useRouteContext();
  const qc = useQueryClient();
  const pengajuan = useQuery(pengajuanQuery);
  const jenis = useQuery(jenisQuery);
  const [cari, setCari] = useState("");
  const [status, setStatus] = useState("semua");
  const [idJenis, setIdJenis] = useState("semua");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [hapus, setHapus] = useState<Pengajuan | null>(null);

  const daftar = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return (pengajuan.data ?? []).filter(
      (p) =>
        (status === "semua" || p.status === status) &&
        (idJenis === "semua" || p.jenis_bantuan_id === idJenis) &&
        (!q ||
          p.nama_pemohon.toLowerCase().includes(q) ||
          (p.nomor ?? "").toLowerCase().includes(q) ||
          p.nik.includes(q)),
    );
  }, [pengajuan.data, cari, status, idJenis]);

  const hapusData = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("pengajuan_bantuan").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Pengajuan dihapus");
      void qc.invalidateQueries({ queryKey: ["pengajuan"] });
      void qc.invalidateQueries({ queryKey: ["penerima"] });
    },
    onError: (e) => toast.error(`Gagal menghapus: ${pesanGalat(e)}`),
  });

  const detail = (pengajuan.data ?? []).find((p) => p.id === detailId) ?? null;

  return (
    <>
      <PageHeader
        judul="Data Pengajuan Bantuan"
        deskripsi="Seluruh pengajuan bantuan yang masuk dari masyarakat."
      />
      <Card className="shadow-card">
        <CardContent className="space-y-4 p-4 md:p-6">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px_220px]">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <Input
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari nama, nomor, atau NIK"
                className="pl-9"
                aria-label="Cari pengajuan"
              />
            </div>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger aria-label="Saring status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="semua">Semua status</SelectItem>
                {URUTAN_STATUS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS[s].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={idJenis} onValueChange={setIdJenis}>
              <SelectTrigger aria-label="Saring jenis bantuan">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="semua">Semua jenis bantuan</SelectItem>
                {(jenis.data ?? []).map((j) => (
                  <SelectItem key={j.id} value={j.id}>
                    {j.nama}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {pengajuan.isLoading ? (
            <Memuat />
          ) : pengajuan.error ? (
            <Galat pesan={pengajuan.error.message} />
          ) : daftar.length === 0 ? (
            <Kosong ikon={Inbox} teks="Tidak ada pengajuan yang cocok." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nomor</TableHead>
                  <TableHead>Pemohon</TableHead>
                  <TableHead>Jenis bantuan</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {daftar.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="whitespace-nowrap font-medium">{p.nomor}</TableCell>
                    <TableCell>
                      <span className="block">{p.nama_pemohon}</span>
                      <span className="block text-xs text-muted-foreground">RT/RW {p.rt_rw}</span>
                    </TableCell>
                    <TableCell>{p.jenis_bantuan?.nama}</TableCell>
                    <TableCell className="whitespace-nowrap">{tanggal(p.created_at)}</TableCell>
                    <TableCell>
                      <StatusBadge status={p.status} />
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button variant="outline" size="sm" onClick={() => setDetailId(p.id)}>
                          <Eye /> Detail
                        </Button>
                        {role === "admin" ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Hapus pengajuan ${p.nomor ?? ""}`}
                            onClick={() => setHapus(p)}
                          >
                            <Trash2 className="text-destructive" />
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <p className="text-xs text-muted-foreground">Menampilkan {daftar.length} pengajuan.</p>
        </CardContent>
      </Card>

      <DetailPengajuan pengajuan={detail} peran={role} onClose={() => setDetailId(null)} />

      <AlertDialog open={hapus !== null} onOpenChange={(o) => !o && setHapus(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus pengajuan {hapus?.nomor}?</AlertDialogTitle>
            <AlertDialogDescription>
              Pengajuan atas nama {hapus?.nama_pemohon} beserta riwayat verifikasinya akan dihapus
              dan tidak bisa dikembalikan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (hapus) hapusData.mutate(hapus.id);
                setHapus(null);
              }}
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
