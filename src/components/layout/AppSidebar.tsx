"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Factory, LayoutDashboard, Package, Boxes, Truck, Users, AlertTriangle,
  ClipboardCheck, ShieldCheck, ArrowDownToLine, CheckCircle2, Warehouse,
  ShoppingCart, Wallet, Receipt, BarChart3, History, ArrowLeftRight,
  ShoppingBag, Store, Circle, type LucideIcon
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

export function AppSidebar({ role, userName }: { role: UserRole; userName: string }) {
  const pathname = usePathname();
  const items = ROLE_NAVIGATION[role] ?? [];
  const grouped = items.reduce<Record<string, typeof items>>((acc, item) => {
    acc[item.section] = acc[item.section] ?? [];
    acc[item.section].push(item);
    return acc;
  }, {});

  return (
    <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E5E7EB] bg-white dark:border-[#334155] dark:bg-[#1E293B]">
      <div className="flex h-16 items-center gap-3 border-b border-[#E5E7EB] px-5 dark:border-[#334155]">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E8EEF8] text-[#526D9B] dark:bg-[#243248] dark:text-[#93B4E6]">
          <Factory className="h-5 w-5" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-bold text-[#1F2937] dark:text-[#F1F5F9]">PT Priangan Sentosa</p>
          <p className="text-xs text-[#6B7280] dark:text-[#94A3B8]">Enterprise Resource Planning</p>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {Object.entries(grouped).map(([section, navItems]) => (
          <div key={section} className="space-y-1">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">{section}</p>
            {navItems.map((item) => {
              const IconComponent = ICON_MAP[item.icon] ?? Circle;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive ? "bg-[#E8EEF8] text-[#526D9B] dark:bg-[#243248] dark:text-[#93B4E6]" : "text-[#1F2937] hover:bg-[#F7F8FA] dark:text-[#E2E8F0] dark:hover:bg-[#334155]/60"
                  )}
                >
                  <IconComponent className={cn("h-4 w-4 shrink-0", isActive ? "text-[#526D9B] dark:text-[#93B4E6]" : "text-[#6B7280] dark:text-[#94A3B8]")} />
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
  );
}
