import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Field, galatPerKolom } from "@/components/field";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

type Mode = "masuk" | "daftar";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: Mode } =>
    s["mode"] === "daftar" ? { mode: "daftar" } : {},
  head: () => ({
    meta: [
      { title: "Masuk atau Daftar – SiBantu" },
      {
        name: "description",
        content: "Masuk atau buat akun SiBantu untuk mengajukan bantuan Kelurahan Bojongsalaman.",
      },
      { property: "og:title", content: "Masuk atau Daftar – SiBantu" },
      {
        property: "og:description",
        content: "Masuk atau buat akun SiBantu untuk mengajukan bantuan Kelurahan Bojongsalaman.",
      },
    ],
  }),
  component: Halaman,
});

const skemaMasuk = z.object({
  email: z.string().trim().email("Email tidak valid").max(255, "Email terlalu panjang"),
  password: z.string().min(1, "Kata sandi wajib diisi").max(72, "Kata sandi terlalu panjang"),
});
const skemaDaftar = z.object({
  nama: z.string().trim().min(3, "Nama minimal 3 huruf").max(100, "Nama terlalu panjang"),
  email: z.string().trim().email("Email tidak valid").max(255, "Email terlalu panjang"),
  password: z
    .string()
    .min(8, "Kata sandi minimal 8 karakter")
    .max(72, "Kata sandi terlalu panjang"),
});

// Demo accounts with fictional data; remove this list and the accounts before real use.
const SANDI_CONTOH = "SiBantu-Demo-2026";
const AKUN_CONTOH = [
  { label: "Admin", email: "admin@sibantu.demo" },
  { label: "Petugas", email: "petugas@sibantu.demo" },
  { label: "Warga", email: "warga@sibantu.demo" },
];

function pesanMasuk(pesan: string) {
  if (/invalid login credentials/i.test(pesan)) return "Email atau kata sandi salah";
  if (/already registered|already exists/i.test(pesan))
    return "Email ini sudah terdaftar. Silakan masuk.";
  if (/weak|pwned|compromised/i.test(pesan)) return "Kata sandi terlalu lemah atau mudah ditebak";
  return pesan;
}

function LogoGoogle() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function Halaman() {
  const { mode } = Route.useSearch();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Mode>(mode ?? "masuk");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [isian, setIsian] = useState({ nama: "", email: "", password: "" });

  // Already signed in: skip the form.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  const ubah = (k: keyof typeof isian) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setIsian((f) => ({ ...f, [k]: e.target.value }));

  async function masuk(e: React.FormEvent) {
    e.preventDefault();
    const hasil = skemaMasuk.safeParse(isian);
    if (!hasil.success) {
      setGalat(galatPerKolom(hasil.error.issues));
      return;
    }
    setGalat({});
    setSibuk(true);
    const { error } = await supabase.auth.signInWithPassword(hasil.data);
    setSibuk(false);
    if (error) {
      toast.error(pesanMasuk(error.message));
      return;
    }
    toast.success("Berhasil masuk");
    void navigate({ to: "/dashboard" });
  }

  async function daftar(e: React.FormEvent) {
    e.preventDefault();
    const hasil = skemaDaftar.safeParse(isian);
    if (!hasil.success) {
      setGalat(galatPerKolom(hasil.error.issues));
      return;
    }
    setGalat({});
    setSibuk(true);
    const { data, error } = await supabase.auth.signUp({
      email: hasil.data.email,
      password: hasil.data.password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { nama_lengkap: hasil.data.nama },
      },
    });
    setSibuk(false);
    if (error) {
      toast.error(pesanMasuk(error.message));
      return;
    }
    if (data.session) {
      toast.success("Akun berhasil dibuat");
      void navigate({ to: "/dashboard" });
    } else {
      toast.success("Akun dibuat. Buka email Anda untuk konfirmasi, lalu masuk.");
      setTab("masuk");
    }
  }

  async function google() {
    setSibuk(true);
    const hasil = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (hasil.redirected) return;
    setSibuk(false);
    if (hasil.error) {
      toast.error("Masuk dengan Google gagal. Silakan coba lagi.");
      return;
    }
    toast.success("Berhasil masuk");
    void navigate({ to: "/dashboard" });
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-hero p-10 text-primary-foreground lg:flex">
        <Link to="/">
          <Logo terang />
        </Link>
        <div>
          <h1 className="text-4xl font-extrabold leading-tight">
            Satu pintu untuk bantuan warga Bojongsalaman.
          </h1>
          <p className="mt-4 max-w-md opacity-90">
            Ajukan, pantau, dan terima kabar pengajuan bantuan Anda secara daring.
          </p>
        </div>
        <p className="text-sm opacity-70">Sistem Informasi Bantuan Kelurahan</p>
      </aside>

      <main className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-6 lg:hidden">
            <Link to="/">
              <Logo />
            </Link>
          </div>
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-2xl">Selamat datang</CardTitle>
              <CardDescription>Masuk ke akun Anda atau daftar sebagai warga.</CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs
                value={tab}
                onValueChange={(v) => {
                  setGalat({});
                  setTab(v as Mode);
                }}
              >
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="masuk">Masuk</TabsTrigger>
                  <TabsTrigger value="daftar">Daftar</TabsTrigger>
                </TabsList>
                <TabsContent value="masuk">
                  <form onSubmit={masuk} className="mt-4 space-y-4" noValidate>
                    <Field id="m-email" label="Email" galat={galat["email"]}>
                      <Input
                        id="m-email"
                        type="email"
                        autoComplete="email"
                        value={isian.email}
                        onChange={ubah("email")}
                      />
                    </Field>
                    <Field id="m-sandi" label="Kata sandi" galat={galat["password"]}>
                      <Input
                        id="m-sandi"
                        type="password"
                        autoComplete="current-password"
                        value={isian.password}
                        onChange={ubah("password")}
                      />
                    </Field>
                    <Button type="submit" className="w-full" disabled={sibuk}>
                      {sibuk ? "Memproses…" : "Masuk"}
                    </Button>
                  </form>
                </TabsContent>
                <TabsContent value="daftar">
                  <form onSubmit={daftar} className="mt-4 space-y-4" noValidate>
                    <Field id="d-nama" label="Nama lengkap" galat={galat["nama"]}>
                      <Input
                        id="d-nama"
                        autoComplete="name"
                        value={isian.nama}
                        onChange={ubah("nama")}
                      />
                    </Field>
                    <Field id="d-email" label="Email" galat={galat["email"]}>
                      <Input
                        id="d-email"
                        type="email"
                        autoComplete="email"
                        value={isian.email}
                        onChange={ubah("email")}
                      />
                    </Field>
                    <Field
                      id="d-sandi"
                      label="Kata sandi (minimal 8 karakter)"
                      galat={galat["password"]}
                    >
                      <Input
                        id="d-sandi"
                        type="password"
                        autoComplete="new-password"
                        value={isian.password}
                        onChange={ubah("password")}
                      />
                    </Field>
                    <Button type="submit" className="w-full" disabled={sibuk}>
                      {sibuk ? "Memproses…" : "Daftar sebagai warga"}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>

              <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                atau
                <span className="h-px flex-1 bg-border" />
              </div>
              <Button
                type="button"
                variant="google"
                className="w-full"
                disabled={sibuk}
                onClick={() => void google()}
              >
                <LogoGoogle />
                Lanjutkan dengan Google
              </Button>

              <div className="mt-6 rounded-lg border border-dashed bg-secondary/50 p-4">
                <p className="text-sm font-semibold">Akun contoh</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Ketuk salah satu untuk mengisi formulir masuk. Kata sandi: {SANDI_CONTOH}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {AKUN_CONTOH.map((a) => (
                    <Button
                      key={a.email}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setTab("masuk");
                        setGalat({});
                        setIsian((f) => ({ ...f, email: a.email, password: SANDI_CONTOH }));
                      }}
                    >
                      {a.label}
                    </Button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
