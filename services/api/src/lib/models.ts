// OWNER: Part B. Shapes of the items stored in the single DynamoDB table.
import type { EventStatus, ExchangeMode, GiftStatus, ParticipantStatus, Profile, RevealStatus } from "@santashift/contracts";

export type Item = { pk: string; sk: string; [k: string]: unknown };

export interface EventMeta extends Item {
  eventId: string; organizerId: string; name: string; minBudget: number; maxBudget: number;
  registrationClosesOn: string; drawDate: string; deliveryDeadline: string; revealDate: string;
  status: EventStatus; revealStatus: RevealStatus; revealedAt?: string;
  drawVersion: number; stateVersion: number; createdAt: string;
  mode?: ExchangeMode;
}
export interface MemberItem extends Item {
  userId: string; displayName: string; city?: string; status: ParticipantStatus;
  isOrganizer: boolean; profile: Profile; joinedAt: string;
}
export interface InviteItem extends Item {
  inviteId: string; label: string; status: ParticipantStatus; codeHash: string; memberUserId?: string; createdAt: string;
}
export interface PointerItem extends Item { role: "organizer" | "member" }
export interface AssignmentItem extends Item {
  giverId: string; recipientId: string; drawVersion: number; giftStatus: GiftStatus; updatedAt: string;
  gsi1pk: string; gsi1sk: string; // lookup by recipient (used for the reveal)
}
export interface PreviewItem extends Item {
  previewId: string; baseStateVersion: number;
  assignments: { giverId: string; recipientId: string; giftStatus: GiftStatus }[];
  expiresAtIso: string; expiresAt: number; // expiresAt = epoch seconds, used by DynamoDB TTL
}
export interface NotificationItem extends Item { id: string; type: string; message: string; createdAt: string }
