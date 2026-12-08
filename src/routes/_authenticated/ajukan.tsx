import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { PageHeader } from "@/components/bagian";
import { Field, galatPerKolom } from "@/components/field";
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
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { jenisQuery } from "@/lib/data";
import { pesanGalat, rupiah } from "@/lib/format";
import { jaga } from "@/lib/jaga";

export const Route = createFileRoute("/_authenticated/ajukan")({
  validateSearch: (s: Record<string, unknown>): { jenis?: string } =>
    typeof s["jenis"] === "string" ? { jenis: s["jenis"] } : {},
  beforeLoad: jaga("/ajukan"),
  head: () => ({ meta: [{ title: "Ajukan Bantuan – SiBantu" }] }),
  component: Halaman,
});

const skema = z.object({
  jenis_bantuan_id: z.string().uuid("Pilih jenis bantuan"),
  nama_pemohon: z.string().trim().min(3, "Nama minimal 3 huruf").max(100, "Nama terlalu panjang"),
  nik: z
    .string()
    .trim()
    .regex(/^\d{16}$/, "NIK harus 16 angka"),
  no_kk: z
    .string()
    .trim()
    .regex(/^\d{16}$/, "Nomor KK harus 16 angka"),
  alamat: z.string().trim().min(5, "Alamat wajib diisi").max(200, "Alamat terlalu panjang"),
  rt_rw: z
    .string()
    .trim()
    .regex(/^\d{1,3}\/\d{1,3}$/, "Tulis seperti 01/02"),
  no_hp: z
    .string()
    .trim()
    .regex(/^[0-9+\- ]{8,16}$/, "Nomor HP tidak valid"),
  pekerjaan: z.string().trim().min(2, "Pekerjaan wajib diisi").max(60, "Pekerjaan terlalu panjang"),
  penghasilan: z
    .string()
    .trim()
    .min(1, "Penghasilan wajib diisi")
    .transform(Number)
    .pipe(z.number().min(0, "Tidak boleh negatif").max(1_000_000_000, "Nilai terlalu besar")),
  jumlah_tanggungan: z
    .string()
    .trim()
    .min(1, "Jumlah tanggungan wajib diisi")
    .transform(Number)
    .pipe(
      z.number().int("Harus bilangan bulat").min(0, "Tidak boleh negatif").max(30, "Maksimal 30"),
    ),
  alasan: z
    .string()
    .trim()
    .min(10, "Jelaskan alasan minimal 10 huruf")
    .max(1000, "Maksimal 1000 huruf"),
});
type Isian = Record<keyof z.infer<typeof skema>, string>;

function Halaman() {
  const { user, profile } = Route.useRouteContext();
  const { jenis: jenisAwal } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const jenis = useQuery(jenisQuery);
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [isian, setIsian] = useState<Isian>({
    jenis_bantuan_id: jenisAwal ?? "",
    nama_pemohon: profile?.nama_lengkap ?? "",
    nik: profile?.nik ?? "",
    no_kk: "",
    alamat: profile?.alamat ?? "",
    rt_rw: profile?.rt_rw ?? "",
    no_hp: profile?.no_hp ?? "",
    pekerjaan: "",
    penghasilan: "",
    jumlah_tanggungan: "",
    alasan: "",
  });
  const aktif = (jenis.data ?? []).filter((j) => j.aktif);
  const terpilih = aktif.find((j) => j.id === isian.jenis_bantuan_id);

  const kirim = useMutation({
    mutationFn: async (data: z.infer<typeof skema>) => {
      const { error } = await supabase
        .from("pengajuan_bantuan")
        .insert({ ...data, user_id: user.id });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Pengajuan berhasil dikirim");
      void qc.invalidateQueries({ queryKey: ["pengajuan"] });
      void navigate({ to: "/riwayat" });
    },
    onError: (e) => toast.error(`Pengajuan gagal disimpan: ${pesanGalat(e)}`),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const hasil = skema.safeParse(isian);
    if (!hasil.success) {
      setGalat(galatPerKolom(hasil.error.issues));
      toast.error("Periksa kembali isian yang ditandai");
      return;
    }
    setGalat({});
    kirim.mutate(hasil.data);
  }
  const ubah = (k: keyof Isian) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setIsian((f) => ({ ...f, [k]: e.target.value }));

  return (
    <>
      <PageHeader
        judul="Ajukan Bantuan"
        deskripsi="Isi formulir dengan data yang benar. Petugas akan memeriksa kelengkapannya."
      />
      <Card className="shadow-card">
        <CardContent className="p-4 md:p-6">
          <form onSubmit={submit} className="grid grid-cols-1 gap-5 md:grid-cols-2" noValidate>
            <Field
              id="f-jenis"
              label="Jenis bantuan"
              galat={galat["jenis_bantuan_id"]}
              className="md:col-span-2"
            >
              <Select
                value={isian.jenis_bantuan_id}
                onValueChange={(v) => setIsian((f) => ({ ...f, jenis_bantuan_id: v }))}
              >
                <SelectTrigger id="f-jenis">
                  <SelectValue placeholder="Pilih bantuan yang diajukan" />
                </SelectTrigger>
                <SelectContent>
                  {aktif.map((j) => (
                    <SelectItem key={j.id} value={j.id}>
                      {j.nama} · {rupiah(j.nominal)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {terpilih ? (
                <p className="mt-2 rounded-md bg-info-soft px-3 py-2 text-xs text-info-ink">
                  Syarat: {terpilih.syarat}
                </p>
              ) : null}
            </Field>
            <Field id="f-nama" label="Nama lengkap" galat={galat["nama_pemohon"]}>
              <Input id="f-nama" value={isian.nama_pemohon} onChange={ubah("nama_pemohon")} />
            </Field>
            <Field id="f-hp" label="Nomor HP" galat={galat["no_hp"]}>
              <Input id="f-hp" inputMode="tel" value={isian.no_hp} onChange={ubah("no_hp")} />
            </Field>
            <Field id="f-nik" label="NIK (16 angka)" galat={galat["nik"]}>
              <Input
                id="f-nik"
                inputMode="numeric"
                maxLength={16}
                value={isian.nik}
                onChange={ubah("nik")}
              />
            </Field>
            <Field id="f-kk" label="Nomor KK (16 angka)" galat={galat["no_kk"]}>
              <Input
                id="f-kk"
                inputMode="numeric"
                maxLength={16}
                value={isian.no_kk}
                onChange={ubah("no_kk")}
              />
            </Field>
            <Field id="f-alamat" label="Alamat" galat={galat["alamat"]}>
              <Input id="f-alamat" value={isian.alamat} onChange={ubah("alamat")} />
            </Field>
            <Field id="f-rt" label="RT/RW" galat={galat["rt_rw"]}>
              <Input id="f-rt" value={isian.rt_rw} onChange={ubah("rt_rw")} placeholder="01/02" />
            </Field>
            <Field id="f-kerja" label="Pekerjaan" galat={galat["pekerjaan"]}>
              <Input id="f-kerja" value={isian.pekerjaan} onChange={ubah("pekerjaan")} />
            </Field>
            <Field id="f-gaji" label="Penghasilan per bulan (Rp)" galat={galat["penghasilan"]}>
              <Input
                id="f-gaji"
                type="number"
                min={0}
                value={isian.penghasilan}
                onChange={ubah("penghasilan")}
              />
            </Field>
            <Field id="f-tg" label="Jumlah tanggungan" galat={galat["jumlah_tanggungan"]}>
              <Input
                id="f-tg"
                type="number"
                min={0}
                value={isian.jumlah_tanggungan}
                onChange={ubah("jumlah_tanggungan")}
              />
            </Field>
            <Field
              id="f-alasan"
              label="Alasan pengajuan"
              galat={galat["alasan"]}
              className="md:col-span-2"
            >
              <Textarea
                id="f-alasan"
                rows={4}
                maxLength={1000}
                value={isian.alasan}
                onChange={ubah("alasan")}
              />
            </Field>
            <div className="md:col-span-2">
              <Button type="submit" size="lg" disabled={kirim.isPending}>
                <Send /> {kirim.isPending ? "Mengirim…" : "Kirim pengajuan"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </>
  );
}
