import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";

import { Galat, Memuat, PageHeader } from "@/components/bagian";
import { Card, CardContent } from "@/components/ui/card";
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
import { penggunaQuery } from "@/lib/data";
import { pesanGalat, tanggal } from "@/lib/format";
import { jaga } from "@/lib/jaga";
import { LABEL_PERAN, type Peran } from "@/lib/status";

export const Route = createFileRoute("/_authenticated/pengguna")({
  beforeLoad: jaga("/pengguna"),
  head: () => ({ meta: [{ title: "Pengguna – SiBantu" }] }),
  component: Halaman,
});

const PERAN: Peran[] = ["masyarakat", "petugas", "admin"];

function Halaman() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const pengguna = useQuery(penggunaQuery);

  const ubahPeran = useMutation({
    mutationFn: async (v: { id: string; role: Peran }) => {
      const { data, error } = await supabase
        .from("user_roles")
        .update({ role: v.role })
        .eq("user_id", v.id)
        .select("user_id");
      if (error) throw new Error(error.message);
      if (data.length === 0) throw new Error("peran tidak berubah");
    },
    onSuccess: (_d, v) => {
      toast.success(`Peran diubah menjadi ${LABEL_PERAN[v.role]}`);
      void qc.invalidateQueries({ queryKey: ["pengguna"] });
    },
    onError: (e) => toast.error(`Gagal mengubah peran: ${pesanGalat(e)}`),
  });

  return (
    <>
      <PageHeader
        judul="Pengguna"
        deskripsi="Atur siapa yang menjadi admin, petugas verifikasi, atau masyarakat."
      />
      <Card className="shadow-card">
        <CardContent className="p-4 md:p-6">
          {pengguna.isLoading ? (
            <Memuat />
          ) : pengguna.error ? (
            <Galat pesan={pengguna.error.message} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Terdaftar</TableHead>
                  <TableHead>Peran</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(pengguna.data ?? []).map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">
                      {p.nama_lengkap || "–"}
                      {p.id === user.id ? (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          (Anda)
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>{p.email}</TableCell>
                    <TableCell className="whitespace-nowrap">{tanggal(p.created_at)}</TableCell>
                    <TableCell>
                      <Select
                        value={p.role}
                        disabled={p.id === user.id || ubahPeran.isPending}
                        onValueChange={(v) => ubahPeran.mutate({ id: p.id, role: v as Peran })}
                      >
                        <SelectTrigger className="w-48" aria-label={`Peran ${p.nama_lengkap}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PERAN.map((r) => (
                            <SelectItem key={r} value={r}>
                              {LABEL_PERAN[r]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <p className="mt-4 text-xs text-muted-foreground">
            Peran Anda sendiri tidak bisa diubah dari sini agar selalu ada admin.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
