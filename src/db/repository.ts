import { and, desc, eq } from "drizzle-orm";
import { getDb } from "./index";
import {
  accounts,
  auditLogs,
  documentItems,
  documents,
  products,
  stockLedger,
  warehouses,
} from "./schema";
import {
  calculateAccountsSummary,
  type AccountsSummary,
} from "@/lib/accounts";
import {
  buildProductKardex,
  calculateStockSummary,
  type KardexRow,
  type StockSummary,
} from "@/lib/ledger";
import { assertPermission } from "@/lib/permissions";
import {
  buildPostDocumentTransition,
  buildVoidDocumentTransition,
} from "@/lib/transactions";
import type {
  AccountModel,
  AuditLogModel,
  DocumentModel,
  ProductModel,
  SessionContext,
  StockLedgerModel,
  WarehouseModel,
} from "@/lib/types";
import type {
  CreateDocumentInput,
  ManualStockAdjustInput,
} from "@/lib/validation";

function mapProduct(row: typeof products.$inferSelect): ProductModel {
  return {
    id: row.id,
    orgId: row.orgId,
    sku: row.sku,
    name: row.name,
    activeIngredient: row.activeIngredient,
    category: row.category,
    unit: row.unit,
    packageSize: Number(row.packageSize),
    minStock: Number(row.minStock),
  };
}

function mapWarehouse(row: typeof warehouses.$inferSelect): WarehouseModel {
  return {
    id: row.id,
    orgId: row.orgId,
    name: row.name,
    location: row.location,
  };
}

function mapLedgerEntry(row: typeof stockLedger.$inferSelect): StockLedgerModel {
  return {
    id: row.id,
    orgId: row.orgId,
    productId: row.productId,
    warehouseId: row.warehouseId,
    type: row.type,
    qtyDelta: Number(row.qtyDelta),
    unitCostUsd: Number(row.unitCostUsd),
    refType: row.refType,
    refId: row.refId,
    notes: row.notes,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getOrgStockSummary(
  context: SessionContext,
): Promise<StockSummary> {
  assertPermission(context, "stock:view");
  const db = getDb();

  const [productRows, ledgerRows] = await Promise.all([
    db.select().from(products).where(eq(products.orgId, context.orgId)),
    db.select().from(stockLedger).where(eq(stockLedger.orgId, context.orgId)),
  ]);

  return calculateStockSummary(
    productRows.map(mapProduct),
    ledgerRows.map(mapLedgerEntry),
    context.orgId,
  );
}

export async function getOrgProductKardex(
  context: SessionContext,
  productId: string,
  warehouseId?: string,
): Promise<{ product: ProductModel; rows: KardexRow[] } | null> {
  assertPermission(context, "stock:view");
  const db = getDb();

  const [productRow] = await db
    .select()
    .from(products)
    .where(and(eq(products.id, productId), eq(products.orgId, context.orgId)))
    .limit(1);

  if (!productRow) return null;

  const [warehouseRows, ledgerRows] = await Promise.all([
    db.select().from(warehouses).where(eq(warehouses.orgId, context.orgId)),
    db
      .select()
      .from(stockLedger)
      .where(
        and(
          eq(stockLedger.orgId, context.orgId),
          eq(stockLedger.productId, productId),
        ),
      ),
  ]);

  return {
    product: mapProduct(productRow),
    rows: buildProductKardex(
      ledgerRows.map(mapLedgerEntry),
      warehouseRows.map(mapWarehouse),
      context.orgId,
      productId,
      warehouseId,
    ),
  };
}

export async function listOrgDocuments(
  context: SessionContext,
): Promise<DocumentModel[]> {
  assertPermission(context, "document:view");
  const db = getDb();

  const docRows = await db
    .select()
    .from(documents)
    .where(eq(documents.orgId, context.orgId))
    .orderBy(desc(documents.createdAt));

  if (docRows.length === 0) return [];

  const allItems = await Promise.all(
    docRows.map((doc) =>
      db
        .select()
        .from(documentItems)
        .where(eq(documentItems.documentId, doc.id)),
    ),
  );

  return docRows.map((row, idx) => ({
    id: row.id,
    orgId: row.orgId,
    accountId: row.accountId,
    warehouseId: row.warehouseId,
    docType: row.docType,
    number: row.number,
    date: row.date,
    currency: row.currency,
    total: Number(row.total),
    source: row.source,
    status: row.status,
    notes: row.notes,
    createdBy: row.createdBy,
    postedAt: row.postedAt?.toISOString() ?? null,
    voidedAt: row.voidedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    items: (allItems[idx] ?? []).map((item) => ({
      id: item.id,
      documentId: item.documentId,
      productId: item.productId,
      qty: Number(item.qty),
      unitPrice: Number(item.unitPrice),
    })),
  }));
}

export async function createDraftDocument(
  context: SessionContext,
  input: CreateDocumentInput,
): Promise<DocumentModel> {
  if (input.source === "agroscan") {
    assertPermission(context, "document:import_agroscan");
  } else {
    assertPermission(context, "document:draft");
  }

  const db = getDb();
  const total =
    Math.round(
      input.items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0) *
        100,
    ) / 100;

  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(documents)
      .values({
        orgId: context.orgId,
        accountId: input.accountId,
        warehouseId: input.warehouseId,
        docType: input.docType,
        number: input.number,
        date: input.date,
        currency: input.currency,
        total: total.toFixed(2),
        source: input.source,
        status: "draft",
        notes: input.notes ?? null,
        createdBy: context.userId,
      })
      .returning();

    if (!created) {
      throw new Error("No se pudo crear el documento.");
    }

    const insertedItems = await tx
      .insert(documentItems)
      .values(
        input.items.map((item) => ({
          documentId: created.id,
          productId: item.productId,
          qty: item.qty.toFixed(3),
          unitPrice: item.unitPrice.toFixed(4),
        })),
      )
      .returning();

    await tx.insert(auditLogs).values({
      orgId: context.orgId,
      actorUserId: context.userId,
      action:
        input.source === "agroscan"
          ? "document.import_agroscan"
          : "document.draft",
      entityType: "document",
      entityId: created.id,
      beforeJson: null,
      afterJson: {
        number: created.number,
        docType: created.docType,
        source: created.source,
        itemCount: insertedItems.length,
        total,
      },
    });

    return {
      id: created.id,
      orgId: created.orgId,
      accountId: created.accountId,
      warehouseId: created.warehouseId,
      docType: created.docType,
      number: created.number,
      date: created.date,
      currency: created.currency,
      total: Number(created.total),
      source: created.source,
      status: created.status,
      notes: created.notes,
      createdBy: created.createdBy,
      postedAt: null,
      voidedAt: null,
      createdAt: created.createdAt.toISOString(),
      items: insertedItems.map((it) => ({
        id: it.id,
        documentId: it.documentId,
        productId: it.productId,
        qty: Number(it.qty),
        unitPrice: Number(it.unitPrice),
      })),
    };
  });
}

export async function postOrgDocument(
  context: SessionContext,
  documentId: string,
): Promise<DocumentModel | null> {
  assertPermission(context, "document:post");
  const db = getDb();

  return db.transaction(async (tx) => {
    const [docRow] = await tx
      .select()
      .from(documents)
      .where(
        and(eq(documents.id, documentId), eq(documents.orgId, context.orgId)),
      )
      .limit(1);

    if (!docRow) return null;

    const itemRows = await tx
      .select()
      .from(documentItems)
      .where(eq(documentItems.documentId, docRow.id));

    const currentDoc: DocumentModel = {
      id: docRow.id,
      orgId: docRow.orgId,
      accountId: docRow.accountId,
      warehouseId: docRow.warehouseId,
      docType: docRow.docType,
      number: docRow.number,
      date: docRow.date,
      currency: docRow.currency,
      total: Number(docRow.total),
      source: docRow.source,
      status: docRow.status,
      notes: docRow.notes,
      createdBy: docRow.createdBy,
      postedAt: docRow.postedAt?.toISOString() ?? null,
      voidedAt: docRow.voidedAt?.toISOString() ?? null,
      createdAt: docRow.createdAt.toISOString(),
      items: itemRows.map((it) => ({
        id: it.id,
        documentId: it.documentId,
        productId: it.productId,
        qty: Number(it.qty),
        unitPrice: Number(it.unitPrice),
      })),
    };

    const transition = buildPostDocumentTransition(currentDoc, context);

    await tx
      .update(documents)
      .set({
        status: "posted",
        postedAt: new Date(transition.document.postedAt!),
      })
      .where(
        and(eq(documents.id, documentId), eq(documents.orgId, context.orgId)),
      );

    await tx.insert(stockLedger).values(
      transition.ledgerEntries.map((entry) => ({
        orgId: entry.orgId,
        productId: entry.productId,
        warehouseId: entry.warehouseId,
        type: entry.type,
        qtyDelta: entry.qtyDelta.toFixed(3),
        unitCostUsd: entry.unitCostUsd.toFixed(4),
        refType: entry.refType,
        refId: entry.refId,
        notes: entry.notes ?? null,
        createdBy: entry.createdBy,
      })),
    );

    await tx.insert(auditLogs).values({
      orgId: transition.auditLog.orgId,
      actorUserId: transition.auditLog.actorUserId,
      action: transition.auditLog.action,
      entityType: transition.auditLog.entityType,
      entityId: transition.auditLog.entityId,
      beforeJson: transition.auditLog.beforeJson,
      afterJson: transition.auditLog.afterJson,
    });

    return transition.document;
  });
}

export async function voidOrgDocument(
  context: SessionContext,
  documentId: string,
  reason = "Anulación de comprobante",
): Promise<DocumentModel | null> {
  assertPermission(context, "document:void");
  const db = getDb();

  return db.transaction(async (tx) => {
    const [docRow] = await tx
      .select()
      .from(documents)
      .where(
        and(eq(documents.id, documentId), eq(documents.orgId, context.orgId)),
      )
      .limit(1);

    if (!docRow) return null;

    const [itemRows, existingLedgerRows] = await Promise.all([
      tx
        .select()
        .from(documentItems)
        .where(eq(documentItems.documentId, docRow.id)),
      tx
        .select()
        .from(stockLedger)
        .where(
          and(
            eq(stockLedger.orgId, context.orgId),
            eq(stockLedger.refType, "document"),
            eq(stockLedger.refId, docRow.id),
          ),
        ),
    ]);

    const currentDoc: DocumentModel = {
      id: docRow.id,
      orgId: docRow.orgId,
      accountId: docRow.accountId,
      warehouseId: docRow.warehouseId,
      docType: docRow.docType,
      number: docRow.number,
      date: docRow.date,
      currency: docRow.currency,
      total: Number(docRow.total),
      source: docRow.source,
      status: docRow.status,
      notes: docRow.notes,
      createdBy: docRow.createdBy,
      postedAt: docRow.postedAt?.toISOString() ?? null,
      voidedAt: docRow.voidedAt?.toISOString() ?? null,
      createdAt: docRow.createdAt.toISOString(),
      items: itemRows.map((it) => ({
        id: it.id,
        documentId: it.documentId,
        productId: it.productId,
        qty: Number(it.qty),
        unitPrice: Number(it.unitPrice),
      })),
    };

    const transition = buildVoidDocumentTransition(
      currentDoc,
      existingLedgerRows.map(mapLedgerEntry),
      context,
      reason,
    );

    await tx
      .update(documents)
      .set({
        status: "void",
        voidedAt: new Date(transition.document.voidedAt!),
      })
      .where(
        and(eq(documents.id, documentId), eq(documents.orgId, context.orgId)),
      );

    if (transition.ledgerEntries.length > 0) {
      await tx.insert(stockLedger).values(
        transition.ledgerEntries.map((entry) => ({
          orgId: entry.orgId,
          productId: entry.productId,
          warehouseId: entry.warehouseId,
          type: entry.type,
          qtyDelta: entry.qtyDelta.toFixed(3),
          unitCostUsd: entry.unitCostUsd.toFixed(4),
          refType: entry.refType,
          refId: entry.refId,
          notes: entry.notes ?? null,
          createdBy: entry.createdBy,
        })),
      );
    }

    await tx.insert(auditLogs).values({
      orgId: transition.auditLog.orgId,
      actorUserId: transition.auditLog.actorUserId,
      action: transition.auditLog.action,
      entityType: transition.auditLog.entityType,
      entityId: transition.auditLog.entityId,
      beforeJson: transition.auditLog.beforeJson,
      afterJson: transition.auditLog.afterJson,
    });

    return transition.document;
  });
}

export async function recordManualStockAdjustment(
  context: SessionContext,
  input: ManualStockAdjustInput,
): Promise<StockLedgerModel> {
  assertPermission(context, "stock:adjust");
  const db = getDb();

  return db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(stockLedger)
      .values({
        orgId: context.orgId,
        productId: input.productId,
        warehouseId: input.warehouseId,
        type: "adjust",
        qtyDelta: input.qtyDelta.toFixed(3),
        unitCostUsd: input.unitCostUsd.toFixed(4),
        refType: "manual_adjust",
        refId: null,
        notes: input.notes,
        createdBy: context.userId,
      })
      .returning();

    if (!inserted) {
      throw new Error("No se pudo registrar el ajuste en stock_ledger.");
    }

    await tx.insert(auditLogs).values({
      orgId: context.orgId,
      actorUserId: context.userId,
      action: "stock.adjust",
      entityType: "stock_ledger",
      entityId: inserted.id,
      beforeJson: null,
      afterJson: input,
    });

    return mapLedgerEntry(inserted);
  });
}

export async function listOrgAuditLogs(
  context: SessionContext,
): Promise<AuditLogModel[]> {
  assertPermission(context, "audit:view");
  const db = getDb();

  const rows = await db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.orgId, context.orgId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(100);

  return rows.map((row) => ({
    id: row.id,
    orgId: row.orgId,
    actorUserId: row.actorUserId,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    beforeJson: row.beforeJson,
    afterJson: row.afterJson,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function getOrgAccountsSummary(
  context: SessionContext,
): Promise<AccountsSummary> {
  assertPermission(context, "document:view");
  const db = getDb();

  const [accountRows, orgDocs] = await Promise.all([
    db.select().from(accounts).where(eq(accounts.orgId, context.orgId)),
    listOrgDocuments(context),
  ]);

  const mappedAccounts: AccountModel[] = accountRows.map((row) => ({
    id: row.id,
    orgId: row.orgId,
    type: row.type,
    name: row.name,
    cuit: row.cuit,
  }));

  return calculateAccountsSummary(mappedAccounts, orgDocs, context.orgId);
}
