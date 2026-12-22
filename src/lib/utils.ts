import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, parseISO } from "date-fns";
import { id as localeId } from "date-fns/locale";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatTanggal(isoString: string, pattern = "dd MMM yyyy"): string {
  return format(parseISO(isoString), pattern, { locale: localeId });
}

export function formatTanggalWaktu(isoString: string): string {
  return format(parseISO(isoString), "dd MMM yyyy, HH:mm", { locale: localeId });
}

const LABEL_MAP: Record<string, string> = {
  BOSS: "Boss",
  ADMIN_GUDANG: "Admin Gudang",
  ADMIN_ONLINE_A: "Admin Online A",
  ADMIN_ONLINE_B: "Admin Online B",
  GUDANG_BAHAN_BAKU: "Gudang Bahan Baku",
  GUDANG_BAHAN_PELENGKAP: "Gudang Bahan Pelengkap",
  GUDANG_BARANG_JADI_OK: "Gudang Barang Jadi OK",
  GUDANG_BARANG_NG: "Gudang Barang NG",
  STOK_ONLINE_A: "Stok Online A",
  STOK_ONLINE_B: "Stok Online B",
  OFFLINE: "Offline",
  ONLINE_A: "Online A",
  ONLINE_B: "Online B",
  TUNAI: "Tunai",
  TRANSFER_BANK: "Transfer Bank",
  QRIS: "QRIS",
  MARKETPLACE_SETTLEMENT: "Settlement Marketplace",
  OPENING_BALANCE: "Saldo Awal",
  MATERIAL_RECEIPT: "Penerimaan Bahan",
  MATERIAL_ISSUE: "Pemakaian Bahan",
  STOCK_TRANSFER: "Transfer Stok",
  QC_APPROVAL: "Lolos QC",
  REVERSAL: "Reversal",
  DRAFT: "Draft",
  POSTED: "Posted",
  CANCELLED: "Dibatalkan",
  PENDING: "Menunggu",
  PACKED: "Dikemas",
  SHIPPED: "Dikirim",
  COMPLETED: "Selesai",
  PAID: "Lunas",
  PARTIAL: "Sebagian",
  UNPAID: "Belum Lunas",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
  DONE: "Selesai",
};

export function formatLabel(value?: string | null): string {
  if (!value) return "-";
  const trimmed = value.trim();
  if (!trimmed) return "-";
  const upper = trimmed.toUpperCase();
  if (LABEL_MAP[upper]) return LABEL_MAP[upper];
  return trimmed
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .replace(/\b(Ok|Ng|Qc|Qris|Id|Dp|Erp|Hp|Po)\b/g, (m) => m.toUpperCase());
}