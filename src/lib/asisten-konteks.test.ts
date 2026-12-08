import { describe, expect, it } from "vitest";

import { bolehAkses } from "./akses";
import { ringkasPengajuan, susunInstruksi } from "./asisten-konteks";

const baris = {
  nomor: "PB-2026-0007",
  status: "sedang_diproses" as const,
  created_at: "2026-11-02T03:00:00Z",
  updated_at: "2026-11-05T03:00:00Z",
  catatan_petugas: "Lengkapi fotokopi KK",
  jenis_bantuan: { nama: "Bantuan Sembako" },
  nik: "3273010101900001",
  no_kk: "3273010101900002",
  nama_pemohon: "Budi Contoh",
  alamat: "Jl. Fiktif 1",
  no_hp: "081200000000",
};

describe("data yang dikirim ke asisten AI", () => {
  it("tidak pernah memuat NIK, KK, nama, alamat, atau nomor HP pemohon", () => {
    const teks = susunInstruksi({
      peran: "admin",
      tanggal: "2026-12-07",
      jenis: [],
      pengajuan: [ringkasPengajuan(baris, false)],
    });
    for (const rahasia of [baris.nik, baris.no_kk, baris.nama_pemohon, baris.alamat, baris.no_hp]) {
      expect(teks).not.toContain(rahasia);
    }
    expect(teks).toContain("PB-2026-0007");
  });

  it("catatan petugas hanya disertakan untuk pemilik pengajuan (warga)", () => {
    expect(ringkasPengajuan(baris, true).catatan).toBe("Lengkapi fotokopi KK");
    expect(ringkasPengajuan(baris, false).catatan).toBeNull();
  });
});

describe("hak akses asisten", () => {
  it("admin, petugas, dan masyarakat boleh membuka Asisten SiBantu", () => {
    expect(bolehAkses("admin", "/asisten")).toBe(true);
    expect(bolehAkses("petugas", "/asisten")).toBe(true);
    expect(bolehAkses("masyarakat", "/asisten")).toBe(true);
  });
});
