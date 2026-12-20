import { assertPermission, assertSameOrg } from "./permissions";
import type {
  AuditLogModel,
  DocumentModel,
  DocumentType,
  SessionContext,
  StockLedgerModel,
  StockMovementType,
} from "./types";

export class DocumentStateError extends Error {
  public readonly statusCode = 409;

  constructor(message: string) {
    super(message);
    this.name = "DocumentStateError";
  }
}

export interface TransitionResult {
  document: DocumentModel;
  ledgerEntries: StockLedgerModel[];
  auditLog: AuditLogModel;
}

function getMovementDirection(docType: DocumentType): {
  type: StockMovementType;
  sign: 1 | -1;
} {
  switch (docType) {
    case "remito_ingreso":
    case "factura_compra":
    case "nota_credito":
      return { type: "in", sign: 1 };
    case "remito_egreso":
    case "factura_venta":
      return { type: "out", sign: -1 };
    case "ajuste_stock":
      return { type: "adjust", sign: 1 };
  }
}

function createId(prefix: string, seedIndex: number, nowIso: string): string {
  const compactTime = nowIso.replace(/[^0-9]/g, "").slice(0, 14);
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return `${prefix}-${globalThis.crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${compactTime}-${seedIndex}`;
}

/**
 * Construye de forma pura la transición atómica `draft` -> `posted`.
 * Valida permisos (`document:post`), aislamiento `org_id` y genera los
 * movimientos inmutables de `stock_ledger` + registro de `audit_logs`.
 */
export function buildPostDocumentTransition(
  document: DocumentModel,
  context: SessionContext,
  nowIso: string = new Date().toISOString(),
): TransitionResult {
  assertPermission(context, "document:post");
  assertSameOrg(context.orgId, document.orgId, "documento");

  if (document.status !== "draft") {
    throw new DocumentStateError(
      `Solo se pueden confirmar documentos en estado 'draft' (estado actual: '${document.status}').`,
    );
  }

  if (document.items.length === 0) {
    throw new DocumentStateError(
      "No se puede confirmar un documento sin ítems.",
    );
  }

  const { type, sign } = getMovementDirection(document.docType);
  const postedDocument: DocumentModel = {
    ...document,
    status: "posted",
    postedAt: nowIso,
  };

  const ledgerEntries: StockLedgerModel[] = document.items.map(
    (item, idx) => ({
      id: createId("led", idx, nowIso),
      orgId: document.orgId,
      productId: item.productId,
      warehouseId: document.warehouseId,
      type,
      qtyDelta: Math.round(item.qty * sign * 1000) / 1000,
      unitCostUsd: item.unitPrice,
      refType: "document",
      refId: document.id,
      notes: `${document.docType} ${document.number} (${document.source})`,
      createdBy: context.userId,
      createdAt: nowIso,
    }),
  );

  const auditLog: AuditLogModel = {
    id: createId("aud", 0, nowIso),
    orgId: document.orgId,
    actorUserId: context.userId,
    action: "document.post",
    entityType: "document",
    entityId: document.id,
    beforeJson: {
      status: document.status,
      postedAt: document.postedAt ?? null,
    },
    afterJson: {
      status: postedDocument.status,
      postedAt: postedDocument.postedAt,
      generatedMovements: ledgerEntries.length,
    },
    createdAt: nowIso,
  };

  return {
    document: postedDocument,
    ledgerEntries,
    auditLog,
  };
}

/**
 * Construye de forma pura la anulación atómica `posted` -> `void`.
 * Nunca borra movimientos previos del `stock_ledger`: emite asientos de reversa
 * compensatorios para preservar la trazabilidad completa.
 */
export function buildVoidDocumentTransition(
  document: DocumentModel,
  existingMovements: readonly StockLedgerModel[],
  context: SessionContext,
  reason = "Anulación de comprobante",
  nowIso: string = new Date().toISOString(),
): TransitionResult {
  assertPermission(context, "document:void");
  assertSameOrg(context.orgId, document.orgId, "documento");

  if (document.status !== "posted") {
    throw new DocumentStateError(
      `Solo se pueden anular documentos confirmados en estado 'posted' (estado actual: '${document.status}').`,
    );
  }

  const originalMovements = existingMovements.filter(
    (entry) =>
      entry.orgId === document.orgId &&
      entry.refType === "document" &&
      entry.refId === document.id,
  );

  const reversalEntries: StockLedgerModel[] = originalMovements.map(
    (entry, idx) => ({
      id: createId("rev", idx, nowIso),
      orgId: document.orgId,
      productId: entry.productId,
      warehouseId: entry.warehouseId,
      type: "adjust",
      qtyDelta: Math.round(-entry.qtyDelta * 1000) / 1000,
      unitCostUsd: entry.unitCostUsd,
      refType: "void_reversal",
      refId: document.id,
      notes: `Reversa por anulación de ${document.number}: ${reason}`,
      createdBy: context.userId,
      createdAt: nowIso,
    }),
  );

  const voidedDocument: DocumentModel = {
    ...document,
    status: "void",
    voidedAt: nowIso,
  };

  const auditLog: AuditLogModel = {
    id: createId("aud", 0, nowIso),
    orgId: document.orgId,
    actorUserId: context.userId,
    action: "document.void",
    entityType: "document",
    entityId: document.id,
    beforeJson: {
      status: document.status,
      voidedAt: document.voidedAt ?? null,
    },
    afterJson: {
      status: voidedDocument.status,
      voidedAt: voidedDocument.voidedAt,
      reason,
      reversedMovements: reversalEntries.length,
    },
    createdAt: nowIso,
  };

  return {
    document: voidedDocument,
    ledgerEntries: reversalEntries,
    auditLog,
  };
}
