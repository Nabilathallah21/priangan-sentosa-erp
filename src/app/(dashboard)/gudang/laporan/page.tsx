import { queryWarehouseOfflineReport } from "@/server/queries/erp.queries";
import { WarehouseOfflineReportView } from "@/features/erp-views/InteractiveModules";

export default async function GudangLaporanPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const sp = await searchParams;
  const period = (sp.period === "DAILY" || sp.period === "WEEKLY" ? sp.period : "MONTHLY") as "DAILY" | "WEEKLY" | "MONTHLY";
  const rows = await queryWarehouseOfflineReport(period);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-[#1F2937] dark:text-[#F1F5F9]">Laporan Gudang & Penjualan Offline</h1>
      <WarehouseOfflineReportView rows={rows} period={period} />
    </div>
  );
}