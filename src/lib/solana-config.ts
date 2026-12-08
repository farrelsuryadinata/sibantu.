import { alamatValid, LAMPORT_PER_SOL } from "./solana-tx";

export type PihakPembayar = "belum_diatur" | "admin" | "warga";
export type TujuanPenerima = "belum_diatur" | "wallet_warga" | "wallet_admin" | "alamat_khusus";

export type KonfigurasiSolana = {
  aktif: boolean;
  walletAdmin: string;
  nominalSol: string;
  pihakPembayar: PihakPembayar;
  tujuanPenerima: TujuanPenerima;
  alamatKhusus: string;
  catatanDefault: string;
  updatedAt: string | null;
};

export const KONFIGURASI_SOLANA_DEFAULT: KonfigurasiSolana = {
  aktif: false,
  walletAdmin: "",
  nominalSol: "",
  pihakPembayar: "belum_diatur",
  tujuanPenerima: "belum_diatur",
  alamatKhusus: "",
  catatanDefault: "Penyaluran bantuan uji SiBantu (Solana Devnet)",
  updatedAt: null,
};

const STORAGE_KEY = "sibantu:konfigurasi-solana";

/** Reads the admin-configured Solana rules from browser storage (never stores private keys). */
export function muatKonfigurasiSolana(): KonfigurasiSolana {
  if (typeof window === "undefined") return KONFIGURASI_SOLANA_DEFAULT;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return KONFIGURASI_SOLANA_DEFAULT;
    const parsed = JSON.parse(raw) as Partial<KonfigurasiSolana>;
    return {
      ...KONFIGURASI_SOLANA_DEFAULT,
      ...parsed,
    };
  } catch {
    return KONFIGURASI_SOLANA_DEFAULT;
  }
}

export function simpanKonfigurasiSolana(cfg: KonfigurasiSolana): KonfigurasiSolana {
  const tersimpan: KonfigurasiSolana = {
    ...cfg,
    walletAdmin: cfg.walletAdmin.trim(),
    nominalSol: cfg.nominalSol.trim(),
    alamatKhusus: cfg.alamatKhusus.trim(),
    catatanDefault: cfg.catatanDefault.trim(),
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tersimpan));
  }
  return tersimpan;
}

export type HasilEvaluasiKonfigurasi =
  | {
      siap: true;
      statusLabel: "SIAP DIGUNAKAN";
      lamport: number;
      nominalSolAngka: number;
    }
  | {
      siap: false;
      statusLabel: "BELUM DIKONFIGURASI";
      alasan: string[];
    };

/** Evaluates whether the Solana transaction rules are complete enough to prepare a Devnet transfer. */
export function evaluasiKonfigurasiSolana(cfg: KonfigurasiSolana): HasilEvaluasiKonfigurasi {
  const alasan: string[] = [];

  if (!cfg.aktif) {
    alasan.push("Aturan transaksi SOL belum diaktifkan oleh admin.");
  }
  if (cfg.pihakPembayar === "belum_diatur") {
    alasan.push("Pihak pembayar transaksi belum ditentukan.");
  }
  if (cfg.tujuanPenerima === "belum_diatur") {
    alasan.push("Alamat penerima transaksi belum ditentukan.");
  }

  const butuhWalletAdmin = cfg.pihakPembayar === "admin" || cfg.tujuanPenerima === "wallet_admin";
  if (butuhWalletAdmin && !alamatValid(cfg.walletAdmin)) {
    alasan.push("Alamat publik wallet admin belum diisi atau tidak valid.");
  }

  if (cfg.tujuanPenerima === "alamat_khusus" && !alamatValid(cfg.alamatKhusus)) {
    alasan.push("Alamat penerima khusus belum diisi atau tidak valid.");
  }

  const nominal = Number(cfg.nominalSol.replace(",", "."));
  if (!Number.isFinite(nominal) || nominal <= 0) {
    alasan.push("Nominal SOL uji harus lebih besar dari 0.");
  } else if (nominal > 10) {
    alasan.push("Nominal SOL uji maksimal 10 SOL per transaksi demi keamanan.");
  }

  if (alasan.length > 0) {
    return { siap: false, statusLabel: "BELUM DIKONFIGURASI", alasan };
  }

  return {
    siap: true,
    statusLabel: "SIAP DIGUNAKAN",
    lamport: Math.round(nominal * LAMPORT_PER_SOL),
    nominalSolAngka: nominal,
  };
}

/** Resolves the public sender & recipient addresses for a specific resident wallet under the active rules. */
export function tentukanArahTransaksi(
  cfg: KonfigurasiSolana,
  walletWarga: string | null,
): { pengirim: string | null; penerima: string | null; galat: string | null } {
  const evalHasil = evaluasiKonfigurasiSolana(cfg);
  if (!evalHasil.siap) {
    return { pengirim: null, penerima: null, galat: evalHasil.alasan[0] ?? "BELUM DIKONFIGURASI" };
  }

  const pengirim =
    cfg.pihakPembayar === "admin"
      ? cfg.walletAdmin
      : cfg.pihakPembayar === "warga"
        ? walletWarga
        : null;

  const penerima =
    cfg.tujuanPenerima === "wallet_warga"
      ? walletWarga
      : cfg.tujuanPenerima === "wallet_admin"
        ? cfg.walletAdmin
        : cfg.tujuanPenerima === "alamat_khusus"
          ? cfg.alamatKhusus
          : null;

  if (!pengirim) {
    return {
      pengirim: null,
      penerima,
      galat:
        cfg.pihakPembayar === "warga"
          ? "Warga belum menautkan wallet Phantom."
          : "Wallet pembayar belum tersedia.",
    };
  }
  if (!penerima) {
    return {
      pengirim,
      penerima: null,
      galat:
        cfg.tujuanPenerima === "wallet_warga"
          ? "Warga belum menautkan wallet Phantom."
          : "Alamat penerima belum tersedia.",
    };
  }

  return { pengirim, penerima, galat: null };
}
