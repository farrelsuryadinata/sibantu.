import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Blocks,
  Copy,
  ExternalLink,
  Info,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Wallet,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Galat, Kosong, Memuat, PageHeader } from "@/components/bagian";
import { Field } from "@/components/field";
import { KartuWallet } from "@/components/kartu-wallet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { salin, useWallet } from "@/components/wallet-provider";
import {
  penerimaQuery,
  pengajuanQuery,
  semuaWalletQuery,
  transaksiQuery,
  type Penerima,
  type TransaksiBlockchain,
} from "@/lib/data";
import { pesanGalat, tanggalWaktu } from "@/lib/format";
import { jaga } from "@/lib/jaga";
import { pesanGalatPhantom } from "@/lib/phantom";
import { kirimTransferDevnet, saldoDevnet, statusSignature } from "@/lib/solana";
import {
  evaluasiKonfigurasiSolana,
  KONFIGURASI_SOLANA_DEFAULT,
  muatKonfigurasiSolana,
  simpanKonfigurasiSolana,
  tentukanArahTransaksi,
  type KonfigurasiSolana,
  type PihakPembayar,
  type TujuanPenerima,
} from "@/lib/solana-config";
import { lamportKeSol, pendekkan, signatureValid, urlAlamat, urlTransaksi } from "@/lib/solana-tx";
import { catatTransaksi, periksaTransaksi } from "@/lib/wallet.functions";

export const Route = createFileRoute("/_authenticated/transaksi")({
  beforeLoad: jaga("/transaksi"),
  head: () => ({ meta: [{ title: "Transaksi Blockchain – SiBantu" }] }),
  component: Halaman,
});

const STATUS_JARINGAN: Record<
  string,
  { label: string; warna: "hijau" | "biru" | "merah" | "kuning" }
> = {
  finalized: { label: "Final", warna: "hijau" },
  confirmed: { label: "Terkonfirmasi", warna: "hijau" },
  processed: { label: "Diproses jaringan", warna: "biru" },
  gagal: { label: "Gagal", warna: "merah" },
  tidak_ditemukan: { label: "Tidak ditemukan", warna: "kuning" },
};

function BadgeJaringan({ status }: { status: string }) {
  const s = STATUS_JARINGAN[status] ?? { label: status, warna: "kuning" as const };
  return (
    <Badge variant={s.warna} className="whitespace-nowrap">
      {s.label}
    </Badge>
  );
}

function Peringatan() {
  return (
    <div className="mb-6 flex gap-3 rounded-lg border border-info/30 bg-info-soft px-4 py-3 text-sm text-info-ink">
      <Info className="mt-0.5 size-4 shrink-0" />
      <p>
        Fitur ini berjalan di jaringan uji <strong>Solana Devnet</strong>. SiBantu belum memiliki
        smart contract, sehingga catatan di halaman ini belum menjadi bukti resmi penyaluran bantuan
        di blockchain.
      </p>
    </div>
  );
}

function AlamatRingkas({ alamat }: { alamat: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <a
        href={urlAlamat(alamat)}
        target="_blank"
        rel="noopener noreferrer"
        className="font-mono text-xs text-primary underline-offset-4 hover:underline"
      >
        {pendekkan(alamat)}
      </a>
      <Button
        variant="ghost"
        size="icon"
        className="size-7"
        aria-label="Salin alamat wallet"
        onClick={() => void salin(alamat)}
      >
        <Copy />
      </Button>
    </span>
  );
}

function TabelTransaksi({
  daftar,
  onPeriksa,
  sibuk,
}: {
  daftar: TransaksiBlockchain[];
  onPeriksa?: (id: string) => void;
  sibuk?: boolean;
}) {
  if (daftar.length === 0) {
    return <Kosong ikon={Blocks} teks="Belum ada transaksi yang tercatat." />;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Waktu</TableHead>
          <TableHead>Penerima</TableHead>
          <TableHead>Kode transaksi</TableHead>
          <TableHead className="text-right">Diterima</TableHead>
          <TableHead>Status</TableHead>
          {onPeriksa ? <TableHead className="text-right">Aksi</TableHead> : null}
        </TableRow>
      </TableHeader>
      <TableBody>
        {daftar.map((t) => (
          <TableRow key={t.id}>
            <TableCell className="whitespace-nowrap text-xs">
              {tanggalWaktu(t.waktu_blok ?? t.created_at)}
            </TableCell>
            <TableCell>
              <span className="block font-medium">{t.nama_penerima || "–"}</span>
              <AlamatRingkas alamat={t.alamat_wallet} />
            </TableCell>
            <TableCell>
              <span className="inline-flex items-center gap-1">
                <a
                  href={urlTransaksi(t.signature)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-xs text-primary underline-offset-4 hover:underline"
                >
                  {pendekkan(t.signature, 8)} <ExternalLink className="size-3" />
                </a>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label="Salin kode transaksi"
                  onClick={() => void salin(t.signature, "Kode transaksi")}
                >
                  <Copy />
                </Button>
              </span>
              {t.catatan ? (
                <span className="block text-xs text-muted-foreground">{t.catatan}</span>
              ) : null}
            </TableCell>
            <TableCell className="whitespace-nowrap text-right text-sm">
              {t.jumlah_lamport != null ? `${lamportKeSol(t.jumlah_lamport)} SOL uji` : "–"}
            </TableCell>
            <TableCell>
              <BadgeJaringan status={t.status} />
              <span className="mt-1 block text-[11px] text-muted-foreground">
                diperiksa {tanggalWaktu(t.diperiksa_at)}
              </span>
            </TableCell>
            {onPeriksa ? (
              <TableCell className="text-right">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={sibuk}
                  onClick={() => onPeriksa(t.id)}
                >
                  <RefreshCw /> Periksa status
                </Button>
              </TableCell>
            ) : null}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function Halaman() {
  const { role, user } = Route.useRouteContext();
  return role === "admin" ? <TampilanAdmin /> : <TampilanWarga userId={user.id} />;
}

function TampilanWarga({ userId }: { userId: string }) {
  const transaksi = useQuery(transaksiQuery);
  return (
    <>
      <PageHeader
        judul="Transaksi Blockchain"
        deskripsi="Wallet Anda dan transaksi uji yang dicatat admin untuk Anda."
      />
      <Peringatan />
      <KartuWallet userId={userId} />
      <Card className="mt-6 shadow-card">
        <CardHeader>
          <CardTitle>Riwayat transaksi</CardTitle>
          <CardDescription>
            Setiap kode transaksi dapat diperiksa di Solana Explorer.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {transaksi.isLoading ? (
            <Memuat />
          ) : transaksi.error ? (
            <Galat pesan={transaksi.error.message} />
          ) : (
            <TabelTransaksi daftar={transaksi.data ?? []} />
          )}
        </CardContent>
      </Card>
    </>
  );
}

function PanelPengaturanSolana({
  cfg,
  onSimpan,
}: {
  cfg: KonfigurasiSolana;
  onSimpan: (baru: KonfigurasiSolana) => void;
}) {
  const wallet = useWallet();
  const [isian, setIsian] = useState<KonfigurasiSolana>(cfg);
  const hasilEval = useMemo(() => evaluasiKonfigurasiSolana(isian), [isian]);

  return (
    <Card className="shadow-card">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Settings className="size-4" /> Pengaturan Transaksi Solana Devnet
          </CardTitle>
          <CardDescription>
            Atur wallet admin, nominal SOL uji, pihak pembayar, dan alamat penerima. Sistem tidak
            pernah meminta atau menyimpan private key maupun seed phrase.
          </CardDescription>
        </div>
        <Badge variant={hasilEval.siap ? "hijau" : "kuning"}>{hasilEval.statusLabel}</Badge>
      </CardHeader>
      <CardContent className="space-y-5">
        {!hasilEval.siap ? (
          <div className="rounded-lg border border-warning/40 bg-warning-soft px-4 py-3 text-xs text-warning-ink">
            <p className="font-semibold">Status: BELUM DIKONFIGURASI</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {hasilEval.alasan.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="rounded-lg border border-success/40 bg-success-soft px-4 py-3 text-xs text-success-ink">
            Aturan transaksi siap digunakan: mengirim{" "}
            <strong>{lamportKeSol(hasilEval.lamport)} SOL uji</strong> di Solana Devnet. Setiap
            transaksi tetap memerlukan persetujuan eksplisit di Phantom Wallet.
          </div>
        )}

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const tersimpan = simpanKonfigurasiSolana(isian);
            setIsian(tersimpan);
            onSimpan(tersimpan);
            toast.success("Pengaturan transaksi Solana disimpan");
          }}
        >
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <Label htmlFor="cfg-aktif" className="text-sm font-medium">
                Aktifkan fitur transaksi SOL pada verifikasi
              </Label>
              <p className="text-xs text-muted-foreground">
                Jika nonaktif, verifikasi warga tetap berjalan tanpa transaksi SOL.
              </p>
            </div>
            <Switch
              id="cfg-aktif"
              checked={isian.aktif}
              onCheckedChange={(v) => setIsian((s) => ({ ...s, aktif: v }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="cfg-pembayar" label="Pihak yang membayar transaksi">
              <Select
                value={isian.pihakPembayar}
                onValueChange={(v) =>
                  setIsian((s) => ({ ...s, pihakPembayar: v as PihakPembayar }))
                }
              >
                <SelectTrigger id="cfg-pembayar">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="belum_diatur">Belum diatur</SelectItem>
                  <SelectItem value="admin">Wallet Admin</SelectItem>
                  <SelectItem value="warga">Wallet Warga</SelectItem>
                </SelectContent>
              </Select>
            </Field>

            <Field id="cfg-tujuan" label="Alamat penerima transaksi">
              <Select
                value={isian.tujuanPenerima}
                onValueChange={(v) =>
                  setIsian((s) => ({ ...s, tujuanPenerima: v as TujuanPenerima }))
                }
              >
                <SelectTrigger id="cfg-tujuan">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="belum_diatur">Belum diatur</SelectItem>
                  <SelectItem value="wallet_warga">Wallet Warga Penerima</SelectItem>
                  <SelectItem value="wallet_admin">Wallet Admin</SelectItem>
                  <SelectItem value="alamat_khusus">Alamat Publik Khusus</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div className="space-y-2">
            <Field id="cfg-wallet-admin" label="Alamat publik Wallet Admin (Devnet)">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="cfg-wallet-admin"
                  className="font-mono text-xs"
                  placeholder="Contoh: 7xK... (alamat publik Phantom Devnet)"
                  maxLength={64}
                  value={isian.walletAdmin}
                  onChange={(e) => setIsian((s) => ({ ...s, walletAdmin: e.target.value }))}
                />
                {wallet.alamat ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setIsian((s) => ({ ...s, walletAdmin: wallet.alamat ?? s.walletAdmin }))
                    }
                  >
                    Pakai wallet terhubung
                  </Button>
                ) : null}
              </div>
            </Field>
          </div>

          {isian.tujuanPenerima === "alamat_khusus" ? (
            <Field id="cfg-alamat-khusus" label="Alamat publik penerima khusus (Devnet)">
              <Input
                id="cfg-alamat-khusus"
                className="font-mono text-xs"
                placeholder="Masukkan alamat publik Solana Devnet"
                maxLength={64}
                value={isian.alamatKhusus}
                onChange={(e) => setIsian((s) => ({ ...s, alamatKhusus: e.target.value }))}
              />
            </Field>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="cfg-nominal" label="Nominal SOL uji per transaksi (maks. 10)">
              <Input
                id="cfg-nominal"
                type="number"
                step="0.0001"
                min="0"
                max="10"
                placeholder="0.001"
                value={isian.nominalSol}
                onChange={(e) => setIsian((s) => ({ ...s, nominalSol: e.target.value }))}
              />
            </Field>
            <Field id="cfg-catatan" label="Catatan default transaksi">
              <Input
                id="cfg-catatan"
                maxLength={300}
                value={isian.catatanDefault}
                onChange={(e) => setIsian((s) => ({ ...s, catatanDefault: e.target.value }))}
              />
            </Field>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="submit">Simpan pengaturan</Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const reset = simpanKonfigurasiSolana(KONFIGURASI_SOLANA_DEFAULT);
                setIsian(reset);
                onSimpan(reset);
                toast.info("Pengaturan transaksi dikembalikan ke belum dikonfigurasi");
              }}
            >
              Reset pengaturan
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function TampilanAdmin() {
  const qc = useQueryClient();
  const walletProvider = useWallet();
  const penerima = useQuery(penerimaQuery);
  const pengajuan = useQuery(pengajuanQuery);
  const wallet = useQuery(semuaWalletQuery);
  const transaksi = useQuery(transaksiQuery);
  const catat = useServerFn(catatTransaksi);
  const periksa = useServerFn(periksaTransaksi);

  const saldoAdmin = useQuery({
    queryKey: ["saldo-devnet", walletProvider.alamat],
    queryFn: () => saldoDevnet(walletProvider.alamat ?? ""),
    enabled: walletProvider.alamat !== null,
    staleTime: 60_000,
    retry: false,
  });

  const [cfg, setCfg] = useState<KonfigurasiSolana>(() => muatKonfigurasiSolana());
  const evalCfg = useMemo(() => evaluasiKonfigurasiSolana(cfg), [cfg]);

  const [kodeCek, setKodeCek] = useState("");
  const [hasilCek, setHasilCek] = useState<{ signature: string; status: string } | null>(null);
  const [form, setForm] = useState<{
    penerima: Penerima;
    signature: string;
    catatan: string;
  } | null>(null);
  const [galatForm, setGalatForm] = useState<string | undefined>(undefined);

  const walletPenerima = (p: Penerima) => {
    const uid = (pengajuan.data ?? []).find((x) => x.id === p.pengajuan_id)?.user_id;
    return uid ? ((wallet.data ?? []).find((w) => w.user_id === uid)?.alamat ?? null) : null;
  };

  const cek = useMutation({
    mutationFn: (signature: string) => statusSignature(signature),
    onSuccess: (status, signature) => setHasilCek({ signature, status }),
    onError: (e) => toast.error(`Gagal memeriksa ke jaringan: ${pesanGalat(e)}`),
  });

  const simpan = useMutation({
    mutationFn: (v: { penerimaId: string; signature: string; catatan: string }) =>
      catat({ data: v }),
    onSuccess: () => {
      toast.success("Transaksi tervalidasi di Devnet dan dicatat");
      setForm(null);
      void qc.invalidateQueries({ queryKey: ["transaksi"] });
    },
    onError: (e) => toast.error(`Transaksi tidak dicatat: ${pesanGalat(e)}`),
  });

  const kirimViaPhantom = useMutation({
    mutationFn: async (v: { p: Penerima; alamatWarga: string }) => {
      if (!evalCfg.siap) throw new Error("Aturan transaksi SOL belum dikonfigurasi");
      const arah = tentukanArahTransaksi(cfg, v.alamatWarga);
      if (arah.galat || !arah.pengirim || !arah.penerima) {
        throw new Error(arah.galat ?? "Alamat pengirim/penerima belum siap");
      }
      const aktif = walletProvider.alamat ?? (await walletProvider.hubungkan());
      if (!aktif) throw new Error("Hubungkan Phantom Wallet terlebih dahulu");
      if (aktif !== arah.pengirim) {
        throw new Error("Wallet Phantom yang terhubung bukan wallet pembayar yang dikonfigurasi.");
      }
      const { signature } = await kirimTransferDevnet({
        dariAlamat: arah.pengirim,
        keAlamat: arah.penerima,
        lamport: evalCfg.lamport,
        signAndSend: walletProvider.kirimTransaksi,
      });
      await catat({
        data: {
          penerimaId: v.p.id,
          signature,
          catatan: cfg.catatanDefault || `Penyaluran ke ${v.p.nama}`,
        },
      });
      return signature;
    },
    onSuccess: () => {
      toast.success("Transaksi SOL Devnet berhasil dikirim dan dicatat");
      void qc.invalidateQueries({ queryKey: ["transaksi"] });
      void qc.invalidateQueries({ queryKey: ["saldo-devnet"] });
    },
    onError: (e) => {
      const msg = pesanGalatPhantom(e);
      toast.error(`Transaksi gagal atau dibatalkan: ${msg || pesanGalat(e)}`);
    },
  });

  const perbarui = useMutation({
    mutationFn: (id: string) => periksa({ data: { id } }),
    onSuccess: (r) => {
      toast.success(`Status di jaringan: ${STATUS_JARINGAN[r.status]?.label ?? r.status}`);
      void qc.invalidateQueries({ queryKey: ["transaksi"] });
    },
    onError: (e) => toast.error(`Gagal memeriksa status: ${pesanGalat(e)}`),
  });

  return (
    <>
      <PageHeader
        judul="Transaksi Blockchain"
        deskripsi="Pengaturan aturan SOL, wallet penerima, dan riwayat transaksi uji di Solana Devnet."
      />
      <Peringatan />

      <Card className="mb-6 shadow-card">
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
              <Wallet className="size-5" />
            </span>
            <div>
              <CardTitle className="text-base">Wallet Phantom Terhubung (Admin)</CardTitle>
              <CardDescription>
                Digunakan untuk melihat saldo atau menandatangani transaksi uji secara eksplisit.
              </CardDescription>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant={walletProvider.alamat ? "hijau" : "secondary"}>
              {walletProvider.alamat ? "Terhubung" : "Belum terhubung"}
            </Badge>
            <Badge variant={evalCfg.siap ? "hijau" : "kuning"}>
              Aturan SOL: {evalCfg.statusLabel}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          {walletProvider.alamat ? (
            <div className="space-y-1">
              <p className="break-all font-mono text-xs">{walletProvider.alamat}</p>
              <p className="text-xs text-muted-foreground">
                Saldo Devnet:{" "}
                {saldoAdmin.isLoading
                  ? "memuat…"
                  : saldoAdmin.data != null
                    ? `${lamportKeSol(saldoAdmin.data)} SOL (uji)`
                    : "tidak dapat dimuat"}
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Belum ada wallet Phantom yang terhubung di peramban ini.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {!walletProvider.alamat ? (
              <Button
                size="sm"
                disabled={walletProvider.menghubungkan}
                onClick={() => void walletProvider.hubungkan()}
              >
                Hubungkan Phantom Wallet
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => void walletProvider.putuskan()}>
                Putuskan koneksi
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="riwayat">
        <TabsList>
          <TabsTrigger value="riwayat">Riwayat &amp; Catat Transaksi</TabsTrigger>
          <TabsTrigger value="pengaturan">Pengaturan Transaksi SOL</TabsTrigger>
        </TabsList>

        <TabsContent value="pengaturan" className="mt-4">
          <PanelPengaturanSolana cfg={cfg} onSimpan={setCfg} />
        </TabsContent>

        <TabsContent value="riwayat" className="mt-4 space-y-6">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle>Periksa status transaksi</CardTitle>
              <CardDescription>
                Tempel kode transaksi (Transaction Signature) Devnet.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                className="flex flex-col gap-3 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  const s = kodeCek.trim();
                  if (!signatureValid(s)) {
                    toast.error("Kode transaksi tidak valid");
                    return;
                  }
                  setHasilCek(null);
                  cek.mutate(s);
                }}
              >
                <Input
                  value={kodeCek}
                  onChange={(e) => setKodeCek(e.target.value)}
                  placeholder="Kode transaksi"
                  aria-label="Kode transaksi"
                  className="font-mono text-xs"
                  maxLength={128}
                />
                <Button type="submit" disabled={cek.isPending}>
                  <Search /> {cek.isPending ? "Memeriksa…" : "Periksa"}
                </Button>
              </form>
              {hasilCek ? (
                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border px-4 py-3">
                  <BadgeJaringan status={hasilCek.status} />
                  <a
                    href={urlTransaksi(hasilCek.signature)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-xs text-primary underline-offset-4 hover:underline"
                  >
                    {pendekkan(hasilCek.signature, 10)} <ExternalLink className="size-3" />
                  </a>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader>
              <CardTitle>Wallet penerima bantuan</CardTitle>
              <CardDescription>
                Hanya alamat publik yang terlihat. Admin tidak dapat mengakses atau mengendalikan
                wallet warga.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {penerima.isLoading || wallet.isLoading || pengajuan.isLoading ? (
                <Memuat />
              ) : penerima.error ? (
                <Galat pesan={penerima.error.message} />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Penerima</TableHead>
                      <TableHead>Jenis bantuan</TableHead>
                      <TableHead>Alamat wallet</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(penerima.data ?? []).map((p) => {
                      const alamat = walletPenerima(p);
                      return (
                        <TableRow key={p.id}>
                          <TableCell className="font-medium">{p.nama}</TableCell>
                          <TableCell>{p.jenis_bantuan?.nama}</TableCell>
                          <TableCell>
                            {alamat ? (
                              <AlamatRingkas alamat={alamat} />
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                Belum menautkan wallet
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex flex-wrap justify-end gap-2">
                              {evalCfg.siap && alamat ? (
                                <Button
                                  size="sm"
                                  disabled={kirimViaPhantom.isPending}
                                  onClick={() => kirimViaPhantom.mutate({ p, alamatWarga: alamat })}
                                >
                                  <Send />{" "}
                                  {kirimViaPhantom.isPending
                                    ? "Memproses…"
                                    : `Kirim ${lamportKeSol(evalCfg.lamport)} SOL`}
                                </Button>
                              ) : null}
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={!alamat}
                                onClick={() => {
                                  setGalatForm(undefined);
                                  setForm({ penerima: p, signature: "", catatan: "" });
                                }}
                              >
                                <Plus /> Catat transaksi
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader>
              <CardTitle>Riwayat transaksi bantuan</CardTitle>
              <CardDescription>
                Transaksi uji yang sudah divalidasi ke jaringan Solana Devnet.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {transaksi.isLoading ? (
                <Memuat />
              ) : transaksi.error ? (
                <Galat pesan={transaksi.error.message} />
              ) : (
                <TabelTransaksi
                  daftar={transaksi.data ?? []}
                  onPeriksa={(id) => perbarui.mutate(id)}
                  sibuk={perbarui.isPending}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={form !== null} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Catat transaksi untuk {form?.penerima.nama}</DialogTitle>
            <DialogDescription>
              Sistem memeriksa kode ini ke Solana Devnet dan hanya menyimpannya bila transaksinya
              berhasil dan melibatkan wallet penerima.
            </DialogDescription>
          </DialogHeader>
          {form ? (
            <form
              className="space-y-4"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                const signature = form.signature.trim();
                if (!signatureValid(signature)) {
                  setGalatForm("Kode transaksi tidak valid");
                  return;
                }
                setGalatForm(undefined);
                simpan.mutate({ penerimaId: form.penerima.id, signature, catatan: form.catatan });
              }}
            >
              <Field id="tx-kode" label="Kode transaksi (Transaction Signature)" galat={galatForm}>
                <Input
                  id="tx-kode"
                  className="font-mono text-xs"
                  maxLength={128}
                  value={form.signature}
                  onChange={(e) => setForm({ ...form, signature: e.target.value })}
                />
              </Field>
              <Field id="tx-catatan" label="Catatan (opsional)">
                <Input
                  id="tx-catatan"
                  maxLength={300}
                  value={form.catatan}
                  onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                />
              </Field>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setForm(null)}>
                  Batal
                </Button>
                <Button type="submit" disabled={simpan.isPending}>
                  {simpan.isPending ? "Memvalidasi…" : "Validasi dan catat"}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
