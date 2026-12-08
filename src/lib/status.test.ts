import { describe, expect, it } from "vitest";

import { bolehAkses, menuUntuk } from "./akses";
import { STATUS, statusBolehDipilih } from "./status";

describe("badge status pengajuan", () => {
  it("memakai label dan warna yang ditentukan", () => {
    expect(STATUS.menunggu_verifikasi).toEqual({ label: "Menunggu Verifikasi", warna: "kuning" });
    expect(STATUS.sedang_diproses).toEqual({ label: "Sedang Diproses", warna: "biru" });
    expect(STATUS.disetujui).toEqual({ label: "Disetujui", warna: "hijau" });
    expect(STATUS.ditolak).toEqual({ label: "Ditolak", warna: "merah" });
    expect(STATUS.disalurkan).toEqual({ label: "Bantuan Telah Disalurkan", warna: "hijau" });
  });
});

describe("hak ubah status", () => {
  it("admin boleh menyetujui atau menolak pengajuan", () => {
    const pilihan = statusBolehDipilih("admin", "sedang_diproses");
    expect(pilihan).toContain("disetujui");
    expect(pilihan).toContain("ditolak");
    expect(pilihan).toContain("disalurkan");
  });

  it("petugas hanya memberi status verifikasi, tidak menyetujui", () => {
    expect(statusBolehDipilih("petugas", "menunggu_verifikasi")).toEqual([
      "sedang_diproses",
      "ditolak",
    ]);
    expect(statusBolehDipilih("petugas", "disetujui")).toEqual([]);
  });

  it("masyarakat tidak boleh mengubah status", () => {
    expect(statusBolehDipilih("masyarakat", "menunggu_verifikasi")).toEqual([]);
  });
});

describe("hak akses halaman", () => {
  it("masyarakat tidak bisa membuka halaman admin", () => {
    expect(bolehAkses("masyarakat", "/pengajuan")).toBe(false);
    expect(bolehAkses("masyarakat", "/laporan")).toBe(false);
    expect(bolehAkses("masyarakat", "/ajukan")).toBe(true);
  });

  it("petugas bisa verifikasi tetapi tidak mengelola penerima atau laporan", () => {
    expect(bolehAkses("petugas", "/verifikasi")).toBe(true);
    expect(bolehAkses("petugas", "/pengajuan")).toBe(true);
    expect(bolehAkses("petugas", "/penerima")).toBe(false);
    expect(bolehAkses("petugas", "/laporan")).toBe(false);
  });

  it("admin melihat semua menu pengelolaan", () => {
    const jalur = menuUntuk("admin").map((m) => m.to);
    expect(jalur).toEqual(
      expect.arrayContaining([
        "/pengajuan",
        "/penerima",
        "/jenis-bantuan",
        "/laporan",
        "/pengguna",
      ]),
    );
    expect(jalur).not.toContain("/ajukan");
  });

  it("transaksi blockchain hanya untuk admin dan masyarakat", () => {
    expect(bolehAkses("admin", "/transaksi")).toBe(true);
    expect(bolehAkses("masyarakat", "/transaksi")).toBe(true);
    expect(bolehAkses("petugas", "/transaksi")).toBe(false);
  });
});
