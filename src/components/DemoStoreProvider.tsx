"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import {
  DEMO_ACCOUNTS,
  DEMO_AUDIT_LOGS,
  DEMO_DOCUMENTS,
  DEMO_LEDGER,
  DEMO_ORG_ID,
  DEMO_ORGANIZATION,
  DEMO_PRODUCTS,
  DEMO_USERS,
  DEMO_WAREHOUSES,
} from "@/lib/demo-data";
import { calculateStockSummary, type StockSummary } from "@/lib/ledger";
import {
  assertPermission,
  AuthorizationError,
} from "@/lib/permissions";
import {
  buildPostDocumentTransition,
  buildVoidDocumentTransition,
  DocumentStateError,
} from "@/lib/transactions";
import type {
  AccountModel,
  AuditLogModel,
  DocumentModel,
  MemberRole,
  OrganizationModel,
  ProductModel,
  SessionContext,
  StockLedgerModel,
  WarehouseModel,
} from "@/lib/types";
import {
  createDocumentSchema,
  manualStockAdjustSchema,
  type AgroScanPayload,
  type CreateDocumentInput,
} from "@/lib/validation";

interface ActionResult {
  ok: boolean;
  message: string;
}

interface DemoStoreValue {
  organization: OrganizationModel;
  session: SessionContext;
  setRole: (role: MemberRole) => void;
  products: ProductModel[];
  warehouses: WarehouseModel[];
  accounts: AccountModel[];
  ledger: StockLedgerModel[];
  documents: DocumentModel[];
  auditLogs: AuditLogModel[];
  stockSummary: StockSummary;
  postDocument: (documentId: string) => ActionResult;
  voidDocument: (documentId: string, reason?: string) => ActionResult;
  importAgroScanDraft: (
    payload: AgroScanPayload,
    warehouseId: string,
  ) => ActionResult;
  createManualDraft: (input: CreateDocumentInput) => ActionResult;
  adjustStockManual: (input: {
    productId: string;
    warehouseId: string;
    qtyDelta: number;
    unitCostUsd: number;
    notes: string;
  }) => ActionResult;
  resetDemo: () => void;
}

const DemoStoreContext = createContext<DemoStoreValue | null>(null);

function makeId(prefix: string): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return `${prefix}-${globalThis.crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}`;
}

export function DemoStoreProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<MemberRole>("owner");
  const [ledger, setLedger] = useState<StockLedgerModel[]>(() => [...DEMO_LEDGER]);
  const [documents, setDocuments] = useState<DocumentModel[]>(() => [
    ...DEMO_DOCUMENTS,
  ]);
  const [accounts, setAccounts] = useState<AccountModel[]>(() => [
    ...DEMO_ACCOUNTS,
  ]);
  const [auditLogs, setAuditLogs] = useState<AuditLogModel[]>(() => [
    ...DEMO_AUDIT_LOGS,
  ]);

  const session: SessionContext = useMemo(() => {
    const user = DEMO_USERS[role];
    return {
      orgId: DEMO_ORG_ID,
      userId: user.id,
      role,
      userName: user.name,
      userEmail: user.email,
    };
  }, [role]);

  const stockSummary = useMemo(
    () => calculateStockSummary(DEMO_PRODUCTS, ledger, DEMO_ORG_ID),
    [ledger],
  );

  const postDocument = useCallback(
    (documentId: string): ActionResult => {
      const target = documents.find((d) => d.id === documentId);
      if (!target) {
        return { ok: false, message: "No se encontró el documento." };
      }

      try {
        const result = buildPostDocumentTransition(target, session);
        setDocuments((prev) =>
          prev.map((doc) => (doc.id === documentId ? result.document : doc)),
        );
        setLedger((prev) => [...prev, ...result.ledgerEntries]);
        setAuditLogs((prev) => [result.auditLog, ...prev]);
        return {
          ok: true,
          message: `Documento ${target.number} confirmado (${result.ledgerEntries.length} movimientos en stock_ledger).`,
        };
      } catch (err) {
        if (err instanceof AuthorizationError || err instanceof DocumentStateError) {
          return { ok: false, message: err.message };
        }
        return { ok: false, message: "No se pudo confirmar el documento." };
      }
    },
    [documents, session],
  );

  const voidDocument = useCallback(
    (documentId: string, reason = "Anulación manual en demo"): ActionResult => {
      const target = documents.find((d) => d.id === documentId);
      if (!target) {
        return { ok: false, message: "No se encontró el documento." };
      }

      try {
        const result = buildVoidDocumentTransition(
          target,
          ledger,
          session,
          reason,
        );
        setDocuments((prev) =>
          prev.map((doc) => (doc.id === documentId ? result.document : doc)),
        );
        setLedger((prev) => [...prev, ...result.ledgerEntries]);
        setAuditLogs((prev) => [result.auditLog, ...prev]);
        return {
          ok: true,
          message: `Documento ${target.number} anulado con ${result.ledgerEntries.length} asientos de reversa.`,
        };
      } catch (err) {
        if (err instanceof AuthorizationError || err instanceof DocumentStateError) {
          return { ok: false, message: err.message };
        }
        return { ok: false, message: "No se pudo anular el documento." };
      }
    },
    [documents, ledger, session],
  );

  const importAgroScanDraft = useCallback(
    (payload: AgroScanPayload, warehouseId: string): ActionResult => {
      try {
        assertPermission(session, "document:import_agroscan");
      } catch (err) {
        if (err instanceof AuthorizationError) {
          return { ok: false, message: err.message };
        }
        return { ok: false, message: "Permiso denegado." };
      }

      const unmapped: string[] = [];
      const docId = makeId("doc");

      const items = payload.items.map((item, idx) => {
        const match = DEMO_PRODUCTS.find(
          (p) =>
            (item.sku && p.sku.toLowerCase() === item.sku.toLowerCase()) ||
            p.name.toLowerCase() === item.productName.toLowerCase(),
        );
        if (!match) {
          unmapped.push(item.sku ? `${item.sku} (${item.productName})` : item.productName);
        }
        return {
          id: makeId(`item-${idx}`),
          documentId: docId,
          productId: match?.id ?? DEMO_PRODUCTS[0]!.id,
          qty: item.qty,
          unitPrice: item.unitPrice,
        };
      });

      if (unmapped.length > 0) {
        return {
          ok: false,
          message: `Productos sin coincidencia en el catálogo: ${unmapped.join(", ")}.`,
        };
      }

      let account = accounts.find(
        (acc) => acc.cuit === payload.document.counterpartyCuit,
      );
      if (!account) {
        account = {
          id: makeId("acc"),
          orgId: DEMO_ORG_ID,
          type:
            payload.document.docType === "remito_egreso" ||
            payload.document.docType === "factura_venta"
              ? "customer"
              : "supplier",
          name: payload.document.counterpartyName,
          cuit: payload.document.counterpartyCuit,
        };
        setAccounts((prev) => [...prev, account!]);
      }

      const total =
        payload.document.total ??
        Math.round(
          items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0) * 100,
        ) / 100;

      const nowIso = new Date().toISOString();
      const draftDoc: DocumentModel = {
        id: docId,
        orgId: DEMO_ORG_ID,
        accountId: account.id,
        warehouseId,
        docType: payload.document.docType,
        number: payload.document.number,
        date: payload.document.date,
        currency: payload.document.currency,
        total,
        source: "agroscan",
        status: "draft",
        notes: `Importado desde AgroScan AI (${payload.extractedAt.slice(0, 10)})`,
        createdBy: session.userId,
        createdAt: nowIso,
        items,
      };

      const log: AuditLogModel = {
        id: makeId("aud"),
        orgId: DEMO_ORG_ID,
        actorUserId: session.userId,
        action: "document.import_agroscan",
        entityType: "document",
        entityId: docId,
        beforeJson: null,
        afterJson: {
          number: draftDoc.number,
          source: "agroscan",
          itemCount: items.length,
        },
        createdAt: nowIso,
      };

      setDocuments((prev) => [draftDoc, ...prev]);
      setAuditLogs((prev) => [log, ...prev]);

      return {
        ok: true,
        message: `Borrador ${draftDoc.number} importado desde AgroScan AI. Revisalo y confirmalo para impactar el ledger.`,
      };
    },
    [accounts, session],
  );

  const adjustStockManual = useCallback(
    (input: {
      productId: string;
      warehouseId: string;
      qtyDelta: number;
      unitCostUsd: number;
      notes: string;
    }): ActionResult => {
      try {
        assertPermission(session, "stock:adjust");
      } catch (err) {
        if (err instanceof AuthorizationError) {
          return { ok: false, message: err.message };
        }
        return { ok: false, message: "Permiso denegado." };
      }

      const parsed = manualStockAdjustSchema.safeParse(input);
      if (!parsed.success) {
        return {
          ok: false,
          message: parsed.error.issues[0]?.message ?? "Datos de ajuste inválidos.",
        };
      }

      const nowIso = new Date().toISOString();
      const movement: StockLedgerModel = {
        id: makeId("adj"),
        orgId: DEMO_ORG_ID,
        productId: parsed.data.productId,
        warehouseId: parsed.data.warehouseId,
        type: "adjust",
        qtyDelta: parsed.data.qtyDelta,
        unitCostUsd: parsed.data.unitCostUsd,
        refType: "manual_adjust",
        refId: null,
        notes: parsed.data.notes,
        createdBy: session.userId,
        createdAt: nowIso,
      };

      const log: AuditLogModel = {
        id: makeId("aud"),
        orgId: DEMO_ORG_ID,
        actorUserId: session.userId,
        action: "stock.adjust",
        entityType: "stock_ledger",
        entityId: movement.id,
        beforeJson: null,
        afterJson: parsed.data,
        createdAt: nowIso,
      };

      setLedger((prev) => [...prev, movement]);
      setAuditLogs((prev) => [log, ...prev]);

      return {
        ok: true,
        message: `Ajuste registrado en stock_ledger (${parsed.data.qtyDelta > 0 ? "+" : ""}${parsed.data.qtyDelta}).`,
      };
    },
    [session],
  );

  const createManualDraft = useCallback(
    (input: CreateDocumentInput): ActionResult => {
      try {
        assertPermission(session, "document:draft");
      } catch (err) {
        if (err instanceof AuthorizationError) {
          return { ok: false, message: err.message };
        }
        return { ok: false, message: "Permiso denegado." };
      }

      const parsed = createDocumentSchema.safeParse(input);
      if (!parsed.success) {
        return {
          ok: false,
          message:
            parsed.error.issues[0]?.message ?? "Datos del borrador inválidos.",
        };
      }

      const docId = makeId("doc");
      const nowIso = new Date().toISOString();
      const total =
        Math.round(
          parsed.data.items.reduce(
            (sum, item) => sum + item.qty * item.unitPrice,
            0,
          ) * 100,
        ) / 100;

      const draftDoc: DocumentModel = {
        id: docId,
        orgId: DEMO_ORG_ID,
        accountId: parsed.data.accountId,
        warehouseId: parsed.data.warehouseId,
        docType: parsed.data.docType,
        number: parsed.data.number,
        date: parsed.data.date,
        currency: parsed.data.currency,
        total,
        source: "manual",
        status: "draft",
        notes: parsed.data.notes ?? "Borrador cargado manualmente",
        createdBy: session.userId,
        createdAt: nowIso,
        items: parsed.data.items.map((item, idx) => ({
          id: makeId(`item-${idx}`),
          documentId: docId,
          productId: item.productId,
          qty: item.qty,
          unitPrice: item.unitPrice,
        })),
      };

      const log: AuditLogModel = {
        id: makeId("aud"),
        orgId: DEMO_ORG_ID,
        actorUserId: session.userId,
        action: "document.draft",
        entityType: "document",
        entityId: docId,
        beforeJson: null,
        afterJson: {
          number: draftDoc.number,
          docType: draftDoc.docType,
          source: "manual",
          total,
        },
        createdAt: nowIso,
      };

      setDocuments((prev) => [draftDoc, ...prev]);
      setAuditLogs((prev) => [log, ...prev]);

      return {
        ok: true,
        message: `Borrador manual ${draftDoc.number} creado. Confirmalo para impactar el ledger.`,
      };
    },
    [session],
  );

  const resetDemo = useCallback(() => {
    setLedger([...DEMO_LEDGER]);
    setDocuments([...DEMO_DOCUMENTS]);
    setAccounts([...DEMO_ACCOUNTS]);
    setAuditLogs([...DEMO_AUDIT_LOGS]);
    setRole("owner");
  }, []);

  const value: DemoStoreValue = {
    organization: DEMO_ORGANIZATION,
    session,
    setRole,
    products: DEMO_PRODUCTS,
    warehouses: DEMO_WAREHOUSES,
    accounts,
    ledger,
    documents,
    auditLogs,
    stockSummary,
    postDocument,
    voidDocument,
    importAgroScanDraft,
    createManualDraft,
    adjustStockManual,
    resetDemo,
  };

  return (
    <DemoStoreContext.Provider value={value}>
      {children}
    </DemoStoreContext.Provider>
  );
}

export function useDemoStore(): DemoStoreValue {
  const ctx = useContext(DemoStoreContext);
  if (!ctx) {
    throw new Error("useDemoStore debe usarse dentro de DemoStoreProvider.");
  }
  return ctx;
}
