import type { ProductModel, StockLedgerModel, WarehouseModel } from "./types";

export interface ProductStockSnapshot {
  productId: string;
  sku: string;
  name: string;
  activeIngredient: string;
  category: string;
  unit: string;
  packageSize: number;
  minStock: number;
  currentStock: number;
  avgUnitCostUsd: number;
  totalValueUsd: number;
  isLowStock: boolean;
  movementCount: number;
  byWarehouse: Record<string, number>;
}

export interface KardexRow {
  movementId: string;
  createdAt: string;
  type: StockLedgerModel["type"];
  qtyDelta: number;
  runningBalance: number;
  unitCostUsd: number;
  movementValueUsd: number;
  warehouseId: string;
  warehouseName: string;
  refType: string;
  refId: string | null;
  notes?: string | null;
  createdBy: string;
}

export interface StockSummary {
  orgId: string;
  totalValueUsd: number;
  totalUnits: number;
  productCount: number;
  lowStockCount: number;
  lowStockAlerts: ProductStockSnapshot[];
  products: ProductStockSnapshot[];
}

function roundQty(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function roundUsd(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Filtra movimientos strictly por `orgId` para garantizar aislamiento multi-tenant.
 */
export function filterLedgerByOrg(
  movements: readonly StockLedgerModel[],
  orgId: string,
): StockLedgerModel[] {
  if (!orgId) return [];
  return movements.filter((entry) => entry.orgId === orgId);
}

/**
 * Calcula el stock actual de un producto a partir del libro mayor inmutable.
 * Opcionalmente filtra por depósito (`warehouseId`).
 */
export function calculateProductStock(
  movements: readonly StockLedgerModel[],
  orgId: string,
  productId: string,
  warehouseId?: string,
): number {
  let total = 0;
  for (const entry of movements) {
    if (entry.orgId !== orgId) continue;
    if (entry.productId !== productId) continue;
    if (warehouseId && entry.warehouseId !== warehouseId) continue;
    total += entry.qtyDelta;
  }
  return roundQty(total);
}

/**
 * Calcula el costo promedio ponderado en USD usando los movimientos de ingreso (`qtyDelta > 0`).
 * Si no hay ingresos positivos, toma el último costo registrado (o 0).
 */
export function calculateWeightedAvgCostUsd(
  movements: readonly StockLedgerModel[],
  orgId: string,
  productId: string,
): number {
  let totalQty = 0;
  let totalCost = 0;
  let fallbackCost = 0;

  for (const entry of movements) {
    if (entry.orgId !== orgId || entry.productId !== productId) continue;
    if (entry.unitCostUsd > 0) {
      fallbackCost = entry.unitCostUsd;
    }
    if (entry.qtyDelta > 0 && entry.type !== "out") {
      totalQty += entry.qtyDelta;
      totalCost += entry.qtyDelta * entry.unitCostUsd;
    }
  }

  if (totalQty > 0) {
    return Math.round((totalCost / totalQty) * 10000) / 10000;
  }
  return Math.round(fallbackCost * 10000) / 10000;
}

/**
 * Construye el resumen ejecutivo de inventario aislado por `orgId`.
 * Nunca usa un contador mutable: todo surge de sumar `stock_ledger`.
 */
export function calculateStockSummary(
  products: readonly ProductModel[],
  movements: readonly StockLedgerModel[],
  orgId: string,
): StockSummary {
  const orgProducts = products.filter((p) => p.orgId === orgId);
  const orgMovements = filterLedgerByOrg(movements, orgId);

  const snapshots: ProductStockSnapshot[] = orgProducts.map((product) => {
    const productMovements = orgMovements.filter(
      (m) => m.productId === product.id,
    );
    const byWarehouse: Record<string, number> = {};
    let currentStock = 0;

    for (const entry of productMovements) {
      currentStock += entry.qtyDelta;
      byWarehouse[entry.warehouseId] = roundQty(
        (byWarehouse[entry.warehouseId] ?? 0) + entry.qtyDelta,
      );
    }

    currentStock = roundQty(currentStock);
    const avgUnitCostUsd = calculateWeightedAvgCostUsd(
      productMovements,
      orgId,
      product.id,
    );
    const totalValueUsd = roundUsd(Math.max(0, currentStock) * avgUnitCostUsd);

    return {
      productId: product.id,
      sku: product.sku,
      name: product.name,
      activeIngredient: product.activeIngredient,
      category: product.category,
      unit: product.unit,
      packageSize: product.packageSize,
      minStock: product.minStock,
      currentStock,
      avgUnitCostUsd,
      totalValueUsd,
      isLowStock: currentStock <= product.minStock,
      movementCount: productMovements.length,
      byWarehouse,
    };
  });

  const totalValueUsd = roundUsd(
    snapshots.reduce((acc, item) => acc + item.totalValueUsd, 0),
  );
  const totalUnits = roundQty(
    snapshots.reduce((acc, item) => acc + item.currentStock, 0),
  );
  const lowStockAlerts = snapshots
    .filter((item) => item.isLowStock)
    .sort(
      (a, b) =>
        a.currentStock - a.minStock - (b.currentStock - b.minStock),
    );

  return {
    orgId,
    totalValueUsd,
    totalUnits,
    productCount: snapshots.length,
    lowStockCount: lowStockAlerts.length,
    lowStockAlerts,
    products: snapshots,
  };
}

/**
 * Genera el kárdex cronológico con saldo acumulado para un producto específico.
 * Aisla estrictamente por `orgId`.
 */
export function buildProductKardex(
  movements: readonly StockLedgerModel[],
  warehouses: readonly WarehouseModel[],
  orgId: string,
  productId: string,
  warehouseId?: string,
): KardexRow[] {
  const warehouseNames = new Map<string, string>();
  for (const wh of warehouses) {
    if (wh.orgId === orgId) {
      warehouseNames.set(wh.id, wh.name);
    }
  }

  const relevant = movements
    .filter(
      (m) =>
        m.orgId === orgId &&
        m.productId === productId &&
        (!warehouseId || m.warehouseId === warehouseId),
    )
    .sort((a, b) => {
      const timeDiff =
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (timeDiff !== 0) return timeDiff;
      return a.id.localeCompare(b.id);
    });

  let runningBalance = 0;
  return relevant.map((entry) => {
    runningBalance = roundQty(runningBalance + entry.qtyDelta);
    return {
      movementId: entry.id,
      createdAt: entry.createdAt,
      type: entry.type,
      qtyDelta: roundQty(entry.qtyDelta),
      runningBalance,
      unitCostUsd: entry.unitCostUsd,
      movementValueUsd: roundUsd(entry.qtyDelta * entry.unitCostUsd),
      warehouseId: entry.warehouseId,
      warehouseName:
        warehouseNames.get(entry.warehouseId) ?? "Depósito desconocido",
      refType: entry.refType,
      refId: entry.refId,
      notes: entry.notes,
      createdBy: entry.createdBy,
    };
  });
}
