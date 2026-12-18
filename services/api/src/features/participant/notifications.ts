// OWNER: Part B. Only the caller's own notifications.
import type { Notification } from "@santashift/contracts";
import { access, eventIdParam } from "../../lib/access";
import { ok } from "../../lib/errors";
import { notifPk } from "../../lib/keys";
import type { NotificationItem } from "../../lib/models";
import { getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  await access(eventId, userId);
  const items = await getStore().query<NotificationItem>(notifPk(eventId, userId));
  const notifications: Notification[] = items.reverse().slice(0, 50)
    .map((n) => ({ id: n.id, type: n.type, message: n.message, createdAt: n.createdAt }));
  return ok({ notifications });
};
