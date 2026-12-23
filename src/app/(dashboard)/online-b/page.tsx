import { Package, ShoppingCart } from "lucide-react";
import { queryStockBalances, querySales } from "@/server/queries/erp.queries";
import { StatCard } from "@/components/shared/StatCard";
import { formatRupiah } from "@/lib/utils";

export default async function OnlineBDashboardPage() {
  const [stok, sales] = await Promise.all([queryStockBalances(), querySales({ channel: "ONLINE_B" })]);
  const totalUnit = stok.items.reduce((a, b) => a + b.availableQty, 0);
  const activeSales = sales.items.filter((s) => s.status !== "CANCELLED" && s.orderStatus !== "CANCELLED");
  const totalOmzet = activeSales.reduce((a, b) => a + b.totalAmount, 0);
  return (
    <div className="space-y-4 sm:space-y-6">
      <h1 className="text-xl sm:text-2xl font-bold text-[#1F2937] dark:text-[#F1F5F9]">Dashboard Admin Online B</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard title="Stok Tersedia Gudang B" value={`${totalUnit} Unit`} subtitle="Gudang Online B" icon={Package} tone="sage" />
        <StatCard title="Total Penjualan Online B" value={formatRupiah(totalOmzet)} subtitle={`${activeSales.length} pesanan aktif tercatat`} icon={ShoppingCart} tone="blue" />
      </div>
    </div>
  );
}
