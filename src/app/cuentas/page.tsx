"use client";

import React, { useMemo, useState } from "react";
import { Building2, ChevronDown, ChevronUp, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useDemoStore } from "@/components/DemoStoreProvider";
import {
  buildAccountMovements,
  calculateAccountsSummary,
} from "@/lib/accounts";
import {
  formatCurrency,
  formatUsd,
  getDocTypeLabel,
} from "@/lib/format";
import type { AccountType } from "@/lib/types";

export default function AccountsPage() {
  const { organization, accounts, documents } = useDemoStore();
  const [typeFilter, setTypeFilter] = useState<"all" | AccountType>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const summary = useMemo(
    () => calculateAccountsSummary(accounts, documents, organization.id),
    [accounts, documents, organization.id],
  );

  const filtered = useMemo(() => {
    if (typeFilter === "all") return summary.accounts;
    return summary.accounts.filter((acc) => acc.type === typeFilter);
  }, [summary.accounts, typeFilter]);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
              Clientes y proveedores
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
              Cuenta corriente
            </h1>
          </div>

          <p className="text-xs text-[var(--ink-secondary)]">
            Los saldos surgen únicamente de documentos confirmados (
            <code className="rounded bg-[var(--surface-muted)] px-1 py-0.5 font-mono">
              posted
            </code>
            ). Borradores y anulados no suman saldo.
          </p>
        </div>

        {/* Summary KPIs */}
        <section
          aria-label="Totales de cuenta corriente"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                A cobrar (USD)
              </p>
              <Users className="h-4 w-4 text-[var(--accent-primary)]" />
            </div>
            <p className="mt-2 font-tabular text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
              {formatUsd(summary.customerReceivableUsd)}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              Saldo de clientes
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              A cobrar (ARS)
            </p>
            <p className="mt-2 font-tabular text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
              {formatCurrency(summary.customerReceivableArs, "ARS")}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              En moneda local
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                A pagar (USD)
              </p>
              <Building2 className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-2 font-tabular text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
              {formatUsd(summary.supplierPayableUsd)}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              Saldo de proveedores
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              A pagar (ARS)
            </p>
            <p className="mt-2 font-tabular text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
              {formatCurrency(summary.supplierPayableArs, "ARS")}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              En moneda local
            </p>
          </div>
        </section>

        {/* Filter pills */}
        <div className="flex flex-wrap gap-1.5">
          {[
            { value: "all" as const, label: "Todas" },
            { value: "customer" as const, label: "Clientes" },
            { value: "supplier" as const, label: "Proveedores" },
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setTypeFilter(tab.value)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                typeFilter === tab.value
                  ? "bg-[var(--accent-primary)] text-white"
                  : "border border-[var(--border-subtle)] bg-white text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Accounts Table */}
        <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  <th className="px-4 py-3">Razón social / CUIT</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3 text-right">Saldo USD</th>
                  <th className="px-4 py-3 text-right">Saldo ARS</th>
                  <th className="px-4 py-3 text-center">Comprobantes</th>
                  <th className="px-4 py-3 text-right">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((acc) => {
                  const accountObj = accounts.find(
                    (item) => item.id === acc.accountId,
                  );
                  const isOpen = expandedId === acc.accountId;
                  const movements =
                    isOpen && accountObj
                      ? buildAccountMovements(
                          accountObj,
                          documents,
                          organization.id,
                        )
                      : [];

                  return (
                    <React.Fragment key={acc.accountId}>
                      <tr className="hover:bg-[var(--surface-canvas)]/70">
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-[var(--ink-primary)]">
                            {acc.name}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-[var(--ink-muted)]">
                            {acc.cuit}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`rounded px-2 py-0.5 text-xs font-medium ${
                              acc.type === "customer"
                                ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                                : "bg-amber-50 text-amber-800 border border-amber-200"
                            }`}
                          >
                            {acc.type === "customer" ? "Cliente" : "Proveedor"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right font-tabular font-semibold text-[var(--ink-primary)] whitespace-nowrap">
                          {formatUsd(acc.balanceUsd)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-tabular text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                          {formatCurrency(acc.balanceArs, "ARS")}
                        </td>
                        <td className="px-4 py-3.5 text-center text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                          {acc.postedDocCount} conf.
                          {acc.draftDocCount > 0 && (
                            <span className="ml-1 text-amber-700">
                              · {acc.draftDocCount} borr.
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId(isOpen ? null : acc.accountId)
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
                          >
                            Movimientos
                            {isOpen ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="bg-[var(--surface-canvas)]/70">
                          <td colSpan={6} className="px-4 py-3">
                            {movements.length === 0 ? (
                              <p className="text-xs text-[var(--ink-secondary)]">
                                No hay comprobantes confirmados para esta cuenta.
                              </p>
                            ) : (
                              <div className="space-y-1.5">
                                {movements.map((mov) => (
                                  <div
                                    key={mov.documentId}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-xs"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <span className="text-[var(--ink-muted)]">
                                        {mov.date}
                                      </span>
                                      <span className="font-medium text-[var(--ink-primary)]">
                                        {getDocTypeLabel(mov.docType)}
                                      </span>
                                      <span className="font-mono text-[var(--ink-muted)]">
                                        {mov.number}
                                      </span>
                                      <span className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ink-secondary)]">
                                        {mov.source}
                                      </span>
                                    </div>
                                    <span
                                      className={`font-tabular font-semibold ${
                                        mov.delta >= 0
                                          ? "text-[var(--ink-primary)]"
                                          : "text-emerald-700"
                                      }`}
                                    >
                                      {mov.delta >= 0 ? "+" : ""}
                                      {formatCurrency(mov.delta, mov.currency)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
