import { queryStockBalances, queryInventoryMovements, queryStockTransfers, queryProducts, queryStockRequests } from "@/server/queries/erp.queries";
import { StockAndTransferView } from "@/features/erp-views/InteractiveModules";
export default async function BossStockPage() {
  const [b, m, t, p, reqs] = await Promise.all([
    queryStockBalances(),
    queryInventoryMovements(),
    queryStockTransfers(),
    queryProducts(),
    queryStockRequests(),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Stok Seluruh Lokasi & Mutasi</h1>
      <StockAndTransferView
        balances={b.items}
        movements={m.items}
        transfers={t.items}
        products={p.items}
        canTransfer={true}
        canCancelTransfer={true}
        stockRequests={reqs.items}
        canResolveStockRequest={true}
      />
    </div>
  );
}