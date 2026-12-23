"use client";

import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { LogOut, Bell, UserCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StockRequestDTO, UserRole } from "@/types/dto";
import { formatLabel, formatTanggalWaktu } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { MobileNav } from "@/components/layout/MobileNav";

export interface PasswordResetNotifItem {
  id: string;
  name: string;
  username: string;
  role: string;
  reason: string | null;
  createdAt: string;
}

export function AppHeader({
  userName,
  role,
  dataSource = "mock",
  pendingStockRequests = [],
  pendingPasswordResets = [],
}: {
  userName: string;
  role: UserRole;
  dataSource?: "supabase" | "mock";
  pendingStockRequests?: StockRequestDTO[];
  pendingPasswordResets?: PasswordResetNotifItem[];
}) {
  const router = useRouter();
  const isSupabase = dataSource === "supabase";
  const canSeeStockNotif = role === "BOSS" || role === "ADMIN_GUDANG";
  const resetNotifs = role === "BOSS" ? pendingPasswordResets : [];
  const totalNotifCount = pendingStockRequests.length + resetNotifs.length;
  const notifTargetHref = role === "BOSS" ? "/boss/stok" : "/gudang/transfer-online";

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-[#E5E7EB] bg-white px-3 sm:px-6 dark:border-[#334155] dark:bg-[#1E293B]">
      <div className="flex min-w-0 items-center gap-2 text-sm text-[#6B7280] dark:text-[#94A3B8]">
        <MobileNav role={role} userName={userName} />
        <span className="hidden sm:inline truncate">Priangan Sentosa ERP</span>
        <span className="hidden sm:inline">/</span>
        <Badge
          variant="outline"
          className={
            isSupabase
              ? "shrink-0 bg-[#DDEBE3] text-[#638773] border-none text-[10px] sm:text-xs dark:bg-[#1E3A2F] dark:text-[#86C7A3]"
              : "shrink-0 bg-[#F5E7D4] text-[#C28B50] border-none text-[10px] sm:text-xs dark:bg-[#3B2F1D] dark:text-[#E5B87B]"
          }
        >
          <span className="sm:hidden">{isSupabase ? "Supabase" : "Mock"}</span>
          <span className="hidden sm:inline">{isSupabase ? "Database: Supabase" : "Mode: Mock Server"}</span>
        </Badge>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        <ThemeToggle />
        {canSeeStockNotif ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative text-[#6B7280] dark:text-[#CBD5E1]" aria-label="Notifikasi">
                <Bell className="h-4 w-4" />
                {totalNotifCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#BB6D70] px-1 text-[10px] font-semibold leading-none text-white">
                    {totalNotifCount > 99 ? "99+" : totalNotifCount}
                  </span>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[min(20rem,calc(100vw-1.5rem))]">
              {role === "BOSS" && resetNotifs.length > 0 && (
                <>
                  <DropdownMenuLabel className="flex items-center justify-between">
                    <span>Reset Password</span>
                    <Badge className="bg-[#F5E7D4] text-[#C28B50] border-none dark:bg-[#3B2F1D] dark:text-[#E5B87B]">
                      {resetNotifs.length} Menunggu
                    </Badge>
                  </DropdownMenuLabel>
                  <div className="max-h-48 overflow-y-auto">
                    {resetNotifs.slice(0, 5).map((req) => (
                      <DropdownMenuItem
                        key={req.id}
                        onClick={() => router.push("/boss/master/pengguna")}
                        className="flex flex-col items-start gap-1 py-2.5 cursor-pointer"
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#1F2937] dark:text-[#F1F5F9]">
                            {req.name} ({req.username})
                          </span>
                          <Badge className="bg-[#EEF2F7] text-[#374151] border-none text-[10px] shrink-0 dark:bg-[#334155] dark:text-[#E2E8F0]">
                            {req.role}
                          </Badge>
                        </div>
                        <span className="text-[11px] text-[#6B7280] dark:text-[#94A3B8]">
                          {formatTanggalWaktu(req.createdAt)}
                        </span>
                        {req.reason && (
                          <span className="text-[11px] text-[#4B5563] line-clamp-2 dark:text-[#CBD5E1]">{req.reason}</span>
                        )}
                      </DropdownMenuItem>
                    ))}
                  </div>
                  <DropdownMenuItem
                    onClick={() => router.push("/boss/master/pengguna")}
                    className="justify-center text-xs font-medium text-[#526D9B] cursor-pointer dark:text-[#93B4E6]"
                  >
                    Proses di Pengguna & Hak Akses
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuLabel className="flex items-center justify-between">
                <span>Notifikasi Restock</span>
                {pendingStockRequests.length > 0 && (
                  <Badge className="bg-[#F4DFDF] text-[#BB6D70] border-none dark:bg-[#3F2326] dark:text-[#EA9B9E]">
                    {pendingStockRequests.length} Menunggu
                  </Badge>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {pendingStockRequests.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-[#6B7280] dark:text-[#94A3B8]">
                  Tidak ada pengajuan restock menunggu.
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto">
                  {pendingStockRequests.slice(0, 10).map((req) => (
                    <DropdownMenuItem
                      key={req.id}
                      onClick={() => router.push(notifTargetHref)}
                      className="flex flex-col items-start gap-1 py-2.5 cursor-pointer"
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1F2937] dark:text-[#F1F5F9]">
                          {req.productCode} {"\u2014"} {req.productName}
                        </span>
                        <Badge className="bg-[#EEF2F7] text-[#374151] border-none text-[10px] shrink-0 dark:bg-[#334155] dark:text-[#E2E8F0]">
                          {req.channel === "ONLINE_A" ? "Online A" : "Online B"}
                        </Badge>
                      </div>
                      <span className="text-[11px] text-[#6B7280] dark:text-[#94A3B8]">
                        Sisa {req.currentQty} {req.unit} {"\u2022"} {req.requestedByName} {"\u2022"} {formatTanggalWaktu(req.requestedAt)}
                      </span>
                      {req.note && (
                        <span className="text-[11px] text-[#4B5563] line-clamp-2 dark:text-[#CBD5E1]">{req.note}</span>
                      )}
                    </DropdownMenuItem>
                  ))}
                </div>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => router.push(notifTargetHref)}
                className="justify-center text-xs font-medium text-[#526D9B] cursor-pointer dark:text-[#93B4E6]"
              >
                Buka halaman Stok & Transfer
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Button variant="ghost" size="icon" className="text-[#6B7280] dark:text-[#CBD5E1]" aria-label="Notifikasi">
            <Bell className="h-4 w-4" />
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="gap-2 px-2 sm:px-3 border-[#E5E7EB] dark:border-[#334155] dark:bg-[#0F172A]/40 dark:hover:bg-[#334155]" aria-label={userName}>
              <UserCircle className="h-4 w-4 text-[#526D9B] dark:text-[#93B4E6]" />
              <span className="hidden sm:inline max-w-[140px] truncate text-sm font-medium text-[#1F2937] dark:text-[#F1F5F9]">{userName}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <p className="text-sm font-medium">{userName}</p>
              <p className="text-xs text-[#6B7280] dark:text-[#94A3B8]">{formatLabel(role)}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="text-[#BB6D70] cursor-pointer dark:text-[#EA9B9E]"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Keluar (Logout)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}