import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { getOrgStockSummary } from "@/db/repository";
import {
  databaseNotConfiguredResponse,
  handleApiError,
  resolveSessionContext,
} from "@/lib/server-context";

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) {
    return databaseNotConfiguredResponse();
  }

  try {
    const context = resolveSessionContext(request);
    const summary = await getOrgStockSummary(context);
    return NextResponse.json({ ok: true, data: summary });
  } catch (error) {
    return handleApiError(error);
  }
}
