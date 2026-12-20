import { auth } from "@/lib/auth";
import { requirePermission } from "@/lib/permissions";
import { queryMaterials, queryStockBalances } from "@/server/queries/erp.queries";
import { OpeningBalanceView } from "@/features/erp-views/InteractiveModules";

export default async function GudangInputStokBahanPage() {
  const session = await auth();
  requirePermission(session?.user?.role, "opening_balance", "post");

  const [m, b] = await Promise.all([queryMaterials(), queryStockBalances()]);
  const activeMaterials = m.items.filter((item) => item.isActive);
  const materialBalances = b.items.filter(
    (bal) =>
      bal.locationCode === "GUDANG_BAHAN_BAKU" ||
      bal.locationCode === "GUDANG_BAHAN_PELENGKAP"
  );

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Input Stok Bahan Mentah</h1>
      <OpeningBalanceView
        products={[]}
        materials={activeMaterials}
        balances={materialBalances}
        materialsOnly={true}
      />
    </div>
  );
}