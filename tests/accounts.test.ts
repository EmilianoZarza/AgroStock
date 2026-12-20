import { describe, expect, it } from "vitest";
import {
  buildAccountMovements,
  calculateAccountsSummary,
  getAccountDocumentDelta,
} from "@/lib/accounts";
import type { AccountModel, DocumentModel } from "@/lib/types";

const ORG_A = "org-a";
const ORG_B = "org-b";

const accounts: AccountModel[] = [
  {
    id: "cus-1",
    orgId: ORG_A,
    type: "customer",
    name: "Estancia Don Alberto",
    cuit: "30-70543122-9",
  },
  {
    id: "sup-1",
    orgId: ORG_A,
    type: "supplier",
    name: "Insumos del Sur S.R.L.",
    cuit: "30-69881234-2",
  },
  {
    id: "cus-b",
    orgId: ORG_B,
    type: "customer",
    name: "Cliente Org B",
    cuit: "30-11111111-1",
  },
];

const documents: DocumentModel[] = [
  {
    id: "d1",
    orgId: ORG_A,
    accountId: "cus-1",
    warehouseId: "wh-1",
    docType: "factura_venta",
    number: "0001-00001",
    date: "2026-11-01",
    currency: "USD",
    total: 5000,
    source: "manual",
    status: "posted",
    createdBy: "u1",
    createdAt: "2026-11-01T10:00:00Z",
    items: [],
  },
  {
    id: "d2",
    orgId: ORG_A,
    accountId: "cus-1",
    warehouseId: "wh-1",
    docType: "nota_credito",
    number: "0001-00002",
    date: "2026-11-05",
    currency: "USD",
    total: 800,
    source: "manual",
    status: "posted",
    createdBy: "u1",
    createdAt: "2026-11-05T10:00:00Z",
    items: [],
  },
  {
    id: "d3",
    orgId: ORG_A,
    accountId: "cus-1",
    warehouseId: "wh-1",
    docType: "remito_egreso",
    number: "0001-00003",
    date: "2026-11-10",
    currency: "ARS",
    total: 250000,
    source: "manual",
    status: "posted",
    createdBy: "u1",
    createdAt: "2026-11-10T10:00:00Z",
    items: [],
  },
  // Draft y void NO deben sumar saldo
  {
    id: "d4",
    orgId: ORG_A,
    accountId: "cus-1",
    warehouseId: "wh-1",
    docType: "factura_venta",
    number: "0001-00004",
    date: "2026-11-11",
    currency: "USD",
    total: 99999,
    source: "manual",
    status: "draft",
    createdBy: "u1",
    createdAt: "2026-11-11T10:00:00Z",
    items: [],
  },
  {
    id: "d5",
    orgId: ORG_A,
    accountId: "sup-1",
    warehouseId: "wh-1",
    docType: "remito_ingreso",
    number: "0004-00010",
    date: "2026-11-12",
    currency: "USD",
    total: 3200,
    source: "agroscan",
    status: "posted",
    createdBy: "u1",
    createdAt: "2026-11-12T10:00:00Z",
    items: [],
  },
  {
    id: "d6",
    orgId: ORG_A,
    accountId: "sup-1",
    warehouseId: "wh-1",
    docType: "factura_compra",
    number: "0004-00011",
    date: "2026-11-13",
    currency: "USD",
    total: 7000,
    source: "manual",
    status: "void",
    createdBy: "u1",
    createdAt: "2026-11-13T10:00:00Z",
    items: [],
  },
  // Documento de Org B no debe filtrarse en Org A
  {
    id: "db1",
    orgId: ORG_B,
    accountId: "cus-1",
    warehouseId: "wh-b",
    docType: "factura_venta",
    number: "9999-00001",
    date: "2026-11-14",
    currency: "USD",
    total: 50000,
    source: "manual",
    status: "posted",
    createdBy: "ub1",
    createdAt: "2026-11-14T10:00:00Z",
    items: [],
  },
];

describe("current account calculations (USD / ARS) & org_id isolation", () => {
  it("computes signed deltas by account and document type", () => {
    expect(getAccountDocumentDelta("customer", "factura_venta", 1000)).toBe(
      1000,
    );
    expect(getAccountDocumentDelta("customer", "nota_credito", 250)).toBe(-250);
    expect(getAccountDocumentDelta("supplier", "remito_ingreso", 500)).toBe(
      500,
    );
    expect(getAccountDocumentDelta("customer", "ajuste_stock", 500)).toBe(0);
  });

  it("aggregates only posted documents separated by USD and ARS", () => {
    const summary = calculateAccountsSummary(accounts, documents, ORG_A);

    expect(summary.accounts).toHaveLength(2);
    expect(summary.customerReceivableUsd).toBe(4200);
    expect(summary.customerReceivableArs).toBe(250000);
    expect(summary.supplierPayableUsd).toBe(3200);
    expect(summary.supplierPayableArs).toBe(0);

    const customer = summary.accounts.find((a) => a.accountId === "cus-1");
    expect(customer?.postedDocCount).toBe(3);
    expect(customer?.draftDocCount).toBe(1);
  });

  it("isolates account movements strictly by org_id", () => {
    const movements = buildAccountMovements(accounts[0]!, documents, ORG_A);
    expect(movements).toHaveLength(3);
    expect(movements.some((m) => m.number === "9999-00001")).toBe(false);

    // Asking for Org A account under Org B returns empty
    expect(buildAccountMovements(accounts[0]!, documents, ORG_B)).toEqual([]);
  });
});
