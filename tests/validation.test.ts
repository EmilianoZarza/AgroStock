import { describe, expect, it } from "vitest";
import { SAMPLE_AGROSCAN_JSON } from "@/lib/demo-data";
import {
  createDocumentSchema,
  manualStockAdjustSchema,
  parseAgroScanJson,
} from "@/lib/validation";

describe("Zod validation for documents and AgroScan AI import", () => {
  it("parses the sample AgroScan AI JSON payload cleanly", () => {
    const result = parseAgroScanJson(SAMPLE_AGROSCAN_JSON);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.provider).toBe("agroscan-ai");
      expect(result.data.items).toHaveLength(2);
      expect(result.data.document.currency).toBe("USD");
    }
  });

  it("rejects malformed JSON strings with a clear error message", () => {
    const result = parseAgroScanJson("{ invalid json");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]).toContain("JSON inválido");
    }
  });

  it("rejects AgroScan payload with wrong provider", () => {
    const raw = JSON.stringify({
      ...JSON.parse(SAMPLE_AGROSCAN_JSON),
      provider: "unknown-ocr",
    });
    const result = parseAgroScanJson(raw);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.includes("provider"))).toBe(true);
    }
  });

  it("rejects AgroScan payload when declared total mismatches items sum", () => {
    const parsed = JSON.parse(SAMPLE_AGROSCAN_JSON);
    parsed.document.total = 99999;
    const result = parseAgroScanJson(JSON.stringify(parsed));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.includes("document.total"))).toBe(true);
    }
  });

  it("rejects AgroScan payload with invalid CUIT format", () => {
    const parsed = JSON.parse(SAMPLE_AGROSCAN_JSON);
    parsed.document.counterpartyCuit = "30714589236";
    const result = parseAgroScanJson(JSON.stringify(parsed));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.includes("counterpartyCuit"))).toBe(
        true,
      );
    }
  });

  it("rejects manual document creation with empty items array", () => {
    const result = createDocumentSchema.safeParse({
      accountId: "acc-1",
      warehouseId: "wh-1",
      docType: "remito_egreso",
      number: "0001-00001234",
      date: "2026-12-18",
      currency: "USD",
      source: "manual",
      items: [],
    });
    expect(result.success).toBe(false);
  });

  it("rejects manual stock adjustment with zero qtyDelta", () => {
    const result = manualStockAdjustSchema.safeParse({
      productId: "prod-1",
      warehouseId: "wh-1",
      qtyDelta: 0,
      unitCostUsd: 6.5,
      notes: "Ajuste inválido",
    });
    expect(result.success).toBe(false);
  });
});
