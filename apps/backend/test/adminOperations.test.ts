import assert from "node:assert/strict";
import { test } from "node:test";
import type { Request, Response } from "express";

process.env.DATABASE_URL ??= "postgresql://test:test@127.0.0.1:5432/folio";

const {
  getAdminAuditLogsRoute,
  getAdminOrganizationsRoute,
  getAdminUsersRoute,
} = await import("../src/routes/adminOperations.js");

function createMockResponse() {
  const res: Partial<Response> & { _status?: number; _json?: unknown } = {
    status(code: number) {
      this._status = code;
      return this as Response;
    },
    json(data: unknown) {
      this._json = data;
      return this as Response;
    },
  };
  return res as Response & { _status?: number; _json?: unknown };
}

test("admin list routes reject unsafe pagination before querying data", async () => {
  for (const handler of [
    getAdminOrganizationsRoute,
    getAdminUsersRoute,
    getAdminAuditLogsRoute,
  ]) {
    const res = createMockResponse();
    await handler({ query: { limit: "101" } } as unknown as Request, res);
    assert.equal(res._status, 400);
    assert.equal((res._json as { ok?: boolean }).ok, false);
  }
});

test("admin list routes reject oversized search strings", async () => {
  for (const handler of [
    getAdminOrganizationsRoute,
    getAdminUsersRoute,
    getAdminAuditLogsRoute,
  ]) {
    const res = createMockResponse();
    await handler(
      { query: { search: "x".repeat(101) } } as unknown as Request,
      res,
    );
    assert.equal(res._status, 400);
    assert.equal((res._json as { ok?: boolean }).ok, false);
  }
});
