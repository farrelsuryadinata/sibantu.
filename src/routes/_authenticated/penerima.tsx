import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Search, Trash2, UsersRound } from "lucide-react";
import { useMemo, useState } from "react";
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
import { jenisQuery, penerimaQuery, ubahStatus, type Penerima } from "@/lib/data";
import { pesanGalat, rupiah, tanggal } from "@/lib/format";
import { jaga } from "@/lib/jaga";

export const Route = createFileRoute("/_authenticated/penerima")({
  beforeLoad: jaga("/penerima"),
  head: () => ({ meta: [{ title: "Data Penerima Bantuan – SiBantu" }] }),
  component: Halaman,
});

const skema = z.object({
  nama: z.string().trim().min(3, "Nama minimal 3 huruf").max(100, "Nama terlalu panjang"),
  nik: z
    .string()
    .trim()
    .regex(/^\d{16}$/, "NIK harus 16 angka"),
  alamat: z.string().trim().min(5, "Alamat wajib diisi").max(200, "Alamat terlalu panjang"),
  rt_rw: z.string().trim().max(10, "RT/RW terlalu panjang"),
  jenis_bantuan_id: z.string().uuid("Pilih jenis bantuan"),
  nominal: z.coerce
    .number()
    .min(0, "Nilai tidak boleh negatif")
    .max(1_000_000_000, "Nilai terlalu besar"),
  keterangan: z.string().trim().max(300, "Keterangan terlalu panjang"),
});

type Isian = Record<keyof z.infer<typeof skema>, string>;
const KOSONG: Isian = {
  nama: "",
  nik: "",
  alamat: "",
  rt_rw: "",
  jenis_bantuan_id: "",
  nominal: "",
  keterangan: "",
};

function Halaman() {
  const qc = useQueryClient();
  const penerima = useQuery(penerimaQuery);
  const jenis = useQuery(jenisQuery);
  const [cari, setCari] = useState("");
  const [saring, setSaring] = useState("semua");
  const [form, setForm] = useState<{ id: string | null; isian: Isian } | null>(null);
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [hapus, setHapus] = useState<Penerima | null>(null);

  const segarkan = () => {
    void qc.invalidateQueries({ queryKey: ["penerima"] });
    void qc.invalidateQueries({ queryKey: ["pengajuan"] });
    void qc.invalidateQueries({ queryKey: ["riwayat"] });
  };

  const daftar = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return (penerima.data ?? []).filter(
      (p) =>
        (saring === "semua" || p.status_penyaluran === saring) &&
        (!q || p.nama.toLowerCase().includes(q) || p.nik.includes(q)),
    );
  }, [penerima.data, cari, saring]);

  const simpan = useMutation({
    mutationFn: async (v: { id: string | null; data: z.infer<typeof skema> }) => {
      const res = v.id
        ? await supabase.from("penerima_bantuan").update(v.data).eq("id", v.id)
        : await supabase.from("penerima_bantuan").insert(v.data);
      if (res.error) throw new Error(res.error.message);
    },
    onSuccess: () => {
      toast.success("Data penerima disimpan");
      setForm(null);
      segarkan();
    },
    onError: (e) => toast.error(`Gagal menyimpan: ${pesanGalat(e)}`),
  });

  // Recipients that came from a request keep the request status in step; manual ones are updated directly.
  const salurkan = useMutation({
    mutationFn: async (v: { p: Penerima; sudah: boolean }) => {
      if (v.p.pengajuan_id) {
        await ubahStatus(v.p.pengajuan_id, v.sudah ? "disalurkan" : "disetujui", "");
        return;
      }
      const { error } = await supabase
        .from("penerima_bantuan")
        .update({
          status_penyaluran: v.sudah ? "sudah" : "belum",
          tanggal_penyaluran: v.sudah ? new Date().toISOString().slice(0, 10) : null,
        })
        .eq("id", v.p.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, v) => {
      toast.success(v.sudah ? "Bantuan ditandai sudah disalurkan" : "Penyaluran dibatalkan");
      segarkan();
    },
    onError: (e) => toast.error(`Gagal memperbarui: ${pesanGalat(e)}`),
  });

  const hapusData = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("penerima_bantuan").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Data penerima dihapus");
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

  const ubah = (k: keyof Isian) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => (f ? { ...f, isian: { ...f.isian, [k]: e.target.value } } : f));

  return (
    <>
      <PageHeader
        judul="Data Penerima Bantuan"
        deskripsi="Warga yang pengajuannya disetujui dan status penyalurannya."
        aksi={
          <Button
            onClick={() => {
              setGalat({});
              setForm({ id: null, isian: KOSONG });
            }}
          >
            <Plus /> Tambah penerima
          </Button>
        }
      />
      <Card className="shadow-card">
        <CardContent className="space-y-4 p-4 md:p-6">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px]">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <Input
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari nama atau NIK"
                className="pl-9"
                aria-label="Cari penerima"
              />
            </div>
            <Select value={saring} onValueChange={setSaring}>
              <SelectTrigger aria-label="Saring penyaluran">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="semua">Semua penyaluran</SelectItem>
                <SelectItem value="belum">Belum disalurkan</SelectItem>
                <SelectItem value="sudah">Sudah disalurkan</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {penerima.isLoading ? (
            <Memuat />
          ) : penerima.error ? (
            <Galat pesan={penerima.error.message} />
          ) : daftar.length === 0 ? (
            <Kosong ikon={UsersRound} teks="Tidak ada penerima yang cocok." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Penerima</TableHead>
                  <TableHead>Jenis bantuan</TableHead>
                  <TableHead>Nilai</TableHead>
                  <TableHead>Penyaluran</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {daftar.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <span className="block font-medium">{p.nama}</span>
                      <span className="block text-xs text-muted-foreground">
                        {p.alamat} · RT/RW {p.rt_rw || "–"}
                      </span>
                    </TableCell>
                    <TableCell>{p.jenis_bantuan?.nama}</TableCell>
                    <TableCell className="whitespace-nowrap">{rupiah(p.nominal)}</TableCell>
                    <TableCell>
                      {p.status_penyaluran === "sudah" ? (
                        <Badge variant="hijau" className="whitespace-nowrap">
                          Disalurkan {tanggal(p.tanggal_penyaluran)}
                        </Badge>
                      ) : (
                        <Badge variant="kuning" className="whitespace-nowrap">
                          Belum disalurkan
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={salurkan.isPending}
                          onClick={() =>
                            salurkan.mutate({ p, sudah: p.status_penyaluran !== "sudah" })
                          }
                        >
                          {p.status_penyaluran === "sudah" ? "Batalkan" : "Tandai disalurkan"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Ubah ${p.nama}`}
                          onClick={() => {
                            setGalat({});
                            setForm({
                              id: p.id,
                              isian: {
                                nama: p.nama,
                                nik: p.nik,
                                alamat: p.alamat,
                                rt_rw: p.rt_rw,
                                jenis_bantuan_id: p.jenis_bantuan_id,
                                nominal: String(p.nominal),
                                keterangan: p.keterangan ?? "",
                              },
                            });
                          }}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Hapus ${p.nama}`}
                          onClick={() => setHapus(p)}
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
            <DialogTitle>{form?.id ? "Ubah penerima" : "Tambah penerima"}</DialogTitle>
            <DialogDescription>
              Gunakan data contoh, bukan data pribadi warga nyata.
            </DialogDescription>
          </DialogHeader>
          {form ? (
            <form onSubmit={kirim} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
              <Field
                id="pn-nama"
                label="Nama lengkap"
                galat={galat["nama"]}
                className="sm:col-span-2"
              >
                <Input id="pn-nama" value={form.isian.nama} onChange={ubah("nama")} />
              </Field>
              <Field id="pn-nik" label="NIK" galat={galat["nik"]}>
                <Input
                  id="pn-nik"
                  inputMode="numeric"
                  value={form.isian.nik}
                  onChange={ubah("nik")}
                />
              </Field>
              <Field id="pn-rt" label="RT/RW" galat={galat["rt_rw"]}>
                <Input
                  id="pn-rt"
                  value={form.isian.rt_rw}
                  onChange={ubah("rt_rw")}
                  placeholder="01/02"
                />
              </Field>
              <Field
                id="pn-alamat"
                label="Alamat"
                galat={galat["alamat"]}
                className="sm:col-span-2"
              >
                <Input id="pn-alamat" value={form.isian.alamat} onChange={ubah("alamat")} />
              </Field>
              <Field id="pn-jenis" label="Jenis bantuan" galat={galat["jenis_bantuan_id"]}>
                <Select
                  value={form.isian.jenis_bantuan_id}
                  onValueChange={(v) => {
                    const j = (jenis.data ?? []).find((x) => x.id === v);
                    setForm((f) =>
                      f
                        ? {
                            ...f,
                            isian: {
                              ...f.isian,
                              jenis_bantuan_id: v,
                              nominal: f.isian.nominal || String(j?.nominal ?? ""),
                            },
                          }
                        : f,
                    );
                  }}
                >
                  <SelectTrigger id="pn-jenis">
                    <SelectValue placeholder="Pilih" />
                  </SelectTrigger>
                  <SelectContent>
                    {(jenis.data ?? []).map((j) => (
                      <SelectItem key={j.id} value={j.id}>
                        {j.nama}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field id="pn-nominal" label="Nilai bantuan (Rp)" galat={galat["nominal"]}>
                <Input
                  id="pn-nominal"
                  type="number"
                  min={0}
                  value={form.isian.nominal}
                  onChange={ubah("nominal")}
                />
              </Field>
              <Field
                id="pn-ket"
                label="Keterangan (opsional)"
                galat={galat["keterangan"]}
                className="sm:col-span-2"
              >
                <Input id="pn-ket" value={form.isian.keterangan} onChange={ubah("keterangan")} />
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
            <AlertDialogTitle>Hapus {hapus?.nama} dari daftar penerima?</AlertDialogTitle>
            <AlertDialogDescription>
              Data penerima ini akan dihapus. Pengajuan asalnya tidak ikut terhapus.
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
