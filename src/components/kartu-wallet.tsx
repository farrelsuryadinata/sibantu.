import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, ExternalLink, Link2, ShieldCheck, Unlink, Unplug } from "lucide-react";
import { toast } from "sonner";

import { PhantomIcon } from "@/components/phantom-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { salin, useWallet } from "@/components/wallet-provider";
import { supabase } from "@/integrations/supabase/client";
import { walletSayaQuery } from "@/lib/data";
import { pesanGalatPhantom } from "@/lib/phantom";
import { saldoDevnet } from "@/lib/solana";
import { lamportKeSol, urlAlamat } from "@/lib/solana-tx";
import { buatTantanganWallet, hubungkanWallet } from "@/lib/wallet.functions";

/** Wallet status for a resident: browser connection plus the address saved to their account. */
export function KartuWallet({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const wallet = useWallet();
  const tertaut = useQuery(walletSayaQuery(userId));
  const buatTantangan = useServerFn(buatTantanganWallet);
  const simpanWallet = useServerFn(hubungkanWallet);
  const alamatTertaut = tertaut.data?.alamat ?? null;

  const saldo = useQuery({
    queryKey: ["saldo-devnet", alamatTertaut],
    queryFn: () => saldoDevnet(alamatTertaut ?? ""),
    enabled: alamatTertaut !== null,
    staleTime: 60_000,
    retry: false,
  });

  const tautkan = useMutation({
    mutationFn: async () => {
      const alamat = wallet.alamat ?? (await wallet.hubungkan());
      if (!alamat) return false;
      const { pesan } = await buatTantangan({ data: { alamat } });
      const signature = await wallet.tandaTangani(pesan);
      await simpanWallet({ data: { alamat, signature } });
      return true;
    },
    onSuccess: (ok) => {
      if (!ok) return;
      toast.success("Wallet berhasil ditautkan ke akun Anda");
      void qc.invalidateQueries({ queryKey: ["wallet"] });
    },
    onError: (e) => toast.error(`Wallet gagal ditautkan: ${pesanGalatPhantom(e)}`),
  });

  const lepas = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("wallet_pengguna").delete().eq("user_id", userId);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Wallet dilepas dari akun Anda");
      void qc.invalidateQueries({ queryKey: ["wallet"] });
    },
    onError: (e) => toast.error(`Gagal melepas wallet: ${pesanGalatPhantom(e)}`),
  });

  const beda = alamatTertaut !== null && wallet.alamat !== null && wallet.alamat !== alamatTertaut;

  return (
    <Card className="shadow-card">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <PhantomIcon className="size-10 rounded-lg" />
          <div>
            <CardTitle className="text-base">Phantom Wallet</CardTitle>
            <CardDescription>
              Identitas digital tambahan · jaringan uji Solana Devnet
            </CardDescription>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant={wallet.alamat ? "hijau" : "secondary"}>
            {wallet.alamat ? "Connected" : "Disconnected"}
          </Badge>
          <Badge variant={alamatTertaut ? "hijau" : "kuning"}>
            {alamatTertaut ? "Tertaut ke akun" : "Belum ditautkan"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {alamatTertaut ? (
          <div className="rounded-lg border bg-secondary/50 p-3">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5 text-success" /> Alamat wallet terbukti milik Anda
            </p>
            <p className="mt-1 break-all font-mono text-sm">{alamatTertaut}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Saldo Devnet:{" "}
              {saldo.isLoading
                ? "memuat…"
                : saldo.data != null
                  ? `${lamportKeSol(saldo.data)} SOL (uji)`
                  : "tidak dapat dimuat"}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => void salin(alamatTertaut)}>
                <Copy /> Salin alamat
              </Button>
              <Button asChild variant="outline" size="sm">
                <a href={urlAlamat(alamatTertaut)} target="_blank" rel="noopener noreferrer">
                  <ExternalLink /> Solana Explorer
                </a>
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Hubungkan Phantom lalu tanda tangani pesan untuk membuktikan wallet itu milik Anda.
            Hanya alamat publik yang disimpan.
          </p>
        )}
        {beda ? (
          <p className="rounded-md bg-warning-soft px-3 py-2 text-xs text-warning-ink">
            Wallet yang terhubung di peramban ini berbeda dengan yang tertaut ke akun. Tautkan ulang
            jika ingin menggantinya.
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {!wallet.alamat ? (
            <Button disabled={wallet.menghubungkan} onClick={() => void wallet.hubungkan()}>
              <PhantomIcon /> Hubungkan Phantom Wallet
            </Button>
          ) : null}
          {wallet.alamat && (!alamatTertaut || beda) ? (
            <Button disabled={tautkan.isPending} onClick={() => tautkan.mutate()}>
              <Link2 /> {tautkan.isPending ? "Menunggu tanda tangan…" : "Tautkan ke akun"}
            </Button>
          ) : null}
          {wallet.alamat ? (
            <Button variant="outline" onClick={() => void wallet.putuskan()}>
              <Unplug /> Putuskan koneksi
            </Button>
          ) : null}
          {alamatTertaut ? (
            <Button variant="ghost" disabled={lepas.isPending} onClick={() => lepas.mutate()}>
              <Unlink /> Lepas dari akun
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">
          SiBantu tidak pernah meminta private key, seed phrase, atau kata sandi Phantom Anda.
        </p>
      </CardContent>
    </Card>
  );
}
