// OWNER: Part B
import { access, eventIdParam, toEvent } from "../../lib/access";
import { ok } from "../../lib/errors";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, params }) => {
  const { event } = await access(eventIdParam(params), userId);
  return ok(toEvent(event, userId));
};
