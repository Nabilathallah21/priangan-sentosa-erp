import { querySales, queryProducts, queryCancellationRequests, queryMarketplaceCategories } from "@/server/queries/erp.queries";
import { SalesEntryAndListView } from "@/features/erp-views/InteractiveModules";
export default async function OnlineBTransaksiPage() {
  const [s, p, reqs, marketplaces] = await Promise.all([
    querySales({ channel: "ONLINE_B" }),
    queryProducts(),
    queryCancellationRequests({ channel: "ONLINE_B" }),
    queryMarketplaceCategories(),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Input Transaksi Penjualan Online B</h1>
      <SalesEntryAndListView
        channel="ONLINE_B"
        sales={s.items}
        products={p.items}
        marketplaceCategories={marketplaces}
        allowPriceOverride={true}
        showForm={true}
        canRequestCancel={true}
        cancellationRequests={reqs.items}
      />
    </div>
  );
}