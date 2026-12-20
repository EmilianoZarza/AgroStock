import { z } from "zod";

export const memberRoleSchema = z.enum(["owner", "admin", "sales"]);

export const stockMovementTypeSchema = z.enum(["in", "out", "adjust"]);

export const accountTypeSchema = z.enum(["customer", "supplier"]);

export const documentSourceSchema = z.enum(["manual", "agroscan"]);

export const documentStatusSchema = z.enum(["draft", "posted", "void"]);

export const documentTypeSchema = z.enum([
  "remito_ingreso",
  "remito_egreso",
  "factura_compra",
  "factura_venta",
  "nota_credito",
  "ajuste_stock",
]);

export const currencySchema = z.enum(["USD", "ARS"]);

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const documentItemInputSchema = z.object({
  productId: z.string().min(1, "El producto es obligatorio."),
  qty: z
    .number({ invalid_type_error: "La cantidad debe ser numérica." })
    .finite("La cantidad debe ser finita.")
    .positive("La cantidad debe ser mayor a 0."),
  unitPrice: z
    .number({ invalid_type_error: "El precio unitario debe ser numérico." })
    .finite("El precio unitario debe ser finito.")
    .nonnegative("El precio unitario no puede ser negativo."),
});

export const createDocumentSchema = z.object({
  accountId: z.string().min(1, "La cuenta (cliente/proveedor) es obligatoria."),
  warehouseId: z.string().min(1, "El depósito es obligatorio."),
  docType: documentTypeSchema,
  number: z
    .string()
    .trim()
    .min(3, "El número de comprobante debe tener al menos 3 caracteres.")
    .max(40, "El número de comprobante no puede superar 40 caracteres."),
  date: z
    .string()
    .regex(isoDateRegex, "La fecha debe tener formato YYYY-MM-DD."),
  currency: currencySchema.default("USD"),
  source: documentSourceSchema.default("manual"),
  notes: z.string().max(500).optional(),
  items: z
    .array(documentItemInputSchema)
    .min(1, "El documento debe incluir al menos un ítem."),
});

export const manualStockAdjustSchema = z.object({
  productId: z.string().min(1, "El producto es obligatorio."),
  warehouseId: z.string().min(1, "El depósito es obligatorio."),
  qtyDelta: z
    .number({ invalid_type_error: "El ajuste debe ser numérico." })
    .finite("El ajuste debe ser finito.")
    .refine((val) => val !== 0, "El ajuste no puede ser 0."),
  unitCostUsd: z
    .number()
    .finite()
    .nonnegative("El costo unitario no puede ser negativo."),
  notes: z
    .string()
    .trim()
    .min(4, "Ingresá un motivo de al menos 4 caracteres para auditar el ajuste.")
    .max(300),
});

/**
 * Esquema para validar el JSON exportado desde AgroScan AI.
 * Permite mapear por SKU o nombre de producto antes de generar un documento `draft`.
 */
export const agroScanItemSchema = z.object({
  sku: z.string().trim().min(1, "El SKU del ítem es obligatorio.").optional(),
  productName: z
    .string()
    .trim()
    .min(2, "El nombre del producto es obligatorio."),
  qty: z
    .number({ invalid_type_error: "La cantidad debe ser numérica." })
    .finite()
    .positive("La cantidad debe ser mayor a 0."),
  unit: z.string().trim().min(1).default("unidad"),
  unitPrice: z
    .number({ invalid_type_error: "El precio unitario debe ser numérico." })
    .finite()
    .nonnegative("El precio unitario no puede ser negativo."),
  confidence: z.number().min(0).max(1).optional(),
});

export const agroScanPayloadSchema = z
  .object({
    schemaVersion: z.string().trim().default("1.0"),
    provider: z.literal("agroscan-ai", {
      errorMap: () => ({
        message: "El campo 'provider' debe ser 'agroscan-ai'.",
      }),
    }),
    extractedAt: z.string().datetime({
      message: "El campo 'extractedAt' debe ser una fecha ISO 8601 válida.",
    }),
    document: z.object({
      docType: documentTypeSchema,
      number: z
        .string()
        .trim()
        .min(3, "El número de comprobante es obligatorio.")
        .max(40),
      date: z
        .string()
        .regex(isoDateRegex, "La fecha del comprobante debe ser YYYY-MM-DD."),
      currency: currencySchema,
      counterpartyName: z
        .string()
        .trim()
        .min(2, "El nombre del proveedor/cliente es obligatorio."),
      counterpartyCuit: z
        .string()
        .trim()
        .regex(
          /^\d{2}-\d{8}-\d$/,
          "El CUIT debe tener formato XX-XXXXXXXX-X.",
        ),
      warehouseHint: z.string().trim().optional(),
      total: z.number().finite().nonnegative().optional(),
    }),
    items: z
      .array(agroScanItemSchema)
      .min(1, "El comprobante de AgroScan AI debe contener al menos un ítem."),
  })
  .superRefine((payload, ctx) => {
    if (payload.document.total !== undefined) {
      const computed = payload.items.reduce(
        (sum, item) => sum + item.qty * item.unitPrice,
        0,
      );
      const diff = Math.abs(computed - payload.document.total);
      if (diff > 1.0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["document", "total"],
          message: `El total declarado (${payload.document.total.toFixed(2)}) no coincide con la suma de ítems (${computed.toFixed(2)}).`,
        });
      }
    }
  });

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type ManualStockAdjustInput = z.infer<typeof manualStockAdjustSchema>;
export type AgroScanPayload = z.infer<typeof agroScanPayloadSchema>;

export function parseAgroScanJson(rawJson: string):
  | { ok: true; data: AgroScanPayload }
  | { ok: false; errors: string[] } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      errors: ["JSON inválido: verificá llaves, comillas y comas."],
    };
  }

  const result = agroScanPayloadSchema.safeParse(parsed);
  if (!result.success) {
    const errors = result.error.issues.map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "raíz";
      return `[${path}] ${issue.message}`;
    });
    return { ok: false, errors };
  }

  return { ok: true, data: result.data };
}
