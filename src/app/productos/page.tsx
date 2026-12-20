"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useDemoStore } from "@/components/DemoStoreProvider";
import { formatQty, formatUsd } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";

export default function ProductsPage() {
  const { session, warehouses, stockSummary, adjustStockManual } = useDemoStore();
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [adjustingProductId, setAdjustingProductId] = useState<string | null>(null);
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? "");
  const [qtyDelta, setQtyDelta] = useState("");
  const [notes, setNotes] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );

  const canAdjust = hasPermission(session.role, "stock:adjust");

  const categories = useMemo(() => {
    const unique = new Set(stockSummary.products.map((p) => p.category));
    return ["all", ...Array.from(unique)];
  }, [stockSummary.products]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return stockSummary.products.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (!normalized) return true;
      return (
        item.name.toLowerCase().includes(normalized) ||
        item.sku.toLowerCase().includes(normalized) ||
        item.activeIngredient.toLowerCase().includes(normalized)
      );
    });
  }, [stockSummary.products, query, categoryFilter]);

  const selectedProduct = stockSummary.products.find(
    (p) => p.productId === adjustingProductId,
  );

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;

    const result = adjustStockManual({
      productId: selectedProduct.productId,
      warehouseId,
      qtyDelta: Number(qtyDelta),
      unitCostUsd: selectedProduct.avgUnitCostUsd,
      notes,
    });
    setFeedback(result);
    if (result.ok) {
      setAdjustingProductId(null);
      setQtyDelta("");
      setNotes("");
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
              Catálogo e inventario
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
              Productos
            </h1>
          </div>

          <p className="text-xs text-[var(--ink-secondary)]">
            El stock actual se calcula en vivo sumando movimientos de{" "}
            <code className="rounded bg-[var(--surface-muted)] px-1 py-0.5 font-mono">
              stock_ledger
            </code>
            .
          </p>
        </div>

        {feedback && (
          <div
            role="status"
            className={`rounded-lg border px-4 py-3 text-sm ${
              feedback.ok
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]"
            }`}
          >
            {feedback.message}
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre, SKU o principio activo..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-white py-2 pl-9 pr-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  categoryFilter === cat
                    ? "bg-[var(--accent-primary)] text-white"
                    : "border border-[var(--border-subtle)] bg-white text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
                }`}
              >
                {cat === "all" ? "Todas" : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  <th className="px-4 py-3">SKU / Producto</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3 text-right">Stock actual</th>
                  <th className="px-4 py-3 text-right">Mínimo</th>
                  <th className="px-4 py-3 text-right">Costo prom. USD</th>
                  <th className="px-4 py-3 text-right">Valor total USD</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((item) => (
                  <tr
                    key={item.productId}
                    className="hover:bg-[var(--surface-canvas)]/70"
                  >
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/productos/${item.productId}`}
                        className="font-medium text-[var(--ink-primary)] hover:text-[var(--accent-primary)] hover:underline"
                      >
                        {item.name}
                      </Link>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                        <span className="font-mono">{item.sku}</span>
                        <span>·</span>
                        <span>{item.activeIngredient}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--ink-secondary)]">
                      {item.category}
                    </td>
                    <td className="px-4 py-3.5 text-right font-tabular whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 font-semibold ${
                          item.isLowStock
                            ? "text-amber-700"
                            : "text-[var(--ink-primary)]"
                        }`}
                      >
                        {item.isLowStock && (
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                        )}
                        {formatQty(item.currentStock, item.unit)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-tabular text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                      {formatQty(item.minStock, item.unit)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-tabular text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                      {formatUsd(item.avgUnitCostUsd)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-tabular text-sm font-medium text-[var(--ink-primary)] whitespace-nowrap">
                      {formatUsd(item.totalValueUsd)}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (!canAdjust) {
                              setFeedback({
                                ok: false,
                                message: `Permiso denegado: el rol '${session.role}' no puede ajustar stock manualmente.`,
                              });
                              return;
                            }
                            setAdjustingProductId(item.productId);
                            setFeedback(null);
                          }}
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                            canAdjust
                              ? "border-[var(--border-subtle)] bg-white text-[var(--ink-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                              : "border-[var(--border-subtle)] bg-[var(--surface-canvas)] text-[var(--ink-muted)]"
                          }`}
                          title={
                            canAdjust
                              ? "Registrar ajuste manual"
                              : "Solo disponible para el rol owner"
                          }
                        >
                          <SlidersHorizontal className="h-3 w-3" />
                          Ajustar
                        </button>
                        <Link
                          href={`/productos/${item.productId}`}
                          className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent-primary)] hover:bg-emerald-100 transition-colors"
                        >
                          Kárdex
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}

                {filtered.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-sm text-[var(--ink-secondary)]"
                    >
                      No se encontraron productos con ese filtro.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Manual Adjustment Form (owner only) */}
        {selectedProduct && (
          <section
            aria-label="Registrar ajuste manual de stock"
            className="rounded-xl border border-[var(--border-strong)] bg-white p-5 shadow-xs"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                  Ajuste manual · {selectedProduct.name}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                  Genera un nuevo movimiento inmutable de tipo{" "}
                  <code className="font-mono">adjust</code> y registra la acción
                  en <code className="font-mono">audit_logs</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustingProductId(null)}
                className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                Cancelar
              </button>
            </div>

            <form
              onSubmit={handleAdjustSubmit}
              className="mt-4 grid gap-4 sm:grid-cols-4"
            >
              <div>
                <label className="block text-xs font-medium text-[var(--ink-secondary)]">
                  Depósito
                </label>
                <select
                  value={warehouseId}
                  onChange={(e) => setWarehouseId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  {warehouses.map((wh) => (
                    <option key={wh.id} value={wh.id}>
                      {wh.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink-secondary)]">
                  Cantidad delta ({selectedProduct.unit})
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={qtyDelta}
                  onChange={(e) => setQtyDelta(e.target.value)}
                  placeholder="Ej: -20 o 50"
                  className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm font-tabular focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[var(--ink-secondary)]">
                  Motivo (auditoría obligatoria)
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej: Merma por rotura en descarga / conteo físico"
                  className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-4 flex justify-end gap-2">
                <button
                  type="submit"
                  className="rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
                >
                  Registrar en stock_ledger
                </button>
              </div>
            </form>
          </section>
        )}
      </div>
    </AppShell>
  );
}
