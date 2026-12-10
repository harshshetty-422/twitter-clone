import assert from "node:assert/strict";
import test from "node:test";
import { cursorSchema, decodeCursor, encodeCursor } from "../src/lib/cursor.js";

test("cursor timestamps validate calendar, clock and offsets without changing precision", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  for (const createdAt of ["2000-02-29T23:59:59.123456Z", "2024-02-29T00:00:00.000001+05:30", "2026-01-01T12:30:00-12:45"]) {
    const cursor = { createdAt, id };
    assert.deepEqual(decodeCursor(encodeCursor(cursor)), cursor);
  }
  for (const createdAt of ["1900-02-29T00:00:00Z", "2025-02-29T00:00:00Z", "2026-04-31T00:00:00Z", "0000-01-01T00:00:00Z", "2026-13-01T00:00:00Z", "2026-01-00T00:00:00Z", "2026-01-01T24:00:00Z", "2026-01-01T12:60:00Z", "2026-01-01T12:00:60Z", "2026-01-01T12:00:00+16:00", "2026-01-01T12:00:00-05:60", "2026-01-01T12:00:00.1234567Z"]) {
    assert.equal(cursorSchema.safeParse({ createdAt, id }).success, false, createdAt);
  }
});
