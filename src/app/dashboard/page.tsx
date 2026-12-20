"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  FileCheck2,
  Package,
  SlidersHorizontal,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useDemoStore } from "@/components/DemoStoreProvider";
import {
  formatQty,
  formatShortDate,
  formatUsd,
  getMovementTypeLabel,
} from "@/lib/format";
import { getRoleLabel } from "@/lib/permissions";

export default function DashboardPage() {
  const {
    session,
    products,
    warehouses,
    ledger,
    documents,
    auditLogs,
    stockSummary,
  } = useDemoStore();

  const productMap = new Map(products.map((p) => [p.id, p]));
  const warehouseMap = new Map(warehouses.map((w) => [w.id, w]));

  const recentMovements = [...ledger]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    .slice(0, 7);

  const postedDocsCount = documents.filter((d) => d.status === "posted").length;
  const draftDocsCount = documents.filter((d) => d.status === "draft").length;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
              Resumen ejecutivo
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
              Dashboard de stock
            </h1>
          </div>

          <div className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
            <span>Sesión demo:</span>
            <span className="font-medium text-[var(--ink-primary)]">
              {session.userName}
            </span>
            <span className="rounded bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--ink-primary)]">
              {getRoleLabel(session.role)}
            </span>
          </div>
        </div>

        {/* KPI row */}
        <section
          aria-label="Indicadores principales"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              Valor del stock (USD)
            </p>
            <p className="mt-2 font-tabular text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
              {formatUsd(stockSummary.totalValueUsd)}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              Calculado desde {ledger.length} movimientos
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                Alertas de stock mínimo
              </p>
              <AlertTriangle
                className={`h-4 w-4 ${
                  stockSummary.lowStockCount > 0
                    ? "text-amber-600"
                    : "text-emerald-600"
                }`}
              />
            </div>
            <p className="mt-2 font-tabular text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
              {stockSummary.lowStockCount}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              De {stockSummary.productCount} SKUs activos
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                Documentos confirmados
              </p>
              <FileCheck2 className="h-4 w-4 text-[var(--accent-primary)]" />
            </div>
            <p className="mt-2 font-tabular text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
              {postedDocsCount}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              {draftDocsCount} en borrador pendientes
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                Eventos auditados
              </p>
              <Package className="h-4 w-4 text-[var(--ink-muted)]" />
            </div>
            <p className="mt-2 font-tabular text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
              {auditLogs.length}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              Trazabilidad inmutable
            </p>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Low stock alerts */}
          <section className="lg:col-span-5 rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3.5">
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                Productos bajo stock mínimo
              </h2>
              <Link
                href="/productos"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                Ver catálogo
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {stockSummary.lowStockAlerts.length === 0 ? (
              <p className="py-8 text-center text-sm text-[var(--ink-secondary)]">
                Todos los insumos están por encima del stock mínimo.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {stockSummary.lowStockAlerts.map((item) => {
                  const pct =
                    item.minStock > 0
                      ? Math.max(
                          4,
                          Math.min(
                            100,
                            Math.round((item.currentStock / item.minStock) * 100),
                          ),
                        )
                      : 0;
                  return (
                    <li key={item.productId} className="py-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <Link
                            href={`/productos/${item.productId}`}
                            className="text-sm font-medium text-[var(--ink-primary)] hover:text-[var(--accent-primary)] hover:underline"
                          >
                            {item.name}
                          </Link>
                          <p className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                            {item.sku}
                          </p>
                        </div>
                        <span className="rounded border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--status-warn-text)] font-tabular whitespace-nowrap">
                          {formatQty(item.currentStock, item.unit)}
                        </span>
                      </div>

                      <div className="mt-2.5 flex items-center gap-3">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                          <div
                            className="h-full rounded-full bg-amber-500 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-tabular text-[11px] text-[var(--ink-muted)] whitespace-nowrap">
                          Mín: {formatQty(item.minStock, item.unit)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Recent ledger movements */}
          <section className="lg:col-span-7 rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3.5">
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                Últimos movimientos en stock_ledger
              </h2>
              <Link
                href="/documentos"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                Documentos
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    <th className="py-2.5 pr-3">Fecha</th>
                    <th className="py-2.5 pr-3">Producto</th>
                    <th className="py-2.5 pr-3">Depósito</th>
                    <th className="py-2.5 pr-3">Tipo</th>
                    <th className="py-2.5 text-right">Cantidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {recentMovements.map((entry) => {
                    const product = productMap.get(entry.productId);
                    const warehouse = warehouseMap.get(entry.warehouseId);
                    const isPositive = entry.qtyDelta > 0;
                    return (
                      <tr key={entry.id} className="hover:bg-[var(--surface-canvas)]/70">
                        <td className="py-2.5 pr-3 text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                          {formatShortDate(entry.createdAt)}
                        </td>
                        <td className="py-2.5 pr-3">
                          {product ? (
                            <Link
                              href={`/productos/${product.id}`}
                              className="font-medium text-[var(--ink-primary)] hover:text-[var(--accent-primary)] hover:underline"
                            >
                              {product.name}
                            </Link>
                          ) : (
                            <span className="text-[var(--ink-muted)]">
                              {entry.productId}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                          {warehouse?.name ?? entry.warehouseId}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-secondary)]">
                            {entry.type === "in" ? (
                              <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" />
                            ) : entry.type === "out" ? (
                              <ArrowDownRight className="h-3.5 w-3.5 text-red-600" />
                            ) : (
                              <SlidersHorizontal className="h-3.5 w-3.5 text-amber-600" />
                            )}
                            {getMovementTypeLabel(entry.type)}
                          </span>
                        </td>
                        <td
                          className={`py-2.5 text-right font-tabular text-xs font-semibold whitespace-nowrap ${
                            isPositive ? "text-emerald-700" : "text-red-700"
                          }`}
                        >
                          {isPositive ? "+" : ""}
                          {formatQty(entry.qtyDelta, product?.unit)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
