# AgroStock

[![License: MIT](https://img.shields.io/badge/License-MIT-violet.svg)](LICENSE)

SaaS **Full-Stack multiempresa** para gestión de **stock de insumos y cuenta corriente** en agronomías y administraciones rurales.

> 🚧 **Estado:** En planificación / scaffolding inicial. Pensado para integrarse con [AgroScan AI](https://github.com/EmilianoZarza/agroscan-ai).

## Qué problema resuelve

Reemplaza las planillas Excel sueltas por un sistema auditable y multiempresa con:

- **Libro mayor inmutable de stock (`stock_ledger`)** en lugar de sobrescribir un contador mutable.
- **Cuenta corriente en USD y ARS** por cliente y proveedor.
- **Importación directa** de comprobantes JSON/CSV extraídos con **AgroScan AI**.
- **Roles y permisos en servidor:** `owner`, `admin` y `sales`.
- **Auditoría completa (`audit_logs`)** de cada cambio crítico.

## Stack planificado

- **Next.js (App Router)** + TypeScript + Zod
- **PostgreSQL (Neon)** + **Drizzle ORM** / `drizzle-kit`
- **Auth multi-organización** (Better Auth o Clerk)
- **Vitest** (tests de ledger, saldos y permisos) + **Playwright** (E2E)
- **Vercel** + GitHub Actions

## Roadmap

- [ ] Esquema relacional, migraciones iniciales, seed demo y auth con roles
- [ ] CRUD de productos y depósitos aislado por organización (`org_id`)
- [ ] Ledger transaccional de stock + alertas de stock mínimo
- [ ] Documentos `draft` → `posted` atómicos + importador desde AgroScan AI
- [ ] Auditoría automática, tests unitarios/E2E y modo Demo público

## Licencia

MIT © 2026 Emiliano Zarza
