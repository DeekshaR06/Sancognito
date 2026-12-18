// OWNER: Part B
import type { ErrorCode } from "@santashift/contracts";
import type { Handler } from "./types";

export const STATUS_BY_CODE: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401, FORBIDDEN: 403, NOT_FOUND: 404, VALIDATION: 400, INVALID_STATE: 409,
  TOO_FEW: 409, NO_VALID_MATCHING: 409, SEARCH_LIMIT_REACHED: 409, STALE_PREVIEW: 409,
  INVALID_INVITE: 400, NOT_IMPLEMENTED: 501, INTERNAL: 500,
};

export class AppError extends Error {
  constructor(public readonly code: ErrorCode, message: string) { super(message); }
}

export const ok = (body: unknown, statusCode = 200) => ({ statusCode, body });

/** Placeholder for endpoints that are not written yet. */
export const notImplemented: Handler = async () => {
  throw new AppError("NOT_IMPLEMENTED", "This endpoint is not implemented yet");
};
