"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Database,
  FileJson2,
  Layers,
  ShieldCheck,
  Sprout,
} from "lucide-react";
import { useDemoStore } from "@/components/DemoStoreProvider";
import type { MemberRole } from "@/lib/types";

const DEMO_ROLES: {
  role: MemberRole;
  title: string;
  desc: string;
}[] = [
  {
    role: "owner",
    title: "Propietario (owner)",
    desc: "Acceso completo: ajustes manuales, auditoría, confirmación y anulación.",
  },
  {
    role: "admin",
    title: "Administrador (admin)",
    desc: "Importa desde AgroScan AI, confirma y anula comprobantes.",
  },
  {
    role: "sales",
    title: "Ventas (sales)",
    desc: "Consulta stock y crea borradores. Bloqueado para confirmar o ajustar.",
  },
];

export default function LandingPage() {
  const router = useRouter();
  const { setRole, stockSummary } = useDemoStore();

  const enterDemo = (role: MemberRole) => {
    setRole(role);
    router.push("/dashboard");
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--surface-canvas)]">
      <header className="border-b border-[var(--border-subtle)] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-white">
              <Sprout className="h-4.5 w-4.5" />
            </span>
            <span className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
              AgroStock
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/productos"
              className="hidden sm:inline-flex text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
            >
              Catálogo
            </Link>
            <Link
              href="/documentos"
              className="hidden sm:inline-flex text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
            >
              AgroScan AI
            </Link>
            <button
              type="button"
              onClick={() => enterDemo("owner")}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-sm font-medium text-white hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
            >
              Entrar como Demo
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-primary)]">
                SaaS Multiempresa · v0.1.0 Foundation
              </p>

              <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-[var(--ink-primary)] leading-[1.08]">
                Stock auditable y cuenta corriente para agronomías.
              </h1>

              <p className="max-w-xl text-base sm:text-lg leading-relaxed text-[var(--ink-secondary)]">
                Reemplazá planillas sueltas por un libro mayor inmutable (
                <code className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-sm text-[var(--ink-primary)]">
                  stock_ledger
                </code>
                ), aislamiento estricto por organización, roles validados en
                servidor e importación directa desde <strong>AgroScan AI</strong>.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => enterDemo("owner")}
                  className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-5 py-3 text-sm font-semibold text-white shadow-xs hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
                >
                  Abrir Modo Demo (sin DB)
                  <ArrowRight className="h-4 w-4" />
                </button>
                <Link
                  href="/documentos"
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-white px-5 py-3 text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
                >
                  <FileJson2 className="h-4 w-4 text-[var(--accent-primary)]" />
                  Probar importador AgroScan
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                      Acceso rápido por rol
                    </p>
                    <h2 className="mt-1 text-lg font-semibold text-[var(--ink-primary)]">
                      Agronomía La Pampa S.A.
                    </h2>
                  </div>
                  <span className="font-tabular rounded-md bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-primary)]">
                    {stockSummary.productCount} SKUs
                  </span>
                </div>

                <div className="mt-4 space-y-2.5">
                  {DEMO_ROLES.map((item) => (
                    <button
                      key={item.role}
                      type="button"
                      onClick={() => enterDemo(item.role)}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3.5 text-left hover:border-[var(--accent-primary)] hover:bg-white transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-[var(--ink-primary)]">
                          {item.title}
                        </span>
                        <ArrowRight className="h-4 w-4 text-[var(--ink-muted)] group-hover:text-[var(--accent-primary)] transition-colors" />
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {item.desc}
                      </p>
                    </button>
                  ))}
                </div>

                <p className="mt-4 text-xs text-[var(--ink-muted)]">
                  Los datos demo viven en memoria con la misma lógica de dominio
                  y Zod que utiliza el backend Drizzle + PostgreSQL (Neon).
                </p>
              </div>
            </div>
          </div>

          <div className="mt-16 grid gap-6 sm:grid-cols-3 border-t border-[var(--border-subtle)] pt-10">
            <div className="space-y-2">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                <Layers className="h-4.5 w-4.5" />
              </div>
              <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                Ledger inmutable de stock
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Sin contadores sobrescritos. El saldo se calcula sumando
                movimientos <code className="font-mono text-xs">in</code>,{" "}
                <code className="font-mono text-xs">out</code> y{" "}
                <code className="font-mono text-xs">adjust</code>.
              </p>
            </div>

            <div className="space-y-2">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                <ShieldCheck className="h-4.5 w-4.5" />
              </div>
              <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                Multiempresa y permisos
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Aislamiento por <code className="font-mono text-xs">org_id</code>{" "}
                en cada consulta y matriz de roles{" "}
                <code className="font-mono text-xs">owner / admin / sales</code>{" "}
                verificada en servidor.
              </p>
            </div>

            <div className="space-y-2">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                <Database className="h-4.5 w-4.5" />
              </div>
              <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                Listo para Neon + Drizzle
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Esquema relacional completo, migración SQL inicial, seed
                idempotente y registro automático en{" "}
                <code className="font-mono text-xs">audit_logs</code>.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
