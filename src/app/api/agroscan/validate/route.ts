import { NextResponse } from "next/server";
import { agroScanPayloadSchema } from "@/lib/validation";

/**
 * Valida en servidor un payload JSON exportado desde AgroScan AI.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, errors: ["Cuerpo JSON inválido."] },
      { status: 400 },
    );
  }

  const parsed = agroScanPayloadSchema.safeParse(body);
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

  return NextResponse.json({ ok: true, data: parsed.data });
}
