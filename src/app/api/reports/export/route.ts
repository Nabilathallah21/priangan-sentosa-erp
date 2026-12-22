import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { requirePermission } from "@/lib/permissions";
import { getContainer } from "@/server/container";

const ALLOWED_PERIODS = ["DAILY", "WEEKLY", "MONTHLY"] as const;
type ReportPeriod = (typeof ALLOWED_PERIODS)[number];

const AMP = String.fromCharCode(38);

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, AMP + "amp;")
    .replace(/</g, AMP + "lt;")
    .replace(/>/g, AMP + "gt;")
    .replace(/"/g, AMP + "quot;")
    .replace(/'/g, AMP + "#39;");
}

function csvCell(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? "'" + raw : raw;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export async function GET(req: NextRequest) {
  let authorized = false;

  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { ok: false, message: "Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }

    const role = session.user.role;
    requirePermission(role, "reports", "export");
    authorized = true;

    const rawPeriod = (req.nextUrl.searchParams.get("period") ?? "MONTHLY").toUpperCase();
    if (!ALLOWED_PERIODS.includes(rawPeriod as ReportPeriod)) {
      return NextResponse.json(
        { ok: false, message: "Parameter period tidak valid." },
        { status: 400 }
      );
    }
    const period = rawPeriod as ReportPeriod;

    const rawFormat = (req.nextUrl.searchParams.get("format") ?? "csv").toLowerCase();
    if (rawFormat !== "csv" && rawFormat !== "pdf") {
      return NextResponse.json(
        { ok: false, message: "Parameter format tidak valid." },
        { status: 400 }
      );
    }

    const requestedScope = (req.nextUrl.searchParams.get("scope") ?? "").toLowerCase();
    const isOfflineWarehouseExport =
      role === "ADMIN_GUDANG" || (role === "BOSS" && requestedScope === "offline");
    const printedBy = escapeHtml(session.user.name ?? session.user.username ?? "-");

    if (isOfflineWarehouseExport) {
      const rows = await getContainer().erpService.getWarehouseOfflineReport(period);

      if (rawFormat === "pdf") {
        const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>Laporan Gudang & Penjualan Offline PT Priangan Sentosa</title>
<style>
  body { font-family: Arial, sans-serif; padding: 24px; color: #1F2937; }
  h1 { font-size: 18px; margin-bottom: 4px; }
  p { font-size: 12px; color: #6B7280; margin-top: 0; }
  .hint { margin-top: 12px; font-size: 11px; color: #526D9B; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
  th, td { border: 1px solid #E5E7EB; padding: 8px; text-align: right; }
  th:first-child, td:first-child { text-align: left; }
  th { background: #E8EEF8; color: #526D9B; }
  @media print { .hint { display: none; } }
</style>
</head>
<body>
  <h1>PT Priangan Sentosa \u2014 Laporan Gudang & Penjualan Offline (${escapeHtml(period)})</h1>
  <p>Dicetak oleh: ${printedBy} | Cakupan: Penjualan Offline & Pembayaran Bahan Mentah</p>
  <table>
    <thead><tr><th>Periode</th><th>Penjualan Offline (Rp)</th><th>Pembayaran Bahan Mentah (Rp)</th></tr></thead>
    <tbody>
      ${rows.map((r) => `<tr><td>${escapeHtml(r.periodLabel)}</td><td>${escapeHtml(r.offlineSales.toLocaleString("id-ID"))}</td><td>${escapeHtml(r.rawMaterialPayments.toLocaleString("id-ID"))}</td></tr>`).join("")}
    </tbody>
  </table>
  <p class="hint">Tekan Ctrl + P untuk mencetak atau menyimpan sebagai PDF.</p>
</body>
</html>`;

        return new NextResponse(html, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy":
              "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
            "Cache-Control": "no-store",
          },
        });
      }

      const csvLines = [
        "Periode,Penjualan Offline (Rp),Pembayaran Bahan Mentah (Rp)",
        ...rows.map((r) =>
          [
            csvCell(r.periodLabel),
            csvCell(r.offlineSales),
            csvCell(r.rawMaterialPayments),
          ].join(",")
        ),
      ];

      return new NextResponse(csvLines.join("\r\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "no-store",
          "Content-Disposition": `attachment; filename="laporan-gudang-offline-${period.toLowerCase()}.csv"`,
        },
      });
    }

    if (role !== "BOSS") {
      return NextResponse.json(
        { ok: false, message: "Akses export ditolak." },
        { status: 403 }
      );
    }

    const rows = await getContainer().erpService.getProfitReport(period);

    if (rawFormat === "pdf") {
      const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>Laporan Profit PT Priangan Sentosa</title>
<style>
  body { font-family: Arial, sans-serif; padding: 24px; color: #1F2937; }
  h1 { font-size: 18px; margin-bottom: 4px; }
  p { font-size: 12px; color: #6B7280; margin-top: 0; }
  .hint { margin-top: 12px; font-size: 11px; color: #526D9B; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
  th, td { border: 1px solid #E5E7EB; padding: 8px; text-align: right; }
  th:first-child, td:first-child { text-align: left; }
  th { background: #E8EEF8; color: #526D9B; }
  @media print { .hint { display: none; } }
</style>
</head>
<body>
  <h1>PT Priangan Sentosa \u2014 Laporan Profit (${escapeHtml(period)})</h1>
  <p>Dicetak oleh: ${printedBy} | Rumus: Penjualan - Pembayaran Bahan Mentah - Gaji Bulanan</p>
  <table>
    <thead><tr><th>Periode</th><th>Total Penjualan (Rp)</th><th>Pembayaran Bahan (Rp)</th><th>Gaji Bulanan (Rp)</th><th>Profit Bersih (Rp)</th></tr></thead>
    <tbody>
      ${rows.map((r) => `<tr><td>${escapeHtml(r.periodLabel)}</td><td>${escapeHtml(r.totalSales.toLocaleString("id-ID"))}</td><td>${escapeHtml(r.rawMaterialPayments.toLocaleString("id-ID"))}</td><td>${escapeHtml(r.salaryExpense.toLocaleString("id-ID"))}</td><td><strong>${escapeHtml(r.netProfit.toLocaleString("id-ID"))}</strong></td></tr>`).join("")}
    </tbody>
  </table>
  <p class="hint">Tekan Ctrl + P untuk mencetak atau menyimpan sebagai PDF.</p>
</body>
</html>`;

      return new NextResponse(html, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy":
            "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
          "Cache-Control": "no-store",
        },
      });
    }

    const csvLines = [
      "Periode,Total Penjualan (Rp),Pembayaran Bahan Mentah (Rp),Gaji Karyawan (Rp),Profit Bersih (Rp)",
      ...rows.map((r) =>
        [
          csvCell(r.periodLabel),
          csvCell(r.totalSales),
          csvCell(r.rawMaterialPayments),
          csvCell(r.salaryExpense),
          csvCell(r.netProfit),
        ].join(",")
      ),
    ];

    return new NextResponse(csvLines.join("\r\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename="laporan-profit-${period.toLowerCase()}.csv"`,
      },
    });
  } catch (err) {
    if (!authorized) {
      return NextResponse.json(
        { ok: false, message: "Akses export ditolak." },
        { status: 403 }
      );
    }
    console.error("[reports/export]", err);
    return NextResponse.json(
      { ok: false, message: "Gagal membuat laporan." },
      { status: 500 }
    );
  }
}