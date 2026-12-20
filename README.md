# AgroStock

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)

SaaS **Full-Stack multiempresa** para gestión de **stock de insumos y cuenta corriente** en agronomías y administraciones rurales. Pensado para integrarse de forma directa con [AgroScan AI](https://github.com/EmilianoZarza/agroscan-ai).

> ✅ **Estado:** `v0.1.0-mvp-foundation` — Base funcional lista (esquema Drizzle + migración inicial + seed demo + lógica pura de dominio + UI interactiva con Modo Demo sin DB externa + 25 tests Vitest + CI en GitHub Actions).

## Qué problema resuelve

Reemplaza las planillas Excel sueltas por un sistema auditable y multiempresa con:

- **Libro mayor inmutable de stock (`stock_ledger`)** en lugar de sobrescribir un contador mutable.
- **Aislamiento multi-tenant estricto por `org_id`** en modelo de datos, consultas y lógica de dominio.
- **Cuenta corriente y documentos (`draft` → `posted` → `void`)** con reversas compensatorias inmutables.
- **Importación validada con Zod** de comprobantes JSON exportados desde **AgroScan AI**.
- **Roles y permisos en servidor:** `owner`, `admin` y `sales`.
- **Auditoría completa (`audit_logs`)** de cada mutación crítica.

## Arquitectura

```mermaid
flowchart LR
  UI["Next.js App Router\n(Dashboard / Catálogo / Kárdex / Documentos)"]
  API["Route Handlers / Server Actions\n(Zod + RBAC + org_id)"]
  DOM["Lógica pura de dominio (src/lib)\nledger · permissions · transactions · validation"]
  DB["PostgreSQL (Neon)\nDrizzle ORM + drizzle-kit"]
  DEMO["Modo Demo interactivo\n(DemoStoreProvider en memoria)"]

  UI --> DEMO
  UI --> API
  DEMO --> DOM
  API --> DOM
  API --> DB
```

### Decisiones técnicas clave

1. **¿Por qué un `stock_ledger` inmutable?**
   Nunca guardamos `stock_actual` como un único número mutable en `products`. El stock actual y el costo promedio ponderado en USD se calculan sumando los movimientos `in`, `out` y `adjust` del libro mayor. Al anular (`void`) un documento confirmado, no se borra ningún asiento: se emiten **asientos de reversa compensatorios** (`void_reversal`), lo que evita condiciones de carrera y preserva la trazabilidad histórica completa.
2. **Transiciones atómicas con auditoría**
   `buildPostDocumentTransition` y `buildVoidDocumentTransition` (`src/lib/transactions.ts`) validan rol, aislamiento por `org_id` y estado actual antes de emitir los movimientos de `stock_ledger` junto con el evento en `audit_logs`.
3. **Builds independientes de secretos**
   `src/db/index.ts` inicializa la conexión a Neon de forma *lazy*. Así `next build`, `typecheck` y Vitest corren en CI sin requerir `DATABASE_URL`.
4. **Modo Demo sin fricción**
   La app puede previsualizarse de inmediato entrando en `/dashboard`, `/productos` o `/documentos` con un selector de roles (`owner`, `admin`, `sales`) que ejecuta la misma lógica pura de dominio y validación Zod que el servidor.

## Diagrama ER (PostgreSQL / Drizzle)

```mermaid
erDiagram
  organizations ||--o{ memberships : has
  users ||--o{ memberships : joins
  organizations ||--o{ products : owns
  organizations ||--o{ warehouses : owns
  organizations ||--o{ accounts : manages
  organizations ||--o{ documents : issues
  organizations ||--o{ stock_ledger : records
  organizations ||--o{ audit_logs : tracks

  products ||--o{ stock_ledger : moves
  warehouses ||--o{ stock_ledger : stores
  users ||--o{ stock_ledger : creates

  accounts ||--o{ documents : linked_to
  warehouses ||--o{ documents : targets
  documents ||--|{ document_items : contains
  products ||--o{ document_items : references
  users ||--o{ documents : authors
  users ||--o{ audit_logs : performs
```

## Matriz de permisos por rol

| Acción | `owner` | `admin` | `sales` |
|---|:---:|:---:|:---:|
| Ver stock y catálogo | ✅ | ✅ | ✅ |
| Crear borrador de pedido / remito | ✅ | ✅ | ✅ |
| Importar comprobante desde AgroScan AI | ✅ | ✅ | ❌ |
| Confirmar (`post`) / anular (`void`) | ✅ | ✅ | ❌ |
| Ajustar stock manualmente | ✅ | ❌ | ❌ |
| Ver auditoría y gestionar usuarios | ✅ | ❌ | ❌ |

## Stack

- **Next.js 15 (App Router)** + React 19 + TypeScript (`strict: true`)
- **Tailwind CSS v4**
- **Zod** (validación compartida cliente/servidor e importación AgroScan AI)
- **PostgreSQL (Neon)** + **Drizzle ORM** / `drizzle-kit`
- **Vitest** (tests unitarios de dominio) + **Playwright** (configurado para E2E)
- **GitHub Actions** (`.github/workflows/ci.yml`)

## Variables de entorno

Copiá `.env.example` a `.env.local`:

```env
DATABASE_URL="postgresql://USER:PASSWORD@ep-example-pooler.us-east-2.aws.neon.tech/agrostock?sslmode=require"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NEXT_PUBLIC_DEMO_MODE="true"
AUTH_SECRET="replace-with-a-random-32-byte-secret"
DEMO_ORG_SLUG="agronomia-la-pampa-demo"
```

> Para explorar el **Modo Demo** no es obligatorio configurar `DATABASE_URL`.

## Cómo correr local

```bash
# 1. Instalar dependencias
npm install

# 2. (Opcional) Configurar variables para Neon y correr migraciones + seed
cp .env.example .env.local
npm run db:migrate
npm run db:seed

# 3. Levantar en desarrollo
npm run dev
```

### Verificación y tests

```bash
npm run typecheck   # tsc --noEmit
npm test            # Vitest (ledger, org_id, permisos, Zod y transiciones)
npm run build       # Build de producción Next.js
npm run test:e2e    # Playwright smoke test (requiere navegadores instalados)
```

## Estructura principal

```text
drizzle/
  0000_init_agrostock.sql   # Migración SQL inicial (10 tablas + índices + FKs)
src/
  db/
    schema.ts               # Esquema Drizzle multiempresa
    index.ts                # Conexión lazy a Neon Postgres
    seed.ts                 # Seed idempotente de agronomía demo
  lib/
    types.ts                # Tipos de dominio
    permissions.ts          # Matriz RBAC y guardias de aislamiento org_id
    ledger.ts               # Cálculo de stock, costo prom. USD y kárdex
    validation.ts           # Esquemas Zod (documentos + AgroScan AI JSON)
    transactions.ts         # Transiciones puras draft->posted / posted->void + audit
    demo-data.ts            # Dataset ficticio para Modo Demo
  components/
    DemoStoreProvider.tsx   # Estado interactivo del Modo Demo
    AppShell.tsx            # Navegación responsiva + selector de rol
  app/
    page.tsx                # Landing y acceso rápido al Modo Demo
    dashboard/page.tsx      # Dashboard ejecutivo
    productos/page.tsx      # Catálogo + ajuste manual (owner)
    productos/[id]/page.tsx # Kárdex cronológico por producto
    documentos/page.tsx     # Documentos + importador JSON de AgroScan AI
    api/health/route.ts
    api/agroscan/validate/route.ts
tests/
  ledger.test.ts
  permissions.test.ts
  validation.test.ts
  transactions.test.ts
  e2e/smoke.spec.ts
```

## Licencia

MIT © 2026 Emiliano Zarza
