import { Copy, ExternalLink, Unplug } from "lucide-react";

import { PhantomIcon } from "@/components/phantom-icon";
import { Button, type ButtonProps } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { salin, useWallet } from "@/components/wallet-provider";
import { pendekkan, urlAlamat } from "@/lib/solana-tx";

/** Navbar control: connect Phantom, or show the connected address with copy and disconnect. */
export function WalletButton({ variant = "outline" }: { variant?: ButtonProps["variant"] }) {
  const { alamat, menghubungkan, hubungkan, putuskan } = useWallet();

  if (!alamat) {
    return (
      <Button
        variant={variant}
        size="sm"
        disabled={menghubungkan}
        onClick={() => void hubungkan()}
        aria-label="Hubungkan Phantom Wallet"
      >
        <PhantomIcon />
        <span className="hidden md:inline">
          {menghubungkan ? "Menghubungkan…" : "Hubungkan Phantom Wallet"}
        </span>
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant={variant} size="sm" aria-label="Phantom Wallet terhubung">
          <PhantomIcon />
          <span className="size-2 rounded-full bg-success" />
          <span className="hidden font-mono text-xs sm:inline">{pendekkan(alamat)}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>
          <span className="block text-xs font-normal text-success-ink">Connected · Devnet</span>
          <span className="block break-all font-mono text-xs">{alamat}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void salin(alamat)}>
          <Copy /> Salin alamat
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={urlAlamat(alamat)} target="_blank" rel="noopener noreferrer">
            <ExternalLink /> Lihat di Solana Explorer
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void putuskan()}>
          <Unplug /> Putuskan koneksi
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
