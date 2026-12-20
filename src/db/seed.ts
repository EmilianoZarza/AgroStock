import "dotenv/config";
import { getDb, isDatabaseConfigured } from "./index";
import {
  accounts,
  auditLogs,
  documentItems,
  documents,
  memberships,
  organizations,
  products,
  stockLedger,
  users,
  warehouses,
} from "./schema";

/**
 * Script idempotente para poblar una agronomía demo en PostgreSQL (Neon).
 * Uso: npm run db:seed
 */
async function main() {
  if (!isDatabaseConfigured()) {
    console.error(
      "DATABASE_URL no está configurada. Copiá .env.example a .env.local y configurá Neon.",
    );
    process.exit(1);
  }

  const db = getDb();
  console.log("Sembrando datos demo para AgroStock...");

  const [org] = await db
    .insert(organizations)
    .values({
      name: "Agronomía La Pampa S.A.",
      slug: process.env.DEMO_ORG_SLUG ?? "agronomia-la-pampa-demo",
      cuit: "30-71458923-6",
    })
    .onConflictDoNothing()
    .returning();

  if (!org) {
    console.log("La organización demo ya existe. Omitiendo seed.");
    return;
  }

  const [ownerUser, adminUser, salesUser] = await db
    .insert(users)
    .values([
      { email: "owner@demo.agrostock.ar", name: "Emiliano Zarza" },
      { email: "admin@demo.agrostock.ar", name: "Lucía Fernández" },
      { email: "ventas@demo.agrostock.ar", name: "Martín Gómez" },
    ])
    .onConflictDoNothing()
    .returning();

  if (!ownerUser || !adminUser || !salesUser) {
    console.log("Usuarios demo ya existentes. Omitiendo resto del seed.");
    return;
  }

  await db.insert(memberships).values([
    { orgId: org.id, userId: ownerUser.id, role: "owner" },
    { orgId: org.id, userId: adminUser.id, role: "admin" },
    { orgId: org.id, userId: salesUser.id, role: "sales" },
  ]);

  const [whCentral, whNorte] = await db
    .insert(warehouses)
    .values([
      {
        orgId: org.id,
        name: "Depósito Central",
        location: "Ruta 8 Km 224, Pergamino",
      },
      {
        orgId: org.id,
        name: "Galpón Norte",
        location: "Parque Industrial Tandil",
      },
    ])
    .returning();

  if (!whCentral || !whNorte) return;

  const [pGlifo, pAtra, pUrea, pMaiz] = await db
    .insert(products)
    .values([
      {
        orgId: org.id,
        sku: "HERB-GLI-20",
        name: "Glifosato Premium 48%",
        activeIngredient: "Glifosato sal potásica",
        category: "herbicida",
        unit: "L",
        packageSize: "20.000",
        minStock: "400.000",
      },
      {
        orgId: org.id,
        sku: "HERB-ATR-20",
        name: "Atrazina Líquida 50%",
        activeIngredient: "Atrazina",
        category: "herbicida",
        unit: "L",
        packageSize: "20.000",
        minStock: "240.000",
      },
      {
        orgId: org.id,
        sku: "FERT-UREA-1T",
        name: "Urea Granulada",
        activeIngredient: "Nitrógeno 46%",
        category: "fertilizante",
        unit: "kg",
        packageSize: "1000.000",
        minStock: "8000.000",
      },
      {
        orgId: org.id,
        sku: "SEM-MAIZ-80K",
        name: "Semilla Maíz Híbrido DK 72-10",
        activeIngredient: "Híbrido VT3Pro",
        category: "semilla",
        unit: "bolsa",
        packageSize: "1.000",
        minStock: "60.000",
      },
    ])
    .returning();

  if (!pGlifo || !pAtra || !pUrea || !pMaiz) return;

  const [supplier, customer] = await db
    .insert(accounts)
    .values([
      {
        orgId: org.id,
        type: "supplier",
        name: "Insumos Agropecuarios del Sur S.R.L.",
        cuit: "30-69881234-2",
      },
      {
        orgId: org.id,
        type: "customer",
        name: "Establecimiento Don Alberto",
        cuit: "30-70543122-9",
      },
    ])
    .returning();

  if (!supplier || !customer) return;

  const [docIngreso] = await db
    .insert(documents)
    .values({
      orgId: org.id,
      accountId: supplier.id,
      warehouseId: whCentral.id,
      docType: "remito_ingreso",
      number: "0004-00018422",
      date: "2026-11-18",
      currency: "USD",
      total: "12320.00",
      source: "agroscan",
      status: "posted",
      notes: "Importado desde AgroScan AI",
      createdBy: adminUser.id,
      postedAt: new Date("2026-11-18T14:20:00Z"),
    })
    .returning();

  if (!docIngreso) return;

  await db.insert(documentItems).values([
    {
      documentId: docIngreso.id,
      productId: pGlifo.id,
      qty: "600.000",
      unitPrice: "6.2000",
    },
    {
      documentId: docIngreso.id,
      productId: pAtra.id,
      qty: "200.000",
      unitPrice: "7.5000",
    },
    {
      documentId: docIngreso.id,
      productId: pUrea.id,
      qty: "12000.000",
      unitPrice: "0.5900",
    },
  ]);

  await db.insert(stockLedger).values([
    {
      orgId: org.id,
      productId: pGlifo.id,
      warehouseId: whCentral.id,
      type: "in",
      qtyDelta: "600.000",
      unitCostUsd: "6.2000",
      refType: "document",
      refId: docIngreso.id,
      notes: "Remito ingreso 0004-00018422 (agroscan)",
      createdBy: adminUser.id,
    },
    {
      orgId: org.id,
      productId: pAtra.id,
      warehouseId: whCentral.id,
      type: "in",
      qtyDelta: "200.000",
      unitCostUsd: "7.5000",
      refType: "document",
      refId: docIngreso.id,
      notes: "Remito ingreso 0004-00018422 (agroscan)",
      createdBy: adminUser.id,
    },
    {
      orgId: org.id,
      productId: pUrea.id,
      warehouseId: whCentral.id,
      type: "in",
      qtyDelta: "12000.000",
      unitCostUsd: "0.5900",
      refType: "document",
      refId: docIngreso.id,
      notes: "Remito ingreso 0004-00018422 (agroscan)",
      createdBy: adminUser.id,
    },
    {
      orgId: org.id,
      productId: pMaiz.id,
      warehouseId: whNorte.id,
      type: "in",
      qtyDelta: "90.000",
      unitCostUsd: "198.0000",
      refType: "opening_balance",
      refId: null,
      notes: "Stock inicial campaña 2026/27",
      createdBy: ownerUser.id,
    },
  ]);

  await db.insert(auditLogs).values({
    orgId: org.id,
    actorUserId: adminUser.id,
    action: "document.post",
    entityType: "document",
    entityId: docIngreso.id,
    beforeJson: { status: "draft" },
    afterJson: { status: "posted", source: "agroscan", generatedMovements: 3 },
  });

  console.log("Seed demo completado con éxito.");
}

main().catch((err) => {
  console.error("Error ejecutando seed:", err);
  process.exit(1);
});
