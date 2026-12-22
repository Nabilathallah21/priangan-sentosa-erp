import { queryOnlineSalesReadOnly, queryCancellationRequests } from "@/server/queries/erp.queries";
import { OnlineSalesReadOnlyView } from "@/features/erp-views/InteractiveModules";

export default async function GudangOnlineSalesPage() {
  const [res, reqs] = await Promise.all([
    queryOnlineSalesReadOnly(),
    queryCancellationRequests(),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Hasil Transaksi Online (A &amp; B)</h1>
      <p className="text-sm text-[#6B7280] dark:text-[#94A3B8]">
        Tampilan baca saja (read-only) tanpa nominal omzet. Anda dapat menyetujui atau menolak pengajuan pembatalan dari Admin Online.
      </p>
      <OnlineSalesReadOnlyView
        sales={res.items}
        cancellationRequests={reqs.items}
        canApproveCancellation={true}
      />
    </div>
  );
}
