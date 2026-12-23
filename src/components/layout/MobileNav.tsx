"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu, X, Factory, LayoutDashboard, Package, Boxes, Truck, Users,
  AlertTriangle, ClipboardCheck, ShieldCheck, ArrowDownToLine,
  CheckCircle2, Warehouse, ShoppingCart, Wallet, Receipt, BarChart3,
  History, ArrowLeftRight, ShoppingBag, Store, Circle, type LucideIcon
} from "lucide-react";
import { ROLE_NAVIGATION } from "@/config/navigation";
import { UserRole } from "@/types/dto";
import { cn, formatLabel } from "@/lib/utils";

const ICON_MAP: Record<string, LucideIcon> = {
  LayoutDashboard, Package, Boxes, Truck, Users, AlertTriangle,
  ClipboardCheck, ShieldCheck, ArrowDownToLine, Factory, CheckCircle2,
  Warehouse, ShoppingCart, Wallet, Receipt, BarChart3, History,
  ArrowLeftRight, ShoppingBag, Store,
};

export function MobileNav({ role, userName }: { role: UserRole; userName: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const items = ROLE_NAVIGATION[role] ?? [];

  const grouped = items.reduce<Record<string, typeof items>>((acc, item) => {
    acc[item.section] = acc[item.section] ?? [];
    acc[item.section].push(item);
    return acc;
  }, {});

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Buka menu navigasi"
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#1F2937] hover:bg-[#F7F8FA] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
      >
        <Menu className="h-5 w-5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40 dark:bg-black/60"
            onClick={() => setOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-xl dark:bg-[#1E293B]">
            <div className="flex h-16 items-center justify-between border-b border-[#E5E7EB] px-4 dark:border-[#334155]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E8EEF8] text-[#526D9B] dark:bg-[#243248] dark:text-[#93B4E6]">
                  <Factory className="h-5 w-5" />
                </div>
                <div className="leading-tight">
                  <p className="text-sm font-bold text-[#1F2937] dark:text-[#F1F5F9]">PT Priangan Sentosa</p>
                  <p className="text-[11px] text-[#6B7280] dark:text-[#94A3B8]">ERP Mobile</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F7F8FA] dark:text-[#94A3B8] dark:hover:bg-[#334155]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {Object.entries(grouped).map(([section, navItems]) => (
                <div key={section} className="space-y-1">
                  <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">
                    {section}
                  </p>
                  {navItems.map((item) => {
                    const IconComponent = ICON_MAP[item.icon] ?? Circle;
                    const isActive = pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                          isActive
                            ? "bg-[#E8EEF8] text-[#526D9B] dark:bg-[#243248] dark:text-[#93B4E6]"
                            : "text-[#1F2937] hover:bg-[#F7F8FA] dark:text-[#E2E8F0] dark:hover:bg-[#334155]/60"
                        )}
                      >
                        <IconComponent
                          className={cn(
                            "h-4 w-4 shrink-0",
                            isActive ? "text-[#526D9B] dark:text-[#93B4E6]" : "text-[#6B7280] dark:text-[#94A3B8]"
                          )}
                        />
                        <span className="truncate">{item.title}</span>
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>

            <div className="border-t border-[#E5E7EB] p-4 dark:border-[#334155]">
              <div className="rounded-lg bg-[#F7F8FA] p-2.5 dark:bg-[#0F172A]/60">
                <p className="text-xs font-semibold text-[#1F2937] truncate dark:text-[#F1F5F9]">{userName}</p>
                <p className="text-[11px] font-medium text-[#526D9B] dark:text-[#93B4E6]">{formatLabel(role)}</p>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}