import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Blocks, CheckCircle2, ClipboardCheck, Eye, Settings, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Galat, Kosong, Memuat, PageHeader } from "@/components/bagian";
import { DetailPengajuan, useUbahStatus } from "@/components/detail-pengajuan";
import { StatusBadge } from "@/components/status-badge";
import { useWallet } from "@/components/wallet-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { pengajuanQuery, semuaWalletQuery, transaksiQuery, type Pengajuan } from "@/lib/data";
import { pesanGalat, rupiah, tanggal } from "@/lib/format";
import { jaga } from "@/lib/jaga";
import { pesanGalatPhantom } from "@/lib/phantom";
import { kirimTransferDevnet } from "@/lib/solana";
import {
  evaluasiKonfigurasiSolana,
  muatKonfigurasiSolana,
  tentukanArahTransaksi,
} from "@/lib/solana-config";
import { lamportKeSol } from "@/lib/solana-tx";
import { statusBolehDipilih, type Peran, type StatusPengajuan } from "@/lib/status";
import { catatTransaksiPengajuan } from "@/lib/wallet.functions";

export const Route = createFileRoute("/_authenticated/verifikasi")({
  beforeLoad: jaga("/verifikasi"),
  head: () => ({ meta: [{ title: "Verifikasi Bantuan – SiBantu" }] }),
  component: Halaman,
});

function kelengkapan(p: Pengajuan) {
  return [
    { label: "NIK 16 digit", ok: /^\d{16}$/.test(p.nik) },
    { label: "Nomor KK 16 digit", ok: /^\d{16}$/.test(p.no_kk) },
    { label: "Alamat dan RT/RW terisi", ok: p.alamat.trim() !== "" && p.rt_rw.trim() !== "" },
    { label: "Nomor HP terisi", ok: p.no_hp.trim() !== "" },
    { label: "Pekerjaan dan penghasilan terisi", ok: p.pekerjaan.trim() !== "" },
    { label: "Alasan pengajuan jelas", ok: p.alasan.trim().length >= 10 },
  ];
}

const TOMBOL: Partial<
  Record<StatusPengajuan, { label: string; variant: "default" | "success" | "destructive" }>
> = {
  sedang_diproses: { label: "Data lengkap, proses", variant: "default" },
  disetujui: { label: "Setujui", variant: "success" },
  ditolak: { label: "Tolak", variant: "destructive" },
};

function KartuVerifikasi({
  p,
  peran,
  walletWarga,
  sudahAdaTransaksi,
  onDetail,
}: {
  p: Pengajuan;
  peran: Peran;
  walletWarga: string | null;
  sudahAdaTransaksi: boolean;
  onDetail: () => void;
}) {
  const qc = useQueryClient();
  const [catatan, setCatatan] = useState("");
  const ubah = useUbahStatus();
  const wallet = useWallet();
  const catatTx = useServerFn(catatTransaksiPengajuan);
  const cfg = useMemo(() => muatKonfigurasiSolana(), []);
  const evalCfg = useMemo(() => evaluasiKonfigurasiSolana(cfg), [cfg]);
  const arah = useMemo(() => tentukanArahTransaksi(cfg, walletWarga), [cfg, walletWarga]);
  const cek = kelengkapan(p);
  const pilihan = statusBolehDipilih(peran, p.status).filter((s) => TOMBOL[s]);

  const kirimSol = useMutation({
    mutationFn: async () => {
      if (!evalCfg.siap) throw new Error("Konfigurasi transaksi SOL belum lengkap");
      if (arah.galat || !arah.pengirim || !arah.penerima) {
        throw new Error(arah.galat ?? "Alamat pengirim atau penerima belum siap");
      }
      const aktif = wallet.alamat ?? (await wallet.hubungkan());
      if (!aktif) throw new Error("Hubungkan Phantom Wallet terlebih dahulu");
      if (aktif !== arah.pengirim) {
        throw new Error(
          `Wallet aktif (${aktif.slice(0, 4)}…${aktif.slice(-4)}) bukan wallet pembayar yang dikonfigurasi (${arah.pengirim.slice(0, 4)}…${arah.pengirim.slice(-4)}).`,
        );
      }
      const { signature } = await kirimTransferDevnet({
        dariAlamat: arah.pengirim,
        keAlamat: arah.penerima,
        lamport: evalCfg.lamport,
        signAndSend: wallet.kirimTransaksi,
      });
      await catatTx({
        data: {
          pengajuanId: p.id,
          alamatWallet: arah.penerima,
          signature,
          catatan: cfg.catatanDefault || `Verifikasi pengajuan ${p.nomor ?? ""}`.trim(),
        },
      });
      return signature;
    },
    onSuccess: () => {
      toast.success("Transaksi Solana Devnet berhasil ditandatangani dan dicatat");
      void qc.invalidateQueries({ queryKey: ["transaksi"] });
    },
    onError: (e) => {
      const msg = pesanGalatPhantom(e);
      toast.error(`Transaksi dibatalkan atau gagal: ${msg || pesanGalat(e)}`);
    },
  });

  return (
    <Card className="shadow-card">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
        <div>
          <CardTitle className="text-base">{p.nama_pemohon}</CardTitle>
          <CardDescription>
            {p.nomor} · {p.jenis_bantuan?.nama} · {tanggal(p.created_at)}
          </CardDescription>
        </div>
        <StatusBadge status={p.status} />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Kelengkapan data
            </p>
            <ul className="space-y-1.5">
              {cek.map((c) => (
                <li key={c.label} className="flex items-center gap-2 text-sm">
                  {c.ok ? (
                    <CheckCircle2 className="size-4 text-success" />
                  ) : (
                    <XCircle className="size-4 text-destructive" />
                  )}
                  <span>{c.label}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-1 text-sm">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Ringkasan
            </p>
            <p>
              {p.alamat}, RT/RW {p.rt_rw}
            </p>
            <p>
              {p.pekerjaan || "–"} · {rupiah(p.penghasilan)} per bulan · {p.jumlah_tanggungan}{" "}
              tanggungan
            </p>
            <p className="text-muted-foreground">"{p.alasan}"</p>
          </div>
        </div>
        <Textarea
          value={catatan}
          maxLength={1000}
          onChange={(e) => setCatatan(e.target.value)}
          placeholder="Catatan verifikasi (opsional)"
          aria-label={`Catatan verifikasi untuk ${p.nama_pemohon}`}
        />
        <div className="flex flex-wrap gap-2">
          {pilihan.map((s) => {
            const t = TOMBOL[s];
            if (!t) return null;
            return (
              <Button
                key={s}
                variant={t.variant}
                disabled={ubah.isPending}
                onClick={() => ubah.mutate({ id: p.id, status: s, catatan })}
              >
                {t.label}
              </Button>
            );
          })}
          <Button variant="outline" onClick={onDetail}>
            <Eye /> Lihat rincian
          </Button>
          {peran === "admin" && p.status === "disetujui" ? (
            sudahAdaTransaksi ? (
              <Badge variant="hijau" className="self-center">
                Transaksi SOL sudah dicatat
              </Badge>
            ) : evalCfg.siap ? (
              <Button
                variant="outline"
                disabled={kirimSol.isPending || Boolean(arah.galat)}
                onClick={() => kirimSol.mutate()}
                title={arah.galat ?? "Memerlukan persetujuan eksplisit di Phantom Wallet"}
              >
                <Blocks />{" "}
                {kirimSol.isPending
                  ? "Menunggu Phantom…"
                  : `Kirim ${lamportKeSol(evalCfg.lamport)} SOL (Phantom)`}
              </Button>
            ) : (
              <Badge variant="kuning" className="self-center">
                Status transaksi: BELUM DIKONFIGURASI
              </Badge>
            )
          ) : null}
        </div>
        {peran === "admin" && p.status === "disetujui" && evalCfg.siap && arah.galat ? (
          <p className="text-xs text-muted-foreground">Catatan transaksi SOL: {arah.galat}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Halaman() {
  const { role } = Route.useRouteContext();
  const pengajuan = useQuery(pengajuanQuery);
  const walletSemua = useQuery({ ...semuaWalletQuery, enabled: role === "admin" });
  const transaksi = useQuery({ ...transaksiQuery, enabled: role === "admin" });
  const [detailId, setDetailId] = useState<string | null>(null);
  const cfg = useMemo(() => muatKonfigurasiSolana(), []);
  const evalCfg = useMemo(() => evaluasiKonfigurasiSolana(cfg), [cfg]);

  const semua = pengajuan.data ?? [];
  const menunggu = semua.filter((p) => p.status === "menunggu_verifikasi");
  const diproses = semua.filter((p) => p.status === "sedang_diproses");
  const disetujui = semua.filter((p) => p.status === "disetujui");

  const walletByUser = useMemo(() => {
    const map = new Map<string, string>();
    for (const w of walletSemua.data ?? []) {
      map.set(w.user_id, w.alamat);
    }
    return map;
  }, [walletSemua.data]);

  const transaksiUserSet = useMemo(() => {
    const set = new Set<string>();
    for (const t of transaksi.data ?? []) {
      if (t.user_id) set.add(t.user_id);
    }
    return set;
  }, [transaksi.data]);

  const daftar = (items: Pengajuan[], kosong: string) =>
    items.length === 0 ? (
      <Kosong ikon={ClipboardCheck} teks={kosong} />
    ) : (
      <div className="space-y-4">
        {items.map((p) => (
          <KartuVerifikasi
            key={p.id}
            p={p}
            peran={role}
            walletWarga={p.user_id ? (walletByUser.get(p.user_id) ?? null) : null}
            sudahAdaTransaksi={Boolean(p.user_id && transaksiUserSet.has(p.user_id))}
            onDetail={() => setDetailId(p.id)}
          />
        ))}
      </div>
    );

  return (
    <>
      <PageHeader
        judul="Verifikasi Bantuan"
        deskripsi={
          role === "admin"
            ? "Periksa kelengkapan data, lalu setujui atau tolak pengajuan. Pemotongan SOL tidak pernah berjalan otomatis."
            : "Periksa kelengkapan data dan beri status verifikasi. Keputusan akhir ada pada admin."
        }
        aksi={
          role === "admin" ? (
            <Button asChild variant="outline" size="sm">
              <Link to="/transaksi">
                <Settings /> Pengaturan SOL
              </Link>
            </Button>
          ) : undefined
        }
      />
      {role === "admin" ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">Aturan transaksi Solana Devnet:</span>
            <Badge variant={evalCfg.siap ? "hijau" : "kuning"}>{evalCfg.statusLabel}</Badge>
            {!evalCfg.siap ? (
              <span className="text-xs text-muted-foreground">
                Verifikasi tetap berjalan tanpa transaksi SOL.
              </span>
            ) : null}
          </div>
          <Link to="/transaksi" className="text-xs font-medium text-primary hover:underline">
            Atur di halaman Transaksi →
          </Link>
        </div>
      ) : null}
      {pengajuan.isLoading ? (
        <Memuat />
      ) : pengajuan.error ? (
        <Galat pesan={pengajuan.error.message} />
      ) : (
        <Tabs defaultValue="menunggu">
          <TabsList>
            <TabsTrigger value="menunggu">Menunggu verifikasi ({menunggu.length})</TabsTrigger>
            <TabsTrigger value="diproses">Sedang diproses ({diproses.length})</TabsTrigger>
            {role === "admin" ? (
              <TabsTrigger value="disetujui">Disetujui ({disetujui.length})</TabsTrigger>
            ) : null}
          </TabsList>
          <TabsContent value="menunggu" className="mt-4">
            {daftar(menunggu, "Tidak ada pengajuan yang menunggu verifikasi.")}
          </TabsContent>
          <TabsContent value="diproses" className="mt-4">
            {daftar(diproses, "Tidak ada pengajuan yang sedang diproses.")}
          </TabsContent>
          {role === "admin" ? (
            <TabsContent value="disetujui" className="mt-4">
              {daftar(disetujui, "Belum ada pengajuan berstatus disetujui.")}
            </TabsContent>
          ) : null}
        </Tabs>
      )}
      <DetailPengajuan
        pengajuan={semua.find((p) => p.id === detailId) ?? null}
        peran={role}
        onClose={() => setDetailId(null)}
      />
    </>
  );
}
