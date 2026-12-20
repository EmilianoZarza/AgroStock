import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { listOrgAuditLogs } from "@/db/repository";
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
    const logs = await listOrgAuditLogs(context);
    return NextResponse.json({ ok: true, data: logs });
  } catch (error) {
    return handleApiError(error);
  }
}
