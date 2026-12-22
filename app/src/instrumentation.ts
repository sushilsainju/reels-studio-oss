import type { Instrumentation } from "next";

// Refuse to start a production server on local-only defaults (missing secret, database or URL).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { assertProductionConfig } = await import("@/lib/env");
  assertProductionConfig();
}

// Errors a page or route throws (route handlers wrapped in handle() report from there).
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { captureError } = await import("@/lib/analytics");
  captureError(error, { path: request.path, method: request.method, route_path: context.routePath, route_type: context.routeType });
};
