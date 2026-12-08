const fmtRupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});
const fmtTanggal = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});
const fmtWaktu = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

export const rupiah = (n: number | null | undefined) => fmtRupiah.format(Number(n ?? 0));
export const tanggal = (d: string | null | undefined) => (d ? fmtTanggal.format(new Date(d)) : "–");
export const tanggalWaktu = (d: string | null | undefined) =>
  d ? fmtWaktu.format(new Date(d)) : "–";

export const NAMA_BULAN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

/** Tahun dan bulan (0-11) menurut waktu Indonesia Barat. */
export function tahunBulan(d: string): { tahun: number; bulan: number } {
  const t = new Date(new Date(d).getTime() + 7 * 3600 * 1000);
  return { tahun: t.getUTCFullYear(), bulan: t.getUTCMonth() };
}

export function pesanGalat(e: unknown): string {
  return e instanceof Error ? e.message : "Terjadi kesalahan. Silakan coba lagi.";
}
