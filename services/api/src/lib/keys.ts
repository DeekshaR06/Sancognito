// OWNER: Part B. Key design (single table, on-demand).
//   EVENT#id / META            event settings and status
//   EVENT#id / MEMBER#userId   participant + private profile
//   EVENT#id / INVITE#id       invitation (stores only a hash of the code)
//   EVENT#id / CODE#hash       lookup from invite code to invite
//   USER#userId / EVENT#id     "my events" pointer
import { createHash, randomBytes, randomUUID } from "node:crypto";

export const eventPk = (id: string) => `EVENT#${id}`;
export const userPk = (id: string) => `USER#${id}`;
export const META = "META";
export const memberSk = (userId: string) => `MEMBER#${userId}`;
export const inviteSk = (inviteId: string) => `INVITE#${inviteId}`;
export const codeSk = (hash: string) => `CODE#${hash}`;
export const pointerSk = (eventId: string) => `EVENT#${eventId}`;

export const newId = () => randomUUID();
export const newInviteCode = () => randomBytes(18).toString("base64url");
export const hashCode = (code: string) => createHash("sha256").update(code).digest("hex");

// Assignments: one item per giver per draw version. Old versions are never overwritten.
export const pad = (v: number) => String(v).padStart(4, "0");
export const assignPrefix = (v: number) => `ASSIGN#${pad(v)}#`;
export const assignSk = (v: number, giverId: string) => `${assignPrefix(v)}G#${giverId}`;

// Recovery previews (server-side only, short lived) and private notifications.
export const previewSk = (id: string) => `PREVIEW#${id}`;
export const notifPk = (eventId: string, userId: string) => `NOTIF#${eventId}#${userId}`;
