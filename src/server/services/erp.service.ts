import { formatLabel } from "@/lib/utils";
import bcrypt from "bcryptjs";
import "server-only";
import { UnitOfWork } from "@/server/uow";
import {
  MasterDataRepository, InventoryRepository, OperationsRepository,
  SalesAndFinanceRepository, AuditLogRepository
} from "@/server/repositories/contracts/erp.repositories";
import { UserRepository } from "@/server/repositories/contracts/user.repository";
import {
  UserRole, StockLocationCode, SalesChannel, DashboardSummaryDTO, ProfitReportRowDTO, WarehouseOfflineReportRowDTO, SaleDTO
} from "@/types/dto";
import { AppError } from "@/lib/errors";

export interface ActorContext {
  userId: string;
  userName: string;
  role: UserRole;
}

export class ErpService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly masterRepo: MasterDataRepository,
    private readonly invRepo: InventoryRepository,
    private readonly opsRepo: OperationsRepository,
    private readonly salesRepo: SalesAndFinanceRepository,
    private readonly userRepo: UserRepository,
    private readonly auditRepo: AuditLogRepository
  ) {}

  private docNo(prefix: string): string {
    const d = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const rnd = Math.floor(Math.random() * 900 + 100);
    return `${prefix}-${d}-${rnd}`;
  }

  private appendCancelNote(existing: string | undefined, actorName: string, reason: string): string {
    const stamp = `[DIBATALKAN oleh ${actorName}: ${reason}]`;
    return existing && existing.trim() ? `${existing.trim()} | ${stamp}` : stamp;
  }

  private ensureReason(reason: string): string {
    const clean = reason.trim();
    if (clean.length < 3) {
      throw new AppError("VALIDATION_ERROR", "Alasan pembatalan minimal 3 karakter.");
    }
    return clean;
  }

  // --- MANAJEMEN PENGGUNA ---
  async createUser(actor: ActorContext, input: {
    name: string; username: string; email: string; password: string; role: UserRole;
  }) {
    const existing = await this.userRepo.findByIdentifier(input.username);
    if (existing) throw new AppError("DUPLICATE_CODE", "Username sudah digunakan.");
    const existingEmail = await this.userRepo.findByIdentifier(input.email);
    if (existingEmail) throw new AppError("DUPLICATE_CODE", "Email sudah digunakan.");

    const passwordHash = await bcrypt.hash(input.password, 10);
    const created = await this.userRepo.createUser({
      name: input.name,
      username: input.username,
      email: input.email,
      passwordHash,
      role: input.role,
    });
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_users", action: "CREATE_USER", entityId: created.id,
      newValue: created.username + " (" + created.role + ")",
      createdAt: new Date().toISOString(),
    });
    return created;
  }

  async toggleUserStatus(actor: ActorContext, id: string, isActive: boolean) {
    if (actor.userId === id && !isActive) {
      throw new AppError("INVALID_STATE", "Anda tidak dapat menonaktifkan akun Anda sendiri.");
    }
    const updated = await this.userRepo.updateUserStatus(id, isActive);
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_users", action: isActive ? "ACTIVATE_USER" : "DEACTIVATE_USER",
      entityId: id, newValue: "isActive=" + isActive, createdAt: new Date().toISOString(),
    });
    return updated;
  }

  // --- MASTER DATA ---
  async createProduct(actor: ActorContext, input: {
    code: string; name: string; category: string; unit: string;
    defaultPrice: number; minStock: number; onlineChannel: "ONLINE_A" | "ONLINE_B" | "NONE";
  }) {
    const existing = await this.masterRepo.listProducts({ page: 1, pageSize: 500, search: input.code });
    if (existing.items.some((p) => p.code.toLowerCase() === input.code.trim().toLowerCase())) {
      throw new AppError("DUPLICATE_CODE", `Kode produk '${input.code}' sudah terdaftar.`);
    }
    const created = await this.masterRepo.createProduct({ ...input, isActive: true });
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_products", action: "CREATE_PRODUCT", entityId: created.id,
      newValue: `${created.code} - ${created.name} (Rp ${created.defaultPrice})`,
      createdAt: new Date().toISOString(),
    });
    return created;
  }

  async toggleProductStatus(actor: ActorContext, id: string, isActive: boolean) {
    const updated = await this.masterRepo.updateProduct(id, { isActive });
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_products", action: isActive ? "ACTIVATE_PRODUCT" : "DEACTIVATE_PRODUCT",
      entityId: id, newValue: `isActive=${isActive}`, createdAt: new Date().toISOString(),
    });
    return updated;
  }

  async createMaterial(actor: ActorContext, input: {
    code: string; name: string; materialType: "BAHAN_BAKU" | "BAHAN_PELENGKAP";
    category: string; unit: string; minStock: number;
  }) {
    const existing = await this.masterRepo.listMaterials({ page: 1, pageSize: 500, search: input.code });
    if (existing.items.some((m) => m.code.toLowerCase() === input.code.trim().toLowerCase())) {
      throw new AppError("DUPLICATE_CODE", `Kode bahan '${input.code}' sudah terdaftar.`);
    }
    const created = await this.masterRepo.createMaterial({ ...input, isActive: true });
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_materials", action: "CREATE_MATERIAL", entityId: created.id,
      newValue: `${created.code} - ${created.name}`, createdAt: new Date().toISOString(),
    });
    return created;
  }

  async toggleMaterialStatus(actor: ActorContext, id: string, isActive: boolean) {
    return this.masterRepo.updateMaterial(id, { isActive });
  }

  async createSupplier(actor: ActorContext, input: { name: string; contact: string; address: string; notes?: string }) {
    const created = await this.masterRepo.createSupplier({ ...input, isActive: true });
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_suppliers", action: "CREATE_SUPPLIER", entityId: created.id,
      newValue: created.name, createdAt: new Date().toISOString(),
    });
    return created;
  }

  async createCustomer(actor: ActorContext, input: { name: string; contact: string; address: string; creditLimit?: number; notes?: string }) {
    const created = await this.masterRepo.createCustomer({ ...input, isActive: true });
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_customers", action: "CREATE_CUSTOMER", entityId: created.id,
      newValue: created.name, createdAt: new Date().toISOString(),
    });
    return created;
  }

  async createQcDefectCategory(actor: ActorContext, name: string) {
    const created = await this.masterRepo.createQcDefectCategory(name);
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_qc_defects", action: "CREATE_QC_DEFECT", entityId: created.id,
      newValue: name, createdAt: new Date().toISOString(),
    });
    return created;
  }

  async createMarketplaceCategory(actor: ActorContext, name: string) {
    const cleanName = name.trim();
    const created = await this.masterRepo.createMarketplaceCategory(cleanName);
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_marketplaces", action: "CREATE_MARKETPLACE", entityId: created.id,
      newValue: cleanName, createdAt: new Date().toISOString(),
    });
    return created;
  }

  async toggleMarketplaceCategory(actor: ActorContext, id: string, isActive: boolean) {
    const existing = (await this.masterRepo.listMarketplaceCategories()).find((m) => m.id === id);
    if (!existing) throw new AppError("NOT_FOUND", "Jenis marketplace tidak ditemukan.");
    const updated = await this.masterRepo.toggleMarketplaceCategory(id, isActive);
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_marketplaces", action: "TOGGLE_MARKETPLACE", entityId: id,
      oldValue: `${existing.name} (${existing.isActive ? "Aktif" : "Nonaktif"})`,
      newValue: `${updated.name} (${updated.isActive ? "Aktif" : "Nonaktif"})`,
      createdAt: new Date().toISOString(),
    });
    return updated;
  }

  // --- SALDO AWAL STOK ---
  async postOpeningBalance(actor: ActorContext, input: {
    itemType: "MATERIAL" | "PRODUCT";
    itemId: string;
    locationCode: StockLocationCode;
    qty: number;
    notes?: string;
  }) {
    if (actor.role === "ADMIN_GUDANG") {
      if (input.itemType !== "MATERIAL") {
        throw new AppError("FORBIDDEN", "Admin Gudang hanya dapat menginput stok bahan.");
      }
      if (
        input.locationCode !== "GUDANG_BAHAN_BAKU" &&
        input.locationCode !== "GUDANG_BAHAN_PELENGKAP"
      ) {
        throw new AppError(
          "FORBIDDEN",
          "Admin Gudang hanya dapat menginput stok ke Gudang Bahan Baku atau Gudang Bahan Pelengkap."
        );
      }
    }

    return this.uow.runInTransaction(async (tx) => {
      const refNumber = this.docNo("OPB");
      if (input.itemType === "MATERIAL") {
        const mat = await this.masterRepo.getMaterialById(input.itemId);
        if (!mat || (actor.role === "ADMIN_GUDANG" && !mat.isActive)) {
          throw new AppError("NOT_FOUND", "Bahan tidak aktif atau tidak ditemukan di master.");
        }
        if (actor.role === "ADMIN_GUDANG") {
          const expectedLocation: StockLocationCode =
            mat.materialType === "BAHAN_BAKU" ? "GUDANG_BAHAN_BAKU" : "GUDANG_BAHAN_PELENGKAP";
          if (input.locationCode !== expectedLocation) {
            throw new AppError(
              "VALIDATION_ERROR",
              `Lokasi bahan ${mat.code} harus ${expectedLocation}.`
            );
          }
        }
        const bal = await this.invRepo.upsertBalanceDelta({
          itemType: "MATERIAL", itemId: mat.id, itemCode: mat.code, itemName: mat.name,
          unit: mat.unit, locationCode: input.locationCode, deltaPhysical: input.qty, minStock: mat.minStock,
        }, tx);
        await this.invRepo.appendMovement({
          movementDate: new Date().toISOString(), itemType: "MATERIAL", itemId: mat.id,
          itemCode: mat.code, itemName: mat.name, locationCode: input.locationCode,
          direction: "IN", qty: input.qty, balanceAfter: bal.physicalQty,
          refType: "OPENING_BALANCE", refNumber, notes: input.notes ?? "Saldo awal stok", actorName: actor.userName,
        }, tx);
        await this.auditRepo.appendLog({
          actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
          module: "opening_balance", action: "POST_OPENING_BALANCE", entityId: mat.id,
          newValue: `${refNumber}: ${mat.code} +${input.qty} ${mat.unit} (${input.locationCode})`,
          createdAt: new Date().toISOString(),
        }, tx);
        return bal;
      } else {
        const prd = await this.masterRepo.getProductById(input.itemId);
        if (!prd) throw new AppError("NOT_FOUND", "Produk tidak ditemukan di master.");
        const bal = await this.invRepo.upsertBalanceDelta({
          itemType: "PRODUCT", itemId: prd.id, itemCode: prd.code, itemName: prd.name,
          unit: prd.unit, locationCode: input.locationCode, deltaPhysical: input.qty,
          minStock: prd.minStock, onlineChannel: prd.onlineChannel,
        }, tx);
        await this.invRepo.appendMovement({
          movementDate: new Date().toISOString(), itemType: "PRODUCT", itemId: prd.id,
          itemCode: prd.code, itemName: prd.name, locationCode: input.locationCode,
          direction: "IN", qty: input.qty, balanceAfter: bal.physicalQty,
          refType: "OPENING_BALANCE", refNumber, notes: input.notes ?? "Saldo awal stok", actorName: actor.userName,
        }, tx);
        return bal;
      }
    });
  }

  // --- PENERIMAAN BAHAN ---
  async postMaterialReceipt(actor: ActorContext, input: {
    receiptDate: string; supplierId: string; materialId: string;
    qty: number; unitPrice: number; externalDocNumber: string; notes?: string;
  }) {
    return this.uow.runInTransaction(async (tx) => {
      const suppliers = await this.masterRepo.listSuppliers({ page: 1, pageSize: 500 });
      const supplier = suppliers.items.find((s) => s.id === input.supplierId);
      if (!supplier) throw new AppError("NOT_FOUND", "Supplier tidak ditemukan.");

      const material = await this.masterRepo.getMaterialById(input.materialId);
      if (!material || !material.isActive) throw new AppError("NOT_FOUND", "Bahan tidak aktif atau tidak ditemukan.");

      const locationCode: StockLocationCode =
        material.materialType === "BAHAN_BAKU" ? "GUDANG_BAHAN_BAKU" : "GUDANG_BAHAN_PELENGKAP";

      const receiptNumber = this.docNo("GR");
      const receipt = await this.opsRepo.createReceipt({
        receiptNumber,
        receiptDate: new Date(input.receiptDate).toISOString(),
        supplierId: supplier.id,
        supplierName: supplier.name,
        materialId: material.id,
        materialCode: material.code,
        materialName: material.name,
        materialType: material.materialType,
        unit: material.unit,
        qty: input.qty,
        unitPrice: input.unitPrice,
        totalAmount: input.qty * input.unitPrice,
        externalDocNumber: input.externalDocNumber,
        notes: input.notes,
        status: "POSTED",
        createdByName: actor.userName,
      }, tx);

      const bal = await this.invRepo.upsertBalanceDelta({
        itemType: "MATERIAL", itemId: material.id, itemCode: material.code, itemName: material.name,
        unit: material.unit, locationCode, deltaPhysical: input.qty, minStock: material.minStock,
      }, tx);

      await this.invRepo.appendMovement({
        movementDate: receipt.receiptDate, itemType: "MATERIAL", itemId: material.id,
        itemCode: material.code, itemName: material.name, locationCode,
        direction: "IN", qty: input.qty, balanceAfter: bal.physicalQty,
        refType: "MATERIAL_RECEIPT", refNumber: receiptNumber, notes: `SJ: ${input.externalDocNumber}`, actorName: actor.userName,
      }, tx);

      return receipt;
    });
  }

  // --- PENGELUARAN BAHAN & PRODUKSI ---
  async postProduction(actor: ActorContext, input: {
    productionDate: string;
    batchCode: string;
    productId: string;
    targetQty: number;
    actualQty: number;
    materials: Array<{ materialId: string; qtyUsed: number }>;
    notes?: string;
  }) {
    if (!input.materials || input.materials.length === 0) {
      throw new AppError("VALIDATION_ERROR", "Minimal pilih 1 jenis bahan terpakai.");
    }

    const seenMaterialIds = new Set<string>();
    for (const row of input.materials) {
      if (seenMaterialIds.has(row.materialId)) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Ada bahan yang dipilih lebih dari sekali. Gabungkan jumlahnya pada satu baris."
        );
      }
      seenMaterialIds.add(row.materialId);
    }

    return this.uow.runInTransaction(async (tx) => {
      const product = await this.masterRepo.getProductById(input.productId);
      if (!product || !product.isActive) throw new AppError("NOT_FOUND", "Produk tidak aktif.");

      // Validasi seluruh bahan & kecukupan stok sebelum memotong stok
      const resolvedMaterials: Array<{
        material: {
          id: string;
          code: string;
          name: string;
          materialType: "BAHAN_BAKU" | "BAHAN_PELENGKAP";
          unit: string;
          minStock: number;
          isActive: boolean;
        };
        locationCode: StockLocationCode;
        qtyUsed: number;
      }> = [];

      for (const row of input.materials) {
        const material = await this.masterRepo.getMaterialById(row.materialId);
        if (!material || !material.isActive) {
          throw new AppError("NOT_FOUND", "Salah satu bahan tidak aktif atau tidak ditemukan.");
        }
        const matLoc: StockLocationCode =
          material.materialType === "BAHAN_BAKU" ? "GUDANG_BAHAN_BAKU" : "GUDANG_BAHAN_PELENGKAP";

        const currentBal = await this.invRepo.getBalance("MATERIAL", material.id, matLoc);
        const available = currentBal?.availableQty ?? 0;
        if (available < row.qtyUsed) {
          throw new AppError(
            "INSUFFICIENT_STOCK",
            `Stok ${material.name} tidak mencukupi (Tersedia: ${available} ${material.unit}, Dibutuhkan: ${row.qtyUsed} ${material.unit}).`
          );
        }
        resolvedMaterials.push({ material, locationCode: matLoc, qtyUsed: row.qtyUsed });
      }

      const productionNumber = this.docNo("PRD");
      const movementDate = new Date(input.productionDate).toISOString();
      const materialsUsed: Array<{
        materialId: string;
        materialCode: string;
        materialName: string;
        unit: string;
        qtyUsed: number;
      }> = [];

      for (const entry of resolvedMaterials) {
        const { material, locationCode, qtyUsed } = entry;
        const updatedBal = await this.invRepo.upsertBalanceDelta({
          itemType: "MATERIAL",
          itemId: material.id,
          itemCode: material.code,
          itemName: material.name,
          unit: material.unit,
          locationCode,
          deltaPhysical: -qtyUsed,
          minStock: material.minStock,
        }, tx);

        await this.invRepo.appendMovement({
          movementDate,
          itemType: "MATERIAL",
          itemId: material.id,
          itemCode: material.code,
          itemName: material.name,
          locationCode,
          direction: "OUT",
          qty: qtyUsed,
          balanceAfter: updatedBal.physicalQty,
          refType: "MATERIAL_ISSUE",
          refNumber: productionNumber,
          notes: `Batch ${input.batchCode}`,
          actorName: actor.userName,
        }, tx);

        materialsUsed.push({
          materialId: material.id,
          materialCode: material.code,
          materialName: material.name,
          unit: material.unit,
          qtyUsed,
        });
      }

      return this.opsRepo.createProduction({
        productionNumber,
        productionDate: movementDate,
        batchCode: input.batchCode,
        productId: product.id,
        productCode: product.code,
        productName: product.name,
        unit: product.unit,
        targetQty: input.targetQty,
        actualQty: input.actualQty,
        materialsUsed,
        picName: actor.userName,
        notes: input.notes,
        status: "POSTED",
        qcCompleted: false,
      }, tx);
    });
  }

  // --- QUALITY CONTROL (WAJIB: diperiksa = OK + NG) ---
  async approveQcInspection(actor: ActorContext, input: {
    inspectionDate: string; productionId: string; inspectedQty: number;
    okQty: number; ngQty: number; defectCategoryId?: string; notes?: string;
  }) {
    if (input.okQty + input.ngQty !== input.inspectedQty) {
      throw new AppError(
        "VALIDATION_ERROR",
        `Jumlah diperiksa (${input.inspectedQty}) harus sama dengan OK (${input.okQty}) + NG (${input.ngQty}).`
      );
    }

    return this.uow.runInTransaction(async (tx) => {
      const prod = await this.opsRepo.getProductionById(input.productionId);
      if (!prod) throw new AppError("NOT_FOUND", "Dokumen produksi tidak ditemukan.");
      if (prod.qcCompleted) throw new AppError("INVALID_STATE", "Batch produksi ini sudah disahkan QC.");
      if (input.inspectedQty !== prod.actualQty) {
        throw new AppError(
          "VALIDATION_ERROR",
          `Jumlah diperiksa (${input.inspectedQty}) harus sama dengan hasil produksi batch (${prod.actualQty}).`
        );
      }

      const product = await this.masterRepo.getProductById(prod.productId);
      if (!product) throw new AppError("NOT_FOUND", "Produk tidak ditemukan.");

      const inspectionIso = new Date(input.inspectionDate);
      if (Number.isNaN(inspectionIso.getTime())) {
        throw new AppError("VALIDATION_ERROR", "Tanggal inspeksi QC tidak valid.");
      }

      let defectCategoryName: string | undefined;
      if (input.ngQty > 0) {
        if (!input.defectCategoryId) {
          throw new AppError("VALIDATION_ERROR", "Kategori cacat wajib dipilih jika terdapat barang NG.");
        }
        const cats = await this.masterRepo.listQcDefectCategories();
        const matched = cats.find((c) => c.id === input.defectCategoryId);
        if (!matched) {
          throw new AppError("VALIDATION_ERROR", "Kategori cacat QC tidak ditemukan.");
        }
        defectCategoryName = matched.name;
      }

      const qcNumber = this.docNo("QC");
      const qcDoc = await this.opsRepo.createQcInspection({
        qcNumber,
        inspectionDate: inspectionIso.toISOString(),
        productionId: prod.id,
        productionNumber: prod.productionNumber,
        batchCode: prod.batchCode,
        productId: product.id,
        productCode: product.code,
        productName: product.name,
        inspectedQty: input.inspectedQty,
        okQty: input.okQty,
        ngQty: input.ngQty,
        defectCategoryId: input.defectCategoryId,
        defectCategoryName,
        inspectorName: actor.userName,
        notes: input.notes,
        status: "POSTED",
      }, tx);

      if (input.okQty > 0) {
        const okBal = await this.invRepo.upsertBalanceDelta({
          itemType: "PRODUCT", itemId: product.id, itemCode: product.code, itemName: product.name,
          unit: product.unit, locationCode: "GUDANG_BARANG_JADI_OK", deltaPhysical: input.okQty,
          minStock: product.minStock, onlineChannel: product.onlineChannel,
        }, tx);
        await this.invRepo.appendMovement({
          movementDate: qcDoc.inspectionDate, itemType: "PRODUCT", itemId: product.id,
          itemCode: product.code, itemName: product.name, locationCode: "GUDANG_BARANG_JADI_OK",
          direction: "IN", qty: input.okQty, balanceAfter: okBal.physicalQty,
          refType: "QC_APPROVAL", refNumber: qcNumber, notes: `QC OK Batch ${prod.batchCode}`, actorName: actor.userName,
        }, tx);
      }

      if (input.ngQty > 0) {
        const ngBal = await this.invRepo.upsertBalanceDelta({
          itemType: "PRODUCT", itemId: product.id, itemCode: product.code, itemName: product.name,
          unit: product.unit, locationCode: "GUDANG_BARANG_NG", deltaPhysical: input.ngQty,
          minStock: 0, onlineChannel: product.onlineChannel,
        }, tx);
        await this.invRepo.appendMovement({
          movementDate: qcDoc.inspectionDate, itemType: "PRODUCT", itemId: product.id,
          itemCode: product.code, itemName: product.name, locationCode: "GUDANG_BARANG_NG",
          direction: "IN", qty: input.ngQty, balanceAfter: ngBal.physicalQty,
          refType: "QC_APPROVAL", refNumber: qcNumber, notes: `QC NG (${defectCategoryName ?? "Cacat"})`, actorName: actor.userName,
        }, tx);
      }

      await this.opsRepo.markProductionQcCompleted(prod.id, tx);
      return qcDoc;
    });
  }

  // --- TRANSFER STOK ONLINE (ATOMIK, VALIDASI KANAL PRODUK) ---
  async postStockTransfer(actor: ActorContext, input: {
    transferDate: string; toLocation: "STOK_ONLINE_A" | "STOK_ONLINE_B";
    productId: string; qty: number; notes?: string;
  }) {
    return this.uow.runInTransaction(async (tx) => {
      const product = await this.masterRepo.getProductById(input.productId);
      if (!product || !product.isActive) throw new AppError("NOT_FOUND", "Produk tidak ditemukan.");

      const expectedChannel = input.toLocation === "STOK_ONLINE_A" ? "ONLINE_A" : "ONLINE_B";
      if (product.onlineChannel !== expectedChannel) {
        throw new AppError(
          "VALIDATION_ERROR",
          `Produk ${product.code} terdaftar untuk gudang '${formatLabel(product.onlineChannel)}', tidak dapat ditransfer ke ${formatLabel(input.toLocation)}.`
        );
      }

      const sourceBal = await this.invRepo.getBalance("PRODUCT", product.id, "GUDANG_BARANG_JADI_OK");
      const available = sourceBal?.availableQty ?? 0;
      if (available < input.qty) {
        throw new AppError(
          "INSUFFICIENT_STOCK",
          `Stok Gudang Barang Jadi OK tidak cukup (Tersedia: ${available} ${product.unit}).`
        );
      }

      const transferNumber = this.docNo("TRF");
      const afterOut = await this.invRepo.upsertBalanceDelta({
        itemType: "PRODUCT", itemId: product.id, itemCode: product.code, itemName: product.name,
        unit: product.unit, locationCode: "GUDANG_BARANG_JADI_OK", deltaPhysical: -input.qty,
        minStock: product.minStock, onlineChannel: product.onlineChannel,
      }, tx);

      await this.invRepo.appendMovement({
        movementDate: new Date(input.transferDate).toISOString(), itemType: "PRODUCT",
        itemId: product.id, itemCode: product.code, itemName: product.name,
        locationCode: "GUDANG_BARANG_JADI_OK", direction: "OUT", qty: input.qty,
        balanceAfter: afterOut.physicalQty, refType: "STOCK_TRANSFER", refNumber: transferNumber,
        notes: `Transfer ke ${input.toLocation}`, actorName: actor.userName,
      }, tx);

      const afterIn = await this.invRepo.upsertBalanceDelta({
        itemType: "PRODUCT", itemId: product.id, itemCode: product.code, itemName: product.name,
        unit: product.unit, locationCode: input.toLocation, deltaPhysical: input.qty,
        minStock: Math.floor(product.minStock / 2), onlineChannel: product.onlineChannel,
      }, tx);

      await this.invRepo.appendMovement({
        movementDate: new Date(input.transferDate).toISOString(), itemType: "PRODUCT",
        itemId: product.id, itemCode: product.code, itemName: product.name,
        locationCode: input.toLocation, direction: "IN", qty: input.qty,
        balanceAfter: afterIn.physicalQty, refType: "STOCK_TRANSFER", refNumber: transferNumber,
        notes: "Terima alokasi dari Gudang OK", actorName: actor.userName,
      }, tx);

      return this.opsRepo.createTransfer({
        transferNumber,
        transferDate: new Date(input.transferDate).toISOString(),
        fromLocation: "GUDANG_BARANG_JADI_OK",
        toLocation: input.toLocation,
        productId: product.id,
        productCode: product.code,
        productName: product.name,
        qty: input.qty,
        picName: actor.userName,
        notes: input.notes,
        status: "POSTED",
      }, tx);
    });
  }

  // --- PENJUALAN OFFLINE & ONLINE (ISOLASI KANAL & STOK) ---
  async postSale(actor: ActorContext, input: {
    saleDate: string; channel: SalesChannel; customerId?: string; customerName: string;
    marketplaceOrderRef?: string; productId: string; qty: number; unitPrice: number;
    initialPayment: number; paymentMethod: "TUNAI" | "TRANSFER_BANK" | "QRIS" | "MARKETPLACE_SETTLEMENT";
    notes?: string;
  }) {
    // Penegakan isolasi kanal di server
    if (actor.role === "ADMIN_ONLINE_A" && input.channel !== "ONLINE_A") {
      throw new AppError("FORBIDDEN", "Admin Online A hanya dapat mencatat transaksi Gudang Online A.");
    }
    if (actor.role === "ADMIN_ONLINE_B" && input.channel !== "ONLINE_B") {
      throw new AppError("FORBIDDEN", "Admin Online B hanya dapat mencatat transaksi Gudang Online B.");
    }
    if (actor.role === "ADMIN_GUDANG" && input.channel !== "OFFLINE") {
      throw new AppError("FORBIDDEN", "Admin Gudang hanya dapat mencatat transaksi penjualan offline.");
    }
    if (!Number.isInteger(input.qty) || input.qty <= 0) {
      throw new AppError("VALIDATION_ERROR", "Kuantitas penjualan harus bilangan bulat lebih dari 0.");
    }

    return this.uow.runInTransaction(async (tx) => {
      const product = await this.masterRepo.getProductById(input.productId);
      if (!product || !product.isActive) throw new AppError("NOT_FOUND", "Produk tidak aktif.");

      if (input.channel === "ONLINE_A" && product.onlineChannel !== "ONLINE_A") {
        throw new AppError("FORBIDDEN", "Produk ini bukan milik Gudang Online A.");
      }
      if (input.channel === "ONLINE_B" && product.onlineChannel !== "ONLINE_B") {
        throw new AppError("FORBIDDEN", "Produk ini bukan milik Gudang Online B.");
      }

      if (input.channel === "ONLINE_A" || input.channel === "ONLINE_B") {
        const marketplaces = await this.masterRepo.listMarketplaceCategories();
        const activeMatch = marketplaces.find(
          (m) => m.isActive && m.name.trim().toLowerCase() === input.customerName.trim().toLowerCase()
        );
        if (!activeMatch) {
          throw new AppError("VALIDATION_ERROR", "Pilih jenis marketplace aktif yang terdaftar di Data Master Boss.");
        }
        input.customerName = activeMatch.name;
      }

      // Admin Online boleh override harga satuan menjadi harga bersih (tercatat di audit log)
      const effectivePrice = input.unitPrice;

      if (!Number.isFinite(effectivePrice) || effectivePrice < 0) {
        throw new AppError("VALIDATION_ERROR", "Harga satuan tidak valid.");
      }
      if (effectivePrice !== product.defaultPrice) {
        await this.auditRepo.appendLog({
          actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
          module: "sales", action: "PRICE_OVERRIDE", entityId: product.id,
          oldValue: `Rp ${product.defaultPrice}`, newValue: `Rp ${effectivePrice}`,
          createdAt: new Date().toISOString(),
        }, tx);
      }

      const stockLoc: StockLocationCode =
        input.channel === "OFFLINE"
          ? "GUDANG_BARANG_JADI_OK"
          : input.channel === "ONLINE_A"
          ? "STOK_ONLINE_A"
          : "STOK_ONLINE_B";

      const bal = await this.invRepo.getBalance("PRODUCT", product.id, stockLoc);
      const available = bal?.availableQty ?? 0;
      if (available < input.qty) {
        throw new AppError(
          "INSUFFICIENT_STOCK",
          `Stok ${product.name} di ${formatLabel(stockLoc)} tidak cukup (Tersedia: ${available} ${product.unit}).`
        );
      }

      const totalAmount = input.qty * effectivePrice;
      if (!Number.isFinite(input.initialPayment) || input.initialPayment < 0) {
        throw new AppError("VALIDATION_ERROR", "Nominal pembayaran awal tidak boleh negatif.");
      }
      if (input.initialPayment > totalAmount) {
        throw new AppError("VALIDATION_ERROR", `Pembayaran awal melebihi total faktur (Rp ${totalAmount.toLocaleString("id-ID")}).`);
      }
      const paidAmount = input.initialPayment;
      const remainingAmount = totalAmount - paidAmount;
      const paymentStatus = remainingAmount === 0 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "UNPAID";

      const prefix = input.channel === "OFFLINE" ? "INV-OFF" : input.channel === "ONLINE_A" ? "INV-ONA" : "INV-ONB";
      const invoiceNumber = this.docNo(prefix);

      const sale = await this.salesRepo.createSale({
        invoiceNumber,
        saleDate: new Date(input.saleDate).toISOString(),
        channel: input.channel,
        customerId: input.customerId,
        customerName: input.customerName,
        marketplaceOrderRef: input.marketplaceOrderRef,
        orderStatus: input.channel === "OFFLINE" ? "COMPLETED" : "PACKED",
        paymentStatus,
        items: [{
          productId: product.id,
          productCode: product.code,
          productName: product.name,
          unit: product.unit,
          qty: input.qty,
          unitPrice: effectivePrice,
          subtotal: totalAmount,
        }],
        totalAmount,
        paidAmount,
        remainingAmount,
        notes: input.notes,
        status: "POSTED",
        createdByName: actor.userName,
      }, tx);

      const afterOut = await this.invRepo.upsertBalanceDelta({
        itemType: "PRODUCT", itemId: product.id, itemCode: product.code, itemName: product.name,
        unit: product.unit, locationCode: stockLoc, deltaPhysical: -input.qty,
        minStock: product.minStock, onlineChannel: product.onlineChannel,
      }, tx);

      await this.invRepo.appendMovement({
        movementDate: sale.saleDate, itemType: "PRODUCT", itemId: product.id,
        itemCode: product.code, itemName: product.name, locationCode: stockLoc,
        direction: "OUT", qty: input.qty, balanceAfter: afterOut.physicalQty,
        refType: "SALE", refNumber: invoiceNumber, notes: `Penjualan ${input.channel} - ${input.customerName}`,
        actorName: actor.userName,
      }, tx);

      if (paidAmount > 0) {
        await this.salesRepo.createPayment({
          paymentNumber: this.docNo("PAY"),
          paymentDate: sale.saleDate,
          saleId: sale.id,
          invoiceNumber,
          customerName: input.customerName,
          channel: input.channel,
          amount: paidAmount,
          method: input.paymentMethod,
          notes: "Pembayaran saat transaksi",
          recordedByName: actor.userName,
        }, tx);
      }

      return sale;
    });
  }

  // --- PEMBAYARAN PIUTANG ---
  async recordPayment(actor: ActorContext, input: {
    saleId: string; paymentDate: string; amount: number;
    method: "TUNAI" | "TRANSFER_BANK" | "QRIS" | "MARKETPLACE_SETTLEMENT"; notes?: string;
  }) {
    return this.uow.runInTransaction(async (tx) => {
      const sale = await this.salesRepo.getSaleById(input.saleId);
      if (!sale) throw new AppError("NOT_FOUND", "Faktur penjualan tidak ditemukan.");
      if (actor.role === "ADMIN_ONLINE_A" && sale.channel !== "ONLINE_A") {
        throw new AppError("FORBIDDEN", "Admin Online A hanya dapat mencatat pembayaran Gudang Online A.");
      }
      if (actor.role === "ADMIN_ONLINE_B" && sale.channel !== "ONLINE_B") {
        throw new AppError("FORBIDDEN", "Admin Online B hanya dapat mencatat pembayaran Gudang Online B.");
      }
      if (actor.role === "ADMIN_GUDANG" && sale.channel !== "OFFLINE") {
        throw new AppError("FORBIDDEN", "Admin Gudang hanya dapat mencatat pembayaran penjualan offline.");
      }
      if (sale.orderStatus === "CANCELLED") {
        throw new AppError("INVALID_STATE", "Tidak dapat mencatat pembayaran untuk faktur yang sudah dibatalkan.");
      }
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        throw new AppError("VALIDATION_ERROR", "Nominal pembayaran harus lebih dari 0.");
      }
      if (sale.remainingAmount <= 0) throw new AppError("INVALID_STATE", "Faktur ini sudah lunas.");
      if (input.amount > sale.remainingAmount) {
        throw new AppError("VALIDATION_ERROR", `Nominal pembayaran melebihi sisa piutang (Rp ${sale.remainingAmount}).`);
      }

      const nextPaid = sale.paidAmount + input.amount;
      const nextRemaining = sale.totalAmount - nextPaid;
      const nextStatus = nextRemaining === 0 ? "PAID" : "PARTIAL";

      await this.salesRepo.updateSalePayment(sale.id, nextPaid, nextRemaining, nextStatus, tx);

      return this.salesRepo.createPayment({
        paymentNumber: this.docNo("PAY"),
        paymentDate: new Date(input.paymentDate).toISOString(),
        saleId: sale.id,
        invoiceNumber: sale.invoiceNumber,
        customerName: sale.customerName,
        channel: sale.channel,
        amount: input.amount,
        method: input.method,
        notes: input.notes,
        recordedByName: actor.userName,
      }, tx);
    });
  }

  async updateOnlineOrderStatus(actor: ActorContext, saleId: string, orderStatus: "PENDING" | "PACKED" | "SHIPPED" | "COMPLETED" | "CANCELLED") {
    if (orderStatus === "CANCELLED") {
      if (actor.role !== "BOSS") {
        throw new AppError("FORBIDDEN", "Admin Online tidak dapat membatalkan pesanan secara langsung. Gunakan tombol Ajukan Pembatalan.");
      }
      return this.cancelSale(actor, saleId, "Dibatalkan melalui ubah status pesanan");
    }
    return this.uow.runInTransaction(async (tx) => {
      const sale = await this.salesRepo.getSaleById(saleId);
      if (!sale) throw new AppError("NOT_FOUND", "Pesanan tidak ditemukan.");
      if (sale.channel === "OFFLINE") {
        throw new AppError("INVALID_STATE", "Perubahan status ini hanya berlaku untuk pesanan online.");
      }
      if (sale.orderStatus === "CANCELLED") {
        throw new AppError("INVALID_STATE", "Pesanan yang sudah dibatalkan tidak dapat diaktifkan kembali.");
      }
      if (sale.orderStatus === "COMPLETED" && orderStatus !== "COMPLETED" && actor.role !== "BOSS") {
        throw new AppError("INVALID_STATE", "Pesanan yang sudah selesai hanya dapat diubah oleh Boss.");
      }
      if (actor.role === "ADMIN_ONLINE_A" && sale.channel !== "ONLINE_A") {
        throw new AppError("FORBIDDEN", "Akses ditolak untuk pesanan gudang lain.");
      }
      if (actor.role === "ADMIN_ONLINE_B" && sale.channel !== "ONLINE_B") {
        throw new AppError("FORBIDDEN", "Akses ditolak untuk pesanan gudang lain.");
      }
      return this.salesRepo.updateSaleOrderStatus(saleId, orderStatus, tx);
    });
  }

  // --- PENGELUARAN GAJI BULANAN (NON-HPP) ---
  async saveMonthlySalary(actor: ActorContext, input: { monthKey: string; paymentDate: string; totalAmount: number; notes?: string }) {
    return this.uow.runInTransaction(async (tx) => {
      const saved = await this.salesRepo.upsertMonthlySalary({
        monthKey: input.monthKey,
        paymentDate: input.paymentDate,
        totalAmount: input.totalAmount,
        notes: input.notes,
        updatedAt: new Date().toISOString(),
        recordedByName: actor.userName,
      }, tx);
      await this.auditRepo.appendLog({
        actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
        module: "expenses", action: "UPSERT_SALARY", entityId: saved.id,
        newValue: `Bulan ${input.monthKey} (${input.paymentDate}): Rp ${input.totalAmount.toLocaleString("id-ID")}`,
        createdAt: new Date().toISOString(),
      }, tx);
      return saved;
    });
  }

  // --- HAPUS MASTER DATA (HANYA JIKA BELUM PERNAH DIGUNAKAN) ---
  async deleteUser(actor: ActorContext, id: string, reason?: string) {
    if (actor.userId === id) {
      throw new AppError("INVALID_STATE", "Anda tidak dapat menghapus akun Anda sendiri.");
    }
    const list = await this.userRepo.listUsers({ page: 1, pageSize: 100 });
    const target = list.items.find((u) => u.id === id);
    if (!target) throw new AppError("NOT_FOUND", "Pengguna tidak ditemukan.");
    if (target.role === "BOSS" && target.isActive) {
      const activeBossCount = list.items.filter((u) => u.role === "BOSS" && u.isActive).length;
      if (activeBossCount <= 1) {
        throw new AppError("INVALID_STATE", "Minimal harus ada 1 akun BOSS aktif.");
      }
    }
    await this.userRepo.deleteUser(id);
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_users", action: "DELETE_USER", entityId: id,
      oldValue: `${target.username} (${target.role})`,
      newValue: reason?.trim() || "Hapus salah pencatatan pengguna",
      createdAt: new Date().toISOString(),
    });
    return { deleted: true, id };
  }

  async deleteProduct(actor: ActorContext, id: string, reason?: string) {
    const prod = await this.masterRepo.getProductById(id);
    if (!prod) throw new AppError("NOT_FOUND", "Produk tidak ditemukan.");
    const [movements, productions, qcs, transfers, sales] = await Promise.all([
      this.invRepo.listMovements({ page: 1, pageSize: 1000, filters: { itemId: id } }),
      this.opsRepo.listProductions({ page: 1, pageSize: 1000 }),
      this.opsRepo.listQcInspections({ page: 1, pageSize: 1000 }),
      this.opsRepo.listTransfers({ page: 1, pageSize: 1000 }),
      this.salesRepo.listSales({ page: 1, pageSize: 1000 }),
    ]);
    const used =
      movements.items.some((m) => m.itemId === id) ||
      productions.items.some((p) => p.productId === id) ||
      qcs.items.some((q) => q.productId === id) ||
      transfers.items.some((t) => t.productId === id) ||
      sales.items.some((s) => s.items.some((it) => it.productId === id));
    if (used) {
      throw new AppError(
        "INVALID_STATE",
        `Produk ${prod.code} sudah memiliki riwayat stok atau transaksi. Nonaktifkan produk saja agar laporan tetap akurat.`
      );
    }
    await this.masterRepo.deleteProduct(id);
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_products", action: "DELETE_PRODUCT", entityId: id,
      oldValue: `${prod.code} - ${prod.name}`,
      newValue: reason?.trim() || "Hapus salah input produk",
      createdAt: new Date().toISOString(),
    });
    return { deleted: true, id };
  }

  async deleteMaterial(actor: ActorContext, id: string, reason?: string) {
    const mat = await this.masterRepo.getMaterialById(id);
    if (!mat) throw new AppError("NOT_FOUND", "Bahan tidak ditemukan.");
    const [movements, receipts, productions] = await Promise.all([
      this.invRepo.listMovements({ page: 1, pageSize: 1000, filters: { itemId: id } }),
      this.opsRepo.listReceipts({ page: 1, pageSize: 1000 }),
      this.opsRepo.listProductions({ page: 1, pageSize: 1000 }),
    ]);
    const used =
      movements.items.length > 0 ||
      receipts.items.some((r) => r.materialId === id) ||
      productions.items.some((p) => (p.materialsUsed ?? []).some((m) => m.materialId === id));
    if (used) {
      throw new AppError(
        "INVALID_STATE",
        `Bahan ${mat.code} sudah memiliki riwayat stok atau transaksi. Tidak dapat dihapus permanen.`
      );
    }
    await this.masterRepo.deleteMaterial(id);
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_materials", action: "DELETE_MATERIAL", entityId: id,
      oldValue: `${mat.code} - ${mat.name}`,
      newValue: reason?.trim() || "Hapus salah input bahan",
      createdAt: new Date().toISOString(),
    });
    return { deleted: true, id };
  }

  async deleteSupplier(actor: ActorContext, id: string, reason?: string) {
    const list = await this.masterRepo.listSuppliers({ page: 1, pageSize: 500 });
    const sup = list.items.find((s) => s.id === id);
    if (!sup) throw new AppError("NOT_FOUND", "Supplier tidak ditemukan.");
    const receipts = await this.opsRepo.listReceipts({ page: 1, pageSize: 1000 });
    if (receipts.items.some((r) => r.supplierId === id)) {
      throw new AppError(
        "INVALID_STATE",
        `Supplier ${sup.name} sudah dipakai pada penerimaan bahan sehingga tidak dapat dihapus.`
      );
    }
    await this.masterRepo.deleteSupplier(id);
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_suppliers", action: "DELETE_SUPPLIER", entityId: id,
      oldValue: sup.name,
      newValue: reason?.trim() || "Hapus salah input supplier",
      createdAt: new Date().toISOString(),
    });
    return { deleted: true, id };
  }

  async deleteCustomer(actor: ActorContext, id: string, reason?: string) {
    const list = await this.masterRepo.listCustomers({ page: 1, pageSize: 500 });
    const cust = list.items.find((c) => c.id === id);
    if (!cust) throw new AppError("NOT_FOUND", "Pelanggan tidak ditemukan.");
    const sales = await this.salesRepo.listSales({ page: 1, pageSize: 1000 });
    if (sales.items.some((s) => s.customerId === id)) {
      throw new AppError(
        "INVALID_STATE",
        `Pelanggan ${cust.name} sudah tercatat pada faktur penjualan sehingga tidak dapat dihapus.`
      );
    }
    await this.masterRepo.deleteCustomer(id);
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_customers", action: "DELETE_CUSTOMER", entityId: id,
      oldValue: cust.name,
      newValue: reason?.trim() || "Hapus salah input pelanggan",
      createdAt: new Date().toISOString(),
    });
    return { deleted: true, id };
  }

  async deleteQcDefectCategory(actor: ActorContext, id: string, reason?: string) {
    const cats = await this.masterRepo.listQcDefectCategories();
    const cat = cats.find((c) => c.id === id);
    if (!cat) throw new AppError("NOT_FOUND", "Kategori cacat QC tidak ditemukan.");
    const qcs = await this.opsRepo.listQcInspections({ page: 1, pageSize: 1000 });
    if (qcs.items.some((q) => q.defectCategoryId === id)) {
      throw new AppError(
        "INVALID_STATE",
        `Kategori '${cat.name}' sudah dipakai pada dokumen QC sehingga tidak dapat dihapus.`
      );
    }
    await this.masterRepo.deleteQcDefectCategory(id);
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_qc_defects", action: "DELETE_QC_DEFECT", entityId: id,
      oldValue: cat.name,
      newValue: reason?.trim() || "Hapus salah input kategori QC",
      createdAt: new Date().toISOString(),
    });
    return { deleted: true, id };
  }

  async deleteMarketplaceCategory(actor: ActorContext, id: string, reason?: string) {
    const cat = (await this.masterRepo.listMarketplaceCategories()).find((m) => m.id === id);
    if (!cat) throw new AppError("NOT_FOUND", "Jenis marketplace tidak ditemukan.");
    await this.masterRepo.deleteMarketplaceCategory(id);
    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "master_marketplaces", action: "DELETE_MARKETPLACE", entityId: id,
      oldValue: cat.name,
      newValue: reason?.trim() || "Hapus jenis marketplace",
      createdAt: new Date().toISOString(),
    });
    return { deleted: true, id };
  }

  // --- PEMBATALAN SALDO AWAL / INPUT STOK BAHAN ---
  async cancelOpeningBalance(actor: ActorContext, movementId: string, reason: string) {
    const cleanReason = this.ensureReason(reason);
    return this.uow.runInTransaction(async (tx) => {
      const mov = await this.invRepo.getMovementById(movementId);
      if (!mov) throw new AppError("NOT_FOUND", "Mutasi saldo awal tidak ditemukan.");
      if (mov.refType !== "OPENING_BALANCE") {
        throw new AppError("INVALID_STATE", "Hanya transaksi saldo awal / input stok bahan yang dapat dibatalkan di sini.");
      }
      if (actor.role === "ADMIN_GUDANG") {
        if (
          mov.itemType !== "MATERIAL" ||
          (mov.locationCode !== "GUDANG_BAHAN_BAKU" && mov.locationCode !== "GUDANG_BAHAN_PELENGKAP")
        ) {
          throw new AppError("FORBIDDEN", "Admin Gudang hanya dapat membatalkan input stok bahan.");
        }
      }

      const related = await this.invRepo.listMovements({ page: 1, pageSize: 100, search: mov.refNumber });
      const alreadyReversed = related.items.some(
        (m) =>
          m.refType === "REVERSAL" &&
          m.refNumber === mov.refNumber &&
          m.itemId === mov.itemId &&
          m.locationCode === mov.locationCode
      );
      if (alreadyReversed) {
        throw new AppError("INVALID_STATE", `Dokumen ${mov.refNumber} sudah pernah dibatalkan.`);
      }

      const delta = mov.direction === "IN" ? -mov.qty : mov.qty;
      if (delta < 0) {
        const cur = await this.invRepo.getBalance(mov.itemType, mov.itemId, mov.locationCode);
        const avail = cur?.availableQty ?? 0;
        if (avail < mov.qty) {
          throw new AppError(
            "INSUFFICIENT_STOCK",
            `Stok ${mov.itemName} saat ini (${avail}) tidak cukup untuk membatalkan input ${mov.qty}.`
          );
        }
      }

      const minStock =
        mov.itemType === "MATERIAL"
          ? (await this.masterRepo.getMaterialById(mov.itemId))?.minStock ?? 0
          : (await this.masterRepo.getProductById(mov.itemId))?.minStock ?? 0;

      const updatedBal = await this.invRepo.upsertBalanceDelta({
        itemType: mov.itemType,
        itemId: mov.itemId,
        itemCode: mov.itemCode,
        itemName: mov.itemName,
        unit:
          mov.itemType === "MATERIAL"
            ? (await this.masterRepo.getMaterialById(mov.itemId))?.unit ?? "Pcs"
            : (await this.masterRepo.getProductById(mov.itemId))?.unit ?? "Pcs",
        locationCode: mov.locationCode,
        deltaPhysical: delta,
        minStock,
      }, tx);

      const reversal = await this.invRepo.appendMovement({
        movementDate: new Date().toISOString(),
        itemType: mov.itemType,
        itemId: mov.itemId,
        itemCode: mov.itemCode,
        itemName: mov.itemName,
        locationCode: mov.locationCode,
        direction: delta < 0 ? "OUT" : "IN",
        qty: mov.qty,
        balanceAfter: updatedBal.physicalQty,
        refType: "REVERSAL",
        refNumber: mov.refNumber,
        notes: `Pembatalan saldo awal: ${cleanReason}`,
        actorName: actor.userName,
      }, tx);

      await this.auditRepo.appendLog({
        actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
        module: "opening_balance", action: "CANCEL_OPENING_BALANCE", entityId: mov.id,
        oldValue: `${mov.refNumber}: ${mov.itemCode} ${mov.direction} ${mov.qty}`,
        newValue: `Alasan: ${cleanReason}`,
        createdAt: new Date().toISOString(),
      }, tx);
      return reversal;
    });
  }

  // --- PEMBATALAN PENERIMAAN BAHAN ---
  async cancelMaterialReceipt(actor: ActorContext, id: string, reason: string) {
    const cleanReason = this.ensureReason(reason);
    return this.uow.runInTransaction(async (tx) => {
      const receipt = await this.opsRepo.getReceiptById(id);
      if (!receipt) throw new AppError("NOT_FOUND", "Dokumen penerimaan bahan tidak ditemukan.");
      if (receipt.status === "CANCELLED") {
        throw new AppError("INVALID_STATE", "Dokumen penerimaan bahan ini sudah dibatalkan.");
      }

      const locationCode: StockLocationCode =
        receipt.materialType === "BAHAN_BAKU" ? "GUDANG_BAHAN_BAKU" : "GUDANG_BAHAN_PELENGKAP";
      const cur = await this.invRepo.getBalance("MATERIAL", receipt.materialId, locationCode);
      const avail = cur?.availableQty ?? 0;
      if (avail < receipt.qty) {
        throw new AppError(
          "INSUFFICIENT_STOCK",
          `Stok ${receipt.materialName} tidak cukup untuk membatalkan penerimaan (Tersedia: ${avail} ${receipt.unit}, Dibutuhkan: ${receipt.qty} ${receipt.unit}).`
        );
      }

      const material = await this.masterRepo.getMaterialById(receipt.materialId);
      const updatedBal = await this.invRepo.upsertBalanceDelta({
        itemType: "MATERIAL",
        itemId: receipt.materialId,
        itemCode: receipt.materialCode,
        itemName: receipt.materialName,
        unit: receipt.unit,
        locationCode,
        deltaPhysical: -receipt.qty,
        minStock: material?.minStock ?? 0,
      }, tx);

      await this.invRepo.appendMovement({
        movementDate: new Date().toISOString(),
        itemType: "MATERIAL",
        itemId: receipt.materialId,
        itemCode: receipt.materialCode,
        itemName: receipt.materialName,
        locationCode,
        direction: "OUT",
        qty: receipt.qty,
        balanceAfter: updatedBal.physicalQty,
        refType: "REVERSAL",
        refNumber: receipt.receiptNumber,
        notes: `Pembatalan penerimaan bahan: ${cleanReason}`,
        actorName: actor.userName,
      }, tx);

      const updated = await this.opsRepo.updateReceiptStatus(
        receipt.id,
        "CANCELLED",
        this.appendCancelNote(receipt.notes, actor.userName, cleanReason),
        tx
      );

      await this.auditRepo.appendLog({
        actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
        module: "material_receipt", action: "CANCEL_RECEIPT", entityId: receipt.id,
        oldValue: `${receipt.receiptNumber}: ${receipt.materialCode} ${receipt.qty} ${receipt.unit} (Rp ${receipt.totalAmount.toLocaleString("id-ID")})`,
        newValue: `Alasan: ${cleanReason}`,
        createdAt: new Date().toISOString(),
      }, tx);
      return updated;
    });
  }

  // --- PEMBATALAN PRODUKSI (KEMBALIKAN SEMUA BAHAN TERPAKAI) ---
  async cancelProduction(actor: ActorContext, id: string, reason: string) {
    const cleanReason = this.ensureReason(reason);
    return this.uow.runInTransaction(async (tx) => {
      const prod = await this.opsRepo.getProductionById(id);
      if (!prod) throw new AppError("NOT_FOUND", "Dokumen produksi tidak ditemukan.");
      if (prod.status === "CANCELLED") {
        throw new AppError("INVALID_STATE", "Dokumen produksi ini sudah dibatalkan.");
      }
      if (prod.qcCompleted) {
        throw new AppError(
          "INVALID_STATE",
          "Batch produksi ini sudah melewati QC. Batalkan dokumen QC terlebih dahulu melalui akun Boss sebelum membatalkan produksi."
        );
      }

      const movHistory = await this.invRepo.listMovements({ page: 1, pageSize: 100, search: prod.productionNumber });

      for (const m of prod.materialsUsed ?? []) {
        const material = await this.masterRepo.getMaterialById(m.materialId);
        const origMov = movHistory.items.find(
          (mv) => mv.refNumber === prod.productionNumber && mv.itemId === m.materialId && mv.direction === "OUT"
        );
        const locationCode: StockLocationCode = material
          ? (material.materialType === "BAHAN_BAKU" ? "GUDANG_BAHAN_BAKU" : "GUDANG_BAHAN_PELENGKAP")
          : (origMov?.locationCode ?? "GUDANG_BAHAN_BAKU");

        const updatedBal = await this.invRepo.upsertBalanceDelta({
          itemType: "MATERIAL",
          itemId: m.materialId,
          itemCode: m.materialCode,
          itemName: m.materialName,
          unit: m.unit,
          locationCode,
          deltaPhysical: m.qtyUsed,
          minStock: material?.minStock ?? 0,
        }, tx);

        await this.invRepo.appendMovement({
          movementDate: new Date().toISOString(),
          itemType: "MATERIAL",
          itemId: m.materialId,
          itemCode: m.materialCode,
          itemName: m.materialName,
          locationCode,
          direction: "IN",
          qty: m.qtyUsed,
          balanceAfter: updatedBal.physicalQty,
          refType: "REVERSAL",
          refNumber: prod.productionNumber,
          notes: `Pengembalian bahan batal produksi Batch ${prod.batchCode}: ${cleanReason}`,
          actorName: actor.userName,
        }, tx);
      }

      const updated = await this.opsRepo.updateProductionStatus(
        prod.id,
        "CANCELLED",
        this.appendCancelNote(prod.notes, actor.userName, cleanReason),
        tx
      );

      await this.auditRepo.appendLog({
        actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
        module: "production", action: "CANCEL_PRODUCTION", entityId: prod.id,
        oldValue: `${prod.productionNumber} (${prod.batchCode}) - ${prod.productName} ${prod.actualQty} ${prod.unit}`,
        newValue: `Alasan: ${cleanReason}`,
        createdAt: new Date().toISOString(),
      }, tx);
      return updated;
    });
  }

  // --- PEMBATALAN QC (KHUSUS BOSS) ---
  async cancelQcInspection(actor: ActorContext, id: string, reason: string) {
    const cleanReason = this.ensureReason(reason);
    return this.uow.runInTransaction(async (tx) => {
      const qc = await this.opsRepo.getQcInspectionById(id);
      if (!qc) throw new AppError("NOT_FOUND", "Dokumen QC tidak ditemukan.");
      if (qc.status === "CANCELLED") {
        throw new AppError("INVALID_STATE", "Dokumen QC ini sudah dibatalkan.");
      }

      const product = await this.masterRepo.getProductById(qc.productId);
      const unit = product?.unit ?? "Pcs";

      if (qc.okQty > 0) {
        const okBal = await this.invRepo.getBalance("PRODUCT", qc.productId, "GUDANG_BARANG_JADI_OK");
        const availOk = okBal?.availableQty ?? 0;
        if (availOk < qc.okQty) {
          throw new AppError(
            "INSUFFICIENT_STOCK",
            `Stok Gudang Barang Jadi OK (${availOk}) tidak cukup untuk membatalkan QC (${qc.okQty}) karena sebagian sudah ditransfer/terjual.`
          );
        }
      }

      if (qc.ngQty > 0) {
        const ngBal = await this.invRepo.getBalance("PRODUCT", qc.productId, "GUDANG_BARANG_NG");
        const availNg = ngBal?.availableQty ?? 0;
        if (availNg < qc.ngQty) {
          throw new AppError(
            "INSUFFICIENT_STOCK",
            `Stok Gudang Barang NG (${availNg}) tidak cukup untuk membatalkan QC (${qc.ngQty}).`
          );
        }
      }

      if (qc.okQty > 0) {
        const nextOk = await this.invRepo.upsertBalanceDelta({
          itemType: "PRODUCT",
          itemId: qc.productId,
          itemCode: qc.productCode,
          itemName: qc.productName,
          unit,
          locationCode: "GUDANG_BARANG_JADI_OK",
          deltaPhysical: -qc.okQty,
          minStock: product?.minStock ?? 0,
          onlineChannel: product?.onlineChannel,
        }, tx);
        await this.invRepo.appendMovement({
          movementDate: new Date().toISOString(),
          itemType: "PRODUCT",
          itemId: qc.productId,
          itemCode: qc.productCode,
          itemName: qc.productName,
          locationCode: "GUDANG_BARANG_JADI_OK",
          direction: "OUT",
          qty: qc.okQty,
          balanceAfter: nextOk.physicalQty,
          refType: "REVERSAL",
          refNumber: qc.qcNumber,
          notes: `Pembatalan QC OK Batch ${qc.batchCode}: ${cleanReason}`,
          actorName: actor.userName,
        }, tx);
      }

      if (qc.ngQty > 0) {
        const nextNg = await this.invRepo.upsertBalanceDelta({
          itemType: "PRODUCT",
          itemId: qc.productId,
          itemCode: qc.productCode,
          itemName: qc.productName,
          unit,
          locationCode: "GUDANG_BARANG_NG",
          deltaPhysical: -qc.ngQty,
          minStock: 0,
          onlineChannel: product?.onlineChannel,
        }, tx);
        await this.invRepo.appendMovement({
          movementDate: new Date().toISOString(),
          itemType: "PRODUCT",
          itemId: qc.productId,
          itemCode: qc.productCode,
          itemName: qc.productName,
          locationCode: "GUDANG_BARANG_NG",
          direction: "OUT",
          qty: qc.ngQty,
          balanceAfter: nextNg.physicalQty,
          refType: "REVERSAL",
          refNumber: qc.qcNumber,
          notes: `Pembatalan QC NG Batch ${qc.batchCode}: ${cleanReason}`,
          actorName: actor.userName,
        }, tx);
      }

      const updated = await this.opsRepo.updateQcInspectionStatus(
        qc.id,
        "CANCELLED",
        this.appendCancelNote(qc.notes, actor.userName, cleanReason),
        tx
      );
      await this.opsRepo.unmarkProductionQcCompleted(qc.productionId, tx);

      await this.auditRepo.appendLog({
        actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
        module: "quality_control", action: "CANCEL_QC", entityId: qc.id,
        oldValue: `${qc.qcNumber} (${qc.batchCode}) OK:${qc.okQty} NG:${qc.ngQty}`,
        newValue: `Alasan: ${cleanReason}`,
        createdAt: new Date().toISOString(),
      }, tx);
      return updated;
    });
  }

  // --- PEMBATALAN TRANSFER STOK ONLINE ---
  async cancelStockTransfer(actor: ActorContext, id: string, reason: string) {
    const cleanReason = this.ensureReason(reason);
    return this.uow.runInTransaction(async (tx) => {
      const trf = await this.opsRepo.getTransferById(id);
      if (!trf) throw new AppError("NOT_FOUND", "Dokumen transfer stok tidak ditemukan.");
      if (trf.status === "CANCELLED") {
        throw new AppError("INVALID_STATE", "Dokumen transfer stok ini sudah dibatalkan.");
      }

      const destBal = await this.invRepo.getBalance("PRODUCT", trf.productId, trf.toLocation);
      const availDest = destBal?.availableQty ?? 0;
      if (availDest < trf.qty) {
        throw new AppError(
          "INSUFFICIENT_STOCK",
          `Stok ${trf.productName} di ${trf.toLocation} (${availDest}) tidak cukup untuk membatalkan transfer (${trf.qty}) karena sebagian sudah terjual.`
        );
      }

      const product = await this.masterRepo.getProductById(trf.productId);
      const unit = product?.unit ?? "Pcs";

      const afterOut = await this.invRepo.upsertBalanceDelta({
        itemType: "PRODUCT",
        itemId: trf.productId,
        itemCode: trf.productCode,
        itemName: trf.productName,
        unit,
        locationCode: trf.toLocation,
        deltaPhysical: -trf.qty,
        minStock: Math.floor((product?.minStock ?? 0) / 2),
        onlineChannel: product?.onlineChannel,
      }, tx);

      await this.invRepo.appendMovement({
        movementDate: new Date().toISOString(),
        itemType: "PRODUCT",
        itemId: trf.productId,
        itemCode: trf.productCode,
        itemName: trf.productName,
        locationCode: trf.toLocation,
        direction: "OUT",
        qty: trf.qty,
        balanceAfter: afterOut.physicalQty,
        refType: "REVERSAL",
        refNumber: trf.transferNumber,
        notes: `Tarik balik transfer: ${cleanReason}`,
        actorName: actor.userName,
      }, tx);

      const afterIn = await this.invRepo.upsertBalanceDelta({
        itemType: "PRODUCT",
        itemId: trf.productId,
        itemCode: trf.productCode,
        itemName: trf.productName,
        unit,
        locationCode: trf.fromLocation,
        deltaPhysical: trf.qty,
        minStock: product?.minStock ?? 0,
        onlineChannel: product?.onlineChannel,
      }, tx);

      await this.invRepo.appendMovement({
        movementDate: new Date().toISOString(),
        itemType: "PRODUCT",
        itemId: trf.productId,
        itemCode: trf.productCode,
        itemName: trf.productName,
        locationCode: trf.fromLocation,
        direction: "IN",
        qty: trf.qty,
        balanceAfter: afterIn.physicalQty,
        refType: "REVERSAL",
        refNumber: trf.transferNumber,
        notes: `Pengembalian dari batal transfer: ${cleanReason}`,
        actorName: actor.userName,
      }, tx);

      const updated = await this.opsRepo.updateTransferStatus(
        trf.id,
        "CANCELLED",
        this.appendCancelNote(trf.notes, actor.userName, cleanReason),
        tx
      );

      await this.auditRepo.appendLog({
        actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
        module: "stock_transfer", action: "CANCEL_TRANSFER", entityId: trf.id,
        oldValue: `${trf.transferNumber}: ${trf.productCode} ${trf.qty} (${trf.fromLocation} -> ${trf.toLocation})`,
        newValue: `Alasan: ${cleanReason}`,
        createdAt: new Date().toISOString(),
      }, tx);
      return updated;
    });
  }

  // --- HELPER PEMBALIKAN PENJUALAN ---
  private async performSaleReversal(
    actor: ActorContext,
    sale: SaleDTO,
    cleanReason: string,
    tx: Parameters<Parameters<UnitOfWork["runInTransaction"]>[0]>[0]
  ) {
    const stockLoc: StockLocationCode =
      sale.channel === "OFFLINE"
        ? "GUDANG_BARANG_JADI_OK"
        : sale.channel === "ONLINE_A"
        ? "STOK_ONLINE_A"
        : "STOK_ONLINE_B";

    for (const item of sale.items) {
      const product = await this.masterRepo.getProductById(item.productId);
      const afterIn = await this.invRepo.upsertBalanceDelta({
        itemType: "PRODUCT",
        itemId: item.productId,
        itemCode: item.productCode,
        itemName: item.productName,
        unit: item.unit,
        locationCode: stockLoc,
        deltaPhysical: item.qty,
        minStock: product?.minStock ?? 0,
        onlineChannel: product?.onlineChannel,
      }, tx);

      await this.invRepo.appendMovement({
        movementDate: new Date().toISOString(),
        itemType: "PRODUCT",
        itemId: item.productId,
        itemCode: item.productCode,
        itemName: item.productName,
        locationCode: stockLoc,
        direction: "IN",
        qty: item.qty,
        balanceAfter: afterIn.physicalQty,
        refType: "REVERSAL",
        refNumber: sale.invoiceNumber,
        notes: `Pembatalan penjualan ${sale.channel}: ${cleanReason}`,
        actorName: actor.userName,
      }, tx);
    }

    return this.salesRepo.cancelSale(
      sale.id,
      this.appendCancelNote(sale.notes, actor.userName, cleanReason),
      tx
    );
  }

  // --- PEMBATALAN PENJUALAN LANGSUNG (BOSS SEMUA KANAL, GUDANG KHUSUS OFFLINE) ---
  async cancelSale(actor: ActorContext, id: string, reason: string) {
    const cleanReason = this.ensureReason(reason);
    if (actor.role === "ADMIN_ONLINE_A" || actor.role === "ADMIN_ONLINE_B") {
      throw new AppError(
        "FORBIDDEN",
        "Admin Online tidak dapat membatalkan transaksi secara langsung. Ajukan pembatalan ke Boss atau Admin Gudang."
      );
    }

    return this.uow.runInTransaction(async (tx) => {
      const sale = await this.salesRepo.getSaleById(id);
      if (!sale) throw new AppError("NOT_FOUND", "Faktur penjualan tidak ditemukan.");
      if (actor.role === "ADMIN_GUDANG" && sale.channel !== "OFFLINE") {
        throw new AppError(
          "FORBIDDEN",
          "Admin Gudang hanya dapat membatalkan penjualan offline secara langsung. Untuk online, proses melalui panel Pengajuan Pembatalan."
        );
      }
      if (sale.status === "CANCELLED" || sale.orderStatus === "CANCELLED") {
        throw new AppError("INVALID_STATE", "Faktur penjualan ini sudah dibatalkan.");
      }

      const cancelled = await this.performSaleReversal(actor, sale, cleanReason, tx);

      const pendingReq = await this.salesRepo.findPendingCancellationBySaleId(sale.id);
      if (pendingReq && (actor.role === "BOSS" || actor.role === "ADMIN_GUDANG")) {
        await this.salesRepo.resolveCancellationRequest(pendingReq.id, {
          status: "APPROVED",
          resolvedById: actor.userId,
          resolvedByName: actor.userName,
          resolvedByRole: actor.role,
          resolutionNotes: `Otomatis disetujui saat pembatalan langsung: ${cleanReason}`,
          resolvedAt: new Date().toISOString(),
        }, tx);
      }

      await this.auditRepo.appendLog({
        actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
        module: sale.channel === "OFFLINE" ? "offline_sales" : "online_sales",
        action: "CANCEL_SALE", entityId: sale.id,
        oldValue: `${sale.invoiceNumber} (${sale.channel}) - ${sale.customerName} (Rp ${sale.totalAmount.toLocaleString("id-ID")})`,
        newValue: `Alasan: ${cleanReason}`,
        createdAt: new Date().toISOString(),
      }, tx);
      return cancelled;
    });
  }

  // --- PENGAJUAN PEMBATALAN ONLINE (ADMIN ONLINE -> BOSS / GUDANG) ---
  async requestOnlineSaleCancellation(actor: ActorContext, input: { saleId: string; reason: string }) {
    const cleanReason = this.ensureReason(input.reason);
    if (actor.role !== "ADMIN_ONLINE_A" && actor.role !== "ADMIN_ONLINE_B") {
      throw new AppError("FORBIDDEN", "Fitur pengajuan ini khusus untuk Admin Online A & B.");
    }

    const sale = await this.salesRepo.getSaleById(input.saleId);
    if (!sale) throw new AppError("NOT_FOUND", "Faktur penjualan tidak ditemukan.");
    if (actor.role === "ADMIN_ONLINE_A" && sale.channel !== "ONLINE_A") {
      throw new AppError("FORBIDDEN", "Anda hanya dapat mengajukan pembatalan untuk Gudang Online A.");
    }
    if (actor.role === "ADMIN_ONLINE_B" && sale.channel !== "ONLINE_B") {
      throw new AppError("FORBIDDEN", "Anda hanya dapat mengajukan pembatalan untuk Gudang Online B.");
    }
    if (sale.channel !== "ONLINE_A" && sale.channel !== "ONLINE_B") {
      throw new AppError("INVALID_STATE", "Pengajuan pembatalan hanya berlaku untuk transaksi online.");
    }
    if (sale.status === "CANCELLED" || sale.orderStatus === "CANCELLED") {
      throw new AppError("INVALID_STATE", "Transaksi ini sudah dibatalkan.");
    }

    const existing = await this.salesRepo.findPendingCancellationBySaleId(sale.id);
    if (existing) {
      throw new AppError("INVALID_STATE", "Pengajuan pembatalan untuk faktur ini masih menunggu persetujuan.");
    }

    const itemsSummary = sale.items.map((it) => `${it.productName} (${it.qty} ${it.unit})`).join(", ");
    const totalQty = sale.items.reduce((sum, it) => sum + it.qty, 0);

    const created = await this.salesRepo.createCancellationRequest({
      saleId: sale.id,
      invoiceNumber: sale.invoiceNumber,
      channel: sale.channel,
      customerName: sale.customerName,
      marketplaceOrderRef: sale.marketplaceOrderRef,
      itemsSummary,
      totalQty,
      reason: cleanReason,
      status: "PENDING",
      requestedById: actor.userId,
      requestedByName: actor.userName,
      requestedByRole: actor.role,
      requestedAt: new Date().toISOString(),
    });

    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "online_sales", action: "REQUEST_CANCEL_SALE", entityId: sale.id,
      oldValue: `${sale.invoiceNumber} (${sale.channel})`,
      newValue: `Alasan pengajuan: ${cleanReason}`,
      createdAt: new Date().toISOString(),
    });
    return created;
  }

  async requestStockRestock(actor: ActorContext, input: {
    productId: string;
    note?: string;
  }) {
    if (actor.role !== "ADMIN_ONLINE_A" && actor.role !== "ADMIN_ONLINE_B") {
      throw new AppError("FORBIDDEN", "Hanya Admin Online A atau Online B yang dapat mengajukan restock.");
    }
    const channel: "ONLINE_A" | "ONLINE_B" = actor.role === "ADMIN_ONLINE_A" ? "ONLINE_A" : "ONLINE_B";
    const locationCode: "STOK_ONLINE_A" | "STOK_ONLINE_B" =
      channel === "ONLINE_A" ? "STOK_ONLINE_A" : "STOK_ONLINE_B";

    const product = await this.masterRepo.getProductById(input.productId);
    if (!product || !product.isActive) {
      throw new AppError("NOT_FOUND", "Produk tidak ditemukan atau tidak aktif.");
    }
    if (product.onlineChannel !== channel) {
      throw new AppError("FORBIDDEN", "Produk ini bukan milik gudang online Anda.");
    }

    const existing = await this.salesRepo.findPendingStockRequest(channel, product.id);
    if (existing) {
      throw new AppError("INVALID_STATE", `Pengajuan restock untuk ${product.name} masih menunggu tindak lanjut.`);
    }

    const bal = await this.invRepo.getBalance("PRODUCT", product.id, locationCode);
    const currentQty = bal?.availableQty ?? 0;
    const minStock = bal?.minStock ?? Math.floor(product.minStock / 2);
    const cleanNote = input.note?.trim() || undefined;

    const created = await this.salesRepo.createStockRequest({
      channel,
      locationCode,
      productId: product.id,
      productCode: product.code,
      productName: product.name,
      unit: product.unit,
      currentQty,
      minStock,
      note: cleanNote,
      status: "PENDING",
      requestedById: actor.userId,
      requestedByName: actor.userName,
      requestedByRole: actor.role,
      requestedAt: new Date().toISOString(),
    });

    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "stock_request", action: "REQUEST_RESTOCK", entityId: product.id,
      oldValue: `${product.code} - ${product.name} (${channel}) sisa ${currentQty} ${product.unit}`,
      newValue: cleanNote || "Ajukan restock stok tipis",
      createdAt: new Date().toISOString(),
    });

    return created;
  }

  async resolveStockRequest(actor: ActorContext, input: {
    requestId: string;
    decision: "DONE" | "REJECTED";
    resolutionNotes?: string;
  }) {
    if (actor.role !== "BOSS" && actor.role !== "ADMIN_GUDANG") {
      throw new AppError("FORBIDDEN", "Hanya Boss atau Admin Gudang yang dapat menindaklanjuti pengajuan restock.");
    }
    const resolvedByRole: "BOSS" | "ADMIN_GUDANG" = actor.role;

    const req = await this.salesRepo.getStockRequestById(input.requestId);
    if (!req) throw new AppError("NOT_FOUND", "Pengajuan restock tidak ditemukan.");
    if (req.status !== "PENDING") {
      throw new AppError("INVALID_STATE", "Pengajuan restock ini sudah diproses sebelumnya.");
    }

    const cleanNotes = input.resolutionNotes?.trim() || undefined;
    const resolved = await this.salesRepo.resolveStockRequest(req.id, {
      status: input.decision,
      resolvedById: actor.userId,
      resolvedByName: actor.userName,
      resolvedByRole,
      resolutionNotes: cleanNotes,
      resolvedAt: new Date().toISOString(),
    });

    await this.auditRepo.appendLog({
      actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
      module: "stock_request",
      action: input.decision === "DONE" ? "COMPLETE_STOCK_REQUEST" : "REJECT_STOCK_REQUEST",
      entityId: req.productId,
      oldValue: `${req.productCode} (${req.channel}) - pengaju: ${req.requestedByName}`,
      newValue: `Status: ${input.decision}${cleanNotes ? ` | ${cleanNotes}` : ""}`,
      createdAt: new Date().toISOString(),
    });

    return resolved;
  }

  async resolveCancellationRequest(actor: ActorContext, input: {
    requestId: string;
    decision: "APPROVED" | "REJECTED";
    resolutionNotes?: string;
  }) {
    if (actor.role !== "BOSS" && actor.role !== "ADMIN_GUDANG") {
      throw new AppError("FORBIDDEN", "Hanya Boss atau Admin Gudang yang dapat memproses pengajuan pembatalan.");
    }
    const resolvedByRole: "BOSS" | "ADMIN_GUDANG" = actor.role;

    return this.uow.runInTransaction(async (tx) => {
      const req = await this.salesRepo.getCancellationRequestById(input.requestId);
      if (!req) throw new AppError("NOT_FOUND", "Pengajuan pembatalan tidak ditemukan.");
      if (req.status !== "PENDING") {
        throw new AppError("INVALID_STATE", "Pengajuan ini sudah diproses sebelumnya.");
      }

      const sale = await this.salesRepo.getSaleById(req.saleId);
      if (input.decision === "APPROVED") {
        if (!sale) throw new AppError("NOT_FOUND", "Faktur penjualan terkait tidak ditemukan.");
        if (sale.status === "CANCELLED" || sale.orderStatus === "CANCELLED") {
          throw new AppError("INVALID_STATE", "Faktur penjualan terkait sudah dibatalkan sebelumnya.");
        }
      }

      const resolved = await this.salesRepo.resolveCancellationRequest(req.id, {
        status: input.decision,
        resolvedById: actor.userId,
        resolvedByName: actor.userName,
        resolvedByRole,
        resolutionNotes: input.resolutionNotes?.trim() || undefined,
        resolvedAt: new Date().toISOString(),
      }, tx);

      let hasPayments = false;
      if (input.decision === "APPROVED" && sale) {
        const reversalReason = input.resolutionNotes?.trim()
          ? `${req.reason} (${input.resolutionNotes.trim()})`
          : req.reason;
        await this.performSaleReversal(actor, sale, reversalReason, tx);
        hasPayments = sale.paidAmount > 0;
      }

      await this.auditRepo.appendLog({
        actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
        module: "online_sales",
        action: input.decision === "APPROVED" ? "APPROVE_CANCEL_REQUEST" : "REJECT_CANCEL_REQUEST",
        entityId: req.saleId,
        oldValue: `${req.invoiceNumber} (${req.channel}) - pengaju: ${req.requestedByName}`,
        newValue: `Keputusan: ${input.decision}${input.resolutionNotes?.trim() ? ` | ${input.resolutionNotes.trim()}` : ""}`,
        createdAt: new Date().toISOString(),
      }, tx);

      return { request: resolved, hasPayments };
    });
  }

  // --- HAPUS PEMBAYARAN PIUTANG (HITUNG ULANG SISA PIUTANG) ---
  async deletePayment(actor: ActorContext, id: string, reason: string) {
    const cleanReason = this.ensureReason(reason);
    if (actor.role === "ADMIN_ONLINE_A" || actor.role === "ADMIN_ONLINE_B") {
      throw new AppError("FORBIDDEN", "Admin Online tidak dapat menghapus pembayaran secara langsung.");
    }

    return this.uow.runInTransaction(async (tx) => {
      const payment = await this.salesRepo.getPaymentById(id);
      if (!payment) throw new AppError("NOT_FOUND", "Data pembayaran tidak ditemukan.");
      if (actor.role === "ADMIN_GUDANG" && payment.channel !== "OFFLINE") {
        throw new AppError("FORBIDDEN", "Admin Gudang hanya dapat menghapus pembayaran penjualan offline.");
      }

      await this.salesRepo.deletePayment(payment.id, tx);

      const sale = await this.salesRepo.getSaleById(payment.saleId);
      if (sale) {
        const nextPaid = Math.max(0, sale.paidAmount - payment.amount);
        const nextRemaining = Math.max(0, sale.totalAmount - nextPaid);
        const nextStatus =
          nextRemaining === 0 && sale.totalAmount > 0 ? "PAID" : nextPaid > 0 ? "PARTIAL" : "UNPAID";
        await this.salesRepo.updateSalePayment(sale.id, nextPaid, nextRemaining, nextStatus, tx);
      }

      await this.auditRepo.appendLog({
        actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
        module: "payments", action: "DELETE_PAYMENT", entityId: payment.id,
        oldValue: `${payment.paymentNumber} (${payment.invoiceNumber}) Rp ${payment.amount.toLocaleString("id-ID")}`,
        newValue: `Alasan: ${cleanReason}`,
        createdAt: new Date().toISOString(),
      }, tx);
      return { deleted: true, id };
    });
  }

  // --- HAPUS PENGELUARAN GAJI BULANAN (KHUSUS BOSS) ---
  async deleteMonthlySalary(actor: ActorContext, id: string, reason: string) {
    const cleanReason = this.ensureReason(reason);
    return this.uow.runInTransaction(async (tx) => {
      const sal = await this.salesRepo.getMonthlySalaryById(id);
      if (!sal) throw new AppError("NOT_FOUND", "Data gaji bulanan tidak ditemukan.");
      await this.salesRepo.deleteMonthlySalary(id, tx);
      await this.auditRepo.appendLog({
        actorId: actor.userId, actorName: actor.userName, actorRole: actor.role,
        module: "expenses", action: "DELETE_SALARY", entityId: id,
        oldValue: `Bulan ${sal.monthKey}: Rp ${sal.totalAmount.toLocaleString("id-ID")}`,
        newValue: `Alasan: ${cleanReason}`,
        createdAt: new Date().toISOString(),
      }, tx);
      return { deleted: true, id };
    });
  }

  // --- DASHBOARD & LAPORAN PROFIT (NON-HPP: Penjualan - Bahan Mentah - Gaji Bulanan) ---
  async getDashboardSummary(): Promise<DashboardSummaryDTO> {
    const [balances, salesRes, movementsRes] = await Promise.all([
      this.invRepo.listBalances({ page: 1, pageSize: 500 }),
      this.salesRepo.listSales({ page: 1, pageSize: 1000 }),
      this.invRepo.listMovements({ page: 1, pageSize: 1000 }),
    ]);

    const sumLoc = (loc: StockLocationCode) =>
      balances.items
        .filter((b) => b.locationCode === loc)
        .reduce((acc, b) => acc + b.physicalQty, 0);

    const lowStockCount = balances.items.filter(
      (b) => b.locationCode !== "GUDANG_BARANG_NG" && b.availableQty <= b.minStock
    ).length;

    const activeSales = salesRes.items.filter((s) => s.orderStatus !== "CANCELLED" && s.status !== "CANCELLED");

    const offlineSalesTotal = activeSales
      .filter((s) => s.channel === "OFFLINE")
      .reduce((a, s) => a + s.totalAmount, 0);
    const onlineASalesTotal = activeSales
      .filter((s) => s.channel === "ONLINE_A")
      .reduce((a, s) => a + s.totalAmount, 0);
    const onlineBSalesTotal = activeSales
      .filter((s) => s.channel === "ONLINE_B")
      .reduce((a, s) => a + s.totalAmount, 0);
    const totalReceivables = activeSales.reduce((a, s) => a + s.remainingAmount, 0);

    // Agregasi 4 minggu terakhir (zona waktu WIB / Asia/Jakarta)
    const dayMs = 24 * 60 * 60 * 1000;
    const monthsId = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    const toJakartaDateKey = (value: string): string => {
      if (!value) return "";
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
      const parsed = new Date(value);
      if (Number.isNaN(parsed.getTime())) return value.slice(0, 10);
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(parsed);
    };
    const parseKeyUtc = (key: string) => {
      const [y, m, d] = key.split("-").map(Number);
      return Date.UTC(y, (m || 1) - 1, d || 1);
    };
    const formatKeyUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);
    const formatRangeLabel = (startMs: number, endMs: number) => {
      const s = new Date(startMs);
      const e = new Date(endMs);
      const sDay = s.getUTCDate();
      const eDay = e.getUTCDate();
      const sMonth = monthsId[s.getUTCMonth()];
      const eMonth = monthsId[e.getUTCMonth()];
      return sMonth === eMonth
        ? `${sDay}-${eDay} ${eMonth}`
        : `${sDay} ${sMonth}-${eDay} ${eMonth}`;
    };

    const todayUtc = parseKeyUtc(toJakartaDateKey(new Date().toISOString()));
    const buckets = [3, 2, 1, 0].map((idx) => {
      const startMs = todayUtc - (idx * 7 + 6) * dayMs;
      const endMs = todayUtc - idx * 7 * dayMs;
      return {
        start: formatKeyUtc(startMs),
        end: formatKeyUtc(endMs),
        label: formatRangeLabel(startMs, endMs),
        masuk: 0,
        keluar: 0,
        penjualan: 0,
      };
    });

    for (const m of movementsRes.items) {
      const dk = toJakartaDateKey(m.movementDate);
      const bucket = buckets.find((b) => dk >= b.start && dk <= b.end);
      if (!bucket) continue;
      if (m.direction === "IN") bucket.masuk += m.qty;
      else bucket.keluar += m.qty;
    }

    for (const s of activeSales) {
      const dk = toJakartaDateKey(s.saleDate);
      const bucket = buckets.find((b) => dk >= b.start && dk <= b.end);
      if (!bucket) continue;
      bucket.penjualan += s.totalAmount;
    }

    return {
      totalRawMaterialStock: sumLoc("GUDANG_BAHAN_BAKU"),
      totalAuxMaterialStock: sumLoc("GUDANG_BAHAN_PELENGKAP"),
      totalFinishedOkStock: sumLoc("GUDANG_BARANG_JADI_OK"),
      totalFinishedNgStock: sumLoc("GUDANG_BARANG_NG"),
      totalOnlineAStock: sumLoc("STOK_ONLINE_A"),
      totalOnlineBStock: sumLoc("STOK_ONLINE_B"),
      lowStockCount,
      offlineSalesTotal,
      onlineASalesTotal,
      onlineBSalesTotal,
      totalReceivables,
      chartSeries: buckets.map(({ label, masuk, keluar, penjualan }) => ({
        label,
        masuk,
        keluar,
        penjualan,
      })),
    };
  }

  async getProfitReport(period: "DAILY" | "WEEKLY" | "MONTHLY"): Promise<ProfitReportRowDTO[]> {
    const [salesRes, receiptsRes, salaries] = await Promise.all([
      this.salesRepo.listSales({ page: 1, pageSize: 1000 }),
      this.opsRepo.listReceipts({ page: 1, pageSize: 1000 }),
      this.salesRepo.listMonthlySalaries(),
    ]);

    const grouped = new Map<string, ProfitReportRowDTO>();

    const toJakartaDateKey = (value: string): string => {
      if (!value) return "";
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
      const parsed = new Date(value);
      if (Number.isNaN(parsed.getTime())) return "";
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(parsed);
    };

    const getKey = (isoDate: string) => {
      const dk = toJakartaDateKey(isoDate);
      if (!dk) return "Tanggal Tidak Valid";
      if (period === "DAILY") return dk;
      if (period === "MONTHLY") return dk.slice(0, 7);
      const week = Math.ceil(Number(dk.slice(8, 10)) / 7);
      return `${dk.slice(0, 7)} (Minggu ${week})`;
    };

    for (const s of salesRes.items.filter((x) => x.orderStatus !== "CANCELLED" && x.status !== "CANCELLED")) {
      const k = getKey(s.saleDate);
      const row = grouped.get(k) ?? { periodLabel: k, totalSales: 0, rawMaterialPayments: 0, salaryExpense: 0, netProfit: 0 };
      row.totalSales += s.totalAmount;
      grouped.set(k, row);
    }

    for (const r of receiptsRes.items.filter((x) => x.status !== "CANCELLED")) {
      const k = getKey(r.receiptDate);
      const row = grouped.get(k) ?? { periodLabel: k, totalSales: 0, rawMaterialPayments: 0, salaryExpense: 0, netProfit: 0 };
      row.rawMaterialPayments += r.totalAmount;
      grouped.set(k, row);
    }

    for (const sal of salaries) {
      const k = period === "MONTHLY" ? sal.monthKey : getKey(sal.paymentDate || `${sal.monthKey}-01`);
      const row = grouped.get(k) ?? { periodLabel: k, totalSales: 0, rawMaterialPayments: 0, salaryExpense: 0, netProfit: 0 };
      row.salaryExpense += sal.totalAmount;
      grouped.set(k, row);
    }

    return Array.from(grouped.values())
      .map((r) => ({ ...r, netProfit: r.totalSales - r.rawMaterialPayments - r.salaryExpense }))
      .sort((a, b) => b.periodLabel.localeCompare(a.periodLabel));
  }

  async getWarehouseOfflineReport(
    period: "DAILY" | "WEEKLY" | "MONTHLY"
  ): Promise<WarehouseOfflineReportRowDTO[]> {
    const [salesRes, receiptsRes] = await Promise.all([
      this.salesRepo.listSales({ page: 1, pageSize: 1000 }),
      this.opsRepo.listReceipts({ page: 1, pageSize: 1000 }),
    ]);

    const grouped = new Map<string, WarehouseOfflineReportRowDTO>();

    const toJakartaDateKey = (value: string): string => {
      if (!value) return "";
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
      const parsed = new Date(value);
      if (Number.isNaN(parsed.getTime())) return "";
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(parsed);
    };

    const getKey = (isoDate: string) => {
      const dk = toJakartaDateKey(isoDate);
      if (!dk) return "Tanggal Tidak Valid";
      if (period === "DAILY") return dk;
      if (period === "MONTHLY") return dk.slice(0, 7);
      const week = Math.ceil(Number(dk.slice(8, 10)) / 7);
      return `${dk.slice(0, 7)} (Minggu ${week})`;
    };

    for (const s of salesRes.items.filter(
      (x) =>
        x.channel === "OFFLINE" &&
        x.orderStatus !== "CANCELLED" &&
        x.status !== "CANCELLED"
    )) {
      const k = getKey(s.saleDate);
      const row = grouped.get(k) ?? {
        periodLabel: k,
        offlineSales: 0,
        rawMaterialPayments: 0,
      };
      row.offlineSales += s.totalAmount;
      grouped.set(k, row);
    }

    for (const r of receiptsRes.items.filter((x) => x.status !== "CANCELLED")) {
      const k = getKey(r.receiptDate);
      const row = grouped.get(k) ?? {
        periodLabel: k,
        offlineSales: 0,
        rawMaterialPayments: 0,
      };
      row.rawMaterialPayments += r.totalAmount;
      grouped.set(k, row);
    }

    return Array.from(grouped.values()).sort((a, b) =>
      b.periodLabel.localeCompare(a.periodLabel)
    );
  }
}
