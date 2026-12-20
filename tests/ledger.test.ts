import { describe, expect, it } from "vitest";
import {
  buildProductKardex,
  calculateProductStock,
  calculateStockSummary,
  calculateWeightedAvgCostUsd,
  filterLedgerByOrg,
} from "@/lib/ledger";
import type { ProductModel, StockLedgerModel, WarehouseModel } from "@/lib/types";

const ORG_A = "org-a";
const ORG_B = "org-b";

const warehouses: WarehouseModel[] = [
  { id: "wh-a1", orgId: ORG_A, name: "Depósito Central", location: "Pergamino" },
  { id: "wh-a2", orgId: ORG_A, name: "Galpón Norte", location: "Tandil" },
  { id: "wh-b1", orgId: ORG_B, name: "Depósito Org B", location: "Rosario" },
];

const products: ProductModel[] = [
  {
    id: "prod-1",
    orgId: ORG_A,
    sku: "HERB-GLI-20",
    name: "Glifosato 48%",
    activeIngredient: "Glifosato",
    category: "Herbicida",
    unit: "L",
    packageSize: 20,
    minStock: 100,
  },
  {
    id: "prod-2",
    orgId: ORG_A,
    sku: "FERT-UREA-1T",
    name: "Urea Granulada",
    activeIngredient: "N 46%",
    category: "Fertilizante",
    unit: "kg",
    packageSize: 1000,
    minStock: 500,
  },
  {
    id: "prod-b1",
    orgId: ORG_B,
    sku: "HERB-GLI-20",
    name: "Glifosato Org B",
    activeIngredient: "Glifosato",
    category: "Herbicida",
    unit: "L",
    packageSize: 20,
    minStock: 50,
  },
];

const ledger: StockLedgerModel[] = [
  {
    id: "m1",
    orgId: ORG_A,
    productId: "prod-1",
    warehouseId: "wh-a1",
    type: "in",
    qtyDelta: 100,
    unitCostUsd: 6,
    refType: "opening_balance",
    refId: null,
    createdBy: "u1",
    createdAt: "2026-10-01T10:00:00Z",
  },
  {
    id: "m2",
    orgId: ORG_A,
    productId: "prod-1",
    warehouseId: "wh-a1",
    type: "in",
    qtyDelta: 100,
    unitCostUsd: 8,
    refType: "document",
    refId: "doc-1",
    createdBy: "u1",
    createdAt: "2026-10-05T10:00:00Z",
  },
  {
    id: "m3",
    orgId: ORG_A,
    productId: "prod-1",
    warehouseId: "wh-a1",
    type: "out",
    qtyDelta: -120,
    unitCostUsd: 7,
    refType: "document",
    refId: "doc-2",
    createdBy: "u1",
    createdAt: "2026-10-10T10:00:00Z",
  },
  {
    id: "m4",
    orgId: ORG_A,
    productId: "prod-1",
    warehouseId: "wh-a2",
    type: "adjust",
    qtyDelta: 10,
    unitCostUsd: 7,
    refType: "manual_adjust",
    refId: null,
    createdBy: "u1",
    createdAt: "2026-10-12T10:00:00Z",
  },
  {
    id: "m5",
    orgId: ORG_A,
    productId: "prod-2",
    warehouseId: "wh-a1",
    type: "in",
    qtyDelta: 800,
    unitCostUsd: 0.6,
    refType: "document",
    refId: "doc-3",
    createdBy: "u1",
    createdAt: "2026-10-13T10:00:00Z",
  },
  // Movimiento de otra organización (Org B) sobre un productId similar
  {
    id: "mb1",
    orgId: ORG_B,
    productId: "prod-1",
    warehouseId: "wh-b1",
    type: "in",
    qtyDelta: 9999,
    unitCostUsd: 100,
    refType: "opening_balance",
    refId: null,
    createdBy: "ub1",
    createdAt: "2026-10-02T10:00:00Z",
  },
];

describe("stock_ledger pure calculations & org_id isolation", () => {
  it("calculates current stock across in, out, and adjust movements", () => {
    const stock = calculateProductStock(ledger, ORG_A, "prod-1");
    expect(stock).toBe(90);
  });

  it("filters stock by warehouse when warehouseId is provided", () => {
    expect(calculateProductStock(ledger, ORG_A, "prod-1", "wh-a1")).toBe(80);
    expect(calculateProductStock(ledger, ORG_A, "prod-1", "wh-a2")).toBe(10);
  });

  it("isolates movements strictly by org_id so Org B cannot leak into Org A", () => {
    const orgAOnly = filterLedgerByOrg(ledger, ORG_A);
    expect(orgAOnly).toHaveLength(5);
    expect(orgAOnly.every((m) => m.orgId === ORG_A)).toBe(true);

    // Even though Org B has a movement referencing productId "prod-1", Org A ignores it.
    expect(calculateProductStock(ledger, ORG_A, "prod-1")).toBe(90);
    expect(calculateProductStock(ledger, ORG_B, "prod-1")).toBe(9999);
  });

  it("returns empty list when orgId is empty", () => {
    expect(filterLedgerByOrg(ledger, "")).toEqual([]);
  });

  it("calculates weighted average unit cost USD from positive inbound entries", () => {
    // (100 * 6 + 100 * 8 + 10 * 7) / (100 + 100 + 10) = 1470 / 210 = 7
    const avgCost = calculateWeightedAvgCostUsd(ledger, ORG_A, "prod-1");
    expect(avgCost).toBe(7);
  });

  it("builds executive summary with total USD value and minimum stock alerts", () => {
    const summary = calculateStockSummary(products, ledger, ORG_A);
    expect(summary.productCount).toBe(2);
    expect(summary.lowStockCount).toBe(1);
    expect(summary.lowStockAlerts[0]?.productId).toBe("prod-1");
    // prod-1: 90 * 7 = 630 USD; prod-2: 800 * 0.6 = 480 USD -> total 1110 USD
    expect(summary.totalValueUsd).toBe(1110);
  });

  it("builds chronological product kardex with running balance", () => {
    const rows = buildProductKardex(ledger, warehouses, ORG_A, "prod-1");
    expect(rows).toHaveLength(4);
    expect(rows.map((r) => r.runningBalance)).toEqual([100, 200, 80, 90]);
    expect(rows[3]?.warehouseName).toBe("Galpón Norte");
  });
});
