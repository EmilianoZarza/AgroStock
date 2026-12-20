"use client";

import React, { useMemo, useState } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useDemoStore } from "@/components/DemoStoreProvider";
import { DEMO_USERS } from "@/lib/demo-data";
import { formatShortDate } from "@/lib/format";
import { getRoleLabel, hasPermission } from "@/lib/permissions";

export default function AuditPage() {
  const { session, auditLogs } = useDemoStore();
  const [actionFilter, setActionFilter] = useState("all");

  const canViewAudit = hasPermission(session.role, "audit:view");

  const userMap = useMemo(() => {
    const map = new Map<string, string>();
    Object.values(DEMO_USERS).forEach((u) => map.set(u.id, u.name));
    return map;
  }, []);

  const actions = useMemo(() => {
    const unique = new Set(auditLogs.map((l) => l.action));
    return ["all", ...Array.from(unique)];
  }, [auditLogs]);

  const filtered = useMemo(() => {
    if (actionFilter === "all") return auditLogs;
    return auditLogs.filter((l) => l.action === actionFilter);
  }, [auditLogs, actionFilter]);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
              Seguridad y trazabilidad
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
              Registro de auditoría
            </h1>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Rol activo: {getRoleLabel(session.role)}
          </span>
        </div>

        {!canViewAudit ? (
          <section
            role="alert"
            className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-6"
          >
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-danger-text)]" />
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-[var(--status-danger-text)]">
                  Acceso restringido (403)
                </h2>
                <p className="text-sm text-[var(--status-danger-text)]/90">
                  El rol activo (<strong>{session.role}</strong>) no tiene el
                  permiso <code className="font-mono">audit:view</code>. Según
                  la matriz de permisos, solo el rol <strong>owner</strong>{" "}
                  puede consultar el historial de auditoría. Cambiá el selector
                  de rol en la barra superior para verificarlo.
                </p>
              </div>
            </div>
          </section>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5">
              {actions.map((act) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => setActionFilter(act)}
                  className={`rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors cursor-pointer ${
                    actionFilter === act
                      ? "bg-[var(--accent-primary)] text-white"
                      : "border border-[var(--border-subtle)] bg-white text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
                  }`}
                >
                  {act === "all" ? "Todas las acciones" : act}
                </button>
              ))}
            </div>

            <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                      <th className="px-4 py-3">Fecha</th>
                      <th className="px-4 py-3">Acción</th>
                      <th className="px-4 py-3">Actor</th>
                      <th className="px-4 py-3">Entidad</th>
                      <th className="px-4 py-3">Detalle (before → after)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filtered.map((log) => (
                      <tr
                        key={log.id}
                        className="align-top hover:bg-[var(--surface-canvas)]/70"
                      >
                        <td className="px-4 py-3.5 text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                          {formatShortDate(log.createdAt)}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-xs font-medium text-[var(--accent-primary)]">
                            {log.action}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap">
                          {userMap.get(log.actorUserId) ?? log.actorUserId}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                          <span className="font-mono text-[var(--ink-primary)]">
                            {log.entityType}
                          </span>
                          <span className="block font-mono text-[11px] text-[var(--ink-muted)]">
                            {log.entityId}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <pre className="max-w-md overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2 font-mono text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                            {JSON.stringify(
                              {
                                before: log.beforeJson,
                                after: log.afterJson,
                              },
                              null,
                              2,
                            )}
                          </pre>
                        </td>
                      </tr>
                    ))}
                    {filtered.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-10 text-center text-sm text-[var(--ink-secondary)]"
                        >
                          No hay eventos registrados para este filtro.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
