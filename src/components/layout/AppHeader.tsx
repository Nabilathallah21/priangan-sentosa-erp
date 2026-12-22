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

export function AppHeader({
  userName,
  role,
  dataSource = "mock",
  pendingStockRequests = [],
}: {
  userName: string;
  role: UserRole;
  dataSource?: "supabase" | "mock";
  pendingStockRequests?: StockRequestDTO[];
}) {
  const router = useRouter();
  const isSupabase = dataSource === "supabase";
  const canSeeStockNotif = role === "BOSS" || role === "ADMIN_GUDANG";
  const notifTargetHref = role === "BOSS" ? "/boss/stok" : "/gudang/transfer-online";

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#E5E7EB] bg-white px-6">
      <div className="flex items-center gap-2 text-sm text-[#6B7280]">
        <span>Priangan Sentosa ERP</span>
        <span>/</span>
        <Badge
          variant="outline"
          className={
            isSupabase
              ? "bg-[#DDEBE3] text-[#638773] border-none"
              : "bg-[#F5E7D4] text-[#C28B50] border-none"
          }
        >
          {isSupabase ? "Database: Supabase" : "Mode: Mock Server"}
        </Badge>
      </div>
      <div className="flex items-center gap-3">
        {canSeeStockNotif ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative text-[#6B7280]" aria-label="Notifikasi">
                <Bell className="h-4 w-4" />
                {pendingStockRequests.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#BB6D70] px-1 text-[10px] font-semibold leading-none text-white">
                    {pendingStockRequests.length > 99 ? "99+" : pendingStockRequests.length}
                  </span>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              <DropdownMenuLabel className="flex items-center justify-between">
                <span>Notifikasi Restock</span>
                {pendingStockRequests.length > 0 && (
                  <Badge className="bg-[#F4DFDF] text-[#BB6D70] border-none">
                    {pendingStockRequests.length} Menunggu
                  </Badge>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {pendingStockRequests.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-[#6B7280]">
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
                        <span className="text-xs font-semibold text-[#1F2937]">
                          {req.productCode} {"\u2014"} {req.productName}
                        </span>
                        <Badge className="bg-[#EEF2F7] text-[#374151] border-none text-[10px] shrink-0">
                          {req.channel === "ONLINE_A" ? "Online A" : "Online B"}
                        </Badge>
                      </div>
                      <span className="text-[11px] text-[#6B7280]">
                        Sisa {req.currentQty} {req.unit} {"\u2022"} {req.requestedByName} {"\u2022"} {formatTanggalWaktu(req.requestedAt)}
                      </span>
                      {req.note && (
                        <span className="text-[11px] text-[#4B5563] line-clamp-2">{req.note}</span>
                      )}
                    </DropdownMenuItem>
                  ))}
                </div>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => router.push(notifTargetHref)}
                className="justify-center text-xs font-medium text-[#526D9B] cursor-pointer"
              >
                Buka halaman Stok & Transfer
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Button variant="ghost" size="icon" className="text-[#6B7280]" aria-label="Notifikasi">
            <Bell className="h-4 w-4" />
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="gap-2 border-[#E5E7EB]">
              <UserCircle className="h-4 w-4 text-[#526D9B]" />
              <span className="text-sm font-medium text-[#1F2937]">{userName}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <p className="text-sm font-medium">{userName}</p>
              <p className="text-xs text-[#6B7280]">{formatLabel(role)}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="text-[#BB6D70] cursor-pointer"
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