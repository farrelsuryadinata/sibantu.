import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Download, FileText, HandCoins, Printer, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Galat, Memuat, PageHeader, StatCard } from "@/components/bagian";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { jenisQuery, penerimaQuery, pengajuanQuery } from "@/lib/data";
import { NAMA_BULAN, rupiah, tahunBulan, tanggal } from "@/lib/format";
import { jaga } from "@/lib/jaga";

export const Route = createFileRoute("/_authenticated/laporan")({
  beforeLoad: jaga("/laporan"),
  head: () => ({ meta: [{ title: "Laporan Bantuan – SiBantu" }] }),
  component: Halaman,
});

function Halaman() {
  const pengajuan = useQuery(pengajuanQuery);
  const penerima = useQuery(penerimaQuery);
  const jenis = useQuery(jenisQuery);
  const [tahunPilih, setTahunPilih] = useState<string | null>(null);
  const [bulan, setBulan] = useState("semua");

  const tahunAda = useMemo(
    () =>
      [...new Set((pengajuan.data ?? []).map((p) => tahunBulan(p.created_at).tahun))].sort(
        (a, b) => b - a,
      ),
    [pengajuan.data],
  );
  const tahun = Number(tahunPilih ?? tahunAda[0] ?? new Date().getFullYear());

  const dalamPeriode = (d: string | null) => {
    if (!d) return false;
    const t = tahunBulan(d);
    return t.tahun === tahun && (bulan === "semua" || t.bulan === Number(bulan));
  };

  const ajuan = (pengajuan.data ?? []).filter((p) => dalamPeriode(p.created_at));
  // A date-only value is read at noon so the Jakarta offset cannot shift it to another day.
  const tersalur = (penerima.data ?? []).filter(
    (p) =>
      p.status_penyaluran === "sudah" &&
      dalamPeriode(p.tanggal_penyaluran ? `${p.tanggal_penyaluran}T05:00:00Z` : null),
  );

  const perJenis = (jenis.data ?? []).map((j) => {
    const a = ajuan.filter((p) => p.jenis_bantuan_id === j.id);
    const s = tersalur.filter((p) => p.jenis_bantuan_id === j.id);
    return {
      id: j.id,
      nama: j.nama,
      pengajuan: a.length,
      disetujui: a.filter((p) => p.status === "disetujui" || p.status === "disalurkan").length,
      ditolak: a.filter((p) => p.status === "ditolak").length,
      disalurkan: s.length,
      nilai: s.reduce((n, p) => n + Number(p.nominal), 0),
    };
  });
  const totalNilai = tersalur.reduce((n, p) => n + Number(p.nominal), 0);
  const labelPeriode = `${bulan === "semua" ? "Tahun" : NAMA_BULAN[Number(bulan)]} ${tahun}`;

  function unduh() {
    const sel = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const baris = [
      ["Laporan Penyaluran Bantuan Kelurahan Bojongsalaman", labelPeriode],
      [],
      ["Jenis bantuan", "Pengajuan", "Disetujui", "Ditolak", "Disalurkan", "Nilai disalurkan (Rp)"],
      ...perJenis.map((r) => [r.nama, r.pengajuan, r.disetujui, r.ditolak, r.disalurkan, r.nilai]),
      [],
      ["Penerima", "Jenis bantuan", "Tanggal penyaluran", "Nilai (Rp)"],
      ...tersalur.map((p) => [
        p.nama,
        p.jenis_bantuan?.nama ?? "",
        p.tanggal_penyaluran ?? "",
        Number(p.nominal),
      ]),
    ];
    const csv = "\uFEFF" + baris.map((b) => b.map(sel).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-bantuan-${tahun}${bulan === "semua" ? "" : `-${Number(bulan) + 1}`}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Laporan berhasil diunduh");
  }

  if (pengajuan.isLoading || penerima.isLoading || jenis.isLoading) return <Memuat />;
  const galat = pengajuan.error ?? penerima.error ?? jenis.error;
  if (galat) return <Galat pesan={galat.message} />;

  return (
    <>
      <PageHeader
        judul="Laporan Bantuan"
        deskripsi={`Rekap pengajuan dan penyaluran bantuan · ${labelPeriode}`}
        aksi={
          <>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer /> Cetak
            </Button>
            <Button onClick={unduh}>
              <Download /> Unduh CSV
            </Button>
          </>
        }
      />
      <div className="mb-6 flex flex-wrap gap-3 print:hidden">
        <Select value={String(tahun)} onValueChange={setTahunPilih}>
          <SelectTrigger className="w-32" aria-label="Pilih tahun">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(tahunAda.length ? tahunAda : [tahun]).map((t) => (
              <SelectItem key={t} value={String(t)}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={bulan} onValueChange={setBulan}>
          <SelectTrigger className="w-44" aria-label="Pilih bulan">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="semua">Semua bulan</SelectItem>
            {NAMA_BULAN.map((b, i) => (
              <SelectItem key={b} value={String(i)}>
                {b}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Pengajuan masuk" nilai={ajuan.length} ikon={FileText} />
        <StatCard
          label="Disetujui"
          nilai={ajuan.filter((p) => p.status === "disetujui" || p.status === "disalurkan").length}
          ikon={CheckCircle2}
          nada="hijau"
        />
        <StatCard
          label="Ditolak"
          nilai={ajuan.filter((p) => p.status === "ditolak").length}
          ikon={XCircle}
          nada="merah"
        />
        <StatCard
          label="Bantuan disalurkan"
          nilai={tersalur.length}
          keterangan={rupiah(totalNilai)}
          ikon={HandCoins}
          nada="hijau"
        />
      </div>

      <Card className="mt-6 shadow-card">
        <CardHeader>
          <CardTitle>Rekap per jenis bantuan</CardTitle>
          <CardDescription>
            Pengajuan dihitung dari tanggal masuk; penyaluran dari tanggal disalurkan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Jenis bantuan</TableHead>
                <TableHead className="text-right">Pengajuan</TableHead>
                <TableHead className="text-right">Disetujui</TableHead>
                <TableHead className="text-right">Ditolak</TableHead>
                <TableHead className="text-right">Disalurkan</TableHead>
                <TableHead className="text-right">Nilai disalurkan</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {perJenis.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.nama}</TableCell>
                  <TableCell className="text-right">{r.pengajuan}</TableCell>
                  <TableCell className="text-right">{r.disetujui}</TableCell>
                  <TableCell className="text-right">{r.ditolak}</TableCell>
                  <TableCell className="text-right">{r.disalurkan}</TableCell>
                  <TableCell className="whitespace-nowrap text-right">{rupiah(r.nilai)}</TableCell>
                </TableRow>
              ))}
              <TableRow className="font-semibold">
                <TableCell>Total</TableCell>
                <TableCell className="text-right">{ajuan.length}</TableCell>
                <TableCell className="text-right">
                  {perJenis.reduce((n, r) => n + r.disetujui, 0)}
                </TableCell>
                <TableCell className="text-right">
                  {perJenis.reduce((n, r) => n + r.ditolak, 0)}
                </TableCell>
                <TableCell className="text-right">{tersalur.length}</TableCell>
                <TableCell className="whitespace-nowrap text-right">{rupiah(totalNilai)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="mt-6 shadow-card">
        <CardHeader>
          <CardTitle>Rincian penyaluran</CardTitle>
          <CardDescription>{tersalur.length} bantuan disalurkan pada periode ini.</CardDescription>
        </CardHeader>
        <CardContent>
          {tersalur.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada penyaluran pada periode ini.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Penerima</TableHead>
                  <TableHead>Jenis bantuan</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead className="text-right">Nilai</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tersalur.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.nama}</TableCell>
                    <TableCell>{p.jenis_bantuan?.nama}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {tanggal(p.tanggal_penyaluran)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      {rupiah(p.nominal)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
