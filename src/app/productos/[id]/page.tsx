"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  SlidersHorizontal,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useDemoStore } from "@/components/DemoStoreProvider";
import { buildProductKardex } from "@/lib/ledger";
import {
  formatQty,
  formatShortDate,
  formatUsd,
  getMovementTypeLabel,
} from "@/lib/format";

export default function ProductKardexPage() {
  const params = useParams<{ id: string }>();
  const { organization, products, warehouses, ledger, stockSummary } =
    useDemoStore();
  const [warehouseFilter, setWarehouseFilter] = useState<string>("all");

  const product = products.find((p) => p.id === params.id);
  const snapshot = stockSummary.products.find((p) => p.productId === params.id);

  const kardexRows = useMemo(() => {
    if (!product) return [];
    return buildProductKardex(
      ledger,
      warehouses,
      organization.id,
      product.id,
      warehouseFilter === "all" ? undefined : warehouseFilter,
    );
  }, [ledger, warehouses, organization.id, product, warehouseFilter]);

  if (!product || !snapshot) {
    return (
      <AppShell>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-8 text-center">
          <h1 className="text-lg font-semibold text-[var(--ink-primary)]">
            Producto no encontrado
          </h1>
          <Link
            href="/productos"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-primary)] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al catálogo
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <Link
            href="/productos"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a productos
          </Link>

          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
                {product.name}
              </h1>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                <span className="font-mono">{product.sku}</span> ·{" "}
                {product.activeIngredient} · {product.category}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="warehouse-filter"
                className="text-xs font-medium text-[var(--ink-secondary)]"
              >
                Depósito:
              </label>
              <select
                id="warehouse-filter"
                value={warehouseFilter}
                onChange={(e) => setWarehouseFilter(e.target.value)}
                className="rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                <option value="all">Todos los depósitos</option>
                {warehouses.map((wh) => (
                  <option key={wh.id} value={wh.id}>
                    {wh.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Summary strip */}
        <section className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-4">
            <p className="text-xs text-[var(--ink-muted)]">Stock actual</p>
            <p className="mt-1 font-tabular text-xl font-semibold text-[var(--ink-primary)]">
              {formatQty(snapshot.currentStock, product.unit)}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-4">
            <p className="text-xs text-[var(--ink-muted)]">Stock mínimo</p>
            <p className="mt-1 font-tabular text-xl font-semibold text-[var(--ink-primary)]">
              {formatQty(product.minStock, product.unit)}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-4">
            <p className="text-xs text-[var(--ink-muted)]">Costo prom. USD</p>
            <p className="mt-1 font-tabular text-xl font-semibold text-[var(--ink-primary)]">
              {formatUsd(snapshot.avgUnitCostUsd)}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-4">
            <p className="text-xs text-[var(--ink-muted)]">Valorizado USD</p>
            <p className="mt-1 font-tabular text-xl font-semibold text-[var(--ink-primary)]">
              {formatUsd(snapshot.totalValueUsd)}
            </p>
          </div>
        </section>

        {/* Kardex table */}
        <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white">
          <div className="border-b border-[var(--border-subtle)] px-4 py-3">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              Kárdex cronológico ({kardexRows.length} movimientos)
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Depósito</th>
                  <th className="px-4 py-3">Referencia / Notas</th>
                  <th className="px-4 py-3 text-right">Delta</th>
                  <th className="px-4 py-3 text-right">Saldo acum.</th>
                  <th className="px-4 py-3 text-right">Costo USD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {kardexRows.map((row) => {
                  const isPositive = row.qtyDelta > 0;
                  return (
                    <tr
                      key={row.movementId}
                      className="hover:bg-[var(--surface-canvas)]/70"
                    >
                      <td className="px-4 py-3 text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                        {formatShortDate(row.createdAt)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-primary)]">
                          {row.type === "in" ? (
                            <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" />
                          ) : row.type === "out" ? (
                            <ArrowDownRight className="h-3.5 w-3.5 text-red-600" />
                          ) : (
                            <SlidersHorizontal className="h-3.5 w-3.5 text-amber-600" />
                          )}
                          {getMovementTypeLabel(row.type)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                        {row.warehouseName}
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--ink-secondary)]">
                        <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                          {row.refType}
                        </span>
                        {row.notes && (
                          <span className="block text-[var(--ink-primary)]">
                            {row.notes}
                          </span>
                        )}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-tabular text-xs font-semibold whitespace-nowrap ${
                          isPositive ? "text-emerald-700" : "text-red-700"
                        }`}
                      >
                        {isPositive ? "+" : ""}
                        {formatQty(row.qtyDelta, product.unit)}
                      </td>
                      <td className="px-4 py-3 text-right font-tabular text-sm font-semibold text-[var(--ink-primary)] whitespace-nowrap">
                        {formatQty(row.runningBalance, product.unit)}
                      </td>
                      <td className="px-4 py-3 text-right font-tabular text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                        {formatUsd(row.unitCostUsd)}
                      </td>
                    </tr>
                  );
                })}
                {kardexRows.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-sm text-[var(--ink-secondary)]"
                    >
                      No hay movimientos para el depósito seleccionado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
