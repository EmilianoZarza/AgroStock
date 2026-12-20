import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { recordManualStockAdjustment } from "@/db/repository";
import {
  databaseNotConfiguredResponse,
  handleApiError,
  resolveSessionContext,
} from "@/lib/server-context";
import { manualStockAdjustSchema } from "@/lib/validation";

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

  const parsed = manualStockAdjustSchema.safeParse(body);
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
    const movement = await recordManualStockAdjustment(context, parsed.data);
    return NextResponse.json({ ok: true, data: movement }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
