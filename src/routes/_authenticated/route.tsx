import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { LogOut, UserCircle } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";

import { AppSidebar } from "@/components/app-sidebar";
import { WalletButton } from "@/components/wallet-button";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { supabase } from "@/integrations/supabase/client";
import { LABEL_PERAN, STATUS, type Peran, type StatusPengajuan } from "@/lib/status";

// Client-only gate: the session lives in the browser, so the server cannot check it.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const [peran, profil] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", data.user.id).maybeSingle(),
      supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle(),
    ]);
    const role: Peran = peran.data?.role ?? "masyarakat";
    return { user: data.user, role, profile: profil.data };
  },
  component: Layout,
});

/** Warga see status changes made by admin/petugas without reloading. */
function useStatusLangsung(userId: string, aktif: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!aktif) return;
    const channel = supabase
      .channel(`pengajuan-${userId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "pengajuan_bantuan",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const baru = payload.new as { status?: StatusPengajuan; nomor?: string };
          const lama = payload.old as { status?: StatusPengajuan };
          if (baru.status && baru.status !== lama.status) {
            toast.info(`Pengajuan ${baru.nomor ?? ""}: ${STATUS[baru.status].label}`);
          }
          void qc.invalidateQueries({ queryKey: ["pengajuan"] });
          void qc.invalidateQueries({ queryKey: ["riwayat"] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [qc, userId, aktif]);
}

function Layout() {
  const { user, role, profile } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const nama = profile?.nama_lengkap || user.email || "Pengguna";
  useStatusLangsung(user.id, role === "masyarakat");

  async function keluar() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    toast.success("Anda telah keluar");
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <SidebarProvider>
      <AppSidebar peran={role} nama={nama} />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur print:hidden">
          <SidebarTrigger aria-label="Buka atau tutup menu" />
          <p className="hidden text-sm text-muted-foreground sm:block">
            Sistem Informasi Bantuan Kelurahan Bojongsalaman
          </p>
          <div className="ml-auto flex items-center gap-2">
            {role === "masyarakat" || role === "admin" ? <WalletButton /> : null}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-2">
                  <UserCircle />
                  <span className="hidden max-w-[10rem] truncate sm:inline">{nama}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <span className="block truncate">{nama}</span>
                  <span className="block text-xs font-normal text-muted-foreground">
                    {LABEL_PERAN[role]}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/profil">
                    <UserCircle /> Profil Saya
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void keluar()}>
                  <LogOut /> Keluar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto w-full max-w-6xl">
            <Outlet />
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
