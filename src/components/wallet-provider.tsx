import bs58 from "bs58";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { URL_PASANG_PHANTOM, ambilPhantom, pesanGalatPhantom } from "@/lib/phantom";

type KonteksWallet = {
  /** Public address of the wallet connected in this browser, or null when disconnected. */
  alamat: string | null;
  menghubungkan: boolean;
  hubungkan: () => Promise<string | null>;
  putuskan: () => Promise<void>;
  /** Asks Phantom to sign a text message; never sends a transaction. Returns the signature in base58. */
  tandaTangani: (pesan: string) => Promise<string>;
  /** Requests explicit Phantom approval to sign and send a Solana Devnet transaction. */
  kirimTransaksi: (transaksi: unknown) => Promise<{ signature: string }>;
};

const Konteks = createContext<KonteksWallet | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [alamat, setAlamat] = useState<string | null>(null);
  const [menghubungkan, setMenghubungkan] = useState(false);

  useEffect(() => {
    const p = ambilPhantom();
    if (!p) return;
    const ubah = (k: { toString(): string } | null) => setAlamat(k ? k.toString() : null);
    const putus = () => setAlamat(null);
    p.on("connect", ubah);
    p.on("accountChanged", ubah);
    p.on("disconnect", putus);
    // Restore a connection the user already approved earlier; never prompts.
    p.connect({ onlyIfTrusted: true }).then(
      (r) => ubah(r.publicKey),
      () => undefined,
    );
    return () => {
      p.removeListener?.("connect", ubah);
      p.removeListener?.("accountChanged", ubah);
      p.removeListener?.("disconnect", putus);
    };
  }, []);

  const hubungkan = useCallback(async () => {
    const p = ambilPhantom();
    if (!p) {
      toast.error("Phantom Wallet belum terpasang di peramban ini", {
        action: {
          label: "Pasang",
          onClick: () => window.open(URL_PASANG_PHANTOM, "_blank", "noopener"),
        },
      });
      return null;
    }
    setMenghubungkan(true);
    try {
      const { publicKey } = await p.connect();
      const a = publicKey.toString();
      setAlamat(a);
      toast.success("Phantom Wallet terhubung");
      return a;
    } catch (e) {
      toast.error(pesanGalatPhantom(e));
      return null;
    } finally {
      setMenghubungkan(false);
    }
  }, []);

  const putuskan = useCallback(async () => {
    try {
      await ambilPhantom()?.disconnect();
    } catch {
      // The local state is cleared either way.
    }
    setAlamat(null);
    toast.success("Phantom Wallet diputuskan");
  }, []);

  const tandaTangani = useCallback(async (pesan: string) => {
    const p = ambilPhantom();
    if (!p) throw new Error("Phantom Wallet belum terpasang");
    const { signature } = await p.signMessage(new TextEncoder().encode(pesan), "utf8");
    return bs58.encode(signature);
  }, []);

  const kirimTransaksi = useCallback(async (transaksi: unknown) => {
    const p = ambilPhantom();
    if (!p) throw new Error("Phantom Wallet belum terpasang");
    if (!p.signAndSendTransaction) {
      throw new Error("Versi Phantom ini belum mendukung signAndSendTransaction");
    }
    return p.signAndSendTransaction(transaksi);
  }, []);

  const nilai = useMemo(
    () => ({ alamat, menghubungkan, hubungkan, putuskan, tandaTangani, kirimTransaksi }),
    [alamat, menghubungkan, hubungkan, putuskan, tandaTangani, kirimTransaksi],
  );
  return <Konteks.Provider value={nilai}>{children}</Konteks.Provider>;
}

export function useWallet() {
  const k = useContext(Konteks);
  if (!k) throw new Error("useWallet harus dipakai di dalam WalletProvider");
  return k;
}

export async function salin(teks: string, label = "Alamat wallet") {
  try {
    await navigator.clipboard.writeText(teks);
    toast.success(`${label} disalin`);
  } catch {
    toast.error("Gagal menyalin. Salin secara manual.");
  }
}
