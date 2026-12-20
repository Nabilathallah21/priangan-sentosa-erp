import { queryOnlineSalesReadOnly } from "@/server/queries/erp.queries";
import { OnlineSalesReadOnlyView } from "@/features/erp-views/InteractiveModules";

export default async function GudangOnlineSalesPage() {
  const res = await queryOnlineSalesReadOnly();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Hasil Transaksi Online (A &amp; B)</h1>
      <p className="text-sm text-[#6B7280]">
        Tampilan baca saja (read-only) tanpa nominal omzet.
      </p>
      <OnlineSalesReadOnlyView sales={res.items} />
    </div>
  );
}