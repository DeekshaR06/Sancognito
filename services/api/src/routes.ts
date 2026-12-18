// OWNER: Part B. Part C only fills in the files under features/participant/.
import type { Route } from "./lib/router";
import { handler as createEvent } from "./features/events/createEvent";
import { handler as listEvents } from "./features/events/listEvents";
import { handler as getEvent } from "./features/events/getEvent";
import { handler as closeEvent } from "./features/events/closeEvent";
import { handler as deleteEvent } from "./features/events/deleteEvent";
import { handler as createInvitation } from "./features/invitations/createInvitation";
import { handler as listInvitations } from "./features/invitations/listInvitations";
import { handler as resendInvitation } from "./features/invitations/resendInvitation";
import { handler as join } from "./features/invitations/join";
import { handler as decline } from "./features/invitations/decline";
import { handler as getProfile } from "./features/profile/getProfile";
import { handler as putProfile } from "./features/profile/putProfile";
import { handler as listMembers } from "./features/profile/listMembers";
import { handler as deleteMe } from "./features/profile/deleteMe";
import { handler as closeRegistration } from "./features/draw/closeRegistration";
import { handler as drawPreview } from "./features/draw/drawPreview";
import { handler as draw } from "./features/draw/draw";
import { handler as withdraw } from "./features/recovery/withdraw";
import { handler as removeParticipant } from "./features/recovery/removeParticipant";
import { handler as recoveryPreview } from "./features/recovery/recoveryPreview";
import { handler as recoveryCommit } from "./features/recovery/recoveryCommit";
import { handler as recoveryCancel } from "./features/recovery/recoveryCancel";
// Part C files:
import { handler as myAssignment } from "./features/participant/myAssignment";
import { handler as updateGiftStatus } from "./features/participant/updateGiftStatus";
import { handler as organizerSummary } from "./features/participant/organizerSummary";
import { handler as reveal } from "./features/participant/reveal";
import { handler as myReveal } from "./features/participant/myReveal";
import { handler as notifications } from "./features/participant/notifications";
import { handler as santaView } from "./features/participant/santaView";

const E = "/events/:eventId";
export const routes: Route[] = [
  { method: "POST", pattern: "/events", handler: createEvent },
  { method: "GET", pattern: "/events", handler: listEvents },
  { method: "GET", pattern: E, handler: getEvent },
  { method: "DELETE", pattern: E, handler: deleteEvent },
  { method: "POST", pattern: `${E}/close`, handler: closeEvent },
  { method: "POST", pattern: `${E}/invitations`, handler: createInvitation },
  { method: "GET", pattern: `${E}/invitations`, handler: listInvitations },
  { method: "POST", pattern: `${E}/invitations/:inviteId/resend`, handler: resendInvitation },
  { method: "POST", pattern: `${E}/join`, handler: join },
  { method: "POST", pattern: `${E}/decline`, handler: decline },
  { method: "GET", pattern: `${E}/me/profile`, handler: getProfile },
  { method: "PUT", pattern: `${E}/me/profile`, handler: putProfile },
  { method: "GET", pattern: `${E}/members`, handler: listMembers },
  { method: "DELETE", pattern: `${E}/me`, handler: deleteMe },
  { method: "POST", pattern: `${E}/close-registration`, handler: closeRegistration },
  { method: "POST", pattern: `${E}/draw/preview`, handler: drawPreview },
  { method: "POST", pattern: `${E}/draw`, handler: draw },
  { method: "POST", pattern: `${E}/withdraw`, handler: withdraw },
  { method: "POST", pattern: `${E}/participants/:userId/remove`, handler: removeParticipant },
  { method: "POST", pattern: `${E}/recovery/preview`, handler: recoveryPreview },
  { method: "POST", pattern: `${E}/recovery/commit`, handler: recoveryCommit },
  { method: "POST", pattern: `${E}/recovery/cancel`, handler: recoveryCancel },
  { method: "GET", pattern: `${E}/my-assignment`, handler: myAssignment },
  { method: "PATCH", pattern: `${E}/my-assignment/status`, handler: updateGiftStatus },
  { method: "GET", pattern: `${E}/organizer-summary`, handler: organizerSummary },
  { method: "POST", pattern: `${E}/reveal`, handler: reveal },
  { method: "GET", pattern: `${E}/my-reveal`, handler: myReveal },
  { method: "GET", pattern: `${E}/me/notifications`, handler: notifications },
  { method: "GET", pattern: `${E}/me/santa-view`, handler: santaView },
];
