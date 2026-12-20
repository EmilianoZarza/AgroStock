import { NextResponse } from "next/server";
import {
  AuthorizationError,
  TenantIsolationError,
} from "./permissions";
import { DocumentStateError } from "./transactions";
import type { MemberRole, SessionContext } from "./types";
import { memberRoleSchema } from "./validation";

export class HttpError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.statusCode = statusCode;
  }
}

/**
 * Extrae el contexto de sesión y organización para Route Handlers.
 * En producción deberá reemplazarse por la validación de sesión real (Better Auth / Clerk).
 * En desarrollo/demo lee cabeceras explícitas `x-org-id`, `x-user-id`, `x-user-role`.
 */
export function resolveSessionContext(request: Request): SessionContext {
  const orgId = request.headers.get("x-org-id")?.trim();
  const userId = request.headers.get("x-user-id")?.trim();
  const rawRole = request.headers.get("x-user-role")?.trim();

  if (!orgId || !userId || !rawRole) {
    throw new HttpError(
      401,
      "Faltan cabeceras de sesión (x-org-id, x-user-id, x-user-role).",
    );
  }

  const parsedRole = memberRoleSchema.safeParse(rawRole);
  if (!parsedRole.success) {
    throw new HttpError(401, `Rol inválido en sesión: '${rawRole}'.`);
  }

  const role: MemberRole = parsedRole.data;
  return {
    orgId,
    userId,
    role,
    userName: request.headers.get("x-user-name")?.trim() || userId,
    userEmail:
      request.headers.get("x-user-email")?.trim() || `${userId}@agrostock.local`,
  };
}

/**
 * Mapea errores de dominio a respuestas HTTP consistentes en JSON.
 */
export function handleApiError(error: unknown): NextResponse {
  if (error instanceof HttpError) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: error.statusCode },
    );
  }
  if (error instanceof AuthorizationError || error instanceof TenantIsolationError) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 403 },
    );
  }
  if (error instanceof DocumentStateError) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 409 },
    );
  }

  console.error("[AgroStock API Error]", error);
  return NextResponse.json(
    { ok: false, error: "Error interno del servidor." },
    { status: 500 },
  );
}

/**
 * Respuesta estándar cuando DATABASE_URL no está configurada (ej. entorno Demo).
 */
export function databaseNotConfiguredResponse(): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error:
        "DATABASE_URL no está configurada en el servidor. Configurá Neon o usá el Modo Demo.",
    },
    { status: 503 },
  );
}
