"use client";

import React, { useMemo, useState } from "react";
import {
  Ban,
  CheckCircle2,
  FileJson2,
  Plus,
  Sparkles,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useDemoStore } from "@/components/DemoStoreProvider";
import { SAMPLE_AGROSCAN_JSON } from "@/lib/demo-data";
import {
  formatCurrency,
  getDocStatusLabel,
  getDocTypeLabel,
} from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import type { Currency, DocumentStatus, DocumentType } from "@/lib/types";
import { parseAgroScanJson } from "@/lib/validation";

const STATUS_TABS: { value: "all" | DocumentStatus; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "draft", label: "Borradores" },
  { value: "posted", label: "Confirmados" },
  { value: "void", label: "Anulados" },
];

export default function DocumentsPage() {
  const {
    session,
    products,
    documents,
    accounts,
    warehouses,
    postDocument,
    voidDocument,
    importAgroScanDraft,
    createManualDraft,
  } = useDemoStore();

  const [statusFilter, setStatusFilter] = useState<"all" | DocumentStatus>("all");
  const [showImporter, setShowImporter] = useState(true);
  const [showManualForm, setShowManualForm] = useState(false);
  const [rawJson, setRawJson] = useState(SAMPLE_AGROSCAN_JSON);
  const [targetWarehouseId, setTargetWarehouseId] = useState(
    warehouses[0]?.id ?? "",
  );
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );

  // Manual draft form state
  const [manualDocType, setManualDocType] =
    useState<DocumentType>("remito_egreso");
  const [manualNumber, setManualNumber] = useState("0001-00004400");
  const [manualDate, setManualDate] = useState("2026-12-20");
  const [manualCurrency, setManualCurrency] = useState<Currency>("USD");
  const [manualAccountId, setManualAccountId] = useState(accounts[0]?.id ?? "");
  const [manualWarehouseId, setManualWarehouseId] = useState(
    warehouses[0]?.id ?? "",
  );
  const [manualProductId, setManualProductId] = useState(products[0]?.id ?? "");
  const [manualQty, setManualQty] = useState("100");
  const [manualUnitPrice, setManualUnitPrice] = useState("6.2");

  const canImport = hasPermission(session.role, "document:import_agroscan");
  const canPost = hasPermission(session.role, "document:post");
  const canVoid = hasPermission(session.role, "document:void");

  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts],
  );
  const warehouseMap = useMemo(
    () => new Map(warehouses.map((w) => [w.id, w])),
    [warehouses],
  );

  const filteredDocs = useMemo(() => {
    if (statusFilter === "all") return documents;
    return documents.filter((doc) => doc.status === statusFilter);
  }, [documents, statusFilter]);

  const handleValidateAndImport = () => {
    setFeedback(null);
    const parsed = parseAgroScanJson(rawJson);
    if (!parsed.ok) {
      setValidationErrors(parsed.errors);
      return;
    }

    setValidationErrors([]);
    const result = importAgroScanDraft(parsed.data, targetWarehouseId);
    setFeedback(result);
  };

  const handleCreateManualDraft = (e: React.FormEvent) => {
    e.preventDefault();
    const result = createManualDraft({
      accountId: manualAccountId,
      warehouseId: manualWarehouseId,
      docType: manualDocType,
      number: manualNumber,
      date: manualDate,
      currency: manualCurrency,
      source: "manual",
      items: [
        {
          productId: manualProductId,
          qty: Number(manualQty),
          unitPrice: Number(manualUnitPrice),
        },
      ],
    });
    setFeedback(result);
    if (result.ok) {
      setShowManualForm(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
              Cuenta corriente e integración
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
              Documentos e importador AgroScan AI
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowManualForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-white px-4 py-2 text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4 text-[var(--accent-primary)]" />
              {showManualForm ? "Cerrar borrador" : "Nuevo borrador"}
            </button>
            <button
              type="button"
              onClick={() => setShowImporter((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
            >
              <FileJson2 className="h-4 w-4" />
              {showImporter
                ? "Ocultar importador JSON"
                : "Importar JSON AgroScan"}
            </button>
          </div>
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

        {/* Manual Draft Form */}
        {showManualForm && (
          <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <div className="border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                Nuevo borrador manual
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                Disponible para <code className="font-mono">owner</code>,{" "}
                <code className="font-mono">admin</code> y{" "}
                <code className="font-mono">sales</code>. No impacta{" "}
                <code className="font-mono">stock_ledger</code> hasta que se
                confirme (<code className="font-mono">post</code>).
              </p>
            </div>

            <form
              onSubmit={handleCreateManualDraft}
              className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div>
                <label className="block text-xs font-medium text-[var(--ink-secondary)]">
                  Tipo
                </label>
                <select
                  value={manualDocType}
                  onChange={(e) =>
                    setManualDocType(e.target.value as DocumentType)
                  }
                  className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="remito_egreso">Remito de egreso</option>
                  <option value="remito_ingreso">Remito de ingreso</option>
                  <option value="factura_venta">Factura de venta</option>
                  <option value="factura_compra">Factura de compra</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink-secondary)]">
                  Número
                </label>
                <input
                  type="text"
                  required
                  value={manualNumber}
                  onChange={(e) => setManualNumber(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 font-mono text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink-secondary)]">
                  Fecha
                </label>
                <input
                  type="date"
                  required
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink-secondary)]">
                  Moneda
                </label>
                <select
                  value={manualCurrency}
                  onChange={(e) =>
                    setManualCurrency(e.target.value as Currency)
                  }
                  className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="USD">USD</option>
                  <option value="ARS">ARS</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink-secondary)]">
                  Cuenta (cliente/proveedor)
                </label>
                <select
                  value={manualAccountId}
                  onChange={(e) => setManualAccountId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink-secondary)]">
                  Depósito
                </label>
                <select
                  value={manualWarehouseId}
                  onChange={(e) => setManualWarehouseId(e.target.value)}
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
                  Producto
                </label>
                <select
                  value={manualProductId}
                  onChange={(e) => setManualProductId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  {products.map((prod) => (
                    <option key={prod.id} value={prod.id}>
                      {prod.name} ({prod.unit})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)]">
                    Cant.
                  </label>
                  <input
                    type="number"
                    min="0.001"
                    step="any"
                    required
                    value={manualQty}
                    onChange={(e) => setManualQty(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-sm font-tabular focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)]">
                    Precio u.
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={manualUnitPrice}
                    onChange={(e) => setManualUnitPrice(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-sm font-tabular focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
                >
                  Crear borrador
                </button>
              </div>
            </form>
          </section>
        )}

        {/* AgroScan AI JSON Importer */}
        {showImporter && (
          <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--border-subtle)] pb-3.5">
              <div>
                <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                  Importar comprobante desde AgroScan AI
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                  Valida el payload con Zod, mapea productos por SKU y crea un
                  documento en estado <code className="font-mono">draft</code>{" "}
                  listo para revisión.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setRawJson(SAMPLE_AGROSCAN_JSON);
                  setValidationErrors([]);
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors cursor-pointer self-start sm:self-auto"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                Cargar ejemplo AgroScan
              </button>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <label
                  htmlFor="agroscan-json-input"
                  className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5"
                >
                  Payload JSON exportado
                </label>
                <textarea
                  id="agroscan-json-input"
                  rows={11}
                  value={rawJson}
                  onChange={(e) => setRawJson(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[#fbfcfa] p-3 font-mono text-xs leading-relaxed text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  spellCheck={false}
                />
              </div>

              <div className="lg:col-span-4 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="import-warehouse"
                      className="block text-xs font-medium text-[var(--ink-secondary)] mb-1"
                    >
                      Depósito destino
                    </label>
                    <select
                      id="import-warehouse"
                      value={targetWarehouseId}
                      onChange={(e) => setTargetWarehouseId(e.target.value)}
                      className="w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                    >
                      {warehouses.map((wh) => (
                        <option key={wh.id} value={wh.id}>
                          {wh.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {!canImport && (
                    <div className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-3 text-xs text-[var(--status-warn-text)]">
                      El rol activo (<strong>{session.role}</strong>) no puede
                      importar desde AgroScan AI. Cambiá a <strong>admin</strong>{" "}
                      o <strong>owner</strong> en la barra superior para probar
                      la importación.
                    </div>
                  )}

                  {validationErrors.length > 0 && (
                    <div className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3">
                      <p className="text-xs font-semibold text-[var(--status-danger-text)]">
                        Errores de validación Zod:
                      </p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[var(--status-danger-text)]">
                        {validationErrors.map((err, idx) => (
                          <li key={idx}>{err}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleValidateAndImport}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  Validar e importar borrador
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Status tabs */}
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === tab.value
                  ? "bg-[var(--accent-primary)] text-white"
                  : "border border-[var(--border-subtle)] bg-white text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Documents table */}
        <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  <th className="px-4 py-3">Comprobante</th>
                  <th className="px-4 py-3">Contraparte</th>
                  <th className="px-4 py-3">Origen</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredDocs.map((doc) => {
                  const account = accountMap.get(doc.accountId);
                  const warehouse = warehouseMap.get(doc.warehouseId);
                  return (
                    <tr
                      key={doc.id}
                      className="hover:bg-[var(--surface-canvas)]/70"
                    >
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[var(--ink-primary)]">
                          {getDocTypeLabel(doc.docType)}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-[var(--ink-muted)]">
                          {doc.number} · {doc.date}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-sm text-[var(--ink-primary)]">
                          {account?.name ?? doc.accountId}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                          {warehouse?.name ?? doc.warehouseId} ·{" "}
                          {doc.items.length} ítems
                        </p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[11px] font-medium ${
                            doc.source === "agroscan"
                              ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                              : "bg-[var(--surface-muted)] text-[var(--ink-secondary)]"
                          }`}
                        >
                          {doc.source}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                            doc.status === "posted"
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                              : doc.status === "draft"
                                ? "bg-amber-50 text-amber-800 border border-amber-200"
                                : "bg-stone-100 text-stone-600 border border-stone-200"
                          }`}
                        >
                          {getDocStatusLabel(doc.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-tabular text-sm font-medium text-[var(--ink-primary)] whitespace-nowrap">
                        {formatCurrency(doc.total, doc.currency)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        {doc.status === "draft" && (
                          <button
                            type="button"
                            onClick={() => setFeedback(postDocument(doc.id))}
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                              canPost
                                ? "bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)]"
                                : "border border-[var(--border-subtle)] bg-[var(--surface-canvas)] text-[var(--ink-muted)]"
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Confirmar
                          </button>
                        )}
                        {doc.status === "posted" && (
                          <button
                            type="button"
                            onClick={() => setFeedback(voidDocument(doc.id))}
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                              canVoid
                                ? "border-[var(--status-danger-border)] bg-white text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)]"
                                : "border-[var(--border-subtle)] bg-[var(--surface-canvas)] text-[var(--ink-muted)]"
                            }`}
                          >
                            <Ban className="h-3.5 w-3.5" />
                            Anular
                          </button>
                        )}
                        {doc.status === "void" && (
                          <span className="text-xs text-[var(--ink-muted)]">
                            Revertido
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredDocs.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-sm text-[var(--ink-secondary)]"
                    >
                      No hay documentos en este estado.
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
