# Proyecto 3: `AgroStock` — SaaS Full-Stack de stock y cuenta corriente para agronomías

> **Objetivo en tu perfil:** Cerrar la brecha más grande de tu auditoría actual. Hoy casi todos tus repos públicos son frontend en Next.js sin persistencia. **`AgroStock`** demuestra dominio **Full-Stack real**: base de datos relacional, migraciones, autenticación, multiempresa (multi-tenant), roles, auditoría, tests de integración y E2E.

---

## 1. Qué problema resuelve

Las agronomías y administraciones rurales llevan el stock de insumos (bidones, bolsas, combustible) y la cuenta corriente de productores/clientes en planillas Excel sueltas. Eso genera:
- stock desfasado entre mostrador y depósito,
- remitos sin vincular a una factura o entrega,
- imposibilidad de saber **quién** modificó un saldo o stock y **cuándo**.

**`AgroStock`** centraliza la operación:
- carga manual o **importación directa de JSON/CSV generado por AgroScan AI**,
- movimientos de stock inmutables (libro mayor / ledger),
- cuenta corriente por cliente/proveedor en USD y ARS,
- auditoría completa y permisos por rol.

---

## 2. Stack técnico

| Capa | Tecnología | Motivo |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript | Tu stack principal, Server Actions / Route Handlers |
| Base de datos | PostgreSQL en **Neon** | Gratis para demo, branching de DB por PR |
| ORM y migraciones | **Drizzle ORM** + `drizzle-kit` | Liviano, SQL explícito, tipado estricto |
| Auth + Roles | **Better Auth** o **Clerk** | Multi-organización + sesiones seguras |
| Validación | `zod` | Esquemas compartidos cliente/servidor |
| Tests unitarios/API | `vitest` | Lógica de ledger, saldos y permisos |
| Tests E2E | **Playwright** | Flujos críticos: login, ingreso de remito, descuento de stock |
| Deploy + CI | Vercel + GitHub Actions | Migraciones verificadas + checks en cada PR |

---

## 3. Modelo de datos (núcleo)

```text
organizations (id, name, cuit, created_at)
users         (id, email, name)
memberships   (id, org_id, user_id, role: 'owner' | 'sales' | 'admin')

products      (id, org_id, sku, name, active_ingredient, unit, package_size, min_stock)
warehouses    (id, org_id, name, location)
stock_ledger  (id, org_id, product_id, warehouse_id, type: 'in'|'out'|'adjust',
               qty_delta, unit_cost_usd, ref_type, ref_id, created_by, created_at)

accounts      (id, org_id, type: 'customer'|'supplier', name, cuit)
documents     (id, org_id, account_id, doc_type, number, date, currency, total,
               source: 'manual'|'agroscan', status: 'draft'|'posted'|'void', created_by)
document_items(id, document_id, product_id, qty, unit_price)

audit_logs    (id, org_id, actor_user_id, action, entity_type, entity_id,
               before_json, after_json, created_at)
```

> **Decisión clave de arquitectura:** nunca guardar `stock_actual` como único número mutable. El stock se calcula a partir de `stock_ledger` (movimientos inmutables). Eso evita condiciones de carrera, permite auditar cualquier diferencia y se ve muy bien en entrevistas técnicas.

---

## 4. Roles y permisos

| Acción | `owner` | `admin` | `sales` |
|---|---|---|---|
| Ver stock y catálogo | ✅ | ✅ | ✅ |
| Crear borrador de pedido / remito | ✅ | ✅ | ✅ |
| Importar comprobante desde AgroScan | ✅ | ✅ | ❌ |
| Confirmar movimiento (`post`) / anular (`void`) | ✅ | ✅ | ❌ |
| Ajustar stock manualmente | ✅ | ❌ | ❌ |
| Ver auditoría y gestionar usuarios | ✅ | ❌ | ❌ |

---

## 5. Plan de implementación (4–6 semanas)

### Semana 1: Base de datos y autenticación
- [ ] Crear proyecto Next.js + Drizzle + Neon + `drizzle-kit`.
- [ ] Definir el esquema relacional y generar la primera migración.
- [ ] Configurar login, organizaciones y `memberships` con los 3 roles.
- [ ] Crear script `seed.ts` con datos ficticios de una agronomía demo (para que cualquiera pueda probarlo sin cargar nada).

### Semana 2: Stock y ledger
- [ ] CRUD de productos y depósitos (aislado por `org_id`).
- [ ] Endpoints transaccionales para ingreso, egreso y ajuste de stock.
- [ ] Vista de alertas de stock mínimo y kárdex por producto.

### Semana 3: Documentos, cuenta corriente e integración con AgroScan
- [ ] Carga de remitos/facturas en estado `draft` → confirmación atómica (`posted`) que impacta `stock_ledger` y cuenta corriente en la misma transacción DB.
- [ ] Importador de payload JSON/CSV exportado desde **AgroScan AI** (mapeo de productos + revisión antes de confirmar).

### Semana 4: Auditoría, permisos y UI
- [ ] Registro automático en `audit_logs` en cada mutación crítica.
- [ ] Validación de permisos en el **servidor** (no solo ocultando botones en UI).
- [ ] Dashboard ejecutivo: valor del stock en USD, productos críticos, últimos movimientos.

### Semana 5–6: Tests, E2E y demo pública
- [ ] Tests unitarios con Vitest: cálculo de saldo, transacción atómica, bloqueo por rol.
- [ ] Tests E2E con Playwright: login → importar remito → confirmar → verificar stock actualizado y log de auditoría.
- [ ] Modo **Demo** con botón "Entrar como Demo" usando una organización de prueba que se resetea sola.
- [ ] Diagrama ER en el README (Mermaid) + GIF del flujo completo + deploy en Vercel.

---

## 6. Criterios de éxito ("Terminado")

- Multiempresa real: un usuario de la Org A **no puede** leer ni escribir datos de la Org B (verificado con test).
- Confirmar un documento actualiza stock y auditoría dentro de una única transacción SQL.
- CI corre `lint`, `typecheck`, `test` (Vitest) y `build` en verde.
- README incluye diagrama de arquitectura, diagrama ER, decisiones técnicas (por qué ledger inmutable) y credenciales de demo.
