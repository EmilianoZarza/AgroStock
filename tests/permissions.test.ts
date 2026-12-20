import { describe, expect, it } from "vitest";
import {
  assertPermission,
  assertSameOrg,
  AuthorizationError,
  hasPermission,
  TenantIsolationError,
} from "@/lib/permissions";

describe("role permission matrix & tenant isolation guards", () => {
  it("grants owner full access including manual adjust and audit logs", () => {
    expect(hasPermission("owner", "stock:view")).toBe(true);
    expect(hasPermission("owner", "document:import_agroscan")).toBe(true);
    expect(hasPermission("owner", "document:post")).toBe(true);
    expect(hasPermission("owner", "document:void")).toBe(true);
    expect(hasPermission("owner", "stock:adjust")).toBe(true);
    expect(hasPermission("owner", "audit:view")).toBe(true);
    expect(hasPermission("owner", "users:manage")).toBe(true);
  });

  it("grants admin operational rights but blocks manual adjust, audit, and user management", () => {
    expect(hasPermission("admin", "document:import_agroscan")).toBe(true);
    expect(hasPermission("admin", "document:post")).toBe(true);
    expect(hasPermission("admin", "document:void")).toBe(true);
    expect(hasPermission("admin", "stock:adjust")).toBe(false);
    expect(hasPermission("admin", "audit:view")).toBe(false);
    expect(hasPermission("admin", "users:manage")).toBe(false);
  });

  it("restricts sales to viewing stock/catalog and creating drafts only", () => {
    expect(hasPermission("sales", "stock:view")).toBe(true);
    expect(hasPermission("sales", "catalog:view")).toBe(true);
    expect(hasPermission("sales", "document:draft")).toBe(true);
    expect(hasPermission("sales", "document:import_agroscan")).toBe(false);
    expect(hasPermission("sales", "document:post")).toBe(false);
    expect(hasPermission("sales", "document:void")).toBe(false);
    expect(hasPermission("sales", "stock:adjust")).toBe(false);
  });

  it("throws AuthorizationError with HTTP 403 when assertPermission fails", () => {
    expect(() =>
      assertPermission({ role: "sales" }, "document:post"),
    ).toThrowError(AuthorizationError);

    try {
      assertPermission({ role: "admin" }, "stock:adjust");
    } catch (error) {
      expect(error).toBeInstanceOf(AuthorizationError);
      expect((error as AuthorizationError).statusCode).toBe(403);
    }
  });

  it("enforces same-org isolation via assertSameOrg", () => {
    expect(() => assertSameOrg("org-a", "org-a", "documento")).not.toThrow();
    expect(() => assertSameOrg("org-a", "org-b", "documento")).toThrowError(
      TenantIsolationError,
    );
  });
});
