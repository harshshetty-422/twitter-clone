const sensitive = /(?:password|authorization|cookie|token|secret|api[_-]?key|code|captcha|credential|session)/i;

export function redactLogValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactLogValue);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, sensitive.test(key) ? "[REDACTED]" : redactLogValue(item)]));
  return value;
}

export function redactLogUrl(value: string) {
  try {
    const url = new URL(value);
    for (const key of [...url.searchParams.keys()]) if (sensitive.test(key)) url.searchParams.set(key, "[REDACTED]");
    return url.toString();
  } catch { return "[REDACTED_URL]"; }
}

export function safeLog(level: "error" | "warn" | "info" | "log", message: string, metadata?: unknown) {
  console[level](...(metadata === undefined ? [message] : [message, redactLogValue(metadata)]));
}
