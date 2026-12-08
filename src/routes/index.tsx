import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeCheck,
  ClipboardCheck,
  FilePlus2,
  HandCoins,
  ShieldCheck,
  UserCog,
  UsersRound,
} from "lucide-react";

import { Logo } from "@/components/logo";
import { StatusBadge } from "@/components/status-badge";
import { WalletButton } from "@/components/wallet-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { jenisQuery } from "@/lib/data";
import { rupiah } from "@/lib/format";
import { URUTAN_STATUS } from "@/lib/status";

const JUDUL = "SiBantu – Sistem Informasi Bantuan Kelurahan Bojongsalaman";
const DESKRIPSI =
  "Ajukan bantuan sosial, pantau statusnya, dan lihat program bantuan Kelurahan Bojongsalaman secara daring.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: JUDUL },
      { name: "description", content: DESKRIPSI },
      { property: "og:title", content: JUDUL },
      { property: "og:description", content: DESKRIPSI },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Beranda,
});

const ALUR = [
  {
    ikon: FilePlus2,
    judul: "Isi formulir",
    teks: "Daftar akun lalu isi formulir pengajuan bantuan.",
  },
  { ikon: ClipboardCheck, judul: "Verifikasi", teks: "Petugas memeriksa kelengkapan data Anda." },
  {
    ikon: BadgeCheck,
    judul: "Keputusan",
    teks: "Admin kelurahan menyetujui atau menolak pengajuan.",
  },
  {
    ikon: HandCoins,
    judul: "Penyaluran",
    teks: "Bantuan disalurkan dan tercatat di riwayat Anda.",
  },
];

const PERAN = [
  {
    ikon: UsersRound,
    judul: "Masyarakat",
    teks: "Mengajukan bantuan, memantau status, dan melihat riwayat pengajuan.",
  },
  {
    ikon: ShieldCheck,
    judul: "Petugas Verifikasi",
    teks: "Memeriksa kelengkapan data dan memberi status verifikasi.",
  },
  {
    ikon: UserCog,
    judul: "Admin Kelurahan",
    teks: "Mengelola bantuan, memutuskan pengajuan, dan membuat laporan.",
  },
];

function Beranda() {
  const sesi = useQuery({
    queryKey: ["sesi"],
    queryFn: async () => (await supabase.auth.getSession()).data.session !== null,
  });
  const jenis = useQuery(jenisQuery);
  const masuk = sesi.data === true;

  return (
    <div className="min-h-screen bg-background">
      <header className="absolute inset-x-0 top-0 z-10 text-primary-foreground">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link to="/">
            <Logo terang />
          </Link>
          <nav className="flex items-center gap-1 sm:gap-2">
            <a
              href="#bantuan"
              className="hidden rounded-md px-3 py-2 text-sm hover:bg-primary-foreground/10 sm:block"
            >
              Bantuan
            </a>
            <a
              href="#alur"
              className="hidden rounded-md px-3 py-2 text-sm hover:bg-primary-foreground/10 sm:block"
            >
              Alur
            </a>
            <WalletButton variant="heroOutline" />
            <Button asChild variant="hero" size="sm">
              {masuk ? <Link to="/dashboard">Dashboard</Link> : <Link to="/auth">Masuk</Link>}
            </Button>
          </nav>
        </div>
      </header>

      <section className="bg-hero text-primary-foreground">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-20 pt-28 md:grid-cols-[1.1fr_0.9fr] md:pb-28 md:pt-36">
          <div>
            <p className="mb-4 inline-flex rounded-full border border-primary-foreground/30 px-3 py-1 text-xs font-medium">
              Layanan digital Kelurahan Bojongsalaman
            </p>
            <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">
              Pengajuan bantuan kelurahan, kini lebih mudah dan transparan.
            </h1>
            <p className="mt-5 max-w-xl text-base opacity-90 md:text-lg">
              Ajukan bantuan dari rumah, pantau statusnya kapan saja, dan terima kabar begitu
              pengajuan Anda diputuskan.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="hero" size="lg">
                {masuk ? (
                  <Link to="/dashboard">
                    Buka dashboard <ArrowRight />
                  </Link>
                ) : (
                  <Link to="/auth" search={{ mode: "daftar" }}>
                    Ajukan bantuan <ArrowRight />
                  </Link>
                )}
              </Button>
              <Button asChild variant="heroOutline" size="lg">
                <a href="#bantuan">Lihat bantuan tersedia</a>
              </Button>
            </div>
          </div>
          <Card className="shadow-elevated">
            <CardHeader>
              <CardDescription>Contoh tampilan status</CardDescription>
              <CardTitle className="text-base">Perjalanan pengajuan Anda</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {URUTAN_STATUS.map((s, i) => (
                <div
                  key={s}
                  className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5"
                >
                  <span className="text-sm text-muted-foreground">Tahap {i + 1}</span>
                  <StatusBadge status={s} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </section>

      <section id="bantuan" className="mx-auto max-w-6xl scroll-mt-8 px-4 py-16">
        <h2 className="text-2xl font-bold md:text-3xl">Bantuan yang tersedia</h2>
        <p className="mt-2 text-muted-foreground">
          Program bantuan yang sedang dibuka untuk warga.
        </p>
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {jenis.isLoading
            ? [0, 1, 2].map((i) => (
                <div key={i} className="h-44 animate-pulse rounded-xl bg-muted" />
              ))
            : (jenis.data ?? [])
                .filter((j) => j.aktif)
                .map((j) => (
                  <Card key={j.id} className="shadow-card">
                    <CardHeader>
                      <CardDescription>{j.kategori}</CardDescription>
                      <CardTitle className="text-lg">{j.nama}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                      <p className="text-muted-foreground">{j.deskripsi}</p>
                      <p className="font-semibold text-success-ink">{rupiah(j.nominal)}</p>
                      <p className="text-xs text-muted-foreground">
                        Kuota {j.kuota} penerima · {j.periode}
                      </p>
                    </CardContent>
                  </Card>
                ))}
        </div>
        {jenis.error ? (
          <p className="mt-4 text-sm text-destructive">
            Daftar bantuan gagal dimuat. Coba muat ulang halaman.
          </p>
        ) : null}
      </section>

      <section id="alur" className="scroll-mt-8 bg-secondary/60">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-bold md:text-3xl">Alur pengajuan</h2>
          <ol className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ALUR.map((a, i) => (
              <li key={a.judul} className="rounded-xl border bg-card p-5 shadow-card">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-lg bg-success-soft text-success-ink">
                    <a.ikon className="size-5" />
                  </span>
                  <span className="text-xs font-semibold text-muted-foreground">
                    Langkah {i + 1}
                  </span>
                </div>
                <h3 className="mt-4 font-semibold">{a.judul}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{a.teks}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-2xl font-bold md:text-3xl">Untuk siapa SiBantu?</h2>
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {PERAN.map((p) => (
            <div key={p.judul} className="rounded-xl border bg-card p-5 shadow-card">
              <span className="grid size-10 place-items-center rounded-lg bg-info-soft text-info-ink">
                <p.ikon className="size-5" />
              </span>
              <h3 className="mt-4 font-semibold">{p.judul}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{p.teks}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <Logo />
          <p>Kantor Kelurahan Bojongsalaman · [alamat kantor] · [nomor telepon]</p>
        </div>
      </footer>
    </div>
  );
}
