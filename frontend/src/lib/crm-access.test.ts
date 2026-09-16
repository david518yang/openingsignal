import assert from "node:assert/strict";
import test from "node:test";
import { isCrmAdminTier } from "./crm-access";

test("CRM chrome uses only the existing admin profile tier", () => {
  assert.equal(isCrmAdminTier("admin"), true);
  assert.equal(isCrmAdminTier(" ADMIN "), true);
  for (const tier of ["team", "max", "pro", "trial", "free", null, undefined])
    assert.equal(isCrmAdminTier(tier), false);
});
