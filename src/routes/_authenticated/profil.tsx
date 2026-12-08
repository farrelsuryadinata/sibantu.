import { useMutation } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { PageHeader } from "@/components/bagian";
import { Field, galatPerKolom } from "@/components/field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { pesanGalat } from "@/lib/format";
import { LABEL_PERAN } from "@/lib/status";

export const Route = createFileRoute("/_authenticated/profil")({
  head: () => ({ meta: [{ title: "Profil Saya – SiBantu" }] }),
  component: Halaman,
});

const skema = z.object({
  nama_lengkap: z.string().trim().min(3, "Nama minimal 3 huruf").max(100, "Nama terlalu panjang"),
  nik: z
    .string()
    .trim()
    .regex(/^(\d{16})?$/, "NIK harus 16 angka"),
  no_hp: z
    .string()
    .trim()
    .regex(/^([0-9+\- ]{8,16})?$/, "Nomor HP tidak valid"),
  alamat: z.string().trim().max(200, "Alamat terlalu panjang"),
  rt_rw: z
    .string()
    .trim()
    .regex(/^(\d{1,3}\/\d{1,3})?$/, "Tulis seperti 01/02"),
});
type Isian = z.infer<typeof skema>;

function Halaman() {
  const { user, role, profile } = Route.useRouteContext();
  const router = useRouter();
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [isian, setIsian] = useState<Isian>({
    nama_lengkap: profile?.nama_lengkap ?? "",
    nik: profile?.nik ?? "",
    no_hp: profile?.no_hp ?? "",
    alamat: profile?.alamat ?? "",
    rt_rw: profile?.rt_rw ?? "",
  });

  const simpan = useMutation({
    mutationFn: async (data: Isian) => {
      const { error } = await supabase.from("profiles").update(data).eq("id", user.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Profil berhasil diperbarui");
      void router.invalidate();
    },
    onError: (e) => toast.error(`Profil gagal disimpan: ${pesanGalat(e)}`),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const hasil = skema.safeParse(isian);
    if (!hasil.success) {
      setGalat(galatPerKolom(hasil.error.issues));
      return;
    }
    setGalat({});
    simpan.mutate(hasil.data);
  }
  const ubah = (k: keyof Isian) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setIsian((f) => ({ ...f, [k]: e.target.value }));

  return (
    <>
      <PageHeader
        judul="Profil Saya"
        deskripsi="Data ini dipakai untuk mengisi formulir pengajuan."
      />
      <Card className="max-w-2xl shadow-card">
        <CardContent className="space-y-6 p-4 md:p-6">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted-foreground">{user.email}</p>
            <Badge variant="biru">{LABEL_PERAN[role]}</Badge>
          </div>
          <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
            <Field
              id="p-nama"
              label="Nama lengkap"
              galat={galat["nama_lengkap"]}
              className="sm:col-span-2"
            >
              <Input id="p-nama" value={isian.nama_lengkap} onChange={ubah("nama_lengkap")} />
            </Field>
            <Field id="p-nik" label="NIK" galat={galat["nik"]}>
              <Input
                id="p-nik"
                inputMode="numeric"
                maxLength={16}
                value={isian.nik}
                onChange={ubah("nik")}
              />
            </Field>
            <Field id="p-hp" label="Nomor HP" galat={galat["no_hp"]}>
              <Input id="p-hp" inputMode="tel" value={isian.no_hp} onChange={ubah("no_hp")} />
            </Field>
            <Field id="p-alamat" label="Alamat" galat={galat["alamat"]}>
              <Input id="p-alamat" value={isian.alamat} onChange={ubah("alamat")} />
            </Field>
            <Field id="p-rt" label="RT/RW" galat={galat["rt_rw"]}>
              <Input id="p-rt" value={isian.rt_rw} onChange={ubah("rt_rw")} placeholder="01/02" />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={simpan.isPending}>
                {simpan.isPending ? "Menyimpan…" : "Simpan profil"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </>
  );
}
