import { z } from "zod";

// Validate components without normalizing the original PostgreSQL timestamp.
function validTimestamp(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,6})?(?:Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
  if (!match) return false;
  const [, y, m, d, h, min, sec, , offsetHour, offsetMinute] = match;
  const year = Number(y), month = Number(m), day = Number(d);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return year >= 1 && month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1]! &&
    Number(h) <= 23 && Number(min) <= 59 && Number(sec) <= 59 &&
    (offsetHour === undefined || (Number(offsetHour) <= 15 && Number(offsetMinute) <= 59));
}
export const cursorSchema = z.object({ createdAt: z.string().refine(validTimestamp), id: z.string().uuid() }).strict();
export function decodeCursor(value: unknown) {
  if (typeof value !== "string" || value.length > 512 || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const decoded = Buffer.from(value, "base64url");
    if (decoded.toString("base64url") !== value) return null;
    const parsed = cursorSchema.safeParse(JSON.parse(decoded.toString("utf8")));
    return parsed.success ? parsed.data : null;
  } catch { return null; }
}
export function encodeCursor(cursor: z.infer<typeof cursorSchema>) {
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}
