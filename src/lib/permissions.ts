import type { MemberRole, SessionContext } from "./types";

export type PermissionAction =
  | "stock:view"
  | "catalog:view"
  | "catalog:write"
  | "document:view"
  | "document:draft"
  | "document:import_agroscan"
  | "document:post"
  | "document:void"
  | "stock:adjust"
  | "audit:view"
  | "users:manage";

/**
 * Matriz de permisos por rol según docs/SPEC.md:
 * - owner: control total (incluye ajuste manual, auditoría y gestión de usuarios)
 * - admin: operación completa e importación/confirmación de documentos (sin ajuste manual ni auditoría)
 * - sales: solo lectura de stock/catálogo y creación de borradores
 */
export const ROLE_PERMISSIONS: Readonly<
  Record<MemberRole, ReadonlySet<PermissionAction>>
> = {
  owner: new Set<PermissionAction>([
    "stock:view",
    "catalog:view",
    "catalog:write",
    "document:view",
    "document:draft",
    "document:import_agroscan",
    "document:post",
    "document:void",
    "stock:adjust",
    "audit:view",
    "users:manage",
  ]),
  admin: new Set<PermissionAction>([
    "stock:view",
    "catalog:view",
    "catalog:write",
    "document:view",
    "document:draft",
    "document:import_agroscan",
    "document:post",
    "document:void",
  ]),
  sales: new Set<PermissionAction>([
    "stock:view",
    "catalog:view",
    "document:view",
    "document:draft",
  ]),
};

export class AuthorizationError extends Error {
  public readonly statusCode = 403;
  public readonly action: PermissionAction;
  public readonly role: MemberRole;

  constructor(role: MemberRole, action: PermissionAction, message?: string) {
    super(
      message ??
        `Permiso denegado: el rol '${role}' no puede ejecutar '${action}'.`,
    );
    this.name = "AuthorizationError";
    this.role = role;
    this.action = action;
  }
}

export class TenantIsolationError extends Error {
  public readonly statusCode = 403;

  constructor(message = "Acceso denegado: el recurso pertenece a otra organización.") {
    super(message);
    this.name = "TenantIsolationError";
  }
}

export function hasPermission(
  role: MemberRole,
  action: PermissionAction,
): boolean {
  return ROLE_PERMISSIONS[role].has(action);
}

export function assertPermission(
  context: Pick<SessionContext, "role">,
  action: PermissionAction,
): void {
  if (!hasPermission(context.role, action)) {
    throw new AuthorizationError(context.role, action);
  }
}

export function assertSameOrg(
  actorOrgId: string,
  resourceOrgId: string,
  entityLabel = "recurso",
): void {
  if (!actorOrgId || actorOrgId !== resourceOrgId) {
    throw new TenantIsolationError(
      `Acceso denegado: el ${entityLabel} no pertenece a la organización activa.`,
    );
  }
}

export function getRoleLabel(role: MemberRole): string {
  switch (role) {
    case "owner":
      return "Propietario";
    case "admin":
      return "Administrador";
    case "sales":
      return "Ventas";
  }
}
