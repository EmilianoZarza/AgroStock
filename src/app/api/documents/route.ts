import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { createDraftDocument, listOrgDocuments } from "@/db/repository";
import {
  databaseNotConfiguredResponse,
  handleApiError,
  resolveSessionContext,
} from "@/lib/server-context";
import { createDocumentSchema } from "@/lib/validation";

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) {
    return databaseNotConfiguredResponse();
  }

  try {
    const context = resolveSessionContext(request);
    const docs = await listOrgDocuments(context);
    return NextResponse.json({ ok: true, data: docs });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return databaseNotConfiguredResponse();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }

  const parsed = createDocumentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        errors: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 422 },
    );
  }

  try {
    const context = resolveSessionContext(request);
    const created = await createDraftDocument(context, parsed.data);
    return NextResponse.json({ ok: true, data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
