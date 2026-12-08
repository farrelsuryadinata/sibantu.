import type { Peran } from "./status";

const SEMUA: Peran[] = ["admin", "petugas", "masyarakat"];

export const MENU = [
  { to: "/dashboard", label: "Dashboard", peran: SEMUA },
  { to: "/ajukan", label: "Ajukan Bantuan", peran: ["masyarakat"] },
  { to: "/riwayat", label: "Riwayat Pengajuan", peran: ["masyarakat"] },
  { to: "/verifikasi", label: "Verifikasi Bantuan", peran: ["admin", "petugas"] },
  { to: "/pengajuan", label: "Data Pengajuan", peran: ["admin", "petugas"] },
  { to: "/penerima", label: "Data Penerima", peran: ["admin"] },
  { to: "/jenis-bantuan", label: "Jenis Bantuan", peran: ["admin"] },
  { to: "/laporan", label: "Laporan Bantuan", peran: ["admin"] },
  { to: "/transaksi", label: "Transaksi Blockchain", peran: ["admin", "masyarakat"] },
  { to: "/asisten", label: "Asisten SiBantu", peran: SEMUA },
  { to: "/pengguna", label: "Pengguna", peran: ["admin"] },
  { to: "/profil", label: "Profil Saya", peran: SEMUA },
] as const satisfies ReadonlyArray<{ to: string; label: string; peran: readonly Peran[] }>;

export type JalurMenu = (typeof MENU)[number]["to"];

export function bolehAkses(peran: Peran, jalur: JalurMenu): boolean {
  const item = MENU.find((m) => m.to === jalur);
  return item ? (item.peran as readonly Peran[]).includes(peran) : false;
}

export function menuUntuk(peran: Peran) {
  return MENU.filter((m) => (m.peran as readonly Peran[]).includes(peran));
}
