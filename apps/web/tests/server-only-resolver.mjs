// Direct Node tests do not receive Next.js's server-only alias. This resolver
// maps the marker to Next's empty server implementation only for test runs.
import { registerHooks, createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const serverMarker = pathToFileURL(require.resolve("next/dist/compiled/server-only/empty.js")).href;
registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: serverMarker, shortCircuit: true } : nextResolve(specifier, context);
} });
