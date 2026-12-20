import { expect, test } from "@playwright/test";

test("demo mode smoke flow: landing -> dashboard -> products -> documents -> accounts -> audit", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Stock auditable y cuenta corriente/i }),
  ).toBeVisible();

  await page.getByRole("button", { name: /Abrir Modo Demo/i }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(
    page.getByRole("heading", { name: /Dashboard de stock/i }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Productos" }).click();
  await expect(page).toHaveURL(/\/productos/);
  await expect(page.getByText("Glifosato Premium 48%")).toBeVisible();

  await page.getByRole("link", { name: "Documentos" }).click();
  await expect(page).toHaveURL(/\/documentos/);
  await expect(
    page.getByText("Importar comprobante desde AgroScan AI"),
  ).toBeVisible();

  await page.getByRole("link", { name: "Cuentas" }).click();
  await expect(page).toHaveURL(/\/cuentas/);
  await expect(
    page.getByRole("heading", { name: /Cuenta corriente/i }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Auditoría" }).click();
  await expect(page).toHaveURL(/\/auditoria/);
  await expect(
    page.getByRole("heading", { name: /Registro de auditoría/i }),
  ).toBeVisible();
});
