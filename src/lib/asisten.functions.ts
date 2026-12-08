import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { pesanGalatGroq, ringkasPengajuan, susunInstruksi } from "./asisten-konteks";
import type { Peran } from "./status";

const GROQ_URL = "https://api.groq.com/openai/v1";
/** Tried in order; the next one is used only when Groq reports the previous model as unavailable. */
const MODEL = ["llama-3.3-70b-versatile", "openai/gpt-oss-120b"] as const;
const MAKS_RIWAYAT = 12;
/** Models Groq already reported as unavailable, so later turns skip them. */
const modelHilangSet = new Set<string>();

type Hasil = { ok: true; jawaban: string; model: string } | { ok: false; pesan: string };
type GalatGroq = { error?: { code?: string; message?: string } };

function kunci(): string | null {
  return process.env["GROQ_API_KEY"]?.trim() || null;
}

async function panggilGroq(
  apiKey: string,
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
): Promise<Hasil> {
  let terakhir = "Model AI di Groq tidak tersedia untuk kunci API ini.";
  const kandidat = MODEL.filter((m) => !modelHilangSet.has(m));
  for (const model of kandidat.length ? kandidat : MODEL) {
    let res: Response;
    try {
      res = await fetch(`${GROQ_URL}/chat/completions`, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.3,
          max_completion_tokens: 1500,
          ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
        }),
      });
    } catch (e) {
      console.error("[asisten] Groq tidak dapat dihubungi", e);
      return { ok: false, pesan: "Tidak dapat terhubung ke Groq. Periksa koneksi lalu coba lagi." };
    }
    if (res.ok) {
      const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const jawaban = json.choices?.[0]?.message?.content?.trim();
      if (!jawaban) return { ok: false, pesan: "Groq tidak memberikan jawaban. Coba lagi." };
      return { ok: true, jawaban, model };
    }
    const galat = (await res.json().catch(() => ({}))) as GalatGroq;
    const kode = galat.error?.code;
    console.error(`[asisten] Groq ${res.status} (${model})`, kode, galat.error?.message);
    terakhir = pesanGalatGroq(res.status, kode);
    const modelHilang =
      res.status === 404 || kode === "model_not_found" || kode === "model_decommissioned";
    if (!modelHilang) return { ok: false, pesan: terakhir };
    modelHilangSet.add(model);
  }
  return { ok: false, pesan: terakhir };
}

/** Connection test: confirms the key works and reports which model will answer. No tokens are used. */
export const periksaGroq = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<{ ok: true; model: string } | { ok: false; pesan: string }> => {
    const apiKey = kunci();
    if (!apiKey) return { ok: false, pesan: "GROQ_API_KEY belum diatur di Secrets." };
    try {
      const res = await fetch(`${GROQ_URL}/models`, {
        headers: { authorization: `Bearer ${apiKey}` },
      });
      if (!res.ok) {
        const galat = (await res.json().catch(() => ({}))) as GalatGroq;
        return { ok: false, pesan: pesanGalatGroq(res.status, galat.error?.code) };
      }
      const json = (await res.json()) as { data?: Array<{ id: string }> };
      const tersedia = new Set((json.data ?? []).map((m) => m.id));
      const model = MODEL.find((m) => tersedia.has(m));
      if (!model) return { ok: false, pesan: pesanGalatGroq(404) };
      return { ok: true, model };
    } catch (e) {
      console.error("[asisten] uji koneksi Groq gagal", e);
      return { ok: false, pesan: "Tidak dapat terhubung ke Groq. Periksa koneksi lalu coba lagi." };
    }
  });

const skemaPesan = z.object({
  pesan: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(4000),
      }),
    )
    .min(1)
    .max(40),
});

/**
 * Answers one chat turn. Data is read with the caller's own session, so row-level rules decide
 * what the assistant may see; it has no way to write anything.
 */
export const tanyaAsisten = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => skemaPesan.parse(d))
  .handler(async ({ data, context }): Promise<Hasil> => {
    const apiKey = kunci();
    if (!apiKey) return { ok: false, pesan: "GROQ_API_KEY belum diatur di Secrets." };
    const riwayat = data.pesan.slice(-MAKS_RIWAYAT);
    if (riwayat.at(-1)?.role !== "user") return { ok: false, pesan: "Pertanyaan tidak valid." };

    const { supabase, userId } = context;
    const [peranRes, jenisRes, pengajuanRes] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", userId).maybeSingle(),
      supabase
        .from("jenis_bantuan")
        .select("nama, kategori, deskripsi, syarat, nominal, periode, kuota, aktif")
        .order("nama"),
      supabase
        .from("pengajuan_bantuan")
        .select("nomor, status, created_at, updated_at, catatan_petugas, jenis_bantuan(nama)")
        .order("created_at", { ascending: false })
        .limit(500),
    ]);
    if (jenisRes.error || pengajuanRes.error) {
      console.error("[asisten] gagal membaca data", jenisRes.error, pengajuanRes.error);
      return { ok: false, pesan: "Data SiBantu gagal dibaca. Coba lagi." };
    }
    const peran: Peran = peranRes.data?.role ?? "masyarakat";
    const warga = peran === "masyarakat";

    const instruksi = susunInstruksi({
      peran,
      tanggal: new Date().toISOString().slice(0, 10),
      jenis: (jenisRes.data ?? []).filter((j) => !warga || j.aktif),
      pengajuan: (pengajuanRes.data ?? []).map((p) =>
        ringkasPengajuan(p as unknown as Parameters<typeof ringkasPengajuan>[0], warga),
      ),
    });

    return panggilGroq(apiKey, [{ role: "system", content: instruksi }, ...riwayat]);
  });
