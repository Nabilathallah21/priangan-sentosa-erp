import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { queryOfflineInvoicePrintData } from "@/server/queries/erp.queries";
import { PrintInvoiceClient } from "@/components/print/PrintInvoiceClient";
import { COMPANY_PROFILE } from "@/config/company";

function MessageView({
  title,
  message,
  backHref,
}: {
  title: string;
  message: string;
  backHref: string;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8FA] p-6 dark:bg-background">
      <div className="w-full max-w-md rounded-lg border border-[#E5E7EB] bg-white p-6 text-center shadow-xs dark:border-[#334155] dark:bg-[#1E293B]">
        <h1 className="text-lg font-bold text-[#1F2937] dark:text-[#F1F5F9]">{title}</h1>
        <p className="mt-2 text-sm text-[#6B7280] dark:text-[#94A3B8]">{message}</p>
        <Link
          href={backHref}
          className="mt-5 inline-flex h-9 items-center justify-center rounded-md bg-[#526D9B] px-4 text-sm font-medium text-white hover:bg-[#435b84] dark:hover:bg-[#6482B5]"
        >
          Kembali ke Transaksi
        </Link>
      </div>
    </div>
  );
}

export default async function PrintInvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ format?: string }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const backHref =
    session.user.role === "BOSS" ? "/boss/transaksi" : "/gudang/penjualan-offline";

  const { id } = await params;
  const sp = await searchParams;
  const result = await queryOfflineInvoicePrintData(id);

  if (result.status === "FORBIDDEN") {
    return (
      <MessageView
        title="Akses Ditolak"
        message="Halaman cetak faktur offline hanya dapat diakses oleh Boss atau Admin Gudang."
        backHref={session.user.role === "ADMIN_ONLINE_A" ? "/online-a" : session.user.role === "ADMIN_ONLINE_B" ? "/online-b" : backHref}
      />
    );
  }
  if (result.status === "NOT_FOUND") {
    return (
      <MessageView
        title="Faktur Tidak Ditemukan"
        message="Data transaksi penjualan tidak ditemukan atau sudah dihapus."
        backHref={backHref}
      />
    );
  }
  if (result.status === "WRONG_CHANNEL") {
    return (
      <MessageView
        title="Bukan Transaksi Offline"
        message="Fitur cetak faktur/nota ini hanya tersedia untuk transaksi Penjualan Offline."
        backHref={backHref}
      />
    );
  }

  const initialFormat =
    sp.format === "thermal" ? "thermal" : sp.format === "a5" ? "a5" : "a4";

  return (
    <PrintInvoiceClient
      sale={result.sale}
      customer={result.customer}
      payments={result.payments}
      company={COMPANY_PROFILE}
      backHref={backHref}
      printedAt={new Date().toISOString()}
      initialFormat={initialFormat}
    />
  );
}