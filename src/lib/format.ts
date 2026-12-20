import type { Currency, DocumentStatus, DocumentType, StockMovementType } from "./types";

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatCurrency(amount: number, currency: Currency): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatQty(qty: number, unit?: string): string {
  const formatted = new Intl.NumberFormat("es-AR", {
    maximumFractionDigits: 3,
  }).format(qty);
  return unit ? `${formatted} ${unit}` : formatted;
}

export function formatShortDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function getDocTypeLabel(docType: DocumentType): string {
  switch (docType) {
    case "remito_ingreso":
      return "Remito de ingreso";
    case "remito_egreso":
      return "Remito de egreso";
    case "factura_compra":
      return "Factura de compra";
    case "factura_venta":
      return "Factura de venta";
    case "nota_credito":
      return "Nota de crédito";
    case "ajuste_stock":
      return "Ajuste de stock";
  }
}

export function getDocStatusLabel(status: DocumentStatus): string {
  switch (status) {
    case "draft":
      return "Borrador";
    case "posted":
      return "Confirmado";
    case "void":
      return "Anulado";
  }
}

export function getMovementTypeLabel(type: StockMovementType): string {
  switch (type) {
    case "in":
      return "Ingreso";
    case "out":
      return "Egreso";
    case "adjust":
      return "Ajuste";
  }
}
