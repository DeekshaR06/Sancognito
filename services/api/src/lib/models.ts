// OWNER: Part B. Shapes of the items stored in the single DynamoDB table.
import type { EventStatus, ParticipantStatus, Profile, RevealStatus } from "@santashift/contracts";

export type Item = { pk: string; sk: string; [k: string]: unknown };

export interface EventMeta extends Item {
  eventId: string; organizerId: string; name: string; minBudget: number; maxBudget: number;
  registrationClosesOn: string; drawDate: string; deliveryDeadline: string; revealDate: string;
  status: EventStatus; revealStatus: RevealStatus; revealedAt?: string;
  drawVersion: number; stateVersion: number; createdAt: string;
}
export interface MemberItem extends Item {
  userId: string; displayName: string; city?: string; status: ParticipantStatus;
  isOrganizer: boolean; profile: Profile; joinedAt: string;
}
export interface InviteItem extends Item {
  inviteId: string; label: string; status: ParticipantStatus; codeHash: string; memberUserId?: string; createdAt: string;
}
export interface PointerItem extends Item { role: "organizer" | "member" }
