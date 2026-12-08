import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  JARINGAN,
  RPC_DEVNET,
  alamatValid,
  pesanTantangan,
  ringkasTransaksi,
  signatureValid,
  verifikasiTandaTangan,
  type TransaksiRpc,
} from "./solana-tx";

const MASA_TANTANGAN_MS = 5 * 60 * 1000;

const skemaAlamat = z.string().trim().max(64).refine(alamatValid, "Alamat wallet tidak valid");
const skemaSignature = z
  .string()
  .trim()
  .max(128)
  .refine(signatureValid, "Kode transaksi tidak valid");

/** JSON-RPC call to Solana Devnet; the network is fixed and never Mainnet. */
async function rpcDevnet<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(RPC_DEVNET, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (!res.ok) throw new Error("Jaringan Solana Devnet sedang tidak dapat dihubungi");
  const json = (await res.json()) as { result?: T; error?: { message?: string } };
  if (json.error) throw new Error("Jaringan Solana Devnet menolak permintaan");
  return json.result as T;
}

type StatusRpc = { value: Array<{ confirmationStatus?: string | null; err?: unknown } | null> };

async function statusDiJaringan(signature: string): Promise<string> {
  const s = await rpcDevnet<StatusRpc>("getSignatureStatuses", [
    [signature],
    { searchTransactionHistory: true },
  ]);
  const v = s.value[0];
  if (!v) return "tidak_ditemukan";
  if (v.err != null) return "gagal";
  return v.confirmationStatus ?? "confirmed";
}

/** Step 1 of linking: issue a one-time text for the user to sign in Phantom. */
export const buatTantanganWallet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ alamat: skemaAlamat }).parse(d))
  .handler(async ({ data, context }) => {
    const nonce = crypto.randomUUID();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("wallet_tantangan").upsert({
      user_id: context.userId,
      alamat: data.alamat,
      nonce,
      expires_at: new Date(Date.now() + MASA_TANTANGAN_MS).toISOString(),
    });
    if (error) throw new Error("Gagal menyiapkan pembuktian wallet");
    return { pesan: pesanTantangan(data.alamat, nonce) };
  });

/** Step 2 of linking: save the public address only if the signature proves ownership. */
export const hubungkanWallet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ alamat: skemaAlamat, signature: z.string().trim().min(64).max(128) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: t } = await supabaseAdmin
      .from("wallet_tantangan")
      .select("alamat, nonce, expires_at")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!t || t.alamat !== data.alamat || new Date(t.expires_at).getTime() < Date.now()) {
      throw new Error("Permintaan pembuktian sudah kedaluwarsa. Silakan ulangi.");
    }
    if (!verifikasiTandaTangan(pesanTantangan(t.alamat, t.nonce), data.signature, data.alamat)) {
      throw new Error("Tanda tangan tidak cocok dengan wallet ini");
    }
    await supabaseAdmin.from("wallet_tantangan").delete().eq("user_id", context.userId);
    const { error } = await supabaseAdmin.from("wallet_pengguna").upsert({
      user_id: context.userId,
      alamat: data.alamat,
      jaringan: JARINGAN,
      verified_at: new Date().toISOString(),
    });
    if (error) {
      throw new Error(
        error.code === "23505"
          ? "Wallet ini sudah terhubung ke akun lain"
          : "Gagal menyimpan alamat wallet",
      );
    }
    return { alamat: data.alamat };
  });

async function pastikanAdmin(context: {
  userId: string;
  supabase: {
    rpc: (
      fn: "has_role",
      args: { _user_id: string; _role: "admin" },
    ) => PromiseLike<{ data: boolean | null }>;
  };
}) {
  const { data } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!data) throw new Error("Hanya admin yang dapat melakukan ini");
}

/** Admin records an existing Devnet transaction for a recipient, after checking it on the network. */
export const catatTransaksi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        penerimaId: z.string().uuid(),
        signature: skemaSignature,
        catatan: z.string().trim().max(300).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await pastikanAdmin(context);
    const { data: penerima } = await context.supabase
      .from("penerima_bantuan")
      .select("id, nama, pengajuan_id")
      .eq("id", data.penerimaId)
      .maybeSingle();
    if (!penerima) throw new Error("Penerima tidak ditemukan");
    const { data: pengajuan } = penerima.pengajuan_id
      ? await context.supabase
          .from("pengajuan_bantuan")
          .select("user_id")
          .eq("id", penerima.pengajuan_id)
          .maybeSingle()
      : { data: null };
    const { data: wallet } = pengajuan?.user_id
      ? await context.supabase
          .from("wallet_pengguna")
          .select("alamat")
          .eq("user_id", pengajuan.user_id)
          .maybeSingle()
      : { data: null };
    if (!wallet || !pengajuan?.user_id) throw new Error("Penerima ini belum menautkan wallet");

    const tx = await rpcDevnet<TransaksiRpc | null>("getTransaction", [
      data.signature,
      { encoding: "json", commitment: "confirmed", maxSupportedTransactionVersion: 0 },
    ]);
    if (!tx) throw new Error("Transaksi tidak ditemukan di Solana Devnet");
    const ringkas = ringkasTransaksi(tx, wallet.alamat);
    if (ringkas.gagal) throw new Error("Transaksi ini gagal di jaringan, jadi tidak dicatat");
    if (!ringkas.melibatkanWallet) {
      throw new Error("Transaksi ini tidak melibatkan wallet penerima");
    }
    const status = await statusDiJaringan(data.signature);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("transaksi_blockchain").insert({
      penerima_id: penerima.id,
      user_id: pengajuan.user_id,
      nama_penerima: penerima.nama,
      alamat_wallet: wallet.alamat,
      signature: data.signature,
      jaringan: JARINGAN,
      status: status === "tidak_ditemukan" ? "confirmed" : status,
      slot: ringkas.slot,
      waktu_blok: ringkas.waktuBlok,
      jumlah_lamport: ringkas.selisihLamport,
      catatan: data.catatan || null,
      dicatat_oleh: context.userId,
    });
    if (error) {
      throw new Error(
        error.code === "23505"
          ? "Kode transaksi ini sudah pernah dicatat"
          : "Gagal menyimpan transaksi",
      );
    }
    return { status };
  });

/** Admin records an existing Devnet transaction directly from a verified/approved application. */
export const catatTransaksiPengajuan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        pengajuanId: z.string().uuid(),
        alamatWallet: skemaAlamat,
        signature: skemaSignature,
        catatan: z.string().trim().max(300).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await pastikanAdmin(context);
    const { data: pengajuan } = await context.supabase
      .from("pengajuan_bantuan")
      .select("id, user_id, nama_pemohon, nomor")
      .eq("id", data.pengajuanId)
      .maybeSingle();
    if (!pengajuan) throw new Error("Pengajuan tidak ditemukan");

    const { data: penerima } = await context.supabase
      .from("penerima_bantuan")
      .select("id")
      .eq("pengajuan_id", pengajuan.id)
      .maybeSingle();

    const tx = await rpcDevnet<TransaksiRpc | null>("getTransaction", [
      data.signature,
      { encoding: "json", commitment: "confirmed", maxSupportedTransactionVersion: 0 },
    ]);
    if (!tx) throw new Error("Transaksi tidak ditemukan di Solana Devnet");
    const ringkas = ringkasTransaksi(tx, data.alamatWallet);
    if (ringkas.gagal) throw new Error("Transaksi ini gagal di jaringan, jadi tidak dicatat");
    if (!ringkas.melibatkanWallet) {
      throw new Error("Transaksi ini tidak melibatkan wallet target");
    }
    const status = await statusDiJaringan(data.signature);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("transaksi_blockchain").insert({
      penerima_id: penerima?.id ?? null,
      user_id: pengajuan.user_id,
      nama_penerima: pengajuan.nama_pemohon,
      alamat_wallet: data.alamatWallet,
      signature: data.signature,
      jaringan: JARINGAN,
      status: status === "tidak_ditemukan" ? "confirmed" : status,
      slot: ringkas.slot,
      waktu_blok: ringkas.waktuBlok,
      jumlah_lamport: ringkas.selisihLamport,
      catatan: data.catatan || `Pengajuan ${pengajuan.nomor ?? ""}`.trim(),
      dicatat_oleh: context.userId,
    });
    if (error) {
      throw new Error(
        error.code === "23505"
          ? "Kode transaksi ini sudah pernah dicatat"
          : "Gagal menyimpan transaksi",
      );
    }
    return { status };
  });

/** Admin re-checks a recorded transaction against the network and stores the latest status. */
export const periksaTransaksi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await pastikanAdmin(context);
    const { data: baris } = await context.supabase
      .from("transaksi_blockchain")
      .select("signature")
      .eq("id", data.id)
      .maybeSingle();
    if (!baris) throw new Error("Transaksi tidak ditemukan");
    const status = await statusDiJaringan(baris.signature);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("transaksi_blockchain")
      .update({ status, diperiksa_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error("Gagal memperbarui status transaksi");
    return { status };
  });
