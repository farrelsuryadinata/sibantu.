import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { HandHeart, RotateCcw, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  type PromptInputMessage,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { PageHeader } from "@/components/bagian";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { periksaGroq, tanyaAsisten } from "@/lib/asisten.functions";
import { jaga } from "@/lib/jaga";
import type { Peran } from "@/lib/status";

export const Route = createFileRoute("/_authenticated/asisten")({
  beforeLoad: jaga("/asisten"),
  head: () => ({ meta: [{ title: "Asisten SiBantu – SiBantu" }] }),
  component: Halaman,
});

type Pesan = { id: string; role: "user" | "assistant"; content: string };

const SARAN: Record<Peran, string[]> = {
  masyarakat: [
    "Apa saja persyaratan bantuan yang tersedia?",
    "Bagaimana cara mengajukan bantuan?",
    "Bagaimana status pengajuan saya?",
  ],
  petugas: [
    "Berapa pengajuan yang menunggu verifikasi?",
    "Jelaskan tahapan proses verifikasi.",
    "Apa persyaratan tiap jenis bantuan?",
  ],
  admin: [
    "Ringkas jumlah pengajuan per status.",
    "Pengajuan mana yang masih sedang diproses?",
    "Apa persyaratan tiap jenis bantuan?",
  ],
};

function TandaAsisten({ besar = false }: { besar?: boolean }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground ${besar ? "size-12" : "size-7"}`}
      aria-hidden
    >
      <HandHeart className={besar ? "size-6" : "size-4"} />
    </span>
  );
}

function Halaman() {
  const { role } = Route.useRouteContext();
  const tanya = useServerFn(tanyaAsisten);
  const periksa = useServerFn(periksaGroq);
  const [pesan, setPesan] = useState<Pesan[]>([]);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const kotak = useRef<HTMLDivElement>(null);
  const sesi = useRef(0);

  const koneksi = useQuery({
    queryKey: ["asisten", "koneksi"],
    queryFn: () => periksa(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const fokus = useCallback(() => {
    kotak.current?.querySelector("textarea")?.focus();
  }, []);
  useEffect(() => {
    if (!sibuk) fokus();
  }, [sibuk, fokus, pesan.length]);

  async function kirim(daftar: Pesan[]) {
    const id = sesi.current;
    setPesan(daftar);
    setGalat(null);
    setSibuk(true);
    try {
      const hasil = await tanya({
        data: { pesan: daftar.map(({ role, content }) => ({ role, content })) },
      });
      if (id !== sesi.current) return;
      if (hasil.ok) {
        setPesan([
          ...daftar,
          { id: crypto.randomUUID(), role: "assistant", content: hasil.jawaban },
        ]);
      } else {
        setGalat(hasil.pesan);
      }
    } catch (e) {
      if (id !== sesi.current) return;
      console.error(e);
      setGalat("Asisten tidak dapat dihubungi. Periksa koneksi internet lalu coba lagi.");
    } finally {
      if (id === sesi.current) setSibuk(false);
    }
  }

  function tanyakan(teks: string) {
    const isi = teks.trim().slice(0, 4000);
    if (!isi || sibuk) return;
    void kirim([...pesan, { id: crypto.randomUUID(), role: "user", content: isi }]);
  }

  function ulang() {
    sesi.current += 1;
    setPesan([]);
    setGalat(null);
    setSibuk(false);
  }

  const k = koneksi.data;

  return (
    <div className="flex h-[calc(100dvh-7rem)] flex-col md:h-[calc(100dvh-8rem)]">
      <PageHeader
        judul="Asisten SiBantu"
        deskripsi="Tanya persyaratan bantuan, cara mendaftar, proses verifikasi, dan status pengajuan."
        aksi={
          <>
            {koneksi.isPending ? (
              <Badge variant="outline">Memeriksa koneksi…</Badge>
            ) : k?.ok ? (
              <Badge variant="hijau" title={`Model: ${k.model}`}>
                Groq AI terhubung
              </Badge>
            ) : (
              <Badge variant="merah">Groq AI tidak terhubung</Badge>
            )}
            <Button variant="outline" size="sm" onClick={ulang} disabled={pesan.length === 0}>
              <RotateCcw /> Mulai dari awal
            </Button>
          </>
        }
      />

      {!koneksi.isPending && !k?.ok ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive-ink"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <div className="flex-1">
            <p className="font-semibold">Koneksi ke Groq AI gagal</p>
            <p>{k && !k.ok ? k.pesan : "Server tidak dapat memeriksa koneksi Groq."}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void koneksi.refetch()}>
            Uji lagi
          </Button>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col rounded-xl border bg-card">
        <Conversation className="min-h-0 flex-1">
          <ConversationContent className="mx-auto w-full max-w-3xl">
            {pesan.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <TandaAsisten besar />
                <div>
                  <h2 className="text-lg font-bold">Halo, saya Asisten SiBantu</h2>
                  <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                    Saya hanya memberi informasi. Keputusan menyetujui atau menolak pengajuan tetap
                    dibuat oleh petugas dan admin kelurahan.
                  </p>
                </div>
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  {SARAN[role].map((s) => (
                    <Button key={s} variant="outline" size="sm" onClick={() => tanyakan(s)}>
                      {s}
                    </Button>
                  ))}
                </div>
              </div>
            ) : null}

            {pesan.map((m) =>
              m.role === "user" ? (
                <Message key={m.id} from="user">
                  <MessageContent className="group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
                    <p className="whitespace-pre-wrap">{m.content}</p>
                  </MessageContent>
                </Message>
              ) : (
                <Message key={m.id} from="assistant">
                  <div className="flex items-start gap-3">
                    <TandaAsisten />
                    <MessageContent className="flex-1">
                      <MessageResponse
                        controls={{ table: false }}
                        className="[&_.bg-sidebar]:bg-muted [&_.overflow-y-auto]:!max-h-none"
                      >
                        {m.content}
                      </MessageResponse>
                    </MessageContent>
                  </div>
                </Message>
              ),
            )}

            {sibuk ? (
              <Message from="assistant">
                <div className="flex items-center gap-3">
                  <TandaAsisten />
                  <Shimmer className="text-sm">Sedang menyiapkan jawaban…</Shimmer>
                </div>
              </Message>
            ) : null}

            {galat ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive-ink"
              >
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                <p className="flex-1">{galat}</p>
                <Button variant="outline" size="sm" onClick={() => void kirim(pesan)}>
                  Coba lagi
                </Button>
              </div>
            ) : null}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>

        <div ref={kotak} className="border-t p-3">
          <div className="mx-auto w-full max-w-3xl">
            <PromptInput onSubmit={(m: PromptInputMessage) => tanyakan(m.text ?? "")}>
              <PromptInputTextarea
                autoFocus
                maxLength={4000}
                placeholder="Tulis pertanyaan Anda tentang bantuan…"
                aria-label="Pertanyaan untuk Asisten SiBantu"
              />
              <PromptInputFooter className="justify-end">
                <PromptInputSubmit
                  status={sibuk ? "submitted" : "ready"}
                  disabled={sibuk}
                  aria-label="Kirim pertanyaan"
                />
              </PromptInputFooter>
            </PromptInput>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Jawaban dibuat oleh AI dan bisa keliru. Percakapan tidak disimpan.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
