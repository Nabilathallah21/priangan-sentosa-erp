"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ColumnDef } from "@tanstack/react-table";
import {
  Plus,
  Trash2,
  CheckCircle2,
  FileSpreadsheet,
  Printer,
  Ban,
  Send,
  XCircle,
} from "lucide-react";
import { DataTable } from "@/components/tables/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ReasonActionDialog } from "@/components/shared/ReasonActionDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ProductMasterDTO, MaterialMasterDTO, SupplierDTO, CustomerDTO,
  QcDefectCategoryDTO, MarketplaceCategoryDTO, StockBalanceDTO, InventoryMovementDTO,
  MaterialReceiptDTO, ProductionOrderDTO, QcInspectionDTO,
  StockTransferDTO, SaleDTO, PaymentDTO, MonthlySalaryDTO,
  AuditLogDTO, ProfitReportRowDTO, WarehouseOfflineReportRowDTO, UserDTO, SalesChannel,
  CancellationRequestDTO, StockRequestDTO
} from "@/types/dto";
import {
  createProductAction, toggleProductAction, createMaterialAction,
  createSupplierAction, createCustomerAction, createQcDefectAction, createMarketplaceCategoryAction, toggleMarketplaceCategoryAction, deleteMarketplaceCategoryAction,
  postOpeningBalanceAction, postMaterialReceiptAction, postProductionAction,
  approveQcAction, postStockTransferAction, postSaleAction,
  recordPaymentAction, updateOnlineOrderStatusAction, saveMonthlySalaryAction,
  createUserAction, toggleUserStatusAction,
  deleteUserAction, deleteProductAction, deleteMaterialAction,
  deleteSupplierAction, deleteCustomerAction, deleteQcDefectAction,
  cancelOpeningBalanceAction, cancelMaterialReceiptAction, cancelProductionAction,
  cancelQcInspectionAction, cancelStockTransferAction, cancelSaleAction,
  requestOnlineCancellationAction, resolveCancellationRequestAction,
  deletePaymentAction, deleteMonthlySalaryAction,
  requestStockRestockAction, resolveStockRequestAction
} from "@/server/actions/erp.actions";
import { formatRupiah, formatTanggal, formatTanggalWaktu, formatLabel } from "@/lib/utils";
import { CurrencyInput } from "@/components/ui/currency-input";

function getJakartaToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// --- 0. PANEL PENGAJUAN PEMBATALAN ONLINE (BEBAS NOMINAL UNTUK AMAN GUDANG) ---
export function CancellationRequestsPanel({
  requests,
  canApprove = false,
  title = "Pengajuan Pembatalan Transaksi Online",
}: {
  requests: CancellationRequestDTO[];
  canApprove?: boolean;
  title?: string;
}) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "APPROVED" | "REJECTED">("PENDING");
  const [decisionTarget, setDecisionTarget] = useState<{
    req: CancellationRequestDTO;
    decision: "APPROVED" | "REJECTED";
  } | null>(null);

  const pendingCount = requests.filter((r) => r.status === "PENDING").length;
  const filtered = requests.filter((r) =>
    statusFilter === "ALL" ? true : r.status === statusFilter
  );

  const statusBadge = (status: CancellationRequestDTO["status"]) => {
    switch (status) {
      case "APPROVED":
        return <Badge className="bg-[#DDEBE3] dark:bg-[#1E3A2F] text-[#638773] dark:text-[#86C7A3] border-none">Disetujui</Badge>;
      case "REJECTED":
        return <Badge className="bg-[#F4DFDF] dark:bg-[#3F2326] text-[#BB6D70] dark:text-[#EA9B9E] border-none">Ditolak</Badge>;
      default:
        return <Badge className="bg-[#F5E7D4] dark:bg-[#3B2F1D] text-[#C28B50] dark:text-[#E5B87B] border-none">Menunggu ACC</Badge>;
    }
  };

  const cols: ColumnDef<CancellationRequestDTO>[] = [
    {
      accessorKey: "requestedAt",
      header: "Waktu Pengajuan",
      cell: ({ row }) => formatTanggalWaktu(row.original.requestedAt),
    },
    {
      accessorKey: "channel",
      header: "Gudang",
      cell: ({ row }) => (
        <Badge variant="outline" className="bg-[#E8EEF8] dark:bg-[#243248] text-[#526D9B] dark:text-[#93B4E6] border-none">
          {formatLabel(row.original.channel)}
        </Badge>
      ),
    },
    { accessorKey: "invoiceNumber", header: "No. Faktur" },
    {
      accessorKey: "marketplaceOrderRef",
      header: "No. Pesanan",
      cell: ({ row }) => row.original.marketplaceOrderRef || "-",
    },
    { accessorKey: "itemsSummary", header: "Produk" },
    {
      accessorKey: "totalQty",
      header: "Qty",
      cell: ({ row }) => <span className="font-semibold">{row.original.totalQty}</span>,
    },
    {
      accessorKey: "reason",
      header: "Alasan Pengaju",
      cell: ({ row }) => (
        <div className="max-w-[220px] text-xs">
          <p className="text-[#1F2937] dark:text-[#F1F5F9]">{row.original.reason}</p>
          <p className="text-[#6B7280] dark:text-[#94A3B8]">Oleh: {row.original.requestedByName}</p>
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => statusBadge(row.original.status),
    },
    {
      id: "resolution",
      header: "Keputusan",
      cell: ({ row }) =>
        row.original.resolvedByName ? (
          <div className="max-w-[200px] text-xs">
            <p className="font-medium text-[#1F2937] dark:text-[#F1F5F9]">{row.original.resolvedByName}</p>
            {row.original.resolutionNotes && (
              <p className="text-[#6B7280] dark:text-[#94A3B8]">{row.original.resolutionNotes}</p>
            )}
          </div>
        ) : (
          <span className="text-xs text-[#9CA3AF] dark:text-[#64748B]">-</span>
        ),
    },
    ...(canApprove
      ? [{
          id: "actions",
          header: "Aksi",
          cell: ({ row }: { row: { original: CancellationRequestDTO } }) =>
            row.original.status === "PENDING" ? (
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  className="bg-[#638773] hover:bg-[#527361] text-white h-8 px-2.5"
                  onClick={() => setDecisionTarget({ req: row.original, decision: "APPROVED" })}
                >
                  <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Setujui
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326] h-8 px-2.5"
                  onClick={() => setDecisionTarget({ req: row.original, decision: "REJECTED" })}
                >
                  <XCircle className="mr-1 h-3.5 w-3.5" /> Tolak
                </Button>
              </div>
            ) : (
              <span className="text-xs text-[#9CA3AF] dark:text-[#64748B]">Selesai</span>
            ),
        }]
      : []),
  ];

  return (
    <Card className="border-[#E5E7EB] dark:border-[#334155] shadow-none">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base">{title}</CardTitle>
            {pendingCount > 0 && (
              <Badge className="bg-[#F5E7D4] dark:bg-[#3B2F1D] text-[#C28B50] dark:text-[#E5B87B] border-none">
                {pendingCount} Menunggu
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["PENDING", "APPROVED", "REJECTED", "ALL"] as const).map((st) => (
              <Button
                key={st}
                type="button"
                size="sm"
                variant={statusFilter === st ? "default" : "outline"}
                onClick={() => setStatusFilter(st)}
                className="h-8 text-xs"
              >
                {st === "PENDING"
                  ? "Menunggu"
                  : st === "APPROVED"
                  ? "Disetujui"
                  : st === "REJECTED"
                  ? "Ditolak"
                  : "Semua"}
              </Button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <p className="text-sm text-[#6B7280] dark:text-[#94A3B8]">
            Tidak ada data pengajuan pembatalan pada filter ini.
          </p>
        ) : (
          <DataTable columns={cols} data={filtered} total={filtered.length} page={1} pageSize={20} />
        )}
      </CardContent>

      <ReasonActionDialog
        open={Boolean(decisionTarget)}
        title={
          decisionTarget?.decision === "APPROVED"
            ? `Setujui Pembatalan ${decisionTarget.req.invoiceNumber}?`
            : `Tolak Pembatalan ${decisionTarget?.req.invoiceNumber ?? ""}?`
        }
        description={
          decisionTarget
            ? `${decisionTarget.req.channel} - ${decisionTarget.req.itemsSummary} (Qty: ${decisionTarget.req.totalQty}). Alasan pengaju: "${decisionTarget.req.reason}"`
            : ""
        }
        noteHint={
          decisionTarget?.decision === "APPROVED"
            ? "Jika disetujui, status faktur menjadi Dibatalkan dan stok barang otomatis kembali ke gudang asal melalui mutasi Reversal."
            : "Faktur tetap aktif dan stok tidak berubah."
        }
        confirmLabel={decisionTarget?.decision === "APPROVED" ? "Setujui & Kembalikan Stok" : "Tolak Pengajuan"}
        confirmVariant={decisionTarget?.decision === "APPROVED" ? "success" : "danger"}
        requireReason={false}
        reasonLabel="Catatan Keputusan"
        reasonPlaceholder="Catatan tambahan untuk Admin Online (opsional)..."
        onClose={() => setDecisionTarget(null)}
        onConfirm={async (notes) => {
          if (!decisionTarget) return false;
          const res = await resolveCancellationRequestAction({
            requestId: decisionTarget.req.id,
            decision: decisionTarget.decision,
            resolutionNotes: notes || undefined,
          });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          const payload = res.data as { hasPayments?: boolean } | undefined;
          if (decisionTarget.decision === "APPROVED") {
            toast.success("Pengajuan pembatalan disetujui & stok berhasil dikembalikan.");
            if (payload?.hasPayments) {
              toast.warning(
                "Faktur ini sudah memiliki catatan pembayaran masuk. Periksa menu Piutang / Pembayaran bila dana perlu direfund dan dihapus."
              );
            }
          } else {
            toast.success("Pengajuan pembatalan ditolak.");
          }
          router.refresh();
          return true;
        }}
      />
    </Card>
  );
}

// --- 1. DATA PRODUK ---
export function ProductMasterView({
  initialItems,
  total,
  canEdit,
  canDelete = false,
}: {
  initialItems: ProductMasterDTO[];
  total: number;
  canEdit: boolean;
  canDelete?: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Makanan Ringan");
  const [unit, setUnit] = useState("Pcs");
  const [defaultPrice, setDefaultPrice] = useState("20000");
  const [minStock, setMinStock] = useState("100");
  const [onlineChannel, setOnlineChannel] = useState<"ONLINE_A" | "ONLINE_B" | "NONE">("ONLINE_A");
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProductMasterDTO | null>(null);

  const filtered = initialItems.filter((p) =>
    p.code.toLowerCase().includes(search.toLowerCase()) || p.name.toLowerCase().includes(search.toLowerCase())
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const res = await createProductAction({
      code, name, category, unit,
      defaultPrice: Number(defaultPrice),
      minStock: Number(minStock),
      onlineChannel,
    });
    setSubmitting(false);
    if (!res.ok) return toast.error(res.error.message);
    toast.success("Produk master berhasil ditambahkan.");
    setCode(""); setName("");
    router.refresh();
  }

  const columns: ColumnDef<ProductMasterDTO>[] = [
    { accessorKey: "code", header: "Kode" },
    { accessorKey: "name", header: "Nama Produk" },
    { accessorKey: "category", header: "Kategori" },
    { accessorKey: "unit", header: "Satuan" },
    {
      accessorKey: "defaultPrice",
      header: "Harga Default",
      cell: ({ row }) => formatRupiah(row.original.defaultPrice),
    },
    {
      accessorKey: "onlineChannel",
      header: "Gudang Online",
      cell: ({ row }) => <Badge variant="outline" className="bg-[#E8EEF8] dark:bg-[#243248] text-[#526D9B] dark:text-[#93B4E6] border-none">{formatLabel(row.original.onlineChannel)}</Badge>,
    },
    {
      accessorKey: "isActive",
      header: "Status",
      cell: ({ row }) => (
        <Badge className={row.original.isActive ? "bg-[#DDEBE3] dark:bg-[#1E3A2F] text-[#638773] dark:text-[#86C7A3] border-none" : "bg-[#F4DFDF] dark:bg-[#3F2326] text-[#BB6D70] dark:text-[#EA9B9E] border-none"}>
          {row.original.isActive ? "Aktif" : "Nonaktif"}
        </Badge>
      ),
    },
    ...(canEdit || canDelete
      ? [{
          id: "actions",
          header: "Aksi",
          cell: ({ row }: { row: { original: ProductMasterDTO } }) => (
            <div className="flex items-center gap-1.5">
              {canEdit && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    const res = await toggleProductAction(row.original.id, !row.original.isActive);
                    if (!res.ok) toast.error(res.error.message);
                    else {
                      toast.success("Status produk diperbarui.");
                      router.refresh();
                    }
                  }}
                >
                  {row.original.isActive ? "Nonaktifkan" : "Aktifkan"}
                </Button>
              )}
              {canDelete && (
                <Button
                  size="sm"
                  variant="outline"
                  className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326]"
                  onClick={() => setDeleteTarget(row.original)}
                  title="Hapus permanen (hanya jika belum pernah dipakai)"
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" /> Hapus
                </Button>
              )}
            </div>
          ),
        }]
      : []),
  ];

  return (
    <div className="space-y-6">
      {canEdit && (
        <Card className="border-[#E5E7EB] dark:border-[#334155] shadow-none">
          <CardHeader><CardTitle className="text-base">Tambah Produk Jadi Baru</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div><Label>Kode Produk</Label><Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="PRD-005" required /></div>
              <div className="md:col-span-2"><Label>Nama Produk</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama lengkap produk" required /></div>
              <div><Label>Kategori</Label><Input value={category} onChange={(e) => setCategory(e.target.value)} required /></div>
              <div>
                <Label>Satuan</Label>
                <select value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm">
                  <option value="Pcs">Pcs</option><option value="Box">Box</option><option value="Bal">Bal</option>
                </select>
              </div>
              <div><Label>Harga Default (Rp)</Label><CurrencyInput value={defaultPrice} onValueChange={(v) => setDefaultPrice(String(v))} required /></div>
              <div><Label>Stok Minimum</Label><Input type="number" value={minStock} onChange={(e) => setMinStock(e.target.value)} required /></div>
              <div>
                <Label>Gudang Online</Label>
                <select value={onlineChannel} onChange={(e) => setOnlineChannel(e.target.value as "ONLINE_A" | "ONLINE_B" | "NONE")} className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm">
                  <option value="ONLINE_A">ONLINE_A (Admin Online A)</option>
                  <option value="ONLINE_B">ONLINE_B (Admin Online B)</option>
                  <option value="NONE">Offline Saja</option>
                </select>
              </div>
              <div className="md:col-span-4 flex justify-end">
                <Button type="submit" disabled={submitting} className="bg-[#526D9B] hover:bg-[#435b84] dark:hover:bg-[#6482B5]">
                  <Plus className="mr-2 h-4 w-4" /> Simpan Produk
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
      <DataTable columns={columns} data={filtered} total={total} page={1} pageSize={20} searchValue={search} onSearchChange={setSearch} searchPlaceholder="Cari kode atau nama produk..." />
      <ReasonActionDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Produk ${deleteTarget?.code ?? ""}?`}
        description={`Produk "${deleteTarget?.name ?? ""}" akan dihapus permanen dari master data.`}
        noteHint="Sistem otomatis menolak penghapusan jika produk sudah memiliki riwayat stok, produksi, QC, transfer, atau penjualan. Nonaktifkan produk saja jika sudah pernah dipakai."
        confirmLabel="Hapus Permanen"
        requireReason={false}
        reasonLabel="Alasan Penghapusan"
        reasonPlaceholder="Contoh: Salah input kode produk..."
        onClose={() => setDeleteTarget(null)}
        onConfirm={async (reason) => {
          if (!deleteTarget) return false;
          const res = await deleteProductAction({ id: deleteTarget.id, reason: reason || undefined });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Produk berhasil dihapus.");
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}

// --- 2. DATA BAHAN ---
export function MaterialMasterView({
  initialItems,
  total,
  canEdit,
  canDelete = false,
}: {
  initialItems: MaterialMasterDTO[];
  total: number;
  canEdit: boolean;
  canDelete?: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [materialType, setMaterialType] = useState<"BAHAN_BAKU" | "BAHAN_PELENGKAP">("BAHAN_BAKU");
  const [category, setCategory] = useState("Bahan Utama");
  const [unit, setUnit] = useState("Kg");
  const [minStock, setMinStock] = useState("100");
  const [deleteTarget, setDeleteTarget] = useState<MaterialMasterDTO | null>(null);

  const filtered = initialItems.filter((m) =>
    m.code.toLowerCase().includes(search.toLowerCase()) || m.name.toLowerCase().includes(search.toLowerCase())
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await createMaterialAction({ code, name, materialType, category, unit, minStock: Number(minStock) });
    if (!res.ok) return toast.error(res.error.message);
    toast.success("Data bahan berhasil disimpan.");
    setCode(""); setName("");
    router.refresh();
  }

  const columns: ColumnDef<MaterialMasterDTO>[] = [
    { accessorKey: "code", header: "Kode" },
    { accessorKey: "name", header: "Nama Bahan" },
    {
      accessorKey: "materialType",
      header: "Jenis",
      cell: ({ row }) => (
        <Badge variant="outline" className="bg-[#E8EEF8] dark:bg-[#243248] text-[#526D9B] dark:text-[#93B4E6] border-none">
          {row.original.materialType === "BAHAN_BAKU" ? "Bahan Baku" : "Bahan Pelengkap"}
        </Badge>
      ),
    },
    { accessorKey: "unit", header: "Satuan" },
    { accessorKey: "minStock", header: "Stok Min" },
    ...(canDelete
      ? [{
          id: "actions",
          header: "Aksi",
          cell: ({ row }: { row: { original: MaterialMasterDTO } }) => (
            <Button
              size="sm"
              variant="outline"
              className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326]"
              onClick={() => setDeleteTarget(row.original)}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Hapus
            </Button>
          ),
        }]
      : []),
  ];

  return (
    <div className="space-y-6">
      {canEdit && (
        <Card className="border-[#E5E7EB] dark:border-[#334155] shadow-none">
          <CardHeader><CardTitle className="text-base">Tambah Master Bahan Baku / Pelengkap</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div><Label>Kode Bahan</Label><Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="BHN-004" required /></div>
              <div><Label>Nama Bahan</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama bahan" required /></div>
              <div>
                <Label>Jenis Bahan</Label>
                <select value={materialType} onChange={(e) => setMaterialType(e.target.value as "BAHAN_BAKU" | "BAHAN_PELENGKAP")} className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm">
                  <option value="BAHAN_BAKU">Bahan Baku</option>
                  <option value="BAHAN_PELENGKAP">Bahan Pelengkap</option>
                </select>
              </div>
              <div><Label>Kategori</Label><Input value={category} onChange={(e) => setCategory(e.target.value)} required /></div>
              <div>
                <Label>Satuan</Label>
                <select value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm">
                  <option value="Kg">Kg</option><option value="Liter">Liter</option><option value="Pcs">Pcs</option><option value="Roll">Roll</option>
                </select>
              </div>
              <div><Label>Stok Minimum</Label><Input type="number" value={minStock} onChange={(e) => setMinStock(e.target.value)} required /></div>
              <div className="md:col-span-3 flex justify-end">
                <Button type="submit" className="bg-[#526D9B] hover:bg-[#435b84] dark:hover:bg-[#6482B5]"><Plus className="mr-2 h-4 w-4" /> Simpan Bahan</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
      <DataTable columns={columns} data={filtered} total={total} page={1} pageSize={50} searchValue={search} onSearchChange={setSearch} />
      <ReasonActionDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Bahan ${deleteTarget?.code ?? ""}?`}
        description={`Bahan "${deleteTarget?.name ?? ""}" akan dihapus permanen dari master data.`}
        noteHint="Sistem otomatis menolak jika bahan sudah memiliki riwayat stok, penerimaan, atau pemakaian produksi."
        confirmLabel="Hapus Permanen"
        requireReason={false}
        reasonLabel="Alasan Penghapusan"
        onClose={() => setDeleteTarget(null)}
        onConfirm={async (reason) => {
          if (!deleteTarget) return false;
          const res = await deleteMaterialAction({ id: deleteTarget.id, reason: reason || undefined });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Data bahan berhasil dihapus.");
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}

// --- 3. SUPPLIER & PELANGGAN & KATEGORI QC ---
export function SupplierView({
  initialItems,
  total,
  canDelete = false,
}: {
  initialItems: SupplierDTO[];
  total: number;
  canDelete?: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [address, setAddress] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<SupplierDTO | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await createSupplierAction({ name, contact, address });
    if (!res.ok) return toast.error(res.error.message);
    toast.success("Supplier ditambahkan."); setName(""); setContact(""); setAddress("");
    router.refresh();
  }

  const cols: ColumnDef<SupplierDTO>[] = [
    { accessorKey: "name", header: "Nama Supplier" },
    { accessorKey: "contact", header: "Kontak" },
    { accessorKey: "address", header: "Alamat" },
    ...(canDelete
      ? [{
          id: "actions",
          header: "Aksi",
          cell: ({ row }: { row: { original: SupplierDTO } }) => (
            <Button
              size="sm"
              variant="outline"
              className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326]"
              onClick={() => setDeleteTarget(row.original)}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Hapus
            </Button>
          ),
        }]
      : []),
  ];

  return (
    <div className="space-y-6">
      <Card className="border-[#E5E7EB] dark:border-[#334155] shadow-none">
        <CardHeader><CardTitle className="text-base">Tambah Data Supplier</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><Label>Nama Supplier</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
            <div><Label>Kontak / Telepon</Label><Input value={contact} onChange={(e) => setContact(e.target.value)} required /></div>
            <div><Label>Alamat</Label><Input value={address} onChange={(e) => setAddress(e.target.value)} required /></div>
            <div className="md:col-span-3 flex justify-end"><Button type="submit" className="bg-[#526D9B]">Simpan Supplier</Button></div>
          </form>
        </CardContent>
      </Card>
      <DataTable columns={cols} data={initialItems} total={total} page={1} pageSize={50} />
      <ReasonActionDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Supplier ${deleteTarget?.name ?? ""}?`}
        description="Data supplier ini akan dihapus permanen jika belum pernah digunakan pada dokumen penerimaan bahan."
        confirmLabel="Hapus Permanen"
        requireReason={false}
        reasonLabel="Alasan Penghapusan"
        onClose={() => setDeleteTarget(null)}
        onConfirm={async (reason) => {
          if (!deleteTarget) return false;
          const res = await deleteSupplierAction({ id: deleteTarget.id, reason: reason || undefined });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Supplier berhasil dihapus.");
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}

export function CustomerView({
  initialItems,
  total,
  canDelete = false,
}: {
  initialItems: CustomerDTO[];
  total: number;
  canDelete?: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [address, setAddress] = useState("");
  const [creditLimit, setCreditLimit] = useState("10000000");
  const [deleteTarget, setDeleteTarget] = useState<CustomerDTO | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await createCustomerAction({ name, contact, address, creditLimit: Number(creditLimit) });
    if (!res.ok) return toast.error(res.error.message);
    toast.success("Pelanggan ditambahkan."); setName(""); setContact(""); setAddress("");
    router.refresh();
  }

  const cols: ColumnDef<CustomerDTO>[] = [
    { accessorKey: "name", header: "Nama Pelanggan" },
    { accessorKey: "contact", header: "Kontak" },
    { accessorKey: "address", header: "Alamat" },
    { accessorKey: "creditLimit", header: "Batas Piutang", cell: ({ row }) => formatRupiah(row.original.creditLimit ?? 0) },
    ...(canDelete
      ? [{
          id: "actions",
          header: "Aksi",
          cell: ({ row }: { row: { original: CustomerDTO } }) => (
            <Button
              size="sm"
              variant="outline"
              className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326]"
              onClick={() => setDeleteTarget(row.original)}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Hapus
            </Button>
          ),
        }]
      : []),
  ];

  return (
    <div className="space-y-6">
      <Card className="border-[#E5E7EB] dark:border-[#334155] shadow-none">
        <CardHeader><CardTitle className="text-base">Tambah Data Pelanggan</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div><Label>Nama Pelanggan</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
            <div><Label>Kontak</Label><Input value={contact} onChange={(e) => setContact(e.target.value)} required /></div>
            <div><Label>Alamat</Label><Input value={address} onChange={(e) => setAddress(e.target.value)} required /></div>
            <div><Label>Batas Piutang (Rp)</Label><CurrencyInput value={creditLimit} onValueChange={(v) => setCreditLimit(String(v))} /></div>
            <div className="md:col-span-4 flex justify-end"><Button type="submit" className="bg-[#526D9B]">Simpan Pelanggan</Button></div>
          </form>
        </CardContent>
      </Card>
      <DataTable columns={cols} data={initialItems} total={total} page={1} pageSize={50} />
      <ReasonActionDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Pelanggan ${deleteTarget?.name ?? ""}?`}
        description="Data pelanggan akan dihapus permanen jika belum tercatat pada faktur penjualan."
        confirmLabel="Hapus Permanen"
        requireReason={false}
        reasonLabel="Alasan Penghapusan"
        onClose={() => setDeleteTarget(null)}
        onConfirm={async (reason) => {
          if (!deleteTarget) return false;
          const res = await deleteCustomerAction({ id: deleteTarget.id, reason: reason || undefined });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Pelanggan berhasil dihapus.");
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}

export function QcDefectView({
  items,
  canDelete = false,
}: {
  items: QcDefectCategoryDTO[];
  canDelete?: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<QcDefectCategoryDTO | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const res = await createQcDefectAction(name);
    if (!res.ok) return toast.error(res.error.message);
    toast.success("Kategori cacat QC ditambahkan."); setName("");
    router.refresh();
  }

  const cols: ColumnDef<QcDefectCategoryDTO>[] = [
    { accessorKey: "name", header: "Nama Kategori Cacat QC" },
    { accessorKey: "isActive", header: "Status", cell: ({ row }) => row.original.isActive ? "Aktif" : "Nonaktif" },
    ...(canDelete
      ? [{
          id: "actions",
          header: "Aksi",
          cell: ({ row }: { row: { original: QcDefectCategoryDTO } }) => (
            <Button
              size="sm"
              variant="outline"
              className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326]"
              onClick={() => setDeleteTarget(row.original)}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Hapus
            </Button>
          ),
        }]
      : []),
  ];

  return (
    <div className="space-y-6">
      <Card className="border-[#E5E7EB] dark:border-[#334155] shadow-none">
        <CardHeader><CardTitle className="text-base">Tambah Kategori Cacat QC</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="flex gap-3">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Kemasan Penyok" className="max-w-md" required />
            <Button type="submit" className="bg-[#526D9B]">Tambah</Button>
          </form>
        </CardContent>
      </Card>
      <DataTable columns={cols} data={items} total={items.length} page={1} pageSize={50} />
      <ReasonActionDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Kategori "${deleteTarget?.name ?? ""}"?`}
        description="Kategori cacat QC akan dihapus permanen jika belum pernah digunakan pada dokumen QC."
        confirmLabel="Hapus Permanen"
        requireReason={false}
        reasonLabel="Alasan Penghapusan"
        onClose={() => setDeleteTarget(null)}
        onConfirm={async (reason) => {
          if (!deleteTarget) return false;
          const res = await deleteQcDefectAction({ id: deleteTarget.id, reason: reason || undefined });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Kategori cacat QC berhasil dihapus.");
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}

// --- 4. SALDO AWAL STOK ---
export function OpeningBalanceView({
  products,
  materials,
  balances,
  movements,
  materialsOnly = false,
  canCancel = false,
}: {
  products: ProductMasterDTO[];
  materials: MaterialMasterDTO[];
  balances: StockBalanceDTO[];
  movements?: InventoryMovementDTO[];
  materialsOnly?: boolean;
  canCancel?: boolean;
}) {
  const router = useRouter();
  const getMaterialLocation = (mat?: MaterialMasterDTO) =>
    mat?.materialType === "BAHAN_PELENGKAP"
      ? "GUDANG_BAHAN_PELENGKAP"
      : "GUDANG_BAHAN_BAKU";

  const [itemType, setItemType] = useState<"MATERIAL" | "PRODUCT">("MATERIAL");
  const [itemId, setItemId] = useState(materials[0]?.id ?? "");
  const [locationCode, setLocationCode] = useState(
    materialsOnly ? getMaterialLocation(materials[0]) : "GUDANG_BAHAN_BAKU"
  );
  const [qty, setQty] = useState("100");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<InventoryMovementDTO | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!itemId) return toast.error("Pilih item master terlebih dahulu.");
    setSubmitting(true);
    const res = await postOpeningBalanceAction({
      itemType: materialsOnly ? "MATERIAL" : itemType,
      itemId,
      locationCode,
      qty: Number(qty),
      notes: notes.trim() || undefined,
    });
    setSubmitting(false);
    if (!res.ok) return toast.error(res.error.message);
    toast.success(
      materialsOnly
        ? "Stok bahan berhasil ditambahkan dan mutasi tercatat."
        : "Dokumen Saldo Awal berstatus Posted dan Inventory Movement tercatat."
    );
    setNotes("");
    router.refresh();
  }

  const cols: ColumnDef<StockBalanceDTO>[] = [
    { accessorKey: "itemCode", header: "Kode" },
    { accessorKey: "itemName", header: "Item" },
    { accessorKey: "locationCode", header: "Lokasi Gudang", cell: ({ row }) => formatLabel(row.original.locationCode) },
    { accessorKey: "physicalQty", header: "Stok Fisik" },
    { accessorKey: "availableQty", header: "Stok Tersedia" },
    { accessorKey: "unit", header: "Satuan" },
  ];

  const allMovements = movements ?? [];
  const reversedKeys = new Set(
    allMovements
      .filter((m) => m.refType === "REVERSAL")
      .map((m) => `${m.refNumber}|${m.itemId}|${m.locationCode}`)
  );
  const openingRows = allMovements.filter(
    (m) =>
      m.refType === "OPENING_BALANCE" &&
      (!materialsOnly ||
        (m.itemType === "MATERIAL" &&
          (m.locationCode === "GUDANG_BAHAN_BAKU" ||
            m.locationCode === "GUDANG_BAHAN_PELENGKAP")))
  );

  const histCols: ColumnDef<InventoryMovementDTO>[] = [
    { accessorKey: "movementDate", header: "Waktu", cell: ({ row }) => formatTanggalWaktu(row.original.movementDate) },
    { accessorKey: "refNumber", header: "No. Referensi" },
    { accessorKey: "itemCode", header: "Kode" },
    { accessorKey: "itemName", header: "Item" },
    { accessorKey: "locationCode", header: "Lokasi", cell: ({ row }) => formatLabel(row.original.locationCode) },
    {
      accessorKey: "qty",
      header: "Qty",
      cell: ({ row }) => (
        <span className="font-semibold">
          {row.original.direction === "IN" ? `+${row.original.qty}` : `-${row.original.qty}`}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => {
        const key = `${row.original.refNumber}|${row.original.itemId}|${row.original.locationCode}`;
        const reversed = reversedKeys.has(key);
        return (
          <Badge className={reversed ? "bg-[#F4DFDF] dark:bg-[#3F2326] text-[#BB6D70] dark:text-[#EA9B9E] border-none" : "bg-[#DDEBE3] dark:bg-[#1E3A2F] text-[#638773] dark:text-[#86C7A3] border-none"}>
            {reversed ? "Dibatalkan" : "Posted"}
          </Badge>
        );
      },
    },
    ...(canCancel
      ? [{
          id: "actions",
          header: "Aksi",
          cell: ({ row }: { row: { original: InventoryMovementDTO } }) => {
            const key = `${row.original.refNumber}|${row.original.itemId}|${row.original.locationCode}`;
            if (reversedKeys.has(key)) {
              return <span className="text-xs text-[#9CA3AF] dark:text-[#64748B]">Sudah Dibatalkan</span>;
            }
            return (
              <Button
                size="sm"
                variant="outline"
                className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326]"
                onClick={() => setCancelTarget(row.original)}
              >
                <Ban className="mr-1 h-3.5 w-3.5" /> Batalkan
              </Button>
            );
          },
        }]
      : []),
  ];

  return (
    <div className="space-y-6">
      <Card className="border-[#E5E7EB] dark:border-[#334155] shadow-none">
        <CardHeader>
          <CardTitle className="text-base">
            {materialsOnly ? "Input Tambah Stok Bahan Mentah" : "Posting Dokumen Saldo Awal Stok"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {!materialsOnly && (
              <div>
                <Label>Jenis Item</Label>
                <select
                  value={itemType}
                  onChange={(e) => {
                    const t = e.target.value as "MATERIAL" | "PRODUCT";
                    setItemType(t);
                    setItemId(t === "MATERIAL" ? (materials[0]?.id ?? "") : (products[0]?.id ?? ""));
                  }}
                  className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm"
                >
                  <option value="MATERIAL">Bahan Baku / Pelengkap</option>
                  <option value="PRODUCT">Produk Jadi</option>
                </select>
              </div>
            )}
            <div className={materialsOnly ? "md:col-span-2" : ""}>
              <Label>{materialsOnly ? "Pilih Bahan (Master)" : "Pilih Item Master"}</Label>
              <select
                value={itemId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setItemId(nextId);
                  if (materialsOnly) {
                    const mat = materials.find((m) => m.id === nextId);
                    setLocationCode(getMaterialLocation(mat));
                  }
                }}
                className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm"
              >
                {(materialsOnly || itemType === "MATERIAL" ? materials : products).map((i) => (
                  <option key={i.id} value={i.id}>{i.code} {"\u2014"} {i.name}</option>
                ))}
              </select>
            </div>
            <div>
              <Label>Lokasi Penyimpanan</Label>
              <select
                value={locationCode}
                onChange={(e) => setLocationCode(e.target.value)}
                disabled={materialsOnly}
                className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm disabled:opacity-70"
              >
                <option value="GUDANG_BAHAN_BAKU">Gudang Bahan Baku</option>
                <option value="GUDANG_BAHAN_PELENGKAP">Gudang Bahan Pelengkap</option>
                {!materialsOnly && (
                  <>
                    <option value="GUDANG_BARANG_JADI_OK">Gudang Barang Jadi OK</option>
                    <option value="STOK_ONLINE_A">Stok Online A</option>
                    <option value="STOK_ONLINE_B">Stok Online B</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <Label>{materialsOnly ? "Kuantitas Masuk" : "Kuantitas Awal"}</Label>
              <Input type="number" value={qty} onChange={(e) => setQty(e.target.value)} min={1} required />
            </div>
            <div className="md:col-span-3">
              <Label>Catatan (Opsional)</Label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={materialsOnly ? "Contoh: Stok awal / penyesuaian stok fisik bahan" : "Catatan saldo awal"}
              />
            </div>
            <div className="flex items-end justify-end">
              <Button type="submit" disabled={submitting} className="bg-[#638773] hover:bg-[#527361]">
                {submitting ? "Memproses..." : materialsOnly ? "Posting Stok Bahan" : "Posting Saldo Awal"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-[#1F2937] dark:text-[#F1F5F9]">Saldo Stok Saat Ini</h2>
        <DataTable columns={cols} data={balances} total={balances.length} page={1} pageSize={50} />
      </div>

      {movements && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-[#1F2937] dark:text-[#F1F5F9]">
            {materialsOnly ? "Riwayat Input Stok Bahan" : "Riwayat Dokumen Saldo Awal"}
          </h2>
          <DataTable columns={histCols} data={openingRows} total={openingRows.length} page={1} pageSize={30} />
        </div>
      )}

      <ReasonActionDialog
        open={Boolean(cancelTarget)}
        title={`Batalkan ${cancelTarget?.refNumber ?? ""}?`}
        description={`Mutasi ${cancelTarget?.itemCode ?? ""} - ${cancelTarget?.itemName ?? ""} (${cancelTarget?.qty ?? 0}) di ${cancelTarget?.locationCode ?? ""} akan dibalikkan.`}
        noteHint="Sistem akan membuat mutasi REVERSAL dan menolak pembatalan jika stok saat ini tidak mencukupi."
        confirmLabel="Batalkan Mutasi"
        requireReason={true}
        reasonLabel="Alasan Pembatalan"
        onClose={() => setCancelTarget(null)}
        onConfirm={async (reason) => {
          if (!cancelTarget) return false;
          const res = await cancelOpeningBalanceAction({ id: cancelTarget.id, reason });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Input saldo awal berhasil dibatalkan & stok disesuaikan.");
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}

// --- 5. PENERIMAAN BAHAN ---
export function MaterialReceiptView({
  receipts,
  suppliers,
  materials,
  canPost,
  canCancel = false,
}: {
  receipts: MaterialReceiptDTO[];
  suppliers: SupplierDTO[];
  materials: MaterialMasterDTO[];
  canPost: boolean;
  canCancel?: boolean;
}) {
  const router = useRouter();
  const [receiptDate, setReceiptDate] = useState(getJakartaToday());
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? "");
  const [materialId, setMaterialId] = useState(materials[0]?.id ?? "");
  const [qty, setQty] = useState("100");
  const [unitPrice, setUnitPrice] = useState("13000");
  const [externalDocNumber, setExternalDocNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<MaterialReceiptDTO | null>(null);

  async function handlePost(e: React.FormEvent) {
    e.preventDefault();
    if (!supplierId || !materialId) return toast.error("Pilih supplier dan bahan terlebih dahulu.");
    setSubmitting(true);
    const res = await postMaterialReceiptAction({
      receiptDate,
      supplierId,
      materialId,
      qty: Number(qty),
      unitPrice: Number(unitPrice),
      externalDocNumber,
      notes: notes.trim() || undefined,
    });
    setSubmitting(false);
    if (!res.ok) return toast.error(res.error.message);
    toast.success("Penerimaan bahan berhasil Posted & stok bertambah.");
    setExternalDocNumber("");
    setNotes("");
    router.refresh();
  }

  const cols: ColumnDef<MaterialReceiptDTO>[] = [
    { accessorKey: "receiptNumber", header: "No. Penerimaan" },
    { accessorKey: "receiptDate", header: "Tanggal", cell: ({ row }) => formatTanggal(row.original.receiptDate) },
    { accessorKey: "supplierName", header: "Supplier" },
    { accessorKey: "materialName", header: "Bahan" },
    { accessorKey: "qty", header: "Qty", cell: ({ row }) => `${row.original.qty} ${row.original.unit}` },
    { accessorKey: "totalAmount", header: "Total Beli", cell: ({ row }) => formatRupiah(row.original.totalAmount) },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    ...(canCancel
      ? [{
          id: "actions",
          header: "Aksi",
          cell: ({ row }: { row: { original: MaterialReceiptDTO } }) =>
            row.original.status === "CANCELLED" ? (
              <span className="text-xs text-[#9CA3AF] dark:text-[#64748B]">Dibatalkan</span>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326]"
                onClick={() => setCancelTarget(row.original)}
              >
                <Ban className="mr-1 h-3.5 w-3.5" /> Batalkan
              </Button>
            ),
        }]
      : []),
  ];

  return (
    <div className="space-y-6">
      {canPost && (
        <Card className="border-[#E5E7EB] dark:border-[#334155] shadow-none">
          <CardHeader><CardTitle className="text-base">Catat Penerimaan Bahan Masuk</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handlePost} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div><Label>Tanggal Penerimaan</Label><Input type="date" value={receiptDate} onChange={(e) => setReceiptDate(e.target.value)} required /></div>
              <div>
                <Label>Supplier (Master)</Label>
                <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm">
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <Label>Bahan (Master)</Label>
                <select value={materialId} onChange={(e) => setMaterialId(e.target.value)} className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm">
                  {materials.map((m) => <option key={m.id} value={m.id}>{m.code} {"\u2014"} {m.name} ({m.unit})</option>)}
                </select>
              </div>
              <div><Label>Kuantitas Masuk</Label><Input type="number" value={qty} onChange={(e) => setQty(e.target.value)} min={1} required /></div>
              <div><Label>Harga Beli Satuan (Rp)</Label><CurrencyInput value={unitPrice} onValueChange={(v) => setUnitPrice(String(v))} required /></div>
              <div><Label>No. Surat Jalan / Nota</Label><Input value={externalDocNumber} onChange={(e) => setExternalDocNumber(e.target.value)} placeholder="SJ-2026-..." required /></div>
              <div className="md:col-span-2"><Label>Catatan (Opsional)</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Keterangan tambahan" /></div>
              <div className="flex items-end justify-end">
                <Button type="submit" disabled={submitting} className="bg-[#526D9B]">
                  {submitting ? "Memproses..." : "Posting Penerimaan Bahan"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
      <DataTable columns={cols} data={receipts} total={receipts.length} page={1} pageSize={20} />
      <ReasonActionDialog
        open={Boolean(cancelTarget)}
        title={`Batalkan Penerimaan ${cancelTarget?.receiptNumber ?? ""}?`}
        description={`${cancelTarget?.materialName ?? ""} (${cancelTarget?.qty ?? 0} ${cancelTarget?.unit ?? ""}) senilai ${formatRupiah(cancelTarget?.totalAmount ?? 0)}.`}
        noteHint="Stok bahan akan dikurangi kembali melalui mutasi REVERSAL dan nominal tidak lagi dihitung di laporan profit. Ditolak jika stok bahan tidak cukup."
        confirmLabel="Batalkan Penerimaan"
        requireReason={true}
        reasonLabel="Alasan Pembatalan"
        onClose={() => setCancelTarget(null)}
        onConfirm={async (reason) => {
          if (!cancelTarget) return false;
          const res = await cancelMaterialReceiptAction({ id: cancelTarget.id, reason });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Penerimaan bahan berhasil dibatalkan.");
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}

// --- 6. PRODUKSI & PENGELUARAN BAHAN ---
export function ProductionView({
  productions,
  products,
  materials,
  canCancel = false,
}: {
  productions: ProductionOrderDTO[];
  products: ProductMasterDTO[];
  materials: MaterialMasterDTO[];
  canCancel?: boolean;
}) {
  const router = useRouter();
  const activeProducts = products.filter((p) => p.isActive);
  const activeMaterials = materials.filter((m) => m.isActive);

  const [productionDate, setProductionDate] = useState(getJakartaToday());
  const [batchCode, setBatchCode] = useState("");
  const [productId, setProductId] = useState(activeProducts[0]?.id ?? products[0]?.id ?? "");
  const [targetQty, setTargetQty] = useState("");
  const [actualQty, setActualQty] = useState("");
  const [notes, setNotes] = useState("");
  const [materialRows, setMaterialRows] = useState<Array<{ materialId: string; qtyUsed: string }>>([
    { materialId: activeMaterials[0]?.id ?? "", qtyUsed: "" },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<ProductionOrderDTO | null>(null);

  function addMaterialRow() {
    const usedIds = new Set(materialRows.map((r) => r.materialId));
    const nextMat = activeMaterials.find((m) => !usedIds.has(m.id));
    if (!nextMat) {
      toast.error("Semua jenis bahan aktif sudah ditambahkan.");
      return;
    }
    setMaterialRows((prev) => [...prev, { materialId: nextMat.id, qtyUsed: "" }]);
  }

  function removeMaterialRow(index: number) {
    setMaterialRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  }

  function updateMaterialRow(index: number, patch: Partial<{ materialId: string; qtyUsed: string }>) {
    setMaterialRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  async function handlePost(e: React.FormEvent) {
    e.preventDefault();
    if (!productId) return toast.error("Pilih produk jadi terlebih dahulu.");

    const seen = new Set<string>();
    const payloadMaterials: Array<{ materialId: string; qtyUsed: number }> = [];
    for (const row of materialRows) {
      if (!row.materialId) return toast.error("Pilih bahan pada semua baris.");
      if (seen.has(row.materialId)) {
        return toast.error("Ada bahan yang dipilih lebih dari sekali. Gabungkan jumlahnya di satu baris.");
      }
      const q = Number(row.qtyUsed);
      if (!Number.isInteger(q) || q < 1) {
        return toast.error("Jumlah setiap bahan harus bilangan bulat minimal 1.");
      }
      seen.add(row.materialId);
      payloadMaterials.push({ materialId: row.materialId, qtyUsed: q });
    }

    setSubmitting(true);
    const res = await postProductionAction({
      productionDate,
      batchCode,
      productId,
      targetQty: Number(targetQty),
      actualQty: Number(actualQty),
      materials: payloadMaterials,
      notes: notes.trim() || undefined,
    });
    setSubmitting(false);
    if (!res.ok) return toast.error(res.error.message);
    toast.success("Produksi diposting, seluruh stok bahan berkurang, dan siap untuk tahap QC.");
    setBatchCode("");
    setTargetQty("");
    setActualQty("");
    setNotes("");
    setMaterialRows([{ materialId: activeMaterials[0]?.id ?? "", qtyUsed: "" }]);
    router.refresh();
  }

  const cols: ColumnDef<ProductionOrderDTO>[] = [
    { accessorKey: "productionNumber", header: "No. Produksi" },
    { accessorKey: "productionDate", header: "Tanggal", cell: ({ row }) => formatTanggal(row.original.productionDate) },
    { accessorKey: "batchCode", header: "Batch" },
    { accessorKey: "productName", header: "Produk Jadi" },
    {
      id: "materialsUsed",
      header: "Bahan Terpakai",
      cell: ({ row }) => {
        const list = row.original.materialsUsed ?? [];
        if (list.length === 0) return "-";
        return (
          <div className="space-y-0.5 text-xs">
            {list.map((m, idx) => (
              <div key={`${m.materialId}-${idx}`}>
                {m.materialName}: <span className="font-semibold">{m.qtyUsed} {m.unit}</span>
              </div>
            ))}
          </div>
        );
      },
    },
    { accessorKey: "actualQty", header: "Hasil Produksi", cell: ({ row }) => `${row.original.actualQty} ${row.original.unit}` },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) =>
        row.original.status === "CANCELLED" ? (
          <Badge className="bg-[#F4DFDF] dark:bg-[#3F2326] text-[#BB6D70] dark:text-[#EA9B9E] border-none">Dibatalkan</Badge>
        ) : (
          <Badge className={row.original.qcCompleted ? "bg-[#DDEBE3] dark:bg-[#1E3A2F] text-[#638773] dark:text-[#86C7A3] border-none" : "bg-[#F5E7D4] dark:bg-[#3B2F1D] text-[#C28B50] dark:text-[#E5B87B] border-none"}>
            {row.original.qcCompleted ? "Sudah QC" : "Menunggu QC"}
          </Badge>
        ),
    },
    ...(canCancel
      ? [{
          id: "actions",
          header: "Aksi",
          cell: ({ row }: { row: { original: ProductionOrderDTO } }) => {
            if (row.original.status === "CANCELLED") {
              return <span className="text-xs text-[#9CA3AF] dark:text-[#64748B]">Dibatalkan</span>;
            }
            if (row.original.qcCompleted) {
              return (
                <span className="text-xs text-[#6B7280] dark:text-[#94A3B8]" title="Batalkan dokumen QC terlebih dahulu melalui akun Boss">
                  Terkunci (Sudah QC)
                </span>
              );
            }
            return (
              <Button
                size="sm"
                variant="outline"
                className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326]"
                onClick={() => setCancelTarget(row.original)}
              >
                <Ban className="mr-1 h-3.5 w-3.5" /> Batalkan
              </Button>
            );
          },
        }]
      : []),
  ];

  return (
    <div className="space-y-6">
      <Card className="border-[#E5E7EB] dark:border-[#334155] shadow-none">
        <CardHeader><CardTitle className="text-base">Catat Pengeluaran Bahan &amp; Hasil Produksi</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handlePost} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div><Label>Tanggal Produksi</Label><Input type="date" value={productionDate} onChange={(e) => setProductionDate(e.target.value)} required /></div>
              <div><Label>Kode Batch</Label><Input value={batchCode} onChange={(e) => setBatchCode(e.target.value)} placeholder="BATCH-2612-A" required /></div>
              <div>
                <Label>Produk Jadi</Label>
                <select value={productId} onChange={(e) => setProductId(e.target.value)} className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm">
                  {(activeProducts.length > 0 ? activeProducts : products).map((p) => (
                    <option key={p.id} value={p.id}>{p.code} {"\u2014"} {p.name}</option>
                  ))}
                </select>
              </div>
              <div><Label>Target Produksi</Label><Input type="number" value={targetQty} onChange={(e) => setTargetQty(e.target.value)} min={1} placeholder="100" required /></div>
              <div><Label>Hasil Aktual</Label><Input type="number" value={actualQty} onChange={(e) => setActualQty(e.target.value)} min={1} placeholder="100" required /></div>
              <div><Label>Catatan (Opsional)</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Keterangan batch" /></div>
            </div>

            <div className="space-y-3 rounded-lg border border-[#E5E7EB] dark:border-[#334155] bg-[#F9FAFB] dark:bg-[#0F172A]/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#1F2937] dark:text-[#F1F5F9]">Daftar Bahan Terpakai</h3>
                  <p className="text-xs text-[#6B7280] dark:text-[#94A3B8]">Tambahkan semua bahan baku atau pelengkap yang dipakai pada batch ini.</p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={addMaterialRow} disabled={activeMaterials.length === 0}>
                  <Plus className="mr-1.5 h-4 w-4" /> Tambah Bahan
                </Button>
              </div>

              {activeMaterials.length === 0 ? (
                <p className="text-xs text-[#BB6D70] dark:text-[#EA9B9E]">Belum ada bahan aktif di master bahan.</p>
              ) : (
                <div className="space-y-2">
                  {materialRows.map((row, idx) => {
                    const selectedMat = activeMaterials.find((m) => m.id === row.materialId);
                    return (
                      <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end rounded-md bg-white dark:bg-[#1E293B] p-2.5 border border-[#E5E7EB] dark:border-[#334155]">
                        <div className="md:col-span-7">
                          <Label className="text-xs">Bahan #{idx + 1}</Label>
                          <select
                            value={row.materialId}
                            onChange={(e) => updateMaterialRow(idx, { materialId: e.target.value })}
                            className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm"
                          >
                            {activeMaterials.map((m) => (
                              <option key={m.id} value={m.id}>{m.code} {"\u2014"} {m.name} ({m.unit})</option>
                            ))}
                          </select>
                        </div>
                        <div className="md:col-span-4">
                          <Label className="text-xs">Qty Terpakai {selectedMat ? `(${selectedMat.unit})` : ""}</Label>
                          <Input
                            type="number"
                            value={row.qtyUsed}
                            onChange={(e) => updateMaterialRow(idx, { qtyUsed: e.target.value })}
                            min={1}
                            placeholder="Jumlah"
                            required
                          />
                        </div>
                        <div className="md:col-span-1 flex justify-end">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => removeMaterialRow(idx)}
                            disabled={materialRows.length <= 1}
                            title="Hapus baris bahan"
                            className="h-9 w-9 text-[#BB6D70] dark:text-[#EA9B9E] hover:text-[#BB6D70] dark:hover:text-[#EA9B9E]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={submitting || activeMaterials.length === 0} className="bg-[#638773] hover:bg-[#527361]">
                {submitting ? "Memproses..." : "Posting Produksi"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <DataTable columns={cols} data={productions} total={productions.length} page={1} pageSize={20} />
      <ReasonActionDialog
        open={Boolean(cancelTarget)}
        title={`Batalkan Produksi ${cancelTarget?.productionNumber ?? ""}?`}
        description={`Batch ${cancelTarget?.batchCode ?? ""} - ${cancelTarget?.productName ?? ""} (${cancelTarget?.actualQty ?? 0} ${cancelTarget?.unit ?? ""}).`}
        noteHint="Seluruh bahan yang tercatat dipakai pada batch ini akan dikembalikan ke gudang asal melalui mutasi REVERSAL."
        confirmLabel="Batalkan Produksi"
        requireReason={true}
        reasonLabel="Alasan Pembatalan"
        onClose={() => setCancelTarget(null)}
        onConfirm={async (reason) => {
          if (!cancelTarget) return false;
          const res = await cancelProductionAction({ id: cancelTarget.id, reason });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Dokumen produksi dibatalkan & seluruh bahan dikembalikan ke gudang.");
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}

// --- 7. QUALITY CONTROL ---
export function QcInspectionView({
  inspections,
  pendingProductions,
  defectCategories,
  canApprove,
  canCancel = false,
}: {
  inspections: QcInspectionDTO[];
  pendingProductions: ProductionOrderDTO[];
  defectCategories: QcDefectCategoryDTO[];
  canApprove: boolean;
  canCancel?: boolean;
}) {
  const router = useRouter();
  const activePending = pendingProductions.filter((p) => p.status !== "CANCELLED");

  const [inspectionDate, setInspectionDate] = useState(getJakartaToday());
  const [productionId, setProductionId] = useState(activePending[0]?.id ?? "");
  const [inspectedQty, setInspectedQty] = useState(String(activePending[0]?.actualQty ?? 0));
  const [okQty, setOkQty] = useState(String(activePending[0]?.actualQty ?? 0));
  const [ngQty, setNgQty] = useState("0");
  const [defectCategoryId, setDefectCategoryId] = useState(defectCategories[0]?.id ?? "");
  const [cancelTarget, setCancelTarget] = useState<QcInspectionDTO | null>(null);

  async function handleApprove(e: React.FormEvent) {
    e.preventDefault();
    const res = await approveQcAction({
      inspectionDate, productionId,
      inspectedQty: Number(inspectedQty),
      okQty: Number(okQty),
      ngQty: Number(ngQty),
      defectCategoryId: Number(ngQty) > 0 ? defectCategoryId : undefined,
    });
    if (!res.ok) return toast.error(res.error.message);
    toast.success("QC disahkan! Barang OK masuk Gudang OK, barang NG terpisah ke Gudang NG.");
    router.refresh();
  }

  const cols: ColumnDef<QcInspectionDTO>[] = [
    { accessorKey: "qcNumber", header: "No. QC" },
    { accessorKey: "batchCode", header: "Batch" },
    { accessorKey: "productName", header: "Produk" },
    { accessorKey: "inspectedQty", header: "Diperiksa" },
    { accessorKey: "okQty", header: "OK", cell: ({ row }) => <span className="font-semibold text-[#638773] dark:text-[#86C7A3]">{row.original.okQty}</span> },
    { accessorKey: "ngQty", header: "NG", cell: ({ row }) => <span className="font-semibold text-[#BB6D70] dark:text-[#EA9B9E]">{row.original.ngQty}</span> },
    { accessorKey: "defectCategoryName", header: "Kategori Cacat", cell: ({ row }) => row.original.defectCategoryName ?? "-" },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge className={row.original.status === "CANCELLED" ? "bg-[#F4DFDF] dark:bg-[#3F2326] text-[#BB6D70] dark:text-[#EA9B9E] border-none" : "bg-[#DDEBE3] dark:bg-[#1E3A2F] text-[#638773] dark:text-[#86C7A3] border-none"}>
          {row.original.status === "CANCELLED" ? "Dibatalkan" : "Disahkan"}
        </Badge>
      ),
    },
    ...(canCancel
      ? [{
          id: "actions",
          header: "Aksi",
          cell: ({ row }: { row: { original: QcInspectionDTO } }) =>
            row.original.status === "CANCELLED" ? (
              <span className="text-xs text-[#9CA3AF] dark:text-[#64748B]">Dibatalkan</span>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326]"
                onClick={() => setCancelTarget(row.original)}
              >
                <Ban className="mr-1 h-3.5 w-3.5" /> Batalkan
              </Button>
            ),
        }]
      : []),
  ];

  return (
    <div className="space-y-6">
      {canApprove && (
        <Card className="border-[#E5E7EB] dark:border-[#334155] shadow-none">
          <CardHeader><CardTitle className="text-base">Pengesahan Quality Control (Diperiksa = OK + NG)</CardTitle></CardHeader>
          <CardContent>
            {activePending.length === 0 ? (
              <p className="text-sm text-[#6B7280] dark:text-[#94A3B8]">Seluruh batch produksi saat ini sudah selesai diperiksa QC.</p>
            ) : (
              <form onSubmit={handleApprove} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div><Label>Tanggal QC</Label><Input type="date" value={inspectionDate} onChange={(e) => setInspectionDate(e.target.value)} required /></div>
                <div className="md:col-span-2">
                  <Label>Batch Produksi Menunggu QC</Label>
                  <select
                    value={productionId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setProductionId(nextId);
                      const prod = activePending.find((p) => p.id === nextId);
                      if (prod) {
                        setInspectedQty(String(prod.actualQty));
                        setOkQty(String(prod.actualQty));
                        setNgQty("0");
                      }
                    }}
                    className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm"
                  >
                    {activePending.map((p) => (
                      <option key={p.id} value={p.id}>{p.productionNumber} ({p.batchCode}) {"\u2014"} {p.productName} [{p.actualQty} {p.unit}]</option>
                    ))}
                  </select>
                </div>
                <div><Label>Total Diperiksa</Label><Input type="number" value={inspectedQty} onChange={(e) => setInspectedQty(e.target.value)} min={1} required /></div>
                <div><Label>Jumlah OK (Layak Jual)</Label><Input type="number" value={okQty} onChange={(e) => setOkQty(e.target.value)} min={0} required /></div>
                <div><Label>Jumlah NG (Reject/Cacat)</Label><Input type="number" value={ngQty} onChange={(e) => setNgQty(e.target.value)} min={0} required /></div>
                <div className="md:col-span-2">
                  <Label>Kategori Cacat (Jika NG &gt; 0)</Label>
                  <select value={defectCategoryId} onChange={(e) => setDefectCategoryId(e.target.value)} className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm">
                    {defectCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div className="flex items-end justify-end">
                  <Button type="submit" className="bg-[#526D9B]"><CheckCircle2 className="mr-2 h-4 w-4" /> Sahkan Hasil QC</Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}
      <DataTable columns={cols} data={inspections} total={inspections.length} page={1} pageSize={20} />
      <ReasonActionDialog
        open={Boolean(cancelTarget)}
        title={`Batalkan QC ${cancelTarget?.qcNumber ?? ""}?`}
        description={`Batch ${cancelTarget?.batchCode ?? ""} - ${cancelTarget?.productName ?? ""} (OK: ${cancelTarget?.okQty ?? 0}, NG: ${cancelTarget?.ngQty ?? 0}).`}
        noteHint="Stok Gudang Barang Jadi OK dan NG akan dikurangi kembali, dan batch produksi kembali ke status Menunggu QC. Ditolak jika sebagian barang OK sudah ditransfer atau terjual."
        confirmLabel="Batalkan QC"
        requireReason={true}
        reasonLabel="Alasan Pembatalan"
        onClose={() => setCancelTarget(null)}
        onConfirm={async (reason) => {
          if (!cancelTarget) return false;
          const res = await cancelQcInspectionAction({ id: cancelTarget.id, reason });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Dokumen QC dibatalkan & status produksi dibuka kembali.");
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}

// --- 8. STOK & MUTASI + TRANSFER STOK ONLINE ---
export function StockRequestsPanel({
  requests,
  canResolve = false,
  title = "Pengajuan Restock dari Gudang Online",
}: {
  requests: StockRequestDTO[];
  canResolve?: boolean;
  title?: string;
}) {
  const router = useRouter();
  const [resolveTarget, setResolveTarget] = useState<{
    req: StockRequestDTO;
    decision: "DONE" | "REJECTED";
  } | null>(null);

  const cols: ColumnDef<StockRequestDTO>[] = [
    { accessorKey: "requestedAt", header: "Waktu", cell: ({ row }) => formatTanggalWaktu(row.original.requestedAt) },
    {
      accessorKey: "channel",
      header: "Gudang",
      cell: ({ row }) => (
        <Badge className="bg-[#EEF2F7] dark:bg-[#243248] text-[#374151] dark:text-[#CBD5E1] border-none">
          {row.original.channel === "ONLINE_A" ? "Online A" : "Online B"}
        </Badge>
      ),
    },
    {
      id: "product",
      header: "Produk",
      cell: ({ row }) => (
        <div>
          <div className="font-medium text-[#1F2937] dark:text-[#F1F5F9]">{row.original.productCode} {"\u2014"} {row.original.productName}</div>
          <div className="text-xs text-[#6B7280] dark:text-[#94A3B8]">Sisa saat diajukan: {row.original.currentQty} {row.original.unit}</div>
        </div>
      ),
    },
    {
      accessorKey: "note",
      header: "Catatan",
      cell: ({ row }) => row.original.note || "-",
    },
    { accessorKey: "requestedByName", header: "Diajukan Oleh" },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        if (row.original.status === "PENDING") {
          return <Badge className="bg-[#F5E7D4] dark:bg-[#3B2F1D] text-[#C28B50] dark:text-[#E5B87B] border-none">Menunggu</Badge>;
        }
        if (row.original.status === "DONE") {
          return <Badge className="bg-[#DDEBE3] dark:bg-[#1E3A2F] text-[#638773] dark:text-[#86C7A3] border-none">Selesai</Badge>;
        }
        return <Badge className="bg-[#F4DFDF] dark:bg-[#3F2326] text-[#BB6D70] dark:text-[#EA9B9E] border-none">Ditutup</Badge>;
      },
    },
    {
      id: "resolution",
      header: "Tindak Lanjut",
      cell: ({ row }) =>
        row.original.resolvedByName ? (
          <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1]">
            <div className="font-medium">{row.original.resolvedByName}</div>
            {row.original.resolutionNotes && <div className="text-[#6B7280] dark:text-[#94A3B8]">{row.original.resolutionNotes}</div>}
          </div>
        ) : "-",
    },
    ...(canResolve
      ? [{
          id: "actions",
          header: "Aksi",
          cell: ({ row }: { row: { original: StockRequestDTO } }) =>
            row.original.status === "PENDING" ? (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="border-[#638773] dark:border-[#4F7862] text-[#638773] dark:text-[#86C7A3] hover:bg-[#DDEBE3] dark:hover:bg-[#1E3A2F]"
                  onClick={() => setResolveTarget({ req: row.original, decision: "DONE" })}
                >
                  <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Selesai
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326]"
                  onClick={() => setResolveTarget({ req: row.original, decision: "REJECTED" })}
                >
                  <XCircle className="mr-1 h-3.5 w-3.5" /> Tutup
                </Button>
              </div>
            ) : (
              <span className="text-xs text-[#9CA3AF] dark:text-[#64748B]">Sudah diproses</span>
            ),
        }]
      : []),
  ];

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-semibold text-[#1F2937] dark:text-[#F1F5F9]">{title}</h2>
        {requests.some((r) => r.status === "PENDING") && (
          <Badge className="bg-[#F4DFDF] dark:bg-[#3F2326] text-[#BB6D70] dark:text-[#EA9B9E] border-none">
            {requests.filter((r) => r.status === "PENDING").length} Menunggu
          </Badge>
        )}
      </div>
      <DataTable columns={cols} data={requests} total={requests.length} page={1} pageSize={20} />

      <ReasonActionDialog
        open={Boolean(resolveTarget)}
        title={
          resolveTarget?.decision === "DONE"
            ? `Tandai Selesai: ${resolveTarget.req.productCode}?`
            : `Tutup Pengajuan: ${resolveTarget?.req.productCode ?? ""}?`
        }
        description={
          resolveTarget
            ? `${resolveTarget.req.productName} (${resolveTarget.req.channel === "ONLINE_A" ? "Online A" : "Online B"}) - diajukan oleh ${resolveTarget.req.requestedByName}.`
            : ""
        }
        noteHint={
          resolveTarget?.decision === "DONE"
            ? "Tidak mengubah stok otomatis. Transfer tetap bebas dilakukan sesuai stok gudang yang tersedia."
            : "Gunakan jika stok belum bisa dikirim atau pengajuan dibatalkan."
        }
        confirmLabel={resolveTarget?.decision === "DONE" ? "Tandai Selesai" : "Tutup Pengajuan"}
        confirmVariant={resolveTarget?.decision === "DONE" ? "primary" : undefined}
        requireReason={false}
        reasonLabel="Catatan (opsional)"
        onClose={() => setResolveTarget(null)}
        onConfirm={async (reason) => {
          if (!resolveTarget) return false;
          const res = await resolveStockRequestAction({
            requestId: resolveTarget.req.id,
            decision: resolveTarget.decision,
            resolutionNotes: reason?.trim() || undefined,
          });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success(
            resolveTarget.decision === "DONE"
              ? "Pengajuan restock ditandai selesai."
              : "Pengajuan restock ditutup."
          );
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}

export function StockAndTransferView({
  balances,
  movements,
  transfers,
  products,
  canTransfer,
  canCancelTransfer = false,
  stockRequests,
  canRequestStock = false,
  canResolveStockRequest = false,
}: {
  balances: StockBalanceDTO[];
  movements: InventoryMovementDTO[];
  transfers: StockTransferDTO[];
  products: ProductMasterDTO[];
  canTransfer: boolean;
  canCancelTransfer?: boolean;
  stockRequests?: StockRequestDTO[];
  canRequestStock?: boolean;
  canResolveStockRequest?: boolean;
}) {
  const router = useRouter();
  const [transferDate, setTransferDate] = useState(getJakartaToday());
  const [toLocation, setToLocation] = useState<"STOK_ONLINE_A" | "STOK_ONLINE_B">("STOK_ONLINE_A");
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [qty, setQty] = useState("25");
  const [cancelTarget, setCancelTarget] = useState<StockTransferDTO | null>(null);
  const [restockTarget, setRestockTarget] = useState<StockBalanceDTO | null>(null);
  const pendingRestockProductIds = new Set(
    (stockRequests ?? []).filter((r) => r.status === "PENDING").map((r) => r.productId)
  );

  async function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    const res = await postStockTransferAction({ transferDate, toLocation, productId, qty: Number(qty) });
    if (!res.ok) return toast.error(res.error.message);
    toast.success("Transfer stok ke gudang online berhasil.");
    router.refresh();
  }

  const balCols: ColumnDef<StockBalanceDTO>[] = [
    { accessorKey: "itemCode", header: "Kode" },
    { accessorKey: "itemName", header: "Nama Barang" },
    { accessorKey: "locationCode", header: "Lokasi", cell: ({ row }) => formatLabel(row.original.locationCode) },
    { accessorKey: "availableQty", header: "Tersedia", cell: ({ row }) => <span className="font-semibold">{row.original.availableQty} {row.original.unit}</span> },
    {
      id: "alert",
      header: "Status Stok",
      cell: ({ row }) => {
        if (row.original.locationCode === "GUDANG_BARANG_NG") {
          return <Badge className="bg-[#F4DFDF] dark:bg-[#3F2326] text-[#BB6D70] dark:text-[#EA9B9E] border-none">Karantina NG</Badge>;
        }
        const low = row.original.availableQty <= row.original.minStock;
        return low
          ? <Badge className="bg-[#F5E7D4] dark:bg-[#3B2F1D] text-[#C28B50] dark:text-[#E5B87B] border-none">Stok Minimum!</Badge>
          : <Badge className="bg-[#DDEBE3] dark:bg-[#1E3A2F] text-[#638773] dark:text-[#86C7A3] border-none">Aman</Badge>;
      },
    },
    ...(canRequestStock
      ? [{
          id: "restock",
          header: "Aksi",
          cell: ({ row }: { row: { original: StockBalanceDTO } }) => {
            if (
              row.original.itemType !== "PRODUCT" ||
              (row.original.locationCode !== "STOK_ONLINE_A" &&
                row.original.locationCode !== "STOK_ONLINE_B")
            ) {
              return <span className="text-xs text-[#9CA3AF] dark:text-[#64748B]">-</span>;
            }
            if (pendingRestockProductIds.has(row.original.itemId)) {
              return (
                <Badge className="bg-[#F5E7D4] dark:bg-[#3B2F1D] text-[#C28B50] dark:text-[#E5B87B] border-none">
                  Menunggu Restock
                </Badge>
              );
            }
            return (
              <Button
                size="sm"
                variant="outline"
                className="border-[#526D9B] dark:border-[#7C9CD1] text-[#526D9B] dark:text-[#93B4E6] hover:bg-[#EFF4FB] dark:hover:bg-[#243248]"
                onClick={() => setRestockTarget(row.original)}
              >
                <Send className="mr-1 h-3.5 w-3.5" /> Ajukan Restock
              </Button>
            );
          },
        }]
      : []),
  ];

  const transferCols: ColumnDef<StockTransferDTO>[] = [
    { accessorKey: "transferNumber", header: "No. Transfer" },
    { accessorKey: "transferDate", header: "Tanggal", cell: ({ row }) => formatTanggal(row.original.transferDate) },
    { accessorKey: "productName", header: "Produk" },
    { accessorKey: "fromLocation", header: "Asal", cell: ({ row }) => formatLabel(row.original.fromLocation) },
    { accessorKey: "toLocation", header: "Tujuan", cell: ({ row }) => formatLabel(row.original.toLocation) },
    { accessorKey: "qty", header: "Qty", cell: ({ row }) => <span className="font-semibold">{row.original.qty}</span> },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge className={row.original.status === "CANCELLED" ? "bg-[#F4DFDF] dark:bg-[#3F2326] text-[#BB6D70] dark:text-[#EA9B9E] border-none" : "bg-[#DDEBE3] dark:bg-[#1E3A2F] text-[#638773] dark:text-[#86C7A3] border-none"}>
          {row.original.status === "CANCELLED" ? "Dibatalkan" : "Posted"}
        </Badge>
      ),
    },
    ...(canCancelTransfer
      ? [{
          id: "actions",
          header: "Aksi",
          cell: ({ row }: { row: { original: StockTransferDTO } }) =>
            row.original.status === "CANCELLED" ? (
              <span className="text-xs text-[#9CA3AF] dark:text-[#64748B]">Dibatalkan</span>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326]"
                onClick={() => setCancelTarget(row.original)}
              >
                <Ban className="mr-1 h-3.5 w-3.5" /> Batalkan
              </Button>
            ),
        }]
      : []),
  ];

  const movCols: ColumnDef<InventoryMovementDTO>[] = [
    { accessorKey: "movementDate", header: "Waktu", cell: ({ row }) => formatTanggalWaktu(row.original.movementDate) },
    {
      accessorKey: "refNumber",
      header: "No. Referensi",
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <span>{row.original.refNumber}</span>
          {row.original.refType === "REVERSAL" && (
            <Badge className="bg-[#F4DFDF] dark:bg-[#3F2326] text-[#BB6D70] dark:text-[#EA9B9E] border-none text-[10px]">REVERSAL</Badge>
          )}
        </div>
      ),
    },
    { accessorKey: "itemName", header: "Item" },
    { accessorKey: "locationCode", header: "Lokasi", cell: ({ row }) => formatLabel(row.original.locationCode) },
    {
      accessorKey: "direction",
      header: "Arah",
      cell: ({ row }) => (
        <Badge className={row.original.direction === "IN" ? "bg-[#DDEBE3] dark:bg-[#1E3A2F] text-[#638773] dark:text-[#86C7A3] border-none" : "bg-[#F4DFDF] dark:bg-[#3F2326] text-[#BB6D70] dark:text-[#EA9B9E] border-none"}>
          {row.original.direction === "IN" ? `+${row.original.qty}` : `-${row.original.qty}`}
        </Badge>
      ),
    },
    { accessorKey: "balanceAfter", header: "Saldo Akhir" },
  ];

  return (
    <div className="space-y-6">
      {canTransfer && (
        <Card className="border-[#E5E7EB] dark:border-[#334155] shadow-none">
          <CardHeader><CardTitle className="text-base">Transfer Stok Gudang OK ke Gudang Online</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleTransfer} className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div><Label>Tanggal Transfer</Label><Input type="date" value={transferDate} onChange={(e) => setTransferDate(e.target.value)} required /></div>
              <div>
                <Label>Gudang Tujuan</Label>
                <select value={toLocation} onChange={(e) => setToLocation(e.target.value as "STOK_ONLINE_A" | "STOK_ONLINE_B")} className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm">
                  <option value="STOK_ONLINE_A">Stok Online A</option>
                  <option value="STOK_ONLINE_B">Stok Online B</option>
                </select>
              </div>
              <div>
                <Label>Produk</Label>
                <select value={productId} onChange={(e) => setProductId(e.target.value)} className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm">
                  {products.map((p) => <option key={p.id} value={p.id}>{p.code} {"\u2014"} {p.name} [{p.onlineChannel}]</option>)}
                </select>
              </div>
              <div><Label>Jumlah Transfer</Label><Input type="number" value={qty} onChange={(e) => setQty(e.target.value)} min={1} required /></div>
              <div className="md:col-span-4 flex justify-end"><Button type="submit" className="bg-[#526D9B]">Proses Transfer Atomik</Button></div>
            </form>
          </CardContent>
        </Card>
      )}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-[#1F2937] dark:text-[#F1F5F9]">Saldo Stok Per Lokasi</h2>
        <DataTable columns={balCols} data={balances} total={balances.length} page={1} pageSize={50} />
      </div>
      {stockRequests && (canResolveStockRequest || canRequestStock || stockRequests.length > 0) && (
        <StockRequestsPanel
          requests={stockRequests}
          canResolve={canResolveStockRequest}
          title={canRequestStock ? "Riwayat Pengajuan Restock" : "Pengajuan Restock dari Gudang Online"}
        />
      )}
      {(transfers.length > 0 || canCancelTransfer) && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-[#1F2937] dark:text-[#F1F5F9]">Riwayat Transfer Stok Online</h2>
          <DataTable columns={transferCols} data={transfers} total={transfers.length} page={1} pageSize={20} />
        </div>
      )}
      {transfers.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-[#1F2937] dark:text-[#F1F5F9]">Riwayat Inventory Movement (Kartu Stok)</h2>
          <DataTable columns={movCols} data={movements} total={movements.length} page={1} pageSize={20} />
        </div>
      )}

      <ReasonActionDialog
        open={Boolean(cancelTarget)}
        title={`Batalkan Transfer ${cancelTarget?.transferNumber ?? ""}?`}
        description={`${cancelTarget?.productName ?? ""} (${cancelTarget?.qty ?? 0}) dari ${formatLabel(cancelTarget?.fromLocation)} ke ${formatLabel(cancelTarget?.toLocation)}.`}
        noteHint="Stok di gudang tujuan akan ditarik kembali ke gudang asal melalui mutasi Reversal. Ditolak jika stok gudang tujuan sudah sebagian terjual."
        confirmLabel="Batalkan Transfer"
        requireReason={true}
        reasonLabel="Alasan Pembatalan"
        onClose={() => setCancelTarget(null)}
        onConfirm={async (reason) => {
          if (!cancelTarget) return false;
          const res = await cancelStockTransferAction({ id: cancelTarget.id, reason });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Transfer stok berhasil dibatalkan & stok dikembalikan ke asal.");
          router.refresh();
          return true;
        }}
      />

      <ReasonActionDialog
        open={Boolean(restockTarget)}
        title={`Ajukan Restock ${restockTarget?.itemName ?? ""}?`}
        description={`${restockTarget?.itemCode ?? ""} - sisa saat ini ${restockTarget?.availableQty ?? 0} ${restockTarget?.unit ?? ""}. Notifikasi akan dikirim ke Boss dan Admin Gudang.`}
        noteHint="Opsional: tulis keterangan singkat (mis. stok mulai menipis atau perkiraan kebutuhan)."
        confirmLabel="Kirim Pengajuan"
        confirmVariant="primary"
        requireReason={false}
        reasonLabel="Catatan (opsional)"
        onClose={() => setRestockTarget(null)}
        onConfirm={async (reason) => {
          if (!restockTarget) return false;
          const res = await requestStockRestockAction({
            productId: restockTarget.itemId,
            note: reason?.trim() || undefined,
          });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Pengajuan restock terkirim ke Boss dan Admin Gudang.");
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}

// --- 9. TRANSAKSI PENJUALAN (OFFLINE & ONLINE) ---
export function SalesEntryAndListView({
  channel,
  sales,
  products,
  customers,
  marketplaceCategories,
  allowPriceOverride,
  showForm,
  canCancel = false,
  canRequestCancel = false,
  canApproveCancellation = false,
  cancellationRequests,
}: {
  channel: SalesChannel;
  sales: SaleDTO[];
  products: ProductMasterDTO[];
  customers?: CustomerDTO[];
  marketplaceCategories?: MarketplaceCategoryDTO[];
  allowPriceOverride: boolean;
  showForm: boolean;
  canCancel?: boolean;
  canRequestCancel?: boolean;
  canApproveCancellation?: boolean;
  cancellationRequests?: CancellationRequestDTO[];
}) {
  const router = useRouter();
  const activeMarketplaces = (marketplaceCategories ?? []).filter((m) => m.isActive);
  const [saleDate, setSaleDate] = useState(getJakartaToday());
  const [customerId, setCustomerId] = useState(customers?.[0]?.id ?? "");
  const [customerName, setCustomerName] = useState(
    channel === "OFFLINE" ? (customers?.[0]?.name ?? "") : (activeMarketplaces[0]?.name ?? "")
  );
  const [marketplaceOrderRef, setMarketplaceOrderRef] = useState("");
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [qty, setQty] = useState("5");
  const [unitPrice, setUnitPrice] = useState(String(products[0]?.defaultPrice ?? 18000));
  const [initialPayment, setInitialPayment] = useState("0");
  const [cancelTarget, setCancelTarget] = useState<SaleDTO | null>(null);
  const [requestTarget, setRequestTarget] = useState<SaleDTO | null>(null);

  const isMixedChannels = sales.some((s) => s.channel !== channel);
  const hasOfflineRows = channel === "OFFLINE" || sales.some((s) => s.channel === "OFFLINE");
  const pendingCancelIds = new Set(
    (cancellationRequests ?? [])
      .filter((r) => r.status === "PENDING")
      .map((r) => r.saleId)
  );

  async function handleSale(e: React.FormEvent) {
    e.preventDefault();
    const selectedCust = customers?.find((c) => c.id === customerId);
    const finalName = channel === "OFFLINE" ? (selectedCust?.name ?? customerName) : customerName;
    if (channel !== "OFFLINE" && !finalName.trim()) {
      return toast.error("Pilih jenis marketplace terlebih dahulu (kelola di Data Master Boss).");
    }
    const finalPrice = Number(unitPrice);
    const total = Number(qty) * finalPrice;

    const res = await postSaleAction({
      saleDate,
      channel,
      customerId: channel === "OFFLINE" ? customerId : undefined,
      customerName: finalName,
      marketplaceOrderRef: channel !== "OFFLINE" ? marketplaceOrderRef : undefined,
      productId,
      qty: Number(qty),
      unitPrice: finalPrice,
      initialPayment: channel === "OFFLINE" ? Number(initialPayment) : total,
      paymentMethod: channel === "OFFLINE" ? "TUNAI" : "MARKETPLACE_SETTLEMENT",
    });
    if (!res.ok) return toast.error(res.error.message);
    const createdId =
      res.data &&
      typeof res.data === "object" &&
      "id" in res.data &&
      typeof (res.data as { id?: unknown }).id === "string"
        ? (res.data as { id: string }).id
        : null;
    if (channel === "OFFLINE" && createdId) {
      toast.success("Transaksi penjualan berhasil diposting & stok otomatis terpotong.", {
        action: {
          label: "Cetak Faktur",
          onClick: () =>
            window.open(`/print/faktur/${createdId}`, "_blank", "noopener,noreferrer"),
        },
        duration: 8000,
      });
    } else {
      toast.success("Transaksi penjualan berhasil diposting & stok otomatis terpotong.");
    }
    setMarketplaceOrderRef("");
    router.refresh();
  }

  const cols: ColumnDef<SaleDTO>[] = [
    { accessorKey: "invoiceNumber", header: "No. Faktur" },
    ...(isMixedChannels
      ? [{
          accessorKey: "channel",
          header: "Gudang",
          cell: ({ row }: { row: { original: SaleDTO } }) => (
            <Badge variant="outline" className="bg-[#E8EEF8] dark:bg-[#243248] text-[#526D9B] dark:text-[#93B4E6] border-none">
              {formatLabel(row.original.channel)}
            </Badge>
          ),
        }]
      : []),
    { accessorKey: "saleDate", header: "Tanggal", cell: ({ row }) => formatTanggal(row.original.saleDate) },
    { accessorKey: "customerName", header: channel === "OFFLINE" ? (isMixedChannels ? "Pelanggan / Marketplace" : "Pelanggan") : "Marketplace" },
    { accessorKey: "totalAmount", header: "Total", cell: ({ row }) => formatRupiah(row.original.totalAmount) },
    { accessorKey: "remainingAmount", header: "Sisa Piutang", cell: ({ row }) => formatRupiah(row.original.remainingAmount) },
    {
      accessorKey: "paymentStatus",
      header: "Pembayaran",
      cell: ({ row }) => (
        <Badge className={row.original.paymentStatus === "PAID" ? "bg-[#DDEBE3] dark:bg-[#1E3A2F] text-[#638773] dark:text-[#86C7A3] border-none" : "bg-[#F5E7D4] dark:bg-[#3B2F1D] text-[#C28B50] dark:text-[#E5B87B] border-none"}>
          {formatLabel(row.original.paymentStatus)}
        </Badge>
      ),
    },
    {
      id: "docStatus",
      header: "Status",
      cell: ({ row }) => {
        const isCancelled = row.original.status === "CANCELLED" || row.original.orderStatus === "CANCELLED";
        return (
          <Badge className={isCancelled ? "bg-[#F4DFDF] dark:bg-[#3F2326] text-[#BB6D70] dark:text-[#EA9B9E] border-none" : "bg-[#DDEBE3] dark:bg-[#1E3A2F] text-[#638773] dark:text-[#86C7A3] border-none"}>
            {isCancelled ? "Dibatalkan" : "Aktif"}
          </Badge>
        );
      },
    },
    ...(channel !== "OFFLINE"
      ? [{
          id: "orderStatus",
          header: "Status Pesanan",
          cell: ({ row }: { row: { original: SaleDTO } }) => {
            const isCancelled = row.original.status === "CANCELLED" || row.original.orderStatus === "CANCELLED";
            if (isCancelled) {
              return <Badge className="bg-[#F4DFDF] dark:bg-[#3F2326] text-[#BB6D70] dark:text-[#EA9B9E] border-none">Dibatalkan</Badge>;
            }
            return (
              <select
                value={row.original.orderStatus}
                onChange={async (e) => {
                  const res = await updateOnlineOrderStatusAction(row.original.id, e.target.value as SaleDTO["orderStatus"]);
                  if (!res.ok) toast.error(res.error.message);
                  else {
                    toast.success("Status pesanan diperbarui.");
                    router.refresh();
                  }
                }}
                className="h-8 rounded border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-2 text-xs"
              >
                <option value="PENDING">Menunggu</option>
                <option value="PACKED">Dikemas</option>
                <option value="SHIPPED">Dikirim</option>
                <option value="COMPLETED">Selesai</option>
              </select>
            );
          },
        }]
      : []),
    ...(canCancel || canRequestCancel || hasOfflineRows
      ? [{
          id: "actions",
          header: "Aksi",
          cell: ({ row }: { row: { original: SaleDTO } }) => {
            const isCancelled = row.original.status === "CANCELLED" || row.original.orderStatus === "CANCELLED";
            const isOffline = row.original.channel === "OFFLINE";
            const printButton = isOffline ? (
              <a
                href={`/print/faktur/${row.original.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center justify-center rounded-md border border-[#526D9B] dark:border-[#7C9CD1] bg-white dark:bg-[#1E293B] px-2.5 text-xs font-medium text-[#526D9B] dark:text-[#93B4E6] transition-colors hover:bg-[#EFF4FB] dark:hover:bg-[#243248]"
              >
                <Printer className="mr-1 h-3.5 w-3.5" /> Cetak
              </a>
            ) : null;

            if (isCancelled) {
              return (
                <div className="flex flex-wrap items-center gap-2">
                  {printButton}
                  <span className="text-xs text-[#9CA3AF] dark:text-[#64748B]">Dibatalkan</span>
                </div>
              );
            }
            if (canCancel) {
              return (
                <div className="flex flex-wrap items-center gap-2">
                  {printButton}
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326]"
                    onClick={() => setCancelTarget(row.original)}
                  >
                    <Ban className="mr-1 h-3.5 w-3.5" /> Batalkan
                  </Button>
                </div>
              );
            }
            if (canRequestCancel) {
              if (pendingCancelIds.has(row.original.id)) {
                return (
                  <div className="flex flex-wrap items-center gap-2">
                    {printButton}
                    <Badge className="bg-[#F5E7D4] dark:bg-[#3B2F1D] text-[#C28B50] dark:text-[#E5B87B] border-none">Menunggu ACC</Badge>
                  </div>
                );
              }
              return (
                <div className="flex flex-wrap items-center gap-2">
                  {printButton}
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-[#C28B50] dark:border-[#9A6B38] text-[#9A6B38] dark:text-[#E5B87B] hover:bg-[#FDF8F1] dark:hover:bg-[#3B2F1D]"
                    onClick={() => setRequestTarget(row.original)}
                  >
                    <Send className="mr-1 h-3.5 w-3.5" /> Ajukan Batal
                  </Button>
                </div>
              );
            }
            return printButton ?? <span className="text-xs text-[#9CA3AF] dark:text-[#64748B]">-</span>;
          },
        }]
      : []),
  ];

  return (
    <div className="space-y-6">
      {showForm && (
        <Card className="border-[#E5E7EB] dark:border-[#334155] shadow-none">
          <CardHeader><CardTitle className="text-base">Input Transaksi Penjualan ({formatLabel(channel)})</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSale} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div><Label>Tanggal</Label><Input type="date" value={saleDate} onChange={(e) => setSaleDate(e.target.value)} required /></div>
              {channel === "OFFLINE" ? (
                <div>
                  <Label>Pelanggan (Master)</Label>
                  <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm">
                    {customers?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              ) : (
                <>
                  <div>
                    <Label>Jenis Marketplace</Label>
                    <select
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm"
                      required
                    >
                      {activeMarketplaces.length === 0 ? (
                        <option value="">Belum ada marketplace aktif (atur di Boss)</option>
                      ) : (
                        activeMarketplaces.map((m) => (
                          <option key={m.id} value={m.name}>{m.name}</option>
                        ))
                      )}
                    </select>
                  </div>
                  <div><Label>No. Pesanan Marketplace</Label><Input value={marketplaceOrderRef} onChange={(e) => setMarketplaceOrderRef(e.target.value)} placeholder="SHP-..." required /></div>
                </>
              )}
              <div>
                <Label>Produk</Label>
                <select
                  value={productId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setProductId(id);
                    const p = products.find((x) => x.id === id);
                    if (p) setUnitPrice(String(p.defaultPrice));
                  }}
                  className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm"
                >
                  {products.map((p) => <option key={p.id} value={p.id}>{p.code} {"\u2014"} {p.name} ({formatRupiah(p.defaultPrice)})</option>)}
                </select>
              </div>
              <div><Label>Kuantitas</Label><Input type="number" value={qty} onChange={(e) => setQty(e.target.value)} min={1} required /></div>
              <div>
                <Label>{channel === "OFFLINE" ? "Harga Satuan (Rp)" : "Harga Satuan Bersih (Rp)"}</Label>
                <CurrencyInput value={unitPrice} onValueChange={(v) => setUnitPrice(String(v))} disabled={!allowPriceOverride} required />
              </div>
              {channel === "OFFLINE" && (
                <div><Label>Pembayaran Awal / DP (Rp)</Label><CurrencyInput value={initialPayment} onValueChange={(v) => setInitialPayment(String(v))} /></div>
              )}
              <div className="md:col-span-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><span className="text-sm text-[#4B5563] dark:text-[#CBD5E1]">{channel === "OFFLINE" ? "Total Faktur" : "Total Bersih"}: <strong>Rp {(Number(qty || 0) * Number(unitPrice || 0)).toLocaleString("id-ID")}</strong></span><Button type="submit" className="w-full sm:w-auto bg-[#526D9B]">Posting Penjualan</Button></div>
            </form>
          </CardContent>
        </Card>
      )}

      {cancellationRequests && (canApproveCancellation || cancellationRequests.length > 0) && (
        <CancellationRequestsPanel
          requests={cancellationRequests}
          canApprove={canApproveCancellation}
          title={canApproveCancellation ? "Pengajuan Pembatalan Online (Perlu ACC)" : "Status Pengajuan Pembatalan Saya"}
        />
      )}

      <DataTable columns={cols} data={sales} total={sales.length} page={1} pageSize={50} />

      <ReasonActionDialog
        open={Boolean(cancelTarget)}
        title={`Batalkan Faktur ${cancelTarget?.invoiceNumber ?? ""}?`}
        description={`${formatLabel(cancelTarget?.channel)} - ${cancelTarget?.customerName ?? ""} (${formatRupiah(cancelTarget?.totalAmount ?? 0)}).`}
        noteHint="Stok barang otomatis dikembalikan melalui mutasi Reversal dan faktur dikeluarkan dari piutang & laporan profit. Bila sudah ada pembayaran masuk, periksa menu Piutang / Pembayaran."
        confirmLabel="Batalkan Faktur"
        requireReason={true}
        reasonLabel="Alasan Pembatalan"
        onClose={() => setCancelTarget(null)}
        onConfirm={async (reason) => {
          if (!cancelTarget) return false;
          const res = await cancelSaleAction({ id: cancelTarget.id, reason });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Faktur penjualan dibatalkan & stok dikembalikan.");
          router.refresh();
          return true;
        }}
      />

      <ReasonActionDialog
        open={Boolean(requestTarget)}
        title={`Ajukan Pembatalan ${requestTarget?.invoiceNumber ?? ""}?`}
        description={`${requestTarget?.customerName ?? ""} (${requestTarget?.marketplaceOrderRef || "-"})`}
        noteHint="Pengajuan akan dikirim ke Boss / Admin Gudang. Stok baru kembali setelah pengajuan disetujui."
        confirmLabel="Kirim Pengajuan"
        confirmVariant="primary"
        requireReason={true}
        reasonLabel="Alasan Pengajuan Pembatalan"
        reasonPlaceholder="Contoh: Salah input jumlah pesanan / pembeli cancel di marketplace..."
        onClose={() => setRequestTarget(null)}
        onConfirm={async (reason) => {
          if (!requestTarget) return false;
          const res = await requestOnlineCancellationAction({ saleId: requestTarget.id, reason });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Pengajuan pembatalan berhasil dikirim ke Boss / Admin Gudang.");
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}

// --- 10. PIUTANG & PEMBAYARAN ---
export function ReceivablesAndPaymentView({
  receivables,
  payments,
  canDeletePayment = false,
}: {
  receivables: SaleDTO[];
  payments: PaymentDTO[];
  canDeletePayment?: boolean;
}) {
  const router = useRouter();
  const [saleId, setSaleId] = useState(receivables[0]?.id ?? "");
  const [paymentDate, setPaymentDate] = useState(getJakartaToday());
  const [amount, setAmount] = useState(String(receivables[0]?.remainingAmount ?? 0));
  const [method, setMethod] = useState<"TUNAI" | "TRANSFER_BANK" | "QRIS">("TRANSFER_BANK");
  const [deleteTarget, setDeleteTarget] = useState<PaymentDTO | null>(null);

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    const res = await recordPaymentAction({ saleId, paymentDate, amount: Number(amount), method });
    if (!res.ok) return toast.error(res.error.message);
    toast.success("Pembayaran piutang berhasil dicatat.");
    router.refresh();
  }

  const recCols: ColumnDef<SaleDTO>[] = [
    { accessorKey: "invoiceNumber", header: "No. Faktur" },
    { accessorKey: "customerName", header: "Pelanggan" },
    { accessorKey: "totalAmount", header: "Total Tagihan", cell: ({ row }) => formatRupiah(row.original.totalAmount) },
    { accessorKey: "paidAmount", header: "Sudah Dibayar", cell: ({ row }) => formatRupiah(row.original.paidAmount) },
    { accessorKey: "remainingAmount", header: "Sisa Piutang", cell: ({ row }) => <span className="font-semibold text-[#BB6D70] dark:text-[#EA9B9E]">{formatRupiah(row.original.remainingAmount)}</span> },
  ];

  const payCols: ColumnDef<PaymentDTO>[] = [
    { accessorKey: "paymentNumber", header: "No. Pembayaran" },
    { accessorKey: "paymentDate", header: "Tanggal", cell: ({ row }) => formatTanggal(row.original.paymentDate) },
    { accessorKey: "invoiceNumber", header: "Faktur" },
    { accessorKey: "customerName", header: "Pelanggan" },
    { accessorKey: "amount", header: "Nominal", cell: ({ row }) => formatRupiah(row.original.amount) },
    { accessorKey: "method", header: "Metode", cell: ({ row }) => formatLabel(row.original.method) },
    ...(canDeletePayment
      ? [{
          id: "actions",
          header: "Aksi",
          cell: ({ row }: { row: { original: PaymentDTO } }) => (
            <Button
              size="sm"
              variant="outline"
              className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326]"
              onClick={() => setDeleteTarget(row.original)}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Hapus
            </Button>
          ),
        }]
      : []),
  ];

  return (
    <div className="space-y-6">
      {receivables.length > 0 && (
        <Card className="border-[#E5E7EB] dark:border-[#334155] shadow-none">
          <CardHeader><CardTitle className="text-base">Catat Pelunasan / Cicilan Piutang</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handlePay} className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-2">
                <Label>Faktur Belum Lunas</Label>
                <select
                  value={saleId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSaleId(nextId);
                    const rec = receivables.find((r) => r.id === nextId);
                    if (rec) setAmount(String(rec.remainingAmount));
                  }}
                  className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm"
                >
                  {receivables.map((r) => (
                    <option key={r.id} value={r.id}>{r.invoiceNumber} {"\u2014"} {r.customerName} (Sisa: {formatRupiah(r.remainingAmount)})</option>
                  ))}
                </select>
              </div>
              <div><Label>Tanggal Bayar</Label><Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} required /></div>
              <div><Label>Nominal Bayar (Rp)</Label><CurrencyInput value={amount} onValueChange={(v) => setAmount(String(v))} required /></div>
              <div>
                <Label>Metode</Label>
                <select value={method} onChange={(e) => setMethod(e.target.value as "TUNAI" | "TRANSFER_BANK" | "QRIS")} className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm">
                  <option value="TRANSFER_BANK">Transfer Bank</option>
                  <option value="TUNAI">Tunai</option>
                  <option value="QRIS">QRIS</option>
                </select>
              </div>
              <div className="md:col-span-3 flex items-end justify-end"><Button type="submit" className="bg-[#638773]">Simpan Pembayaran</Button></div>
            </form>
          </CardContent>
        </Card>
      )}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-[#1F2937] dark:text-[#F1F5F9]">Daftar Piutang Belum Lunas</h2>
        <DataTable columns={recCols} data={receivables} total={receivables.length} page={1} pageSize={50} />
      </div>
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-[#1F2937] dark:text-[#F1F5F9]">Riwayat Pembayaran Masuk</h2>
        <DataTable columns={payCols} data={payments} total={payments.length} page={1} pageSize={30} />
      </div>

      <ReasonActionDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Pembayaran ${deleteTarget?.paymentNumber ?? ""}?`}
        description={`Faktur ${deleteTarget?.invoiceNumber ?? ""} - ${deleteTarget?.customerName ?? ""} sebesar ${formatRupiah(deleteTarget?.amount ?? 0)}.`}
        noteHint="Sisa piutang dan status pembayaran faktur terkait akan dihitung ulang secara otomatis."
        confirmLabel="Hapus Pembayaran"
        requireReason={true}
        reasonLabel="Alasan Penghapusan"
        onClose={() => setDeleteTarget(null)}
        onConfirm={async (reason) => {
          if (!deleteTarget) return false;
          const res = await deletePaymentAction({ id: deleteTarget.id, reason });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Pembayaran berhasil dihapus & sisa piutang diperbarui.");
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}

// --- 11. GAJI BULANAN (NON-HPP) & LAPORAN PROFIT ---
export function SalaryExpenseView({
  salaries,
  canDelete = false,
}: {
  salaries: MonthlySalaryDTO[];
  canDelete?: boolean;
}) {
  const router = useRouter();
  const today = getJakartaToday();
  const [monthKey, setMonthKey] = useState(today.slice(0, 7));
  const [paymentDate, setPaymentDate] = useState(today);
  const [totalAmount, setTotalAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<MonthlySalaryDTO | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const res = await saveMonthlySalaryAction({
      monthKey,
      paymentDate,
      totalAmount: Number(totalAmount || 0),
      notes,
    });
    if (!res.ok) return toast.error(res.error.message);
    toast.success("Total gaji bulanan berhasil disimpan.");
    router.refresh();
  }

  const cols: ColumnDef<MonthlySalaryDTO>[] = [
    { accessorKey: "monthKey", header: "Bulan Gaji" },
    {
      accessorKey: "paymentDate",
      header: "Tanggal Bayar",
      cell: ({ row }) =>
        row.original.paymentDate ? formatTanggal(row.original.paymentDate) : "-",
    },
    {
      accessorKey: "totalAmount",
      header: "Total Gaji Karyawan",
      cell: ({ row }) => formatRupiah(row.original.totalAmount),
    },
    {
      accessorKey: "notes",
      header: "Catatan",
      cell: ({ row }) => row.original.notes || "-",
    },
    { accessorKey: "recordedByName", header: "Dicatat Oleh" },
    {
      accessorKey: "updatedAt",
      header: "Diperbarui",
      cell: ({ row }) =>
        row.original.updatedAt ? formatTanggalWaktu(row.original.updatedAt) : "-",
    },
    ...(canDelete
      ? [{
          id: "actions",
          header: "Aksi",
          cell: ({ row }: { row: { original: MonthlySalaryDTO } }) => (
            <Button
              size="sm"
              variant="outline"
              className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326]"
              onClick={() => setDeleteTarget(row.original)}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Hapus
            </Button>
          ),
        }]
      : []),
  ];

  return (
    <div className="space-y-6">
      <Card className="border-[#E5E7EB] dark:border-[#334155] shadow-none">
        <CardHeader>
          <CardTitle className="text-base">Input Total Gaji Karyawan Per Bulan (Non-HPP)</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <Label>Bulan Gaji</Label>
              <Input
                type="month"
                value={monthKey}
                onChange={(e) => setMonthKey(e.target.value)}
                required
              />
            </div>
            <div>
              <Label>Tanggal Bayar</Label>
              <Input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Label>Total Gaji Bulanan (Rp)</Label>
              <CurrencyInput
                value={totalAmount}
                onValueChange={(v) => setTotalAmount(String(v))}
                placeholder="0"
                required
              />
            </div>
            <div>
              <Label>Catatan</Label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Gaji seluruh tim"
              />
            </div>
            <div className="md:col-span-2 lg:col-span-4 flex justify-end">
              <Button type="submit" className="bg-[#526D9B]">
                Simpan Gaji Bulanan
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <DataTable columns={cols} data={salaries} total={salaries.length} page={1} pageSize={20} />

      <ReasonActionDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Gaji Bulan ${deleteTarget?.monthKey ?? ""}?`}
        description={`Nominal ${formatRupiah(deleteTarget?.totalAmount ?? 0)} akan dihapus dari pengeluaran bulanan.`}
        noteHint="Laporan profit akan langsung dihitung ulang setelah data gaji dihapus."
        confirmLabel="Hapus Data Gaji"
        requireReason={true}
        reasonLabel="Alasan Penghapusan"
        onClose={() => setDeleteTarget(null)}
        onConfirm={async (reason) => {
          if (!deleteTarget) return false;
          const res = await deleteMonthlySalaryAction({ id: deleteTarget.id, reason });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Data gaji bulanan berhasil dihapus.");
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}

export function ProfitReportView({ rows, period }: { rows: ProfitReportRowDTO[]; period: string }) {
  const cols: ColumnDef<ProfitReportRowDTO>[] = [
    { accessorKey: "periodLabel", header: "Periode" },
    { accessorKey: "totalSales", header: "Total Penjualan", cell: ({ row }) => formatRupiah(row.original.totalSales) },
    { accessorKey: "rawMaterialPayments", header: "Pembayaran Bahan Mentah", cell: ({ row }) => formatRupiah(row.original.rawMaterialPayments) },
    { accessorKey: "salaryExpense", header: "Gaji Karyawan", cell: ({ row }) => formatRupiah(row.original.salaryExpense) },
    {
      accessorKey: "netProfit",
      header: "Profit Bersih",
      cell: ({ row }) => (
        <span className={row.original.netProfit >= 0 ? "font-bold text-[#638773] dark:text-[#86C7A3]" : "font-bold text-[#BB6D70] dark:text-[#EA9B9E]"}>
          {formatRupiah(row.original.netProfit)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button asChild variant={period === "DAILY" ? "default" : "outline"} size="sm"><a href="?period=DAILY">Harian</a></Button>
          <Button asChild variant={period === "WEEKLY" ? "default" : "outline"} size="sm"><a href="?period=WEEKLY">Mingguan</a></Button>
          <Button asChild variant={period === "MONTHLY" ? "default" : "outline"} size="sm"><a href="?period=MONTHLY">Bulanan</a></Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <a href={`/api/reports/export?period=${period}&format=csv`}><FileSpreadsheet className="mr-2 h-4 w-4 text-[#638773] dark:text-[#86C7A3]" /> Export Excel (CSV)</a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={`/api/reports/export?period=${period}&format=pdf`} target="_blank" rel="noreferrer"><Printer className="mr-2 h-4 w-4 text-[#526D9B] dark:text-[#93B4E6]" /> Export / Cetak PDF</a>
          </Button>
        </div>
      </div>
      <DataTable columns={cols} data={rows} total={rows.length} page={1} pageSize={50} />
    </div>
  );
}

export function WarehouseOfflineReportView({
  rows,
  period,
}: {
  rows: WarehouseOfflineReportRowDTO[];
  period: string;
}) {
  const cols: ColumnDef<WarehouseOfflineReportRowDTO>[] = [
    { accessorKey: "periodLabel", header: "Periode" },
    { accessorKey: "offlineSales", header: "Penjualan Offline", cell: ({ row }) => formatRupiah(row.original.offlineSales) },
    { accessorKey: "rawMaterialPayments", header: "Pembayaran Bahan Mentah", cell: ({ row }) => formatRupiah(row.original.rawMaterialPayments) },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button asChild variant={period === "DAILY" ? "default" : "outline"} size="sm"><a href="?period=DAILY">Harian</a></Button>
          <Button asChild variant={period === "WEEKLY" ? "default" : "outline"} size="sm"><a href="?period=WEEKLY">Mingguan</a></Button>
          <Button asChild variant={period === "MONTHLY" ? "default" : "outline"} size="sm"><a href="?period=MONTHLY">Bulanan</a></Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <a href={`/api/reports/export?period=${period}&format=csv&scope=offline`}><FileSpreadsheet className="mr-2 h-4 w-4 text-[#638773] dark:text-[#86C7A3]" /> Export Excel (CSV)</a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={`/api/reports/export?period=${period}&format=pdf&scope=offline`} target="_blank" rel="noreferrer"><Printer className="mr-2 h-4 w-4 text-[#526D9B] dark:text-[#93B4E6]" /> Export / Cetak PDF</a>
          </Button>
        </div>
      </div>
      <DataTable columns={cols} data={rows} total={rows.length} page={1} pageSize={50} />
    </div>
  );
}

// --- 12. USERS & AUDIT LOG ---
export function UserListView({
  users,
  canDelete = false,
}: {
  users: UserDTO[];
  canDelete?: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"ADMIN_GUDANG" | "ADMIN_ONLINE_A" | "ADMIN_ONLINE_B" | "BOSS">("ADMIN_GUDANG");
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UserDTO | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const res = await createUserAction({ name, username, email, password, role });
    setSubmitting(false);
    if (!res.ok) return toast.error(res.error.message);
    toast.success("Akun pengguna baru berhasil dibuat.");
    setName(""); setUsername(""); setEmail(""); setPassword("");
    router.refresh();
  }

  const cols: ColumnDef<UserDTO>[] = [
    { accessorKey: "name", header: "Nama Lengkap" },
    { accessorKey: "username", header: "Username" },
    { accessorKey: "email", header: "Email" },
    {
      accessorKey: "role",
      header: "Role Akses",
      cell: ({ row }) => <Badge variant="outline" className="bg-[#E8EEF8] dark:bg-[#243248] text-[#526D9B] dark:text-[#93B4E6] border-none">{formatLabel(row.original.role)}</Badge>,
    },
    {
      accessorKey: "isActive",
      header: "Status",
      cell: ({ row }) => (
        <Badge className={row.original.isActive ? "bg-[#DDEBE3] dark:bg-[#1E3A2F] text-[#638773] dark:text-[#86C7A3] border-none" : "bg-[#F4DFDF] dark:bg-[#3F2326] text-[#BB6D70] dark:text-[#EA9B9E] border-none"}>
          {row.original.isActive ? "Aktif" : "Nonaktif"}
        </Badge>
      ),
    },
    {
      id: "actions",
      header: "Aksi",
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              const res = await toggleUserStatusAction(row.original.id, !row.original.isActive);
              if (!res.ok) toast.error(res.error.message);
              else {
                toast.success("Status akun diperbarui.");
                router.refresh();
              }
            }}
          >
            {row.original.isActive ? "Nonaktifkan" : "Aktifkan"}
          </Button>
          {canDelete && (
            <Button
              size="sm"
              variant="outline"
              className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326]"
              onClick={() => setDeleteTarget(row.original)}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Hapus
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card className="border-[#E5E7EB] dark:border-[#334155] shadow-none">
        <CardHeader><CardTitle className="text-base">Tambah Pengguna &amp; Hak Akses Baru</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><Label>Nama Lengkap</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Rizky Pratama" required /></div>
            <div><Label>Username Login</Label><Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="gudang1" required /></div>
            <div><Label>Email</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="gudang@priangansentosa.co.id" required /></div>
            <div><Label>Password Awal</Label><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimal 6 karakter" required /></div>
            <div>
              <Label>Role / Jabatan</Label>
              <select value={role} onChange={(e) => setRole(e.target.value as "ADMIN_GUDANG" | "ADMIN_ONLINE_A" | "ADMIN_ONLINE_B" | "BOSS")} className="w-full h-9 rounded-md border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] dark:text-[#F1F5F9] px-3 text-sm">
                <option value="ADMIN_GUDANG">Admin Gudang (Pabrik, Stok &amp; Offline)</option>
                <option value="ADMIN_ONLINE_A">Admin Online A</option>
                <option value="ADMIN_ONLINE_B">Admin Online B</option>
                <option value="BOSS">Boss (Manajemen Penuh)</option>
              </select>
            </div>
            <div className="flex items-end justify-end">
              <Button type="submit" disabled={submitting} className="bg-[#526D9B] hover:bg-[#435b84] dark:hover:bg-[#6482B5]">
                <Plus className="mr-2 h-4 w-4" /> Simpan Pengguna
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <DataTable columns={cols} data={users} total={users.length} page={1} pageSize={20} />

      <ReasonActionDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Akun ${deleteTarget?.username ?? ""}?`}
        description={`${deleteTarget?.name ?? ""} (${deleteTarget?.role ?? ""}) akan dihapus permanen.`}
        noteHint="Sistem melarang penghapusan akun sendiri atau akun BOSS aktif terakhir."
        confirmLabel="Hapus Akun"
        requireReason={false}
        reasonLabel="Alasan Penghapusan"
        onClose={() => setDeleteTarget(null)}
        onConfirm={async (reason) => {
          if (!deleteTarget) return false;
          const res = await deleteUserAction({ id: deleteTarget.id, reason: reason || undefined });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Akun pengguna berhasil dihapus.");
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}

export function AuditLogView({ logs }: { logs: AuditLogDTO[] }) {
  const cols: ColumnDef<AuditLogDTO>[] = [
    { accessorKey: "createdAt", header: "Waktu", cell: ({ row }) => formatTanggalWaktu(row.original.createdAt) },
    { accessorKey: "actorName", header: "Pengguna" },
    { accessorKey: "actorRole", header: "Role", cell: ({ row }) => formatLabel(row.original.actorRole) },
    { accessorKey: "module", header: "Modul", cell: ({ row }) => formatLabel(row.original.module) },
    { accessorKey: "action", header: "Aksi", cell: ({ row }) => formatLabel(row.original.action) },
    { accessorKey: "newValue", header: "Detail Perubahan", cell: ({ row }) => row.original.newValue ?? "-" },
  ];
  return <DataTable columns={cols} data={logs} total={logs.length} page={1} pageSize={30} />;
}

// --- 13. HASIL TRANSAKSI ONLINE (READ-ONLY UNTUK ADMIN GUDANG) ---
export interface OnlineSaleWarehouseRow {
  id: string;
  invoiceNumber: string;
  saleDate: string;
  channel: "ONLINE_A" | "ONLINE_B";
  customerName: string;
  marketplaceOrderRef?: string;
  itemsSummary: string;
  totalQty: number;
  orderStatus: SaleDTO["orderStatus"];
  paymentStatus: SaleDTO["paymentStatus"];
}

export function OnlineSalesReadOnlyView({
  sales,
  cancellationRequests,
  canApproveCancellation = false,
}: {
  sales: OnlineSaleWarehouseRow[];
  cancellationRequests?: CancellationRequestDTO[];
  canApproveCancellation?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [channelFilter, setChannelFilter] = useState<"ALL" | "ONLINE_A" | "ONLINE_B">("ALL");

  const filtered = sales.filter((s) => {
    if (channelFilter !== "ALL" && s.channel !== channelFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.invoiceNumber.toLowerCase().includes(q) ||
      s.customerName.toLowerCase().includes(q) ||
      (s.marketplaceOrderRef ?? "").toLowerCase().includes(q) ||
      s.itemsSummary.toLowerCase().includes(q)
    );
  });

  const orderStatusClass = (status: SaleDTO["orderStatus"]) => {
    switch (status) {
      case "COMPLETED": return "bg-[#DDEBE3] dark:bg-[#1E3A2F] text-[#638773] dark:text-[#86C7A3] border-none";
      case "SHIPPED":
      case "PACKED": return "bg-[#E8EEF8] dark:bg-[#243248] text-[#526D9B] dark:text-[#93B4E6] border-none";
      case "CANCELLED": return "bg-[#F4DFDF] dark:bg-[#3F2326] text-[#BB6D70] dark:text-[#EA9B9E] border-none";
      default: return "bg-[#F5E7D4] dark:bg-[#3B2F1D] text-[#C28B50] dark:text-[#E5B87B] border-none";
    }
  };

  const cols: ColumnDef<OnlineSaleWarehouseRow>[] = [
    { accessorKey: "invoiceNumber", header: "No. Faktur" },
    { accessorKey: "saleDate", header: "Tanggal", cell: ({ row }) => formatTanggal(row.original.saleDate) },
    {
      accessorKey: "channel",
      header: "Gudang",
      cell: ({ row }) => (
        <Badge variant="outline" className="bg-[#E8EEF8] dark:bg-[#243248] text-[#526D9B] dark:text-[#93B4E6] border-none">
          {formatLabel(row.original.channel)}
        </Badge>
      ),
    },
    {
      accessorKey: "marketplaceOrderRef",
      header: "No. Pesanan",
      cell: ({ row }) => row.original.marketplaceOrderRef || "-",
    },
    { accessorKey: "itemsSummary", header: "Produk" },
    {
      accessorKey: "totalQty",
      header: "Qty",
      cell: ({ row }) => <span className="font-semibold">{row.original.totalQty}</span>,
    },
    {
      accessorKey: "orderStatus",
      header: "Status Pesanan",
      cell: ({ row }) => (
        <Badge className={orderStatusClass(row.original.orderStatus)}>
          {formatLabel(row.original.orderStatus)}
        </Badge>
      ),
    },
    {
      accessorKey: "paymentStatus",
      header: "Status Bayar",
      cell: ({ row }) => (
        <Badge
          className={
            row.original.paymentStatus === "PAID"
              ? "bg-[#DDEBE3] dark:bg-[#1E3A2F] text-[#638773] dark:text-[#86C7A3] border-none"
              : "bg-[#F5E7D4] dark:bg-[#3B2F1D] text-[#C28B50] dark:text-[#E5B87B] border-none"
          }
        >
          {formatLabel(row.original.paymentStatus)}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {cancellationRequests && (
        <CancellationRequestsPanel
          requests={cancellationRequests}
          canApprove={canApproveCancellation}
          title="Pengajuan Pembatalan dari Admin Online (A & B)"
        />
      )}

      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant={channelFilter === "ALL" ? "default" : "outline"} onClick={() => setChannelFilter("ALL")}>
            Semua Gudang
          </Button>
          <Button type="button" size="sm" variant={channelFilter === "ONLINE_A" ? "default" : "outline"} onClick={() => setChannelFilter("ONLINE_A")}>
            Online A
          </Button>
          <Button type="button" size="sm" variant={channelFilter === "ONLINE_B" ? "default" : "outline"} onClick={() => setChannelFilter("ONLINE_B")}>
            Online B
          </Button>
        </div>
        <DataTable
          columns={cols}
          data={filtered}
          total={filtered.length}
          page={1}
          pageSize={50}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Cari faktur, no. pesanan, pembeli, atau produk..."
        />
      </div>
    </div>
  );
}


// --- MASTER JENIS MARKETPLACE ---
export function MarketplaceCategoryView({
  items,
  canDelete = false,
}: {
  items: MarketplaceCategoryDTO[];
  canDelete?: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<MarketplaceCategoryDTO | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const res = await createMarketplaceCategoryAction(name);
    if (!res.ok) return toast.error(res.error.message);
    toast.success("Jenis marketplace ditambahkan.");
    setName("");
    router.refresh();
  }

  async function handleToggle(item: MarketplaceCategoryDTO) {
    const res = await toggleMarketplaceCategoryAction({ id: item.id, isActive: !item.isActive });
    if (!res.ok) return toast.error(res.error.message);
    toast.success(item.isActive ? "Marketplace dinonaktifkan." : "Marketplace diaktifkan.");
    router.refresh();
  }

  const cols: ColumnDef<MarketplaceCategoryDTO>[] = [
    { accessorKey: "name", header: "Nama Marketplace" },
    {
      accessorKey: "isActive",
      header: "Status",
      cell: ({ row }) => (row.original.isActive ? "Aktif" : "Nonaktif"),
    },
    {
      id: "actions",
      header: "Aksi",
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleToggle(row.original)}
          >
            {row.original.isActive ? "Nonaktifkan" : "Aktifkan"}
          </Button>
          {canDelete && (
            <Button
              size="sm"
              variant="outline"
              className="border-[#BB6D70] dark:border-[#8C4D51] text-[#BB6D70] dark:text-[#EA9B9E] hover:bg-[#F4DFDF] dark:hover:bg-[#3F2326]"
              onClick={() => setDeleteTarget(row.original)}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Hapus
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card className="border-[#E5E7EB] dark:border-[#334155] shadow-none">
        <CardHeader><CardTitle className="text-base">Tambah Jenis Marketplace</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="flex gap-3">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Shopee, Tokopedia, TikTok Shop"
              className="max-w-md"
              required
            />
            <Button type="submit" className="bg-[#526D9B]">Tambah</Button>
          </form>
        </CardContent>
      </Card>
      <DataTable columns={cols} data={items} total={items.length} page={1} pageSize={50} />
      <ReasonActionDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Marketplace "${deleteTarget?.name ?? ""}"?`}
        description="Data transaksi lama tetap aman. Jika marketplace masih dipakai sementara, Anda juga bisa memilih Nonaktifkan."
        confirmLabel="Hapus Permanen"
        requireReason={false}
        reasonLabel="Alasan Penghapusan"
        onClose={() => setDeleteTarget(null)}
        onConfirm={async (reason) => {
          if (!deleteTarget) return false;
          const res = await deleteMarketplaceCategoryAction({ id: deleteTarget.id, reason: reason || undefined });
          if (!res.ok) {
            toast.error(res.error.message);
            return false;
          }
          toast.success("Jenis marketplace berhasil dihapus.");
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}