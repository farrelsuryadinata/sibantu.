export type StatusPengajuan =
  "menunggu_verifikasi" | "sedang_diproses" | "disetujui" | "ditolak" | "disalurkan";

export type Peran = "admin" | "petugas" | "masyarakat";
export type WarnaStatus = "kuning" | "biru" | "hijau" | "merah";

export const STATUS: Record<StatusPengajuan, { label: string; warna: WarnaStatus }> = {
  menunggu_verifikasi: { label: "Menunggu Verifikasi", warna: "kuning" },
  sedang_diproses: { label: "Sedang Diproses", warna: "biru" },
  disetujui: { label: "Disetujui", warna: "hijau" },
  ditolak: { label: "Ditolak", warna: "merah" },
  disalurkan: { label: "Bantuan Telah Disalurkan", warna: "hijau" },
};

export const URUTAN_STATUS: StatusPengajuan[] = [
  "menunggu_verifikasi",
  "sedang_diproses",
  "disetujui",
  "ditolak",
  "disalurkan",
];

export const LABEL_PERAN: Record<Peran, string> = {
  admin: "Admin Kelurahan",
  petugas: "Petugas Verifikasi",
  masyarakat: "Masyarakat",
};

/**
 * Status yang boleh dipilih seseorang untuk sebuah pengajuan. Aturan yang sama
 * ditegakkan di database (fungsi ubah_status_pengajuan); ini hanya untuk tampilan.
 */
export function statusBolehDipilih(peran: Peran, saatIni: StatusPengajuan): StatusPengajuan[] {
  if (peran === "admin") return URUTAN_STATUS.filter((s) => s !== saatIni);
  if (peran === "petugas") {
    if (saatIni !== "menunggu_verifikasi" && saatIni !== "sedang_diproses") return [];
    return (["sedang_diproses", "ditolak"] as StatusPengajuan[]).filter((s) => s !== saatIni);
  }
  return [];
}
