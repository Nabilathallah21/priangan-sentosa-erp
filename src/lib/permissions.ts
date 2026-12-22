import { UserRole } from "@/types/dto";
import { AppError } from "./errors";

export type ErpModule =
  | "dashboard" | "master_products" | "master_materials" | "master_suppliers"
  | "master_customers" | "master_qc_defects" | "master_marketplaces" | "master_users" | "opening_balance"
  | "inventory" | "material_receipt" | "material_issue" | "production"
  | "quality_control" | "stock_transfer" | "stock_request" | "offline_sales" | "online_sales"
  | "payments" | "receivables" | "expenses" | "reports" | "audit_log";

export type PermissionAction =
  | "view"
  | "create"
  | "update"
  | "post"
  | "cancel"
  | "request_cancel"
  | "approve"
  | "export";

type PermissionMatrix = Record<UserRole, Partial<Record<ErpModule, PermissionAction[]>>>;

export const PERMISSION_MATRIX: PermissionMatrix = {
  BOSS: {
    dashboard: ["view"],
    master_products: ["view", "create", "update", "cancel"],
    master_materials: ["view", "create", "update", "cancel"],
    master_suppliers: ["view", "create", "update", "cancel"],
    master_customers: ["view", "create", "update", "cancel"],
    master_qc_defects: ["view", "create", "update", "cancel"],
    master_marketplaces: ["view", "create", "update", "cancel"],
    master_users: ["view", "create", "update", "cancel"],
    opening_balance: ["view", "create", "post", "cancel"],
    inventory: ["view", "create", "post", "cancel", "export"],
    material_receipt: ["view", "create", "post", "cancel"],
    material_issue: ["view", "create", "post", "cancel"],
    production: ["view", "create", "post", "cancel"],
    quality_control: ["view", "create", "approve", "cancel"],
    stock_transfer: ["view", "create", "post", "cancel"],
    stock_request: ["view", "approve"],
    offline_sales: ["view", "create", "post", "cancel", "export"],
    online_sales: ["view", "create", "post", "cancel", "approve", "export"],
    payments: ["view", "create", "cancel"],
    receivables: ["view", "export"],
    expenses: ["view", "create", "update", "cancel"],
    reports: ["view", "export"],
    audit_log: ["view", "export"],
  },
  ADMIN_GUDANG: {
    dashboard: ["view"],
    master_products: ["view"],
    master_materials: ["view"],
    master_suppliers: ["view"],
    master_customers: ["view", "create", "update", "cancel"],
    master_qc_defects: ["view"],
    master_marketplaces: ["view"],
    opening_balance: ["view", "create", "post", "cancel"],
    inventory: ["view", "create", "post", "cancel", "export"],
    material_receipt: ["view", "create", "post", "cancel"],
    material_issue: ["view", "create", "post", "cancel"],
    production: ["view", "create", "post", "cancel"],
    quality_control: ["view"],
    stock_transfer: ["view", "create", "post", "cancel"],
    stock_request: ["view", "approve"],
    offline_sales: ["view", "create", "post", "cancel", "export"],
    online_sales: ["view", "approve"],
    payments: ["view", "create", "cancel"],
    receivables: ["view", "export"],
    reports: ["view", "export"],
  },
  ADMIN_ONLINE_A: {
    master_marketplaces: ["view"],
    stock_request: ["view", "create"],
    dashboard: ["view"],
    master_products: ["view"],
    inventory: ["view"],
    online_sales: ["view", "create", "post", "request_cancel", "export"],
    payments: ["view", "create"],
    reports: ["view"],
  },
  ADMIN_ONLINE_B: {
    master_marketplaces: ["view"],
    stock_request: ["view", "create"],
    dashboard: ["view"],
    master_products: ["view"],
    inventory: ["view"],
    online_sales: ["view", "create", "post", "request_cancel", "export"],
    payments: ["view", "create"],
    reports: ["view"],
  },
};

export function hasPermission(role: UserRole, module: ErpModule, action: PermissionAction): boolean {
  return (PERMISSION_MATRIX[role]?.[module] ?? []).includes(action);
}

export function requirePermission(role: UserRole | undefined | null, module: ErpModule, action: PermissionAction): void {
  if (!role) throw new AppError("UNAUTHORIZED", "Sesi tidak valid.");
  if (!hasPermission(role, module, action)) {
    throw new AppError("FORBIDDEN", `Role ${role} tidak memiliki izin '${action}' pada '${module}'.`);
  }
}

export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case "BOSS": return "/boss";
    case "ADMIN_GUDANG": return "/gudang";
    case "ADMIN_ONLINE_A": return "/online-a";
    case "ADMIN_ONLINE_B": return "/online-b";
  }
}