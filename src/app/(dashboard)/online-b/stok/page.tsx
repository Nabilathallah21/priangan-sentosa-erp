import { queryStockBalances, queryInventoryMovements, queryProducts, queryStockRequests } from "@/server/queries/erp.queries";
import { StockAndTransferView } from "@/features/erp-views/InteractiveModules";
export default async function OnlineBStockPage() {
  const [b, m, p, reqs] = await Promise.all([
    queryStockBalances(),
    queryInventoryMovements(),
    queryProducts(),
    queryStockRequests({ channel: "ONLINE_B" }),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Stok Gudang Online B</h1>
      <StockAndTransferView
        balances={b.items}
        movements={m.items}
        transfers={[]}
        products={p.items}
        canTransfer={false}
        stockRequests={reqs.items}
        canRequestStock={true}
      />
    </div>
  );
}