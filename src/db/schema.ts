import {
  index,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  jsonb,
} from "drizzle-orm/pg-core";

// ============================================================================
// Enums
// ============================================================================

export const memberRoleEnum = pgEnum("member_role", ["owner", "admin", "sales"]);

export const stockMovementTypeEnum = pgEnum("stock_movement_type", [
  "in",
  "out",
  "adjust",
]);

export const accountTypeEnum = pgEnum("account_type", ["customer", "supplier"]);

export const documentSourceEnum = pgEnum("document_source", [
  "manual",
  "agroscan",
]);

export const documentStatusEnum = pgEnum("document_status", [
  "draft",
  "posted",
  "void",
]);

export const documentTypeEnum = pgEnum("document_type", [
  "remito_ingreso",
  "remito_egreso",
  "factura_compra",
  "factura_venta",
  "nota_credito",
  "ajuste_stock",
]);

export const currencyEnum = pgEnum("currency", ["USD", "ARS"]);

// ============================================================================
// Multi-tenant Core
// ============================================================================

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    cuit: text("cuit").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("organizations_slug_uidx").on(table.slug),
    uniqueIndex("organizations_cuit_uidx").on(table.cuit),
  ],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("users_email_uidx").on(table.email)],
);

export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: memberRoleEnum("role").notNull().default("sales"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("memberships_org_user_uidx").on(table.orgId, table.userId),
    index("memberships_org_idx").on(table.orgId),
    index("memberships_user_idx").on(table.userId),
  ],
);

// ============================================================================
// Inventory & Immutable Stock Ledger
// ============================================================================

export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    sku: text("sku").notNull(),
    name: text("name").notNull(),
    activeIngredient: text("active_ingredient").notNull().default(""),
    category: text("category").notNull().default("insumo"),
    unit: text("unit").notNull(), // e.g. 'L', 'kg', 'bolsa', 'unidad'
    packageSize: numeric("package_size", { precision: 12, scale: 3 })
      .notNull()
      .default("1"),
    minStock: numeric("min_stock", { precision: 14, scale: 3 })
      .notNull()
      .default("0"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("products_org_sku_uidx").on(table.orgId, table.sku),
    index("products_org_idx").on(table.orgId),
  ],
);

export const warehouses = pgTable(
  "warehouses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    location: text("location").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("warehouses_org_name_uidx").on(table.orgId, table.name),
    index("warehouses_org_idx").on(table.orgId),
  ],
);

/**
 * Immutable Stock Ledger.
 * IMPORTANT: Never store a single mutable `stock_actual` counter on `products`.
 * Current stock is always computed as SUM(qty_delta) from this append-only table.
 */
export const stockLedger = pgTable(
  "stock_ledger",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    warehouseId: uuid("warehouse_id")
      .notNull()
      .references(() => warehouses.id, { onDelete: "restrict" }),
    type: stockMovementTypeEnum("type").notNull(),
    qtyDelta: numeric("qty_delta", { precision: 14, scale: 3 }).notNull(),
    unitCostUsd: numeric("unit_cost_usd", { precision: 14, scale: 4 }).notNull(),
    refType: text("ref_type").notNull(), // e.g. 'document', 'manual_adjust', 'opening_balance', 'void_reversal'
    refId: uuid("ref_id"),
    notes: text("notes"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("stock_ledger_org_product_idx").on(table.orgId, table.productId),
    index("stock_ledger_org_warehouse_idx").on(table.orgId, table.warehouseId),
    index("stock_ledger_org_created_at_idx").on(table.orgId, table.createdAt),
    index("stock_ledger_ref_idx").on(table.refType, table.refId),
  ],
);

// ============================================================================
// Accounts & Documents (Current Account + AgroScan AI Imports)
// ============================================================================

export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    type: accountTypeEnum("type").notNull(),
    name: text("name").notNull(),
    cuit: text("cuit").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("accounts_org_cuit_type_uidx").on(
      table.orgId,
      table.cuit,
      table.type,
    ),
    index("accounts_org_idx").on(table.orgId),
  ],
);

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "restrict" }),
    warehouseId: uuid("warehouse_id")
      .notNull()
      .references(() => warehouses.id, { onDelete: "restrict" }),
    docType: documentTypeEnum("doc_type").notNull(),
    number: text("number").notNull(),
    date: text("date").notNull(), // ISO date YYYY-MM-DD
    currency: currencyEnum("currency").notNull().default("USD"),
    total: numeric("total", { precision: 16, scale: 2 }).notNull().default("0"),
    source: documentSourceEnum("source").notNull().default("manual"),
    status: documentStatusEnum("status").notNull().default("draft"),
    notes: text("notes"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    postedAt: timestamp("posted_at", { withTimezone: true }),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("documents_org_number_type_uidx").on(
      table.orgId,
      table.docType,
      table.number,
    ),
    index("documents_org_status_idx").on(table.orgId, table.status),
    index("documents_org_account_idx").on(table.orgId, table.accountId),
  ],
);

export const documentItems = pgTable(
  "document_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    qty: numeric("qty", { precision: 14, scale: 3 }).notNull(),
    unitPrice: numeric("unit_price", { precision: 14, scale: 4 }).notNull(),
  },
  (table) => [
    index("document_items_document_idx").on(table.documentId),
    index("document_items_product_idx").on(table.productId),
  ],
);

// ============================================================================
// Audit Logs
// ============================================================================

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    actorUserId: uuid("actor_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    action: text("action").notNull(), // e.g. 'document.post', 'document.void', 'stock.adjust'
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    beforeJson: jsonb("before_json"),
    afterJson: jsonb("after_json"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("audit_logs_org_created_at_idx").on(table.orgId, table.createdAt),
    index("audit_logs_org_entity_idx").on(table.orgId, table.entityType, table.entityId),
  ],
);

// ============================================================================
// Inferred Types
// ============================================================================

export type Organization = typeof organizations.$inferSelect;
export type User = typeof users.$inferSelect;
export type Membership = typeof memberships.$inferSelect;
export type MemberRole = Membership["role"];
export type Product = typeof products.$inferSelect;
export type Warehouse = typeof warehouses.$inferSelect;
export type StockLedgerEntry = typeof stockLedger.$inferSelect;
export type Account = typeof accounts.$inferSelect;
export type DocumentRecord = typeof documents.$inferSelect;
export type DocumentItemRecord = typeof documentItems.$inferSelect;
export type AuditLogRecord = typeof auditLogs.$inferSelect;
