// OWNER: Part B. Single Lambda entry point behind API Gateway HTTP API (JWT authorizer).
import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { AppError, STATUS_BY_CODE } from "./lib/errors";
import { matchRoute } from "./lib/router";
import { routes } from "./routes";

const headers = { "content-type": "application/json" };
const respond = (statusCode: number, body: unknown) => ({ statusCode, headers, body: JSON.stringify(body) });
const fail = (code: keyof typeof STATUS_BY_CODE, message: string) =>
  respond(STATUS_BY_CODE[code], { error: { code, message } });

export async function handler(event: APIGatewayProxyEventV2WithJWTAuthorizer) {
  try {
    // CORS preflight: API Gateway adds the CORS headers (see the template); nothing private is involved.
    if (event.requestContext?.http?.method === "OPTIONS") return { statusCode: 204, body: "" };
    const userId = event.requestContext.authorizer?.jwt?.claims?.sub;
    if (typeof userId !== "string" || !userId) return fail("UNAUTHENTICATED", "Sign in required");

    const method = event.requestContext.http.method;
    const found = matchRoute(routes, method, event.rawPath);
    if (!found) return fail("NOT_FOUND", "No such endpoint");

    let body: unknown;
    if (event.body) {
      try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, "base64").toString() : event.body); }
      catch { return fail("VALIDATION", "Body must be valid JSON"); }
    }
    const result = await found.handler({ userId, params: found.params, body });
    return respond(result.statusCode, result.body);
  } catch (err) {
    if (err instanceof AppError) return fail(err.code, err.message);
    // PRIVACY: log only the error name and a short message, never request bodies, emails, budgets, exclusions or assignments.
    console.error("Unhandled error", err instanceof Error ? `${err.name}: ${err.message.slice(0, 200)}` : "unknown");
    return fail("INTERNAL", "Something went wrong");
  }
}
