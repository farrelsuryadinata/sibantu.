import { describe, expect, it } from "vitest";

import {
  evaluasiKonfigurasiSolana,
  KONFIGURASI_SOLANA_DEFAULT,
  tentukanArahTransaksi,
} from "./solana-config";

const ALAMAT_ADMIN = "11111111111111111111111111111111";
const ALAMAT_WARGA = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";

describe("evaluasiKonfigurasiSolana", () => {
  it("menandai konfigurasi default sebagai BELUM DIKONFIGURASI", () => {
    const hasil = evaluasiKonfigurasiSolana(KONFIGURASI_SOLANA_DEFAULT);
    expect(hasil.siap).toBe(false);
    expect(hasil.statusLabel).toBe("BELUM DIKONFIGURASI");
  });

  it("menolak jika nominal tidak valid atau lebih dari 10 SOL", () => {
    const nol = evaluasiKonfigurasiSolana({
      ...KONFIGURASI_SOLANA_DEFAULT,
      aktif: true,
      pihakPembayar: "admin",
      tujuanPenerima: "wallet_warga",
      walletAdmin: ALAMAT_ADMIN,
      nominalSol: "0",
    });
    expect(nol.siap).toBe(false);

    const terlaluBesar = evaluasiKonfigurasiSolana({
      ...KONFIGURASI_SOLANA_DEFAULT,
      aktif: true,
      pihakPembayar: "admin",
      tujuanPenerima: "wallet_warga",
      walletAdmin: ALAMAT_ADMIN,
      nominalSol: "15",
    });
    expect(terlaluBesar.siap).toBe(false);
  });

  it("siap digunakan jika semua aturan valid", () => {
    const hasil = evaluasiKonfigurasiSolana({
      ...KONFIGURASI_SOLANA_DEFAULT,
      aktif: true,
      pihakPembayar: "admin",
      tujuanPenerima: "wallet_warga",
      walletAdmin: ALAMAT_ADMIN,
      nominalSol: "0.005",
    });
    expect(hasil.siap).toBe(true);
    if (hasil.siap) {
      expect(hasil.statusLabel).toBe("SIAP DIGUNAKAN");
      expect(hasil.lamport).toBe(5_000_000);
    }
  });
});

describe("tentukanArahTransaksi", () => {
  it("menentukan pengirim dan penerima sesuai aturan admin -> warga", () => {
    const cfg = {
      ...KONFIGURASI_SOLANA_DEFAULT,
      aktif: true,
      pihakPembayar: "admin" as const,
      tujuanPenerima: "wallet_warga" as const,
      walletAdmin: ALAMAT_ADMIN,
      nominalSol: "0.001",
    };
    const arah = tentukanArahTransaksi(cfg, ALAMAT_WARGA);
    expect(arah.galat).toBeNull();
    expect(arah.pengirim).toBe(ALAMAT_ADMIN);
    expect(arah.penerima).toBe(ALAMAT_WARGA);
  });

  it("melaporkan jika warga belum menautkan wallet", () => {
    const cfg = {
      ...KONFIGURASI_SOLANA_DEFAULT,
      aktif: true,
      pihakPembayar: "admin" as const,
      tujuanPenerima: "wallet_warga" as const,
      walletAdmin: ALAMAT_ADMIN,
      nominalSol: "0.001",
    };
    const arah = tentukanArahTransaksi(cfg, null);
    expect(arah.galat).toContain("Warga belum menautkan wallet");
  });
});
