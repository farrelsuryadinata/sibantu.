import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Blocks,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  HandCoins,
  Inbox,
  Users,
  UsersRound,
  Wallet,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { Galat, Kosong, Memuat, PageHeader, StatCard } from "@/components/bagian";
import { DetailPengajuan } from "@/components/detail-pengajuan";
import { KartuWallet } from "@/components/kartu-wallet";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useWallet } from "@/components/wallet-provider";
import {
  jenisQuery,
  penerimaQuery,
  pengajuanQuery,
  penggunaQuery,
  transaksiQuery,
  type Pengajuan,
} from "@/lib/data";
import { NAMA_BULAN, rupiah, tahunBulan, tanggal, tanggalWaktu } from "@/lib/format";
import { saldoDevnet } from "@/lib/solana";
import { lamportKeSol, pendekkan, urlTransaksi } from "@/lib/solana-tx";
import { URUTAN_STATUS, type Peran } from "@/lib/status";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard – SiBantu" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { role, profile, user } = Route.useRouteContext();
  return role === "masyarakat" ? (
    <DashboardWarga nama={profile?.nama_lengkap ?? ""} userId={user.id} />
  ) : (
    <DashboardPengelola peran={role} />
  );
}

const chartConfig = {
  pengajuan: { label: "Pengajuan", color: "var(--chart-1)" },
  disetujui: { label: "Disetujui", color: "var(--chart-2)" },
} satisfies ChartConfig;

function DashboardPengelola({ peran }: { peran: Peran }) {
  const pengajuan = useQuery(pengajuanQuery);
  const penerima = useQuery(penerimaQuery);
  const pengguna = useQuery({ ...penggunaQuery, enabled: peran === "admin" });
  const transaksi = useQuery({ ...transaksiQuery, enabled: peran === "admin" });
  const wallet = useWallet();
  const saldoAdmin = useQuery({
    queryKey: ["saldo-devnet", wallet.alamat],
    queryFn: () => saldoDevnet(wallet.alamat ?? ""),
    enabled: peran === "admin" && wallet.alamat !== null,
    staleTime: 60_000,
    retry: false,
  });
  const [tahunPilih, setTahunPilih] = useState<number | null>(null);
  const [detail, setDetail] = useState<Pengajuan | null>(null);

  const daftar = useMemo(() => pengajuan.data ?? [], [pengajuan.data]);
  const tahunAda = useMemo(
    () => [...new Set(daftar.map((p) => tahunBulan(p.created_at).tahun))].sort((a, b) => b - a),
    [daftar],
  );
  const tahun = tahunPilih ?? tahunAda[0] ?? new Date().getFullYear();

  const perBulan = useMemo(() => {
    const baris = NAMA_BULAN.map((bulan) => ({ bulan, pengajuan: 0, disetujui: 0 }));
    for (const p of daftar) {
      const t = tahunBulan(p.created_at);
      const b = baris[t.bulan];
      if (t.tahun !== tahun || !b) continue;
      b.pengajuan += 1;
      if (p.status === "disetujui" || p.status === "disalurkan") b.disetujui += 1;
    }
    return baris;
  }, [daftar, tahun]);

  if (pengajuan.isLoading) return <Memuat />;
  if (pengajuan.error) return <Galat pesan={pengajuan.error.message} />;

  const jumlah = (s: Pengajuan["status"]) => daftar.filter((p) => p.status === s).length;
  const menunggu = jumlah("menunggu_verifikasi");
  const disetujui = jumlah("disetujui") + jumlah("disalurkan");
  const daftarPenerima = penerima.data ?? [];
  const tersalur = daftarPenerima.filter((p) => p.status_penyaluran === "sudah");
  const nilaiTersalur = tersalur.reduce((n, p) => n + Number(p.nominal), 0);
  const totalWarga = (pengguna.data ?? []).filter((u) => u.role === "masyarakat").length;
  const daftarTransaksi = transaksi.data ?? [];

  return (
    <>
      <PageHeader
        judul={peran === "admin" ? "Dashboard Admin" : "Dashboard Petugas"}
        deskripsi="Ringkasan pengajuan, warga terdaftar, penyaluran bantuan, dan transaksi Solana Devnet."
        aksi={
          <div className="flex flex-wrap gap-2">
            {peran === "admin" ? (
              <Button asChild variant="outline">
                <Link to="/transaksi">Transaksi &amp; Pengaturan SOL</Link>
              </Button>
            ) : null}
            <Button asChild>
              <Link to="/verifikasi">Buka verifikasi</Link>
            </Button>
          </div>
        }
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {peran === "admin" ? (
          <StatCard label="Warga terdaftar" nilai={totalWarga} ikon={Users} />
        ) : null}
        <StatCard label="Total pengajuan" nilai={daftar.length} ikon={FileText} />
        <StatCard label="Menunggu verifikasi" nilai={menunggu} ikon={Clock} nada="kuning" />
        <StatCard label="Disetujui" nilai={disetujui} ikon={CheckCircle2} nada="hijau" />
        <StatCard label="Ditolak" nilai={jumlah("ditolak")} ikon={XCircle} nada="merah" />
        <StatCard label="Total penerima" nilai={daftarPenerima.length} ikon={UsersRound} />
        <StatCard
          label="Bantuan disalurkan"
          nilai={tersalur.length}
          keterangan={rupiah(nilaiTersalur)}
          ikon={HandCoins}
          nada="hijau"
        />
        {peran === "admin" ? (
          <StatCard
            label="Transaksi blockchain"
            nilai={daftarTransaksi.length}
            keterangan="Solana Devnet"
            ikon={Blocks}
          />
        ) : null}
      </div>

      {peran === "admin" ? (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="shadow-card">
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Wallet className="size-4" /> Wallet Terhubung (Admin)
                </CardTitle>
                <CardDescription>
                  Saldo wallet Phantom aktif di jaringan uji Solana Devnet.
                </CardDescription>
              </div>
              <Badge variant={wallet.alamat ? "hijau" : "secondary"}>
                {wallet.alamat ? "Terhubung" : "Belum terhubung"}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              {wallet.alamat ? (
                <>
                  <p className="break-all font-mono text-xs">{wallet.alamat}</p>
                  <p className="text-sm font-semibold">
                    Saldo:{" "}
                    {saldoAdmin.isLoading
                      ? "memuat…"
                      : saldoAdmin.data != null
                        ? `${lamportKeSol(saldoAdmin.data)} SOL (Devnet)`
                        : "tidak dapat dimuat"}
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Hubungkan Phantom Wallet untuk melihat saldo atau menandatangani transaksi uji.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {!wallet.alamat ? (
                  <Button
                    size="sm"
                    disabled={wallet.menghubungkan}
                    onClick={() => void wallet.hubungkan()}
                  >
                    Hubungkan Phantom
                  </Button>
                ) : null}
                <Button asChild variant="outline" size="sm">
                  <Link to="/transaksi">Kelola pengaturan SOL</Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">Riwayat transaksi SOL terbaru</CardTitle>
                <CardDescription>Catatan transaksi terbaru di Solana Devnet.</CardDescription>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to="/transaksi">Lihat semua</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {daftarTransaksi.length === 0 ? (
                <p className="text-sm text-muted-foreground">Belum ada transaksi SOL tercatat.</p>
              ) : (
                <div className="divide-y">
                  {daftarTransaksi.slice(0, 4).map((t) => (
                    <div key={t.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{t.nama_penerima || "–"}</p>
                        <a
                          href={urlTransaksi(t.signature)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-xs text-primary underline-offset-4 hover:underline"
                        >
                          {pendekkan(t.signature, 6)}
                        </a>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {tanggalWaktu(t.waktu_blok ?? t.created_at)}
                        </span>
                      </div>
                      <Badge variant={t.status === "gagal" ? "merah" : "hijau"}>{t.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="shadow-card lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Pengajuan per bulan</CardTitle>
              <CardDescription>Jumlah pengajuan masuk dan yang disetujui.</CardDescription>
            </div>
            <Select value={String(tahun)} onValueChange={(v) => setTahunPilih(Number(v))}>
              <SelectTrigger className="w-28" aria-label="Pilih tahun">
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
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-[280px] w-full">
              <BarChart data={perBulan}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="bulan" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="pengajuan" fill="var(--color-pengajuan)" radius={4} />
                <Bar dataKey="disetujui" fill="var(--color-disetujui)" radius={4} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Status pengajuan</CardTitle>
            <CardDescription>Sebaran seluruh pengajuan.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {URUTAN_STATUS.map((s) => (
              <div key={s} className="flex items-center justify-between gap-3">
                <StatusBadge status={s} />
                <span className="text-sm font-semibold">{jumlah(s)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6 shadow-card">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Pengajuan terbaru</CardTitle>
            <CardDescription>Lima pengajuan yang paling baru masuk.</CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/pengajuan">Lihat semua</Link>
          </Button>
        </CardHeader>
        <CardContent className="divide-y">
          {daftar.slice(0, 5).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setDetail(p)}
              className="flex w-full flex-wrap items-center justify-between gap-2 py-3 text-left hover:bg-muted/60"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{p.nama_pemohon}</span>
                <span className="block text-xs text-muted-foreground">
                  {p.nomor} · {p.jenis_bantuan?.nama} · {tanggal(p.created_at)}
                </span>
              </span>
              <StatusBadge status={p.status} />
            </button>
          ))}
        </CardContent>
      </Card>
      <DetailPengajuan pengajuan={detail} peran={peran} onClose={() => setDetail(null)} />
    </>
  );
}

function DashboardWarga({ nama, userId }: { nama: string; userId: string }) {
  const pengajuan = useQuery(pengajuanQuery);
  const jenis = useQuery(jenisQuery);
  const [detail, setDetail] = useState<Pengajuan | null>(null);

  if (pengajuan.isLoading) return <Memuat />;
  if (pengajuan.error) return <Galat pesan={pengajuan.error.message} />;
  const daftar = pengajuan.data ?? [];
  const jumlah = (...s: Pengajuan["status"][]) => daftar.filter((p) => s.includes(p.status)).length;
  // Keep the open dialog in sync when a status changes live.
  const terbuka = detail ? (daftar.find((p) => p.id === detail.id) ?? null) : null;

  return (
    <>
      <PageHeader
        judul={`Halo, ${nama || "Warga"}`}
        deskripsi="Pantau pengajuan bantuan Anda di sini. Status berubah otomatis saat diperbarui petugas."
        aksi={
          <Button asChild>
            <Link to="/ajukan">
              <FilePlus2 /> Ajukan bantuan
            </Link>
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Pengajuan saya" nilai={daftar.length} ikon={FileText} />
        <StatCard
          label="Dalam proses"
          nilai={jumlah("menunggu_verifikasi", "sedang_diproses")}
          ikon={Clock}
          nada="kuning"
        />
        <StatCard
          label="Disetujui"
          nilai={jumlah("disetujui", "disalurkan")}
          ikon={CheckCircle2}
          nada="hijau"
        />
        <StatCard label="Ditolak" nilai={jumlah("ditolak")} ikon={XCircle} nada="merah" />
      </div>

      <Card className="mt-6 shadow-card">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Status pengajuan saya</CardTitle>
            <CardDescription>Ketuk salah satu untuk melihat rinciannya.</CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/riwayat">Riwayat</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {daftar.length === 0 ? (
            <Kosong ikon={Inbox} teks="Anda belum memiliki pengajuan bantuan." />
          ) : (
            <div className="divide-y">
              {daftar.slice(0, 5).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setDetail(p)}
                  className="flex w-full flex-wrap items-center justify-between gap-2 py-3 text-left hover:bg-muted/60"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      {p.jenis_bantuan?.nama}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {p.nomor} · {tanggal(p.created_at)}
                    </span>
                  </span>
                  <StatusBadge status={p.status} />
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="mt-6">
        <KartuWallet userId={userId} />
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Bantuan yang tersedia</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {(jenis.data ?? [])
          .filter((j) => j.aktif)
          .map((j) => (
            <Card key={j.id} className="flex flex-col shadow-card">
              <CardHeader>
                <CardDescription>{j.kategori}</CardDescription>
                <CardTitle className="text-base">{j.nama}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-3 text-sm">
                <p className="text-muted-foreground">{j.deskripsi}</p>
                <p>
                  <span className="font-semibold text-success-ink">{rupiah(j.nominal)}</span>
                  <span className="text-muted-foreground"> · {j.periode}</span>
                </p>
                <p className="text-xs text-muted-foreground">Syarat: {j.syarat}</p>
                <Button asChild variant="outline" size="sm" className="mt-auto self-start">
                  <Link to="/ajukan" search={{ jenis: j.id }}>
                    Ajukan
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
      </div>
      <DetailPengajuan pengajuan={terbuka} peran="masyarakat" onClose={() => setDetail(null)} />
    </>
  );
}
