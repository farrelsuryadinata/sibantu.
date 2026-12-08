import bs58 from "bs58";
import nacl from "tweetnacl";

/** Testing runs on Devnet only; Mainnet must not be used. */
export const JARINGAN = "devnet" as const;
export const RPC_DEVNET = "https://api.devnet.solana.com";
export const LAMPORT_PER_SOL = 1_000_000_000;

export const urlTransaksi = (signature: string) =>
  `https://explorer.solana.com/tx/${signature}?cluster=${JARINGAN}`;
export const urlAlamat = (alamat: string) =>
  `https://explorer.solana.com/address/${alamat}?cluster=${JARINGAN}`;

function dekode(teks: string): Uint8Array | null {
  try {
    return bs58.decode(teks);
  } catch {
    return null;
  }
}

/** UTF-8 bytes as a plain Uint8Array, the form the signature library accepts. */
export const bait = (teks: string) => new Uint8Array(new TextEncoder().encode(teks));

/** A Solana public address is 32 bytes in base58. */
export const alamatValid = (alamat: string) => dekode(alamat)?.length === 32;
/** A transaction signature is 64 bytes in base58. */
export const signatureValid = (signature: string) => dekode(signature)?.length === 64;

export const pendekkan = (teks: string, n = 4) =>
  teks.length <= n * 2 + 1 ? teks : `${teks.slice(0, n)}…${teks.slice(-n)}`;

export const lamportKeSol = (lamport: number) =>
  (lamport / LAMPORT_PER_SOL).toLocaleString("id-ID", { maximumFractionDigits: 6 });

/** The exact text a user signs in Phantom to prove they own the wallet. */
export function pesanTantangan(alamat: string, nonce: string) {
  return [
    "SiBantu – Kelurahan Bojongsalaman",
    "Saya menghubungkan wallet ini ke akun SiBantu saya.",
    `Wallet: ${alamat}`,
    `Kode: ${nonce}`,
    "Menandatangani pesan ini tidak mengirim transaksi dan tidak dikenai biaya.",
  ].join("\n");
}

/** True only when `signature` is the wallet's own signature over `pesan`. */
export function verifikasiTandaTangan(pesan: string, signature: string, alamat: string) {
  const kunci = dekode(alamat);
  const ttd = dekode(signature);
  if (kunci?.length !== 32 || ttd?.length !== 64) return false;
  return nacl.sign.detached.verify(bait(pesan), ttd, kunci);
}

export type TransaksiRpc = {
  slot?: number;
  blockTime?: number | null;
  meta?: {
    err?: unknown;
    preBalances?: number[];
    postBalances?: number[];
    loadedAddresses?: { writable?: string[]; readonly?: string[] };
  } | null;
  transaction?: { message?: { accountKeys?: string[] } };
};

/** What a Devnet transaction means for one wallet: is it involved, did it fail, how much it received. */
export function ringkasTransaksi(tx: TransaksiRpc, alamat: string) {
  const kunci = [
    ...(tx.transaction?.message?.accountKeys ?? []),
    ...(tx.meta?.loadedAddresses?.writable ?? []),
    ...(tx.meta?.loadedAddresses?.readonly ?? []),
  ];
  const i = kunci.indexOf(alamat);
  const sebelum = tx.meta?.preBalances?.[i];
  const sesudah = tx.meta?.postBalances?.[i];
  return {
    melibatkanWallet: i >= 0,
    gagal: tx.meta?.err != null,
    selisihLamport: i >= 0 && sebelum != null && sesudah != null ? sesudah - sebelum : null,
    slot: tx.slot ?? null,
    waktuBlok: tx.blockTime ? new Date(tx.blockTime * 1000).toISOString() : null,
  };
}
