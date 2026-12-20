import { describe, expect, it } from "vitest";
import { AuthorizationError, TenantIsolationError } from "@/lib/permissions";
import {
  handleApiError,
  HttpError,
  resolveSessionContext,
} from "@/lib/server-context";
import { DocumentStateError } from "@/lib/transactions";

describe("server-context session resolution and error mapping", () => {
  it("resolves valid session headers into SessionContext", () => {
    const req = new Request("http://localhost:3000/api/products", {
      headers: {
        "x-org-id": "org-123",
        "x-user-id": "usr-456",
        "x-user-role": "admin",
        "x-user-name": "Lucía",
      },
    });
    const ctx = resolveSessionContext(req);
    expect(ctx.orgId).toBe("org-123");
    expect(ctx.userId).toBe("usr-456");
    expect(ctx.role).toBe("admin");
    expect(ctx.userName).toBe("Lucía");
  });

  it("throws 401 HttpError when required session headers are missing", () => {
    const req = new Request("http://localhost:3000/api/products");
    expect(() => resolveSessionContext(req)).toThrowError(HttpError);
  });

  it("throws 401 HttpError when x-user-role is invalid", () => {
    const req = new Request("http://localhost:3000/api/products", {
      headers: {
        "x-org-id": "org-123",
        "x-user-id": "usr-456",
        "x-user-role": "superadmin",
      },
    });
    expect(() => resolveSessionContext(req)).toThrowError(HttpError);
  });

  it("maps domain errors to the right HTTP status codes", () => {
    expect(
      handleApiError(new AuthorizationError("sales", "document:post")).status,
    ).toBe(403);
    expect(handleApiError(new TenantIsolationError()).status).toBe(403);
    expect(handleApiError(new DocumentStateError("ya confirmado")).status).toBe(
      409,
    );
    expect(handleApiError(new HttpError(401, "sin sesión")).status).toBe(401);
  });
});
