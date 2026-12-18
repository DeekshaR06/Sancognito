// EXAMPLE for Part A: a typed API client for apps/web. Copy to apps/web/src/api/ and adapt.
// It uses the shared contracts, so request and response shapes cannot drift from the backend.
// getToken must return the Cognito ID token, for example:
//   import { fetchAuthSession } from "aws-amplify/auth";
//   const getToken = async () => (await fetchAuthSession()).tokens!.idToken!.toString();
import type {
  CreateEvent, Event, Invitation, MyAssignment, MyReveal, Notification, Profile, ProfileView, Member,
  RecipientView, RecoveryPreview, Summary, DrawPreview, GiftStatus, EventStatus,
} from "@santashift/contracts";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

export function createApiClient(baseUrl: string, getToken: () => Promise<string>) {
  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(baseUrl + path, {
      method,
      headers: { authorization: `Bearer ${await getToken()}`, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as any;
    if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? "UNKNOWN", json?.error?.message ?? res.statusText);
    return json as T;
  }
  const e = (id: string) => `/events/${id}`;
  return {
    createEvent: (b: CreateEvent) => request<{ eventId: string }>("POST", "/events", b),
    listEvents: () => request<{ events: Event[] }>("GET", "/events"),
    getEvent: (id: string) => request<Event>("GET", e(id)),
    closeEvent: (id: string) => request<Event>("POST", `${e(id)}/close`),
    deleteEvent: (id: string) => request<{ ok: true }>("DELETE", e(id)),

    createInvitation: (id: string, label: string) => request<{ inviteId: string; inviteCode: string }>("POST", `${e(id)}/invitations`, { label }),
    listInvitations: (id: string) => request<{ invitations: Invitation[] }>("GET", `${e(id)}/invitations`),
    resendInvitation: (id: string, inviteId: string) => request<{ inviteCode: string }>("POST", `${e(id)}/invitations/${inviteId}/resend`),
    join: (id: string, b: { inviteCode: string; displayName: string; city?: string }) => request<{ status: string }>("POST", `${e(id)}/join`, b),
    decline: (id: string, inviteCode: string) => request<{ status: string }>("POST", `${e(id)}/decline`, { inviteCode }),

    getProfile: (id: string) => request<ProfileView>("GET", `${e(id)}/me/profile`),
    saveProfile: (id: string, p: Profile) => request<ProfileView>("PUT", `${e(id)}/me/profile`, p),
    listMembers: (id: string) => request<{ members: Member[] }>("GET", `${e(id)}/members`),
    santaView: (id: string) => request<RecipientView>("GET", `${e(id)}/me/santa-view`),
    deleteMyData: (id: string) => request<{ ok: true }>("DELETE", `${e(id)}/me`),
    notifications: (id: string) => request<{ notifications: Notification[] }>("GET", `${e(id)}/me/notifications`),

    closeRegistration: (id: string) => request<Event>("POST", `${e(id)}/close-registration`),
    drawPreview: (id: string) => request<DrawPreview>("POST", `${e(id)}/draw/preview`),
    draw: (id: string) => request<{ drawVersion: number }>("POST", `${e(id)}/draw`),
    myAssignment: (id: string) => request<MyAssignment>("GET", `${e(id)}/my-assignment`),
    setGiftStatus: (id: string, giftStatus: GiftStatus) => request<{ giftStatus: GiftStatus }>("PATCH", `${e(id)}/my-assignment/status`, { giftStatus }),
    organizerSummary: (id: string) => request<Summary>("GET", `${e(id)}/organizer-summary`),

    withdraw: (id: string) => request<{ status: EventStatus }>("POST", `${e(id)}/withdraw`),
    removeParticipant: (id: string, userId: string) => request<{ status: EventStatus }>("POST", `${e(id)}/participants/${userId}/remove`),
    recoveryPreview: (id: string) => request<RecoveryPreview>("POST", `${e(id)}/recovery/preview`),
    recoveryCommit: (id: string, previewId: string) => request<{ drawVersion: number }>("POST", `${e(id)}/recovery/commit`, { previewId }),
    recoveryCancel: (id: string) => request<{ ok: true }>("POST", `${e(id)}/recovery/cancel`),

    reveal: (id: string) => request<Event>("POST", `${e(id)}/reveal`),
    myReveal: (id: string) => request<MyReveal>("GET", `${e(id)}/my-reveal`),
  };
}
export type ApiClient = ReturnType<typeof createApiClient>;
