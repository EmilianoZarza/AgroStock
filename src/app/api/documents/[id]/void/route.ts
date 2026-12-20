import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { voidOrgDocument } from "@/db/repository";
import {
  databaseNotConfiguredResponse,
  handleApiError,
  resolveSessionContext,
} from "@/lib/server-context";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isDatabaseConfigured()) {
    return databaseNotConfiguredResponse();
  }

  let reason = "Anulación de comprobante";
  try {
    const body = (await request.json()) as { reason?: unknown };
    if (typeof body?.reason === "string" && body.reason.trim().length > 0) {
      reason = body.reason.trim().slice(0, 300);
    }
  } catch {
    // Cuerpo opcional en anulación
  }

  try {
    const context = resolveSessionContext(request);
    const { id } = await params;
    const voided = await voidOrgDocument(context, id, reason);
    if (!voided) {
      return NextResponse.json(
        { ok: false, error: "Documento no encontrado en la organización." },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true, data: voided });
  } catch (error) {
    return handleApiError(error);
  }
}
