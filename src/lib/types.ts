export type MemberRole = "owner" | "admin" | "sales";

export type StockMovementType = "in" | "out" | "adjust";

export type AccountType = "customer" | "supplier";

export type DocumentSource = "manual" | "agroscan";

export type DocumentStatus = "draft" | "posted" | "void";

export type DocumentType =
  | "remito_ingreso"
  | "remito_egreso"
  | "factura_compra"
  | "factura_venta"
  | "nota_credito"
  | "ajuste_stock";

export type Currency = "USD" | "ARS";

export interface OrganizationModel {
  id: string;
  name: string;
  slug: string;
  cuit: string;
  createdAt: string;
}

export interface UserModel {
  id: string;
  email: string;
  name: string;
}

export interface MembershipModel {
  id: string;
  orgId: string;
  userId: string;
  role: MemberRole;
}

export interface ProductModel {
  id: string;
  orgId: string;
  sku: string;
  name: string;
  activeIngredient: string;
  category: string;
  unit: string;
  packageSize: number;
  minStock: number;
}

export interface WarehouseModel {
  id: string;
  orgId: string;
  name: string;
  location: string;
}

export interface StockLedgerModel {
  id: string;
  orgId: string;
  productId: string;
  warehouseId: string;
  type: StockMovementType;
  qtyDelta: number;
  unitCostUsd: number;
  refType: string;
  refId: string | null;
  notes?: string | null;
  createdBy: string;
  createdAt: string;
}

export interface AccountModel {
  id: string;
  orgId: string;
  type: AccountType;
  name: string;
  cuit: string;
}

export interface DocumentItemModel {
  id: string;
  documentId: string;
  productId: string;
  qty: number;
  unitPrice: number;
}

export interface DocumentModel {
  id: string;
  orgId: string;
  accountId: string;
  warehouseId: string;
  docType: DocumentType;
  number: string;
  date: string;
  currency: Currency;
  total: number;
  source: DocumentSource;
  status: DocumentStatus;
  notes?: string | null;
  createdBy: string;
  postedAt?: string | null;
  voidedAt?: string | null;
  createdAt: string;
  items: DocumentItemModel[];
}

export interface AuditLogModel {
  id: string;
  orgId: string;
  actorUserId: string;
  action: string;
  entityType: string;
  entityId: string;
  beforeJson: unknown;
  afterJson: unknown;
  createdAt: string;
}

export interface SessionContext {
  orgId: string;
  userId: string;
  role: MemberRole;
  userName: string;
  userEmail: string;
}
