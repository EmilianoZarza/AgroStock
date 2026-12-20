"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileText,
  History,
  LayoutDashboard,
  Package,
  RotateCcw,
  ShieldCheck,
  Sprout,
  Wallet,
} from "lucide-react";
import { useDemoStore } from "./DemoStoreProvider";
import { getRoleLabel } from "@/lib/permissions";
import type { MemberRole } from "@/lib/types";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/productos", label: "Productos", icon: Package },
  { href: "/documentos", label: "Documentos", icon: FileText },
  { href: "/cuentas", label: "Cuentas", icon: Wallet },
  { href: "/auditoria", label: "Auditoría", icon: History },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { organization, session, setRole, resetDemo } = useDemoStore();

  return (
    <div className="min-h-screen flex flex-col bg-[var(--surface-canvas)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-[var(--ink-primary)] hover:opacity-90 transition-opacity"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-white shadow-xs">
                <Sprout className="h-4.5 w-4.5" />
              </span>
              <span className="text-base font-semibold tracking-tight">
                AgroStock
              </span>
            </Link>

            <nav
              aria-label="Navegación principal"
              className="hidden md:flex items-center gap-1"
            >
              {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                const isActive =
                  pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden lg:flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-2.5 py-1 text-xs text-[var(--ink-secondary)]">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              <span className="font-medium text-[var(--ink-primary)]">
                {organization.name}
              </span>
              <span className="text-[var(--ink-muted)]">· Modo Demo</span>
            </div>

            <div className="flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-white px-2 py-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <label htmlFor="demo-role-select" className="sr-only">
                Rol activo en modo demo
              </label>
              <select
                id="demo-role-select"
                value={session.role}
                onChange={(e) => setRole(e.target.value as MemberRole)}
                className="bg-transparent text-xs font-medium text-[var(--ink-primary)] focus:outline-none cursor-pointer"
                title="Cambiar rol para probar la matriz de permisos"
              >
                <option value="owner">{getRoleLabel("owner")} (owner)</option>
                <option value="admin">{getRoleLabel("admin")} (admin)</option>
                <option value="sales">{getRoleLabel("sales")} (sales)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={resetDemo}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
              title="Restaurar datos demo iniciales"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reiniciar</span>
            </button>
          </div>
        </div>

        {/* Mobile navigation */}
        <nav
          aria-label="Navegación móvil"
          className="flex md:hidden border-t border-[var(--border-subtle)] bg-white px-3 py-1.5 gap-1 overflow-x-auto"
        >
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const isActive =
              pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
                  isActive
                    ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : "text-[var(--ink-secondary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>
    </div>
  );
}
