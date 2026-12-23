"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileText, Printer, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CustomerDTO, PaymentDTO, SaleDTO } from "@/types/dto";
import { CompanyProfile } from "@/config/company";
import { formatLabel, formatRupiah, formatTanggal, formatTanggalWaktu } from "@/lib/utils";

type PrintFormat = "a4" | "a5" | "thermal";

function terbilang(n: number): string {
  const num = Math.floor(Math.abs(n));
  if (num === 0) return "nol";
  const satuan = [
    "",
    "satu",
    "dua",
    "tiga",
    "empat",
    "lima",
    "enam",
    "tujuh",
    "delapan",
    "sembilan",
    "sepuluh",
    "sebelas",
  ];
  const convert = (x: number): string => {
    if (x < 12) return satuan[x];
    if (x < 20) return `${satuan[x - 10]} belas`;
    if (x < 100) {
      return `${satuan[Math.floor(x / 10)]} puluh${x % 10 ? ` ${satuan[x % 10]}` : ""}`;
    }
    if (x < 200) return `seratus${x - 100 ? ` ${convert(x - 100)}` : ""}`;
    if (x < 1000) {
      return `${satuan[Math.floor(x / 100)]} ratus${x % 100 ? ` ${convert(x % 100)}` : ""}`;
    }
    if (x < 2000) return `seribu${x - 1000 ? ` ${convert(x - 1000)}` : ""}`;
    if (x < 1_000_000) {
      return `${convert(Math.floor(x / 1000))} ribu${x % 1000 ? ` ${convert(x % 1000)}` : ""}`;
    }
    if (x < 1_000_000_000) {
      return `${convert(Math.floor(x / 1_000_000))} juta${x % 1_000_000 ? ` ${convert(x % 1_000_000)}` : ""}`;
    }
    if (x < 1_000_000_000_000) {
      return `${convert(Math.floor(x / 1_000_000_000))} miliar${x % 1_000_000_000 ? ` ${convert(x % 1_000_000_000)}` : ""}`;
    }
    return `${convert(Math.floor(x / 1_000_000_000_000))} triliun${x % 1_000_000_000_000 ? ` ${convert(x % 1_000_000_000_000)}` : ""}`;
  };
  return convert(num).replace(/\s+/g, " ").trim();
}

function terbilangRupiah(amount: number): string {
  const words = terbilang(amount);
  return `${words.charAt(0).toUpperCase()}${words.slice(1)} rupiah`;
}

export function PrintInvoiceClient({
  sale,
  customer,
  payments,
  company,
  backHref,
  printedAt,
  initialFormat = "a4",
}: {
  sale: SaleDTO;
  customer: CustomerDTO | null;
  payments: PaymentDTO[];
  company: CompanyProfile;
  backHref: string;
  printedAt: string;
  initialFormat?: PrintFormat;
}) {
  const [format, setFormat] = useState<PrintFormat>(initialFormat);
  const isCancelled = sale.status === "CANCELLED" || sale.orderStatus === "CANCELLED";

  const statusText = isCancelled ? "Dibatalkan" : formatLabel(sale.paymentStatus);
  const statusClass = isCancelled
    ? "bg-[#F4DFDF] text-[#BB6D70] border-[#E8C5C6]"
    : sale.paymentStatus === "PAID"
    ? "bg-[#DDEBE3] text-[#4C6E5B] border-[#C3DBCD]"
    : "bg-[#F5E7D4] text-[#9A6B38] border-[#E8D2B5]";

  const pageCss =
    format === "thermal"
      ? "@media print { @page { size: 80mm auto; margin: 2mm; } }"
      : format === "a5"
      ? "@media print { @page { size: A5 landscape; margin: 8mm; } }"
      : "@media print { @page { size: A4 portrait; margin: 12mm; } }";

  const companyMetaLine = [company.phone, company.email].filter(Boolean).join(" • ");

  return (
    <div className="min-h-screen bg-[#F3F4F6] py-6 px-4 dark:bg-[#0F172A] print:min-h-0 print:bg-white print:p-0">
      <style>{pageCss}</style>

      {/* Toolbar kontrol cetak (disembunyikan saat print) */}
      <div className="no-print mx-auto mb-5 flex max-w-[210mm] flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-white px-4 py-3 shadow-xs dark:border-[#334155] dark:bg-[#1E293B] print:hidden">
        <div className="flex items-center gap-2">
          <Link
            href={backHref}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 text-sm font-medium text-[#374151] hover:bg-[#F7F8FA] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#E2E8F0] dark:hover:bg-[#334155]"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali
          </Link>
          <span className="hidden text-sm font-semibold text-[#1F2937] dark:text-[#F1F5F9] sm:inline">
            {sale.invoiceNumber}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-[#E5E7EB] bg-[#F7F8FA] p-0.5 dark:border-[#334155] dark:bg-[#0F172A]">
            <button
              type="button"
              onClick={() => setFormat("a4")}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                format === "a4"
                  ? "bg-[#526D9B] text-white"
                  : "text-[#4B5563] hover:text-[#1F2937] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              A4
            </button>
            <button
              type="button"
              onClick={() => setFormat("a5")}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                format === "a5"
                  ? "bg-[#526D9B] text-white"
                  : "text-[#4B5563] hover:text-[#1F2937] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              A5
            </button>
            <button
              type="button"
              onClick={() => setFormat("thermal")}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                format === "thermal"
                  ? "bg-[#526D9B] text-white"
                  : "text-[#4B5563] hover:text-[#1F2937] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]"
              }`}
            >
              <Receipt className="h-3.5 w-3.5" />
              Nota 80mm
            </button>
          </div>

          <Button
            type="button"
            onClick={() => window.print()}
            className="h-9 bg-[#526D9B] text-white hover:bg-[#435b84] dark:hover:bg-[#6482B5]"
          >
            <Printer className="mr-1.5 h-4 w-4" />
            Cetak / Simpan PDF
          </Button>
        </div>
      </div>

      {/* Konten Cetak */}
      {format === "thermal" ? (
        <article className="mx-auto w-[80mm] max-w-full rounded-md border border-[#E5E7EB] bg-white p-4 font-mono text-[11px] leading-snug text-[#111827] shadow-sm print:w-[76mm] print:rounded-none print:border-0 print:p-1 print:shadow-none">
          <header className="text-center">
            <h1 className="text-sm font-bold uppercase tracking-wide">{company.name}</h1>
            {company.tagline && <p className="mt-0.5 text-[10px]">{company.tagline}</p>}
            {company.address && <p className="mt-0.5 text-[10px]">{company.address}</p>}
            {companyMetaLine && <p className="mt-0.5 text-[10px]">{companyMetaLine}</p>}
            <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-widest">
              Nota Penjualan
            </p>
          </header>

          {isCancelled && (
            <div className="my-2 border border-dashed border-[#BB6D70] py-1 text-center text-[10px] font-bold uppercase text-[#BB6D70]">
              *** Faktur Dibatalkan ***
            </div>
          )}

          <div className="my-2 border-t border-dashed border-[#111827]" />

          <div className="space-y-0.5 text-[10px]">
            <div className="flex justify-between gap-2">
              <span>No. Nota</span>
              <span className="font-semibold">{sale.invoiceNumber}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Tanggal</span>
              <span>{formatTanggal(sale.saleDate)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Pelanggan</span>
              <span className="text-right font-medium">{sale.customerName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Petugas</span>
              <span className="text-right">{sale.createdByName}</span>
            </div>
          </div>

          <div className="my-2 border-t border-dashed border-[#111827]" />

          <div className="space-y-2">
            {sale.items.map((item, idx) => (
              <div key={`${item.productId}-${idx}`}>
                <div className="font-semibold">{item.productName}</div>
                <div className="flex justify-between text-[10px] tabular-nums">
                  <span>
                    {item.qty} {item.unit} x {formatRupiah(item.unitPrice)}
                  </span>
                  <span className="font-medium">{formatRupiah(item.subtotal)}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="my-2 border-t border-dashed border-[#111827]" />

          <div className="space-y-1 tabular-nums">
            <div className="flex justify-between text-xs font-bold">
              <span>Total</span>
              <span>{formatRupiah(sale.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span>Dibayar</span>
              <span>{formatRupiah(sale.paidAmount)}</span>
            </div>
            <div className="flex justify-between text-[10px] font-semibold">
              <span>Sisa Tagihan</span>
              <span>{formatRupiah(sale.remainingAmount)}</span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span>Status</span>
              <span className="font-bold uppercase">{statusText}</span>
            </div>
          </div>

          {payments.length > 0 && (
            <>
              <div className="my-2 border-t border-dashed border-[#111827]" />
              <div className="space-y-1 text-[10px]">
                <div className="font-semibold uppercase">Riwayat Pembayaran</div>
                {payments.map((p) => (
                  <div key={p.id} className="flex justify-between gap-2 tabular-nums">
                    <span>
                      {formatTanggal(p.paymentDate, "dd/MM/yy")} ({formatLabel(p.method)})
                    </span>
                    <span>{formatRupiah(p.amount)}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {sale.notes && (
            <>
              <div className="my-2 border-t border-dashed border-[#111827]" />
              <p className="text-[10px]">Catatan: {sale.notes}</p>
            </>
          )}

          {company.bankInfo && (
            <>
              <div className="my-2 border-t border-dashed border-[#111827]" />
              <p className="text-center text-[10px] whitespace-pre-line">{company.bankInfo}</p>
            </>
          )}

          <div className="my-2 border-t border-dashed border-[#111827]" />

          <footer className="space-y-1 text-center text-[10px]">
            <p className="font-medium">Terima kasih atas pembelian Anda.</p>
            <p className="text-[9px] text-[#4B5563]">Dicetak: {formatTanggalWaktu(printedAt)}</p>
          </footer>
        </article>
      ) : (
        <article
          className={`mx-auto w-full max-w-[210mm] overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white text-[#1F2937] shadow-sm print:max-w-none print:overflow-visible print:rounded-none print:border-0 print:p-0 print:shadow-none ${
            format === "a5" ? "p-6 text-xs" : "p-9 text-sm"
          }`}
        >
          {/* Kop Faktur */}
          <header
            className={`flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#1F2937] ${
              format === "a5" ? "pb-3" : "pb-5"
            }`}
          >
            <div className="space-y-1">
              <h1
                className={`font-bold tracking-tight text-[#1F2937] ${
                  format === "a5" ? "text-xl" : "text-2xl"
                }`}
              >
                {company.name}
              </h1>
              {company.tagline && (
                <p className="text-xs font-medium text-[#526D9B]">{company.tagline}</p>
              )}
              {company.address && <p className="max-w-md text-xs text-[#4B5563]">{company.address}</p>}
              {companyMetaLine && <p className="text-xs text-[#4B5563]">{companyMetaLine}</p>}
            </div>

            <div className="text-right">
              <p
                className={`font-bold uppercase tracking-wider text-[#526D9B] ${
                  format === "a5" ? "text-base" : "text-xl"
                }`}
              >
                Faktur Penjualan
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#1F2937]">
                {sale.invoiceNumber}
              </p>
              <div className="mt-2 flex justify-end">
                <span
                  className={`inline-block rounded border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${statusClass}`}
                >
                  {statusText}
                </span>
              </div>
            </div>
          </header>

          {isCancelled && (
            <div className="mt-3 rounded border border-[#BB6D70] bg-[#F4DFDF] px-3 py-2 text-center text-xs font-bold uppercase tracking-wide text-[#BB6D70]">
              Faktur ini telah dibatalkan dan tidak berlaku sebagai tagihan aktif
            </div>
          )}

          {/* Informasi Pelanggan & Dokumen */}
          <section
            className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${
              format === "a5" ? "my-3" : "my-5"
            }`}
          >
            <div className="rounded-md border border-[#E5E7EB] bg-[#F9FAFB] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Kepada Yth.
              </p>
              <p className="mt-1 font-bold text-[#1F2937]">{sale.customerName}</p>
              {customer?.address && (
                <p className="mt-0.5 text-xs text-[#4B5563]">{customer.address}</p>
              )}
              {customer?.contact && (
                <p className="mt-0.5 text-xs text-[#4B5563]">Kontak: {customer.contact}</p>
              )}
            </div>

            <div className="rounded-md border border-[#E5E7EB] bg-[#F9FAFB] p-3">
              <div className="grid grid-cols-[120px_1fr] gap-y-1 text-xs">
                <span className="text-[#6B7280]">Tanggal Faktur</span>
                <span className="font-medium text-[#1F2937]">{formatTanggal(sale.saleDate)}</span>
                <span className="text-[#6B7280]">Jenis Transaksi</span>
                <span className="font-medium text-[#1F2937]">Penjualan Offline</span>
                <span className="text-[#6B7280]">No. Dokumen</span>
                <span className="font-mono font-medium text-[#1F2937]">{sale.invoiceNumber}</span>
                <span className="text-[#6B7280]">Dibuat Oleh</span>
                <span className="font-medium text-[#1F2937]">{sale.createdByName}</span>
              </div>
            </div>
          </section>

          {/* Tabel Barang */}
          <section>
            <table className="w-full border-collapse border border-[#D1D5DB]">
              <thead>
                <tr className="bg-[#EEF2F7] text-[#1F2937]">
                  <th className="w-10 border border-[#D1D5DB] px-2.5 py-2 text-center text-xs font-semibold">
                    No
                  </th>
                  <th className="w-24 border border-[#D1D5DB] px-2.5 py-2 text-left text-xs font-semibold">
                    Kode
                  </th>
                  <th className="border border-[#D1D5DB] px-2.5 py-2 text-left text-xs font-semibold">
                    Nama Produk
                  </th>
                  <th className="w-16 border border-[#D1D5DB] px-2.5 py-2 text-right text-xs font-semibold">
                    Qty
                  </th>
                  <th className="w-20 border border-[#D1D5DB] px-2.5 py-2 text-center text-xs font-semibold">
                    Satuan
                  </th>
                  <th className="w-32 border border-[#D1D5DB] px-2.5 py-2 text-right text-xs font-semibold">
                    Harga Satuan
                  </th>
                  <th className="w-36 border border-[#D1D5DB] px-2.5 py-2 text-right text-xs font-semibold">
                    Subtotal
                  </th>
                </tr>
              </thead>
              <tbody>
                {sale.items.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`} className="bg-white">
                    <td className="border border-[#D1D5DB] px-2.5 py-2 text-center tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-[#D1D5DB] px-2.5 py-2 font-mono text-xs">
                      {item.productCode}
                    </td>
                    <td className="border border-[#D1D5DB] px-2.5 py-2 font-medium text-[#1F2937]">
                      {item.productName}
                    </td>
                    <td className="border border-[#D1D5DB] px-2.5 py-2 text-right tabular-nums">
                      {item.qty}
                    </td>
                    <td className="border border-[#D1D5DB] px-2.5 py-2 text-center">
                      {item.unit}
                    </td>
                    <td className="border border-[#D1D5DB] px-2.5 py-2 text-right tabular-nums">
                      {formatRupiah(item.unitPrice)}
                    </td>
                    <td className="border border-[#D1D5DB] px-2.5 py-2 text-right font-semibold tabular-nums">
                      {formatRupiah(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Terbilang & Total */}
          <section
            className={`grid grid-cols-1 gap-4 sm:grid-cols-[1fr_290px] ${
              format === "a5" ? "mt-3" : "mt-4"
            }`}
          >
            <div className="space-y-2">
              <div className="rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Terbilang
                </span>
                <p className="mt-0.5 text-xs font-medium italic text-[#1F2937]">
                  “{terbilangRupiah(sale.totalAmount)}”
                </p>
              </div>
              {sale.notes && (
                <div className="text-xs text-[#4B5563]">
                  <span className="font-semibold text-[#1F2937]">Catatan: </span>
                  {sale.notes}
                </div>
              )}
              {company.bankInfo && (
                <div className="rounded-md border border-[#E5E7EB] px-3 py-2 text-xs text-[#374151] whitespace-pre-line">
                  <span className="font-semibold text-[#1F2937]">Informasi Pembayaran:</span>
                  {"\n"}
                  {company.bankInfo}
                </div>
              )}
            </div>

            <div className="rounded-md border border-[#D1D5DB] bg-white p-3">
              <div className="space-y-1.5 tabular-nums">
                <div className="flex items-center justify-between text-xs text-[#4B5563]">
                  <span>Total Faktur</span>
                  <span className="text-sm font-bold text-[#1F2937]">
                    {formatRupiah(sale.totalAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-[#4B5563]">
                  <span>Total Dibayar</span>
                  <span className="font-semibold text-[#4C6E5B]">
                    {formatRupiah(sale.paidAmount)}
                  </span>
                </div>
                <div className="border-t border-[#E5E7EB] pt-1.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#1F2937]">Sisa Tagihan</span>
                  <span
                    className={`text-sm font-bold ${
                      sale.remainingAmount > 0 ? "text-[#9A6B38]" : "text-[#4C6E5B]"
                    }`}
                  >
                    {formatRupiah(sale.remainingAmount)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Riwayat Pembayaran */}
          {payments.length > 0 && (
            <section className={format === "a5" ? "mt-3" : "mt-5"}>
              <h2 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                Riwayat Pembayaran
              </h2>
              <table className="w-full border-collapse border border-[#E5E7EB] text-xs">
                <thead>
                  <tr className="bg-[#F9FAFB] text-[#374151]">
                    <th className="border border-[#E5E7EB] px-2.5 py-1.5 text-left font-semibold">
                      Tanggal
                    </th>
                    <th className="border border-[#E5E7EB] px-2.5 py-1.5 text-left font-semibold">
                      No. Pembayaran
                    </th>
                    <th className="border border-[#E5E7EB] px-2.5 py-1.5 text-left font-semibold">
                      Metode
                    </th>
                    <th className="border border-[#E5E7EB] px-2.5 py-1.5 text-left font-semibold">
                      Catatan
                    </th>
                    <th className="border border-[#E5E7EB] px-2.5 py-1.5 text-right font-semibold">
                      Nominal
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="border border-[#E5E7EB] px-2.5 py-1.5">
                        {formatTanggal(p.paymentDate)}
                      </td>
                      <td className="border border-[#E5E7EB] px-2.5 py-1.5 font-mono">
                        {p.paymentNumber}
                      </td>
                      <td className="border border-[#E5E7EB] px-2.5 py-1.5">
                        {formatLabel(p.method)}
                      </td>
                      <td className="border border-[#E5E7EB] px-2.5 py-1.5 text-[#4B5563]">
                        {p.notes || "-"}
                      </td>
                      <td className="border border-[#E5E7EB] px-2.5 py-1.5 text-right font-medium tabular-nums">
                        {formatRupiah(p.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* Tanda Tangan */}
          <section
            className={`grid grid-cols-2 gap-8 text-center ${
              format === "a5" ? "mt-6" : "mt-10"
            }`}
          >
            <div>
              <p className="text-xs text-[#4B5563]">Penerima / Pembeli,</p>
              <div className={format === "a5" ? "h-12" : "h-16"} />
              <p className="mx-auto inline-block min-w-[160px] border-t border-[#1F2937] pt-1 text-xs font-semibold text-[#1F2937]">
                {sale.customerName}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#4B5563]">Hormat Kami, {company.name}</p>
              <div className={format === "a5" ? "h-12" : "h-16"} />
              <p className="mx-auto inline-block min-w-[160px] border-t border-[#1F2937] pt-1 text-xs font-semibold text-[#1F2937]">
                {sale.createdByName}
              </p>
            </div>
          </section>

          {/* Footer */}
          <footer
            className={`flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] text-[11px] text-[#6B7280] ${
              format === "a5" ? "mt-5 pt-2" : "mt-8 pt-3"
            }`}
          >
            <p>{company.invoiceNote}</p>
            <p>Dicetak: {formatTanggalWaktu(printedAt)}</p>
          </footer>
        </article>
      )}
    </div>
  );
}