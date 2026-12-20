import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { postOrgDocument } from "@/db/repository";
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

  try {
    const context = resolveSessionContext(request);
    const { id } = await params;
    const posted = await postOrgDocument(context, id);
    if (!posted) {
      return NextResponse.json(
        { ok: false, error: "Documento no encontrado en la organización." },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true, data: posted });
  } catch (error) {
    return handleApiError(error);
  }
}
