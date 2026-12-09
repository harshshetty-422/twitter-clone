import assert from "node:assert/strict";
import test from "node:test";
import type { ApiError, ApiPaginated, ApiSuccess } from "@twitter-clone/shared";

test("shared API contracts are available in the web workspace", () => {
  const success: ApiSuccess<string> = { data: "ok" };
  const page: ApiPaginated<string> = { data: { items: [success.data], nextCursor: null } };
  const error: ApiError = { error: { code: "NOT_FOUND", message: "Resource not found" } };
  assert.equal(page.data.items[0], "ok");
  assert.equal(error.error.code, "NOT_FOUND");
});
