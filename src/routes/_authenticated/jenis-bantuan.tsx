import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Gift, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Galat, Kosong, Memuat, PageHeader } from "@/components/bagian";
import { Field, galatPerKolom } from "@/components/field";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { jenisQuery, type JenisBantuan } from "@/lib/data";
import { pesanGalat, rupiah } from "@/lib/format";
import { jaga } from "@/lib/jaga";

export const Route = createFileRoute("/_authenticated/jenis-bantuan")({
  beforeLoad: jaga("/jenis-bantuan"),
  head: () => ({ meta: [{ title: "Jenis Bantuan – SiBantu" }] }),
  component: Halaman,
});

const skema = z.object({
  nama: z.string().trim().min(3, "Nama minimal 3 huruf").max(100, "Nama terlalu panjang"),
  kategori: z.string().trim().min(2, "Kategori wajib diisi").max(50, "Kategori terlalu panjang"),
  deskripsi: z.string().trim().max(500, "Deskripsi terlalu panjang"),
  syarat: z.string().trim().max(500, "Syarat terlalu panjang"),
  periode: z.string().trim().max(60, "Periode terlalu panjang"),
  nominal: z.coerce
    .number()
    .min(0, "Nilai tidak boleh negatif")
    .max(1_000_000_000, "Nilai terlalu besar"),
  kuota: z.coerce
    .number()
    .int("Kuota harus bilangan bulat")
    .min(0, "Kuota tidak boleh negatif")
    .max(100000),
});
type Isian = Record<keyof z.infer<typeof skema>, string>;
const KOSONG: Isian = {
  nama: "",
  kategori: "",
  deskripsi: "",
  syarat: "",
  periode: "",
  nominal: "",
  kuota: "",
};

function Halaman() {
  const qc = useQueryClient();
  const jenis = useQuery(jenisQuery);
  const [form, setForm] = useState<{ id: string | null; isian: Isian } | null>(null);
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [hapus, setHapus] = useState<JenisBantuan | null>(null);
  const segarkan = () => void qc.invalidateQueries({ queryKey: ["jenis"] });

  const simpan = useMutation({
    mutationFn: async (v: { id: string | null; data: z.infer<typeof skema> }) => {
      const res = v.id
        ? await supabase.from("jenis_bantuan").update(v.data).eq("id", v.id)
        : await supabase.from("jenis_bantuan").insert(v.data);
      if (res.error) throw new Error(res.error.message);
    },
    onSuccess: () => {
      toast.success("Data bantuan disimpan");
      setForm(null);
      segarkan();
    },
    onError: (e) => toast.error(`Gagal menyimpan: ${pesanGalat(e)}`),
  });

  const aktifkan = useMutation({
    mutationFn: async (v: { id: string; aktif: boolean }) => {
      const { error } = await supabase
        .from("jenis_bantuan")
        .update({ aktif: v.aktif })
        .eq("id", v.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, v) => {
      toast.success(v.aktif ? "Bantuan dibuka" : "Bantuan ditutup");
      segarkan();
    },
    onError: (e) => toast.error(`Gagal memperbarui: ${pesanGalat(e)}`),
  });

  const hapusData = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("jenis_bantuan").delete().eq("id", id);
      if (error) {
        throw new Error(
          error.code === "23503"
            ? "bantuan ini sudah dipakai pada pengajuan atau penerima. Tutup saja bantuannya."
            : error.message,
        );
      }
    },
    onSuccess: () => {
      toast.success("Data bantuan dihapus");
      segarkan();
    },
    onError: (e) => toast.error(`Gagal menghapus: ${pesanGalat(e)}`),
  });

  function kirim(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const hasil = skema.safeParse(form.isian);
    if (!hasil.success) {
      setGalat(galatPerKolom(hasil.error.issues));
      return;
    }
    setGalat({});
    simpan.mutate({ id: form.id, data: hasil.data });
  }
  const ubah = (k: keyof Isian) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => (f ? { ...f, isian: { ...f.isian, [k]: e.target.value } } : f));

  return (
    <>
      <PageHeader
        judul="Jenis Bantuan"
        deskripsi="Program bantuan yang bisa diajukan masyarakat."
        aksi={
          <Button
            onClick={() => {
              setGalat({});
              setForm({ id: null, isian: KOSONG });
            }}
          >
            <Plus /> Tambah bantuan
          </Button>
        }
      />
      <Card className="shadow-card">
        <CardContent className="p-4 md:p-6">
          {jenis.isLoading ? (
            <Memuat />
          ) : jenis.error ? (
            <Galat pesan={jenis.error.message} />
          ) : (jenis.data ?? []).length === 0 ? (
            <Kosong ikon={Gift} teks="Belum ada data bantuan." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bantuan</TableHead>
                  <TableHead>Nilai</TableHead>
                  <TableHead>Kuota</TableHead>
                  <TableHead>Periode</TableHead>
                  <TableHead>Dibuka</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(jenis.data ?? []).map((j) => (
                  <TableRow key={j.id}>
                    <TableCell>
                      <span className="block font-medium">{j.nama}</span>
                      <Badge variant="secondary" className="mt-1">
                        {j.kategori}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{rupiah(j.nominal)}</TableCell>
                    <TableCell>{j.kuota}</TableCell>
                    <TableCell className="whitespace-nowrap">{j.periode || "–"}</TableCell>
                    <TableCell>
                      <Switch
                        checked={j.aktif}
                        aria-label={`Buka pendaftaran ${j.nama}`}
                        onCheckedChange={(v) => aktifkan.mutate({ id: j.id, aktif: v })}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Ubah ${j.nama}`}
                          onClick={() => {
                            setGalat({});
                            setForm({
                              id: j.id,
                              isian: {
                                nama: j.nama,
                                kategori: j.kategori,
                                deskripsi: j.deskripsi,
                                syarat: j.syarat,
                                periode: j.periode,
                                nominal: String(j.nominal),
                                kuota: String(j.kuota),
                              },
                            });
                          }}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Hapus ${j.nama}`}
                          onClick={() => setHapus(j)}
                        >
                          <Trash2 className="text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={form !== null} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{form?.id ? "Ubah bantuan" : "Tambah bantuan"}</DialogTitle>
            <DialogDescription>Informasi ini tampil untuk masyarakat.</DialogDescription>
          </DialogHeader>
          {form ? (
            <form onSubmit={kirim} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
              <Field
                id="jb-nama"
                label="Nama bantuan"
                galat={galat["nama"]}
                className="sm:col-span-2"
              >
                <Input id="jb-nama" value={form.isian.nama} onChange={ubah("nama")} />
              </Field>
              <Field id="jb-kategori" label="Kategori" galat={galat["kategori"]}>
                <Input
                  id="jb-kategori"
                  value={form.isian.kategori}
                  onChange={ubah("kategori")}
                  placeholder="Pangan"
                />
              </Field>
              <Field id="jb-periode" label="Periode" galat={galat["periode"]}>
                <Input
                  id="jb-periode"
                  value={form.isian.periode}
                  onChange={ubah("periode")}
                  placeholder="Januari – Desember 2026"
                />
              </Field>
              <Field id="jb-nominal" label="Nilai bantuan (Rp)" galat={galat["nominal"]}>
                <Input
                  id="jb-nominal"
                  type="number"
                  min={0}
                  value={form.isian.nominal}
                  onChange={ubah("nominal")}
                />
              </Field>
              <Field id="jb-kuota" label="Kuota penerima" galat={galat["kuota"]}>
                <Input
                  id="jb-kuota"
                  type="number"
                  min={0}
                  value={form.isian.kuota}
                  onChange={ubah("kuota")}
                />
              </Field>
              <Field
                id="jb-desk"
                label="Deskripsi"
                galat={galat["deskripsi"]}
                className="sm:col-span-2"
              >
                <Textarea id="jb-desk" value={form.isian.deskripsi} onChange={ubah("deskripsi")} />
              </Field>
              <Field
                id="jb-syarat"
                label="Persyaratan"
                galat={galat["syarat"]}
                className="sm:col-span-2"
              >
                <Textarea id="jb-syarat" value={form.isian.syarat} onChange={ubah("syarat")} />
              </Field>
              <DialogFooter className="sm:col-span-2">
                <Button type="button" variant="outline" onClick={() => setForm(null)}>
                  Batal
                </Button>
                <Button type="submit" disabled={simpan.isPending}>
                  {simpan.isPending ? "Menyimpan…" : "Simpan"}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog open={hapus !== null} onOpenChange={(o) => !o && setHapus(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus {hapus?.nama}?</AlertDialogTitle>
            <AlertDialogDescription>
              Bantuan yang sudah pernah diajukan tidak bisa dihapus, hanya bisa ditutup.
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
