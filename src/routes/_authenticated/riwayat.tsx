import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { FilePlus2, History } from "lucide-react";

import { Galat, Kosong, Memuat, PageHeader } from "@/components/bagian";
import { LinimasaRiwayat } from "@/components/detail-pengajuan";
import { StatusBadge } from "@/components/status-badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { pengajuanQuery } from "@/lib/data";
import { rupiah, tanggal } from "@/lib/format";
import { jaga } from "@/lib/jaga";

export const Route = createFileRoute("/_authenticated/riwayat")({
  beforeLoad: jaga("/riwayat"),
  head: () => ({ meta: [{ title: "Riwayat Pengajuan – SiBantu" }] }),
  component: Halaman,
});

function Halaman() {
  const pengajuan = useQuery(pengajuanQuery);
  const daftar = pengajuan.data ?? [];

  return (
    <>
      <PageHeader
        judul="Riwayat Pengajuan"
        deskripsi="Semua pengajuan bantuan Anda dan perjalanan statusnya."
        aksi={
          <Button asChild>
            <Link to="/ajukan">
              <FilePlus2 /> Ajukan bantuan
            </Link>
          </Button>
        }
      />
      {pengajuan.isLoading ? (
        <Memuat />
      ) : pengajuan.error ? (
        <Galat pesan={pengajuan.error.message} />
      ) : daftar.length === 0 ? (
        <Kosong ikon={History} teks="Belum ada pengajuan. Mulai dengan mengajukan bantuan." />
      ) : (
        <Card className="shadow-card">
          <CardContent className="p-2 md:p-4">
            <Accordion type="single" collapsible>
              {daftar.map((p) => (
                <AccordionItem key={p.id} value={p.id}>
                  <AccordionTrigger className="px-2 hover:no-underline">
                    <span className="flex flex-1 flex-wrap items-center justify-between gap-2 pr-3 text-left">
                      <span>
                        <span className="block text-sm font-semibold">{p.jenis_bantuan?.nama}</span>
                        <span className="block text-xs font-normal text-muted-foreground">
                          {p.nomor} · {tanggal(p.created_at)}
                        </span>
                      </span>
                      <StatusBadge status={p.status} />
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-4 px-2">
                    <p className="text-sm text-muted-foreground">
                      Nilai bantuan {rupiah(p.jenis_bantuan?.nominal)} · Alasan: {p.alasan}
                    </p>
                    {p.catatan_petugas ? (
                      <p className="rounded-md bg-muted px-3 py-2 text-sm">
                        Catatan petugas: {p.catatan_petugas}
                      </p>
                    ) : null}
                    <LinimasaRiwayat pengajuan={p} />
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      )}
    </>
  );
}
