import { describe, expect, it } from "vitest";
import { AuthorizationError, TenantIsolationError } from "@/lib/permissions";
import {
  buildPostDocumentTransition,
  buildVoidDocumentTransition,
  DocumentStateError,
} from "@/lib/transactions";
import type { DocumentModel, SessionContext } from "@/lib/types";

const adminSession: SessionContext = {
  orgId: "org-a",
  userId: "usr-admin",
  role: "admin",
  userName: "Lucía",
  userEmail: "admin@demo.agrostock.ar",
};

const salesSession: SessionContext = {
  ...adminSession,
  userId: "usr-sales",
  role: "sales",
};

const otherOrgAdmin: SessionContext = {
  ...adminSession,
  orgId: "org-b",
};

function makeDraftDoc(overrides: Partial<DocumentModel> = {}): DocumentModel {
  return {
    id: "doc-100",
    orgId: "org-a",
    accountId: "acc-1",
    warehouseId: "wh-1",
    docType: "remito_ingreso",
    number: "0004-00019088",
    date: "2026-12-18",
    currency: "USD",
    total: 1200,
    source: "agroscan",
    status: "draft",
    createdBy: "usr-admin",
    createdAt: "2026-12-18T10:00:00Z",
    items: [
      {
        id: "it-1",
        documentId: "doc-100",
        productId: "prod-1",
        qty: 200,
        unitPrice: 6,
      },
    ],
    ...overrides,
  };
}

describe("atomic document lifecycle transitions & audit logs", () => {
  it("transitions draft -> posted, generates positive ledger entries and audit log", () => {
    const draft = makeDraftDoc();
    const res = buildPostDocumentTransition(
      draft,
      adminSession,
      "2026-12-18T12:00:00Z",
    );

    expect(res.document.status).toBe("posted");
    expect(res.document.postedAt).toBe("2026-12-18T12:00:00Z");
    expect(res.ledgerEntries).toHaveLength(1);
    expect(res.ledgerEntries[0]?.qtyDelta).toBe(200);
    expect(res.ledgerEntries[0]?.type).toBe("in");
    expect(res.auditLog.action).toBe("document.post");
    expect(res.auditLog.actorUserId).toBe(adminSession.userId);
  });

  it("generates negative qtyDelta when posting an outbound document", () => {
    const outbound = makeDraftDoc({ docType: "remito_egreso" });
    const res = buildPostDocumentTransition(outbound, adminSession);

    expect(res.ledgerEntries[0]?.qtyDelta).toBe(-200);
    expect(res.ledgerEntries[0]?.type).toBe("out");
  });

  it("blocks sales role from posting a draft document", () => {
    const draft = makeDraftDoc();
    expect(() =>
      buildPostDocumentTransition(draft, salesSession),
    ).toThrowError(AuthorizationError);
  });

  it("blocks cross-tenant document posting", () => {
    const draft = makeDraftDoc();
    expect(() =>
      buildPostDocumentTransition(draft, otherOrgAdmin),
    ).toThrowError(TenantIsolationError);
  });

  it("rejects posting a document that is already posted", () => {
    const posted = makeDraftDoc({ status: "posted" });
    expect(() =>
      buildPostDocumentTransition(posted, adminSession),
    ).toThrowError(DocumentStateError);
  });

  it("voids a posted document by emitting compensating reversal ledger entries", () => {
    const draft = makeDraftDoc();
    const posted = buildPostDocumentTransition(
      draft,
      adminSession,
      "2026-12-18T12:00:00Z",
    );

    const voided = buildVoidDocumentTransition(
      posted.document,
      posted.ledgerEntries,
      adminSession,
      "Error de carga",
      "2026-12-18T13:00:00Z",
    );

    expect(voided.document.status).toBe("void");
    expect(voided.ledgerEntries).toHaveLength(1);
    expect(voided.ledgerEntries[0]?.qtyDelta).toBe(-200);
    expect(voided.ledgerEntries[0]?.refType).toBe("void_reversal");
    expect(voided.auditLog.action).toBe("document.void");
  });
});
