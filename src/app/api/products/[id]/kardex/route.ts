import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { getOrgProductKardex } from "@/db/repository";
import {
  databaseNotConfiguredResponse,
  handleApiError,
  resolveSessionContext,
} from "@/lib/server-context";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isDatabaseConfigured()) {
    return databaseNotConfiguredResponse();
  }

  try {
    const context = resolveSessionContext(request);
    const { id } = await params;
    const url = new URL(request.url);
    const warehouseId = url.searchParams.get("warehouseId") ?? undefined;

    const result = await getOrgProductKardex(context, id, warehouseId);
    if (!result) {
      return NextResponse.json(
        { ok: false, error: "Producto no encontrado en la organización." },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true, data: result });
  } catch (error) {
    return handleApiError(error);
  }
}
