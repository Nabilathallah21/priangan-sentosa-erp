import {
  ProductMasterDTO, MaterialMasterDTO, SupplierDTO, CustomerDTO, QcDefectCategoryDTO, MarketplaceCategoryDTO,
  StockBalanceDTO, InventoryMovementDTO, MaterialReceiptDTO, ProductionOrderDTO,
  QcInspectionDTO, StockTransferDTO, SaleDTO, PaymentDTO, MonthlySalaryDTO,
  AuditLogDTO, StockLocationCode, SalesChannel, CancellationRequestDTO, CancellationRequestStatus, StockRequestDTO, StockRequestStatus
} from "@/types/dto";
import { PaginatedQuery, PaginatedResult } from "@/types/pagination";
import { TransactionContext } from "@/server/uow";

export interface MasterDataRepository {
  listProducts(query: PaginatedQuery<{ onlineChannel?: string; isActive?: boolean }>): Promise<PaginatedResult<ProductMasterDTO>>;
  getProductById(id: string): Promise<ProductMasterDTO | null>;
  createProduct(data: Omit<ProductMasterDTO, "id" | "createdAt">, tx?: TransactionContext): Promise<ProductMasterDTO>;
  updateProduct(id: string, data: Partial<ProductMasterDTO>, tx?: TransactionContext): Promise<ProductMasterDTO>;
  deleteProduct(id: string, tx?: TransactionContext): Promise<void>;

  listMaterials(query: PaginatedQuery<{ materialType?: string; isActive?: boolean }>): Promise<PaginatedResult<MaterialMasterDTO>>;
  getMaterialById(id: string): Promise<MaterialMasterDTO | null>;
  createMaterial(data: Omit<MaterialMasterDTO, "id" | "createdAt">, tx?: TransactionContext): Promise<MaterialMasterDTO>;
  updateMaterial(id: string, data: Partial<MaterialMasterDTO>, tx?: TransactionContext): Promise<MaterialMasterDTO>;
  deleteMaterial(id: string, tx?: TransactionContext): Promise<void>;

  listSuppliers(query: PaginatedQuery): Promise<PaginatedResult<SupplierDTO>>;
  createSupplier(data: Omit<SupplierDTO, "id">, tx?: TransactionContext): Promise<SupplierDTO>;
  updateSupplier(id: string, data: Partial<SupplierDTO>, tx?: TransactionContext): Promise<SupplierDTO>;
  deleteSupplier(id: string, tx?: TransactionContext): Promise<void>;

  listCustomers(query: PaginatedQuery): Promise<PaginatedResult<CustomerDTO>>;
  createCustomer(data: Omit<CustomerDTO, "id">, tx?: TransactionContext): Promise<CustomerDTO>;
  updateCustomer(id: string, data: Partial<CustomerDTO>, tx?: TransactionContext): Promise<CustomerDTO>;
  deleteCustomer(id: string, tx?: TransactionContext): Promise<void>;

  listQcDefectCategories(): Promise<QcDefectCategoryDTO[]>;
  createQcDefectCategory(name: string, tx?: TransactionContext): Promise<QcDefectCategoryDTO>;
  toggleQcDefectCategory(id: string, isActive: boolean, tx?: TransactionContext): Promise<QcDefectCategoryDTO>;
  deleteQcDefectCategory(id: string, tx?: TransactionContext): Promise<void>;
  listMarketplaceCategories(): Promise<MarketplaceCategoryDTO[]>;
  createMarketplaceCategory(name: string, tx?: TransactionContext): Promise<MarketplaceCategoryDTO>;
  toggleMarketplaceCategory(id: string, isActive: boolean, tx?: TransactionContext): Promise<MarketplaceCategoryDTO>;
  deleteMarketplaceCategory(id: string, tx?: TransactionContext): Promise<void>;
}

export interface InventoryRepository {
  listBalances(query: PaginatedQuery<{ locationCode?: StockLocationCode; itemType?: "MATERIAL" | "PRODUCT"; onlineChannel?: string }>): Promise<PaginatedResult<StockBalanceDTO>>;
  getBalance(itemType: "MATERIAL" | "PRODUCT", itemId: string, locationCode: StockLocationCode): Promise<StockBalanceDTO | null>;
  upsertBalanceDelta(params: {
    itemType: "MATERIAL" | "PRODUCT";
    itemId: string;
    itemCode: string;
    itemName: string;
    unit: string;
    locationCode: StockLocationCode;
    deltaPhysical: number;
    minStock: number;
    onlineChannel?: "ONLINE_A" | "ONLINE_B" | "NONE";
  }, tx: TransactionContext): Promise<StockBalanceDTO>;
  appendMovement(movement: Omit<InventoryMovementDTO, "id">, tx: TransactionContext): Promise<InventoryMovementDTO>;
  listMovements(query: PaginatedQuery<{ locationCode?: StockLocationCode; itemId?: string }>): Promise<PaginatedResult<InventoryMovementDTO>>;
  getMovementById(id: string): Promise<InventoryMovementDTO | null>;
}

export interface OperationsRepository {
  listReceipts(query: PaginatedQuery): Promise<PaginatedResult<MaterialReceiptDTO>>;
  getReceiptById(id: string): Promise<MaterialReceiptDTO | null>;
  createReceipt(data: Omit<MaterialReceiptDTO, "id">, tx: TransactionContext): Promise<MaterialReceiptDTO>;
  updateReceiptStatus(id: string, status: MaterialReceiptDTO["status"], notes?: string, tx?: TransactionContext): Promise<MaterialReceiptDTO>;

  listProductions(query: PaginatedQuery<{ qcCompleted?: boolean }>): Promise<PaginatedResult<ProductionOrderDTO>>;
  getProductionById(id: string): Promise<ProductionOrderDTO | null>;
  createProduction(data: Omit<ProductionOrderDTO, "id">, tx: TransactionContext): Promise<ProductionOrderDTO>;
  updateProductionStatus(id: string, status: ProductionOrderDTO["status"], notes?: string, tx?: TransactionContext): Promise<ProductionOrderDTO>;
  markProductionQcCompleted(id: string, tx: TransactionContext): Promise<void>;
  unmarkProductionQcCompleted(id: string, tx?: TransactionContext): Promise<void>;

  listQcInspections(query: PaginatedQuery): Promise<PaginatedResult<QcInspectionDTO>>;
  getQcInspectionById(id: string): Promise<QcInspectionDTO | null>;
  createQcInspection(data: Omit<QcInspectionDTO, "id">, tx: TransactionContext): Promise<QcInspectionDTO>;
  updateQcInspectionStatus(id: string, status: QcInspectionDTO["status"], notes?: string, tx?: TransactionContext): Promise<QcInspectionDTO>;

  listTransfers(query: PaginatedQuery): Promise<PaginatedResult<StockTransferDTO>>;
  getTransferById(id: string): Promise<StockTransferDTO | null>;
  createTransfer(data: Omit<StockTransferDTO, "id">, tx: TransactionContext): Promise<StockTransferDTO>;
  updateTransferStatus(id: string, status: StockTransferDTO["status"], notes?: string, tx?: TransactionContext): Promise<StockTransferDTO>;
}

export interface SalesAndFinanceRepository {
  listSales(query: PaginatedQuery<{ channel?: SalesChannel; paymentStatus?: string }>): Promise<PaginatedResult<SaleDTO>>;
  getSaleById(id: string): Promise<SaleDTO | null>;
  createSale(data: Omit<SaleDTO, "id">, tx: TransactionContext): Promise<SaleDTO>;
  updateSalePayment(saleId: string, paidAmount: number, remainingAmount: number, paymentStatus: SaleDTO["paymentStatus"], tx: TransactionContext): Promise<SaleDTO>;
  updateSaleOrderStatus(saleId: string, orderStatus: SaleDTO["orderStatus"], tx: TransactionContext): Promise<SaleDTO>;
  cancelSale(saleId: string, notes?: string, tx?: TransactionContext): Promise<SaleDTO>;

  listPayments(query: PaginatedQuery<{ channel?: SalesChannel }>): Promise<PaginatedResult<PaymentDTO>>;
  getPaymentById(id: string): Promise<PaymentDTO | null>;
  createPayment(data: Omit<PaymentDTO, "id">, tx: TransactionContext): Promise<PaymentDTO>;
  deletePayment(id: string, tx?: TransactionContext): Promise<void>;

  listMonthlySalaries(): Promise<MonthlySalaryDTO[]>;
  getMonthlySalaryById(id: string): Promise<MonthlySalaryDTO | null>;
  upsertMonthlySalary(data: Omit<MonthlySalaryDTO, "id">, tx: TransactionContext): Promise<MonthlySalaryDTO>;
  deleteMonthlySalary(id: string, tx?: TransactionContext): Promise<void>;

  listCancellationRequests(query: PaginatedQuery<{ status?: CancellationRequestStatus; channel?: "ONLINE_A" | "ONLINE_B" }>): Promise<PaginatedResult<CancellationRequestDTO>>;
  getCancellationRequestById(id: string): Promise<CancellationRequestDTO | null>;
  findPendingCancellationBySaleId(saleId: string): Promise<CancellationRequestDTO | null>;
  createCancellationRequest(data: Omit<CancellationRequestDTO, "id">, tx?: TransactionContext): Promise<CancellationRequestDTO>;
  resolveCancellationRequest(id: string, data: {
    status: "APPROVED" | "REJECTED";
    resolvedById: string;
    resolvedByName: string;
    resolvedByRole: "BOSS" | "ADMIN_GUDANG";
    resolutionNotes?: string;
    resolvedAt: string;
  }, tx?: TransactionContext): Promise<CancellationRequestDTO>;

  listStockRequests(query: PaginatedQuery<{ status?: StockRequestStatus; channel?: "ONLINE_A" | "ONLINE_B" }>): Promise<PaginatedResult<StockRequestDTO>>;
  getStockRequestById(id: string): Promise<StockRequestDTO | null>;
  findPendingStockRequest(channel: "ONLINE_A" | "ONLINE_B", productId: string): Promise<StockRequestDTO | null>;
  createStockRequest(data: Omit<StockRequestDTO, "id">, tx?: TransactionContext): Promise<StockRequestDTO>;
  resolveStockRequest(id: string, data: {
    status: "DONE" | "REJECTED";
    resolvedById: string;
    resolvedByName: string;
    resolvedByRole: "BOSS" | "ADMIN_GUDANG";
    resolutionNotes?: string;
    resolvedAt: string;
  }, tx?: TransactionContext): Promise<StockRequestDTO>;
}

export interface AuditLogRepository {
  appendLog(entry: Omit<AuditLogDTO, "id">, tx?: TransactionContext): Promise<AuditLogDTO>;
  listLogs(query: PaginatedQuery<{ module?: string }>): Promise<PaginatedResult<AuditLogDTO>>;
}
