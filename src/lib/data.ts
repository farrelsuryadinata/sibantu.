import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { Peran, StatusPengajuan } from "./status";

export type JenisBantuan = Tables<"jenis_bantuan">;
export type Pengajuan = Tables<"pengajuan_bantuan"> & {
  jenis_bantuan: { nama: string; nominal: number; kategori: string } | null;
};
export type Penerima = Tables<"penerima_bantuan"> & { jenis_bantuan: { nama: string } | null };
export type Riwayat = Tables<"riwayat_verifikasi">;
export type Profil = Tables<"profiles">;
export type Pengguna = Profil & { role: Peran };

function ambil<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export const jenisQuery = queryOptions({
  queryKey: ["jenis"],
  queryFn: async () => ambil(await supabase.from("jenis_bantuan").select("*").order("nama")),
});

// Row-level rules decide the scope: warga get only their own rows, admin and petugas get all.
export const pengajuanQuery = queryOptions({
  queryKey: ["pengajuan"],
  queryFn: async () =>
    ambil(
      await supabase
        .from("pengajuan_bantuan")
        .select("*, jenis_bantuan(nama, nominal, kategori)")
        .order("created_at", { ascending: false }),
    ) as unknown as Pengajuan[],
});

export const penerimaQuery = queryOptions({
  queryKey: ["penerima"],
  queryFn: async () =>
    ambil(
      await supabase
        .from("penerima_bantuan")
        .select("*, jenis_bantuan(nama)")
        .order("created_at", { ascending: false }),
    ) as unknown as Penerima[],
});

export const riwayatQuery = (pengajuanId: string) =>
  queryOptions({
    queryKey: ["riwayat", pengajuanId],
    queryFn: async () =>
      ambil(
        await supabase
          .from("riwayat_verifikasi")
          .select("*")
          .eq("pengajuan_id", pengajuanId)
          .order("created_at", { ascending: true }),
      ),
  });

export const penggunaQuery = queryOptions({
  queryKey: ["pengguna"],
  queryFn: async (): Promise<Pengguna[]> => {
    const [profil, peran] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at"),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    const daftarPeran = ambil(peran);
    return ambil(profil).map((p) => ({
      ...p,
      role: daftarPeran.find((r) => r.user_id === p.id)?.role ?? "masyarakat",
    }));
  },
});

export async function ubahStatus(id: string, status: StatusPengajuan, catatan: string) {
  const { error } = await supabase.rpc("ubah_status_pengajuan", {
    _pengajuan_id: id,
    _status: status,
    _catatan: catatan,
  });
  if (error) throw new Error(error.message);
}

export type WalletPengguna = Tables<"wallet_pengguna">;
export type TransaksiBlockchain = Tables<"transaksi_blockchain">;

export const walletSayaQuery = (userId: string) =>
  queryOptions({
    queryKey: ["wallet", userId],
    queryFn: async (): Promise<WalletPengguna | null> => {
      const { data, error } = await supabase
        .from("wallet_pengguna")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
  });

// Admin only by row-level rules; residents would get just their own row.
export const semuaWalletQuery = queryOptions({
  queryKey: ["wallet", "semua"],
  queryFn: async () => ambil(await supabase.from("wallet_pengguna").select("*")),
});

export const transaksiQuery = queryOptions({
  queryKey: ["transaksi"],
  queryFn: async () =>
    ambil(
      await supabase
        .from("transaksi_blockchain")
        .select("*")
        .order("created_at", { ascending: false }),
    ),
});
