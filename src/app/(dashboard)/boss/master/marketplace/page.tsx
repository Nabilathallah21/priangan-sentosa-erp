import { queryMarketplaceCategories } from "@/server/queries/erp.queries";
import { MarketplaceCategoryView } from "@/features/erp-views/InteractiveModules";

export default async function BossMarketplacePage() {
  const items = await queryMarketplaceCategories();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Data Master Jenis Marketplace</h1>
      <MarketplaceCategoryView items={items} canDelete={true} />
    </div>
  );
}