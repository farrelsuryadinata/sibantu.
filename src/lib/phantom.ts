/** Minimal typing for the official Phantom provider at window.phantom.solana. */
type KunciPublik = { toString(): string };

export type PenyediaPhantom = {
  isPhantom?: boolean;
  publicKey: KunciPublik | null;
  connect(opts?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: KunciPublik }>;
  disconnect(): Promise<void>;
  signMessage(pesan: Uint8Array, tampilan?: "utf8" | "hex"): Promise<{ signature: Uint8Array }>;
  signAndSendTransaction?(transaksi: unknown): Promise<{ signature: string }>;
  on(
    peristiwa: "connect" | "disconnect" | "accountChanged",
    cb: (k: KunciPublik | null) => void,
  ): void;
  removeListener?(peristiwa: string, cb: (k: KunciPublik | null) => void): void;
};

declare global {
  interface Window {
    phantom?: { solana?: PenyediaPhantom };
  }
}

export const URL_PASANG_PHANTOM = "https://phantom.app/download";

/** Browser only: call from effects or event handlers. */
export function ambilPhantom(): PenyediaPhantom | null {
  if (typeof window === "undefined") return null;
  const p = window.phantom?.solana;
  return p?.isPhantom ? p : null;
}

export function pesanGalatPhantom(e: unknown): string {
  const kode =
    typeof e === "object" && e !== null && "code" in e ? (e as { code: unknown }).code : null;
  if (kode === 4001) return "Permintaan dibatalkan di Phantom";
  return e instanceof Error ? e.message : "Terjadi kendala pada Phantom Wallet";
}
