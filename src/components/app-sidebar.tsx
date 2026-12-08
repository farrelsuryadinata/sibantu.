import { Link, useLocation } from "@tanstack/react-router";
import {
  BarChart3,
  Blocks,
  ClipboardCheck,
  FilePlus2,
  FileText,
  Gift,
  History,
  LayoutDashboard,
  MessagesSquare,
  UserCircle,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import { Logo } from "@/components/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { menuUntuk, type JalurMenu } from "@/lib/akses";
import { LABEL_PERAN, type Peran } from "@/lib/status";

const IKON: Record<JalurMenu, LucideIcon> = {
  "/dashboard": LayoutDashboard,
  "/ajukan": FilePlus2,
  "/riwayat": History,
  "/verifikasi": ClipboardCheck,
  "/pengajuan": FileText,
  "/penerima": UsersRound,
  "/jenis-bantuan": Gift,
  "/laporan": BarChart3,
  "/transaksi": Blocks,
  "/asisten": MessagesSquare,
  "/pengguna": Users,
  "/profil": UserCircle,
};

export function AppSidebar({ peran, nama }: { peran: Peran; nama: string }) {
  const { pathname } = useLocation();
  const { setOpenMobile } = useSidebar();

  return (
    <Sidebar>
      <SidebarHeader className="px-4 py-4">
        <Link to="/dashboard" onClick={() => setOpenMobile(false)}>
          <Logo terang />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuUntuk(peran).map((item) => {
                const Ikon = IKON[item.to];
                return (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton asChild isActive={pathname === item.to} className="h-10">
                      <Link to={item.to} onClick={() => setOpenMobile(false)}>
                        <Ikon />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border px-4 py-3">
        <p className="truncate text-sm font-semibold">{nama || "Pengguna"}</p>
        <p className="text-xs opacity-70">{LABEL_PERAN[peran]}</p>
      </SidebarFooter>
    </Sidebar>
  );
}
