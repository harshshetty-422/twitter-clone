import type { RequestHandler } from "express";
import { getFrontendOrigin } from "../config/cors.js";
import { sendApiError } from "./errors.js";

const methods = new Set(["GET", "PATCH", "POST", "PUT", "DELETE", "OPTIONS"]);
const headers = new Set(["authorization", "content-type", "idempotency-key"]);

export const restrictedCors: RequestHandler = (request, response, next) => {
  response.vary("Origin");
  response.vary("Access-Control-Request-Method");
  response.vary("Access-Control-Request-Headers");
  const origin = request.get("origin");
  if (origin === undefined) { next(); return; }
  const allowed = getFrontendOrigin();
  if (!allowed) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
  if (origin !== allowed) { sendApiError(response, "FORBIDDEN"); return; }
  response.set("Access-Control-Allow-Origin", allowed);
  if (!methods.has(request.method)) { sendApiError(response, "FORBIDDEN"); return; }
  if (request.method === "OPTIONS") {
    const method = request.get("access-control-request-method");
    const requested = (request.get("access-control-request-headers") ?? "").split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);
    if (!method || !methods.has(method) || requested.some((value) => !headers.has(value))) { sendApiError(response, "FORBIDDEN"); return; }
    response.set("Access-Control-Allow-Methods", "GET, PATCH, POST, PUT, DELETE, OPTIONS");
    response.set("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key");
    response.status(204).end(); return;
  }
  next();
};
