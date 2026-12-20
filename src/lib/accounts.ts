import type { AccountModel, Currency, DocumentModel, DocumentType } from "./types";

export interface AccountBalance {
  accountId: string;
  name: string;
  cuit: string;
  type: AccountModel["type"];
  balanceUsd: number;
  balanceArs: number;
  postedDocCount: number;
  draftDocCount: number;
  lastMovementDate: string | null;
}

export interface AccountsSummary {
  orgId: string;
  customerReceivableUsd: number;
  customerReceivableArs: number;
  supplierPayableUsd: number;
  supplierPayableArs: number;
  accounts: AccountBalance[];
}

export interface AccountMovementRow {
  documentId: string;
  number: string;
  date: string;
  docType: DocumentType;
  currency: Currency;
  amount: number;
  delta: number;
  source: DocumentModel["source"];
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Calcula el impacto de un documento confirmado en la cuenta corriente:
 * - Para clientes (`customer`): factura_venta / remito_egreso suman deuda (+), nota_credito resta (-).
 * - Para proveedores (`supplier`): factura_compra / remito_ingreso suman saldo a pagar (+), nota_credito resta (-).
 */
export function getAccountDocumentDelta(
  accountType: AccountModel["type"],
  docType: DocumentType,
  total: number,
): number {
  const safeTotal = Math.abs(total);
  if (docType === "nota_credito") {
    return -roundMoney(safeTotal);
  }
  if (docType === "ajuste_stock") {
    return 0;
  }

  if (accountType === "customer") {
    if (docType === "factura_venta" || docType === "remito_egreso") {
      return roundMoney(safeTotal);
    }
    return 0;
  }

  if (docType === "factura_compra" || docType === "remito_ingreso") {
    return roundMoney(safeTotal);
  }
  return 0;
}

/**
 * Calcula los saldos de cuenta corriente en USD y ARS a partir de documentos `posted`.
 * Ignora documentos en `draft` o `void`, y aísla estrictamente por `orgId`.
 */
export function calculateAccountsSummary(
  accounts: readonly AccountModel[],
  documents: readonly DocumentModel[],
  orgId: string,
): AccountsSummary {
  const orgAccounts = accounts.filter((acc) => acc.orgId === orgId);
  const orgDocuments = documents.filter((doc) => doc.orgId === orgId);

  const balances: AccountBalance[] = orgAccounts.map((acc) => {
    const related = orgDocuments.filter((doc) => doc.accountId === acc.id);
    let balanceUsd = 0;
    let balanceArs = 0;
    let postedDocCount = 0;
    let draftDocCount = 0;
    let lastMovementDate: string | null = null;

    for (const doc of related) {
      if (doc.status === "draft") {
        draftDocCount += 1;
        continue;
      }
      if (doc.status !== "posted") {
        continue;
      }

      postedDocCount += 1;
      const delta = getAccountDocumentDelta(acc.type, doc.docType, doc.total);
      if (doc.currency === "USD") {
        balanceUsd += delta;
      } else {
        balanceArs += delta;
      }

      if (!lastMovementDate || doc.date > lastMovementDate) {
        lastMovementDate = doc.date;
      }
    }

    return {
      accountId: acc.id,
      name: acc.name,
      cuit: acc.cuit,
      type: acc.type,
      balanceUsd: roundMoney(balanceUsd),
      balanceArs: roundMoney(balanceArs),
      postedDocCount,
      draftDocCount,
      lastMovementDate,
    };
  });

  const customerReceivableUsd = roundMoney(
    balances
      .filter((b) => b.type === "customer")
      .reduce((sum, b) => sum + b.balanceUsd, 0),
  );
  const customerReceivableArs = roundMoney(
    balances
      .filter((b) => b.type === "customer")
      .reduce((sum, b) => sum + b.balanceArs, 0),
  );
  const supplierPayableUsd = roundMoney(
    balances
      .filter((b) => b.type === "supplier")
      .reduce((sum, b) => sum + b.balanceUsd, 0),
  );
  const supplierPayableArs = roundMoney(
    balances
      .filter((b) => b.type === "supplier")
      .reduce((sum, b) => sum + b.balanceArs, 0),
  );

  return {
    orgId,
    customerReceivableUsd,
    customerReceivableArs,
    supplierPayableUsd,
    supplierPayableArs,
    accounts: balances.sort((a, b) => b.balanceUsd - a.balanceUsd),
  };
}

/**
 * Devuelve los movimientos confirmados (`posted`) de una cuenta específica.
 */
export function buildAccountMovements(
  account: AccountModel,
  documents: readonly DocumentModel[],
  orgId: string,
): AccountMovementRow[] {
  if (account.orgId !== orgId) return [];

  return documents
    .filter(
      (doc) =>
        doc.orgId === orgId &&
        doc.accountId === account.id &&
        doc.status === "posted",
    )
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((doc) => ({
      documentId: doc.id,
      number: doc.number,
      date: doc.date,
      docType: doc.docType,
      currency: doc.currency,
      amount: roundMoney(doc.total),
      delta: getAccountDocumentDelta(account.type, doc.docType, doc.total),
      source: doc.source,
    }));
}
