// Typed client for all 29 endpoints. Based on docs/api-client.example.ts, so shapes follow the shared contracts.
import type {
  CreateEvent, DrawPreview, Event, EventStatus, GiftStatus, Invitation, Member, MyAssignment, MyReveal,
  Notification, Profile, ProfileView, RecipientView, RecoveryPreview, Summary,
} from "@santashift/contracts";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    /** For example "POST /events/abc/draw". Useful when reporting a problem to the backend. */
    public endpoint: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function createApiClient(baseUrl: string, getToken: () => Promise<string>) {
  const base = baseUrl.replace(/\/+$/, "");
  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const endpoint = `${method} ${path}`;
    let token: string;
    try {
      token = await getToken();
    } catch {
      throw new ApiError(401, "UNAUTHENTICATED", "Please sign in again.", endpoint);
    }
    let res: Response;
    try {
      res = await fetch(base + path, {
        method,
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, "NETWORK", "We could not reach Sancognito. Check your internet and try again.", endpoint);
    }
    const json = (await res.json().catch(() => ({}))) as { error?: { code?: string; message?: string } };
    if (!res.ok) {
      throw new ApiError(res.status, json.error?.code ?? "UNKNOWN", json.error?.message ?? "Something went wrong.", endpoint);
    }
    return json as T;
  }
  const e = (id: string) => `/events/${encodeURIComponent(id)}`;
  return {
    createEvent: (b: CreateEvent) => request<{ eventId: string }>("POST", "/events", b),
    listEvents: () => request<{ events: Event[] }>("GET", "/events"),
    getEvent: (id: string) => request<Event>("GET", e(id)),
    closeEvent: (id: string) => request<Event>("POST", `${e(id)}/close`),
    deleteEvent: (id: string) => request<{ ok: true }>("DELETE", e(id)),

    createInvitation: (id: string, label: string) =>
      request<{ inviteId: string; inviteCode: string }>("POST", `${e(id)}/invitations`, { label }),
    listInvitations: (id: string) => request<{ invitations: Invitation[] }>("GET", `${e(id)}/invitations`),
    resendInvitation: (id: string, inviteId: string) =>
      request<{ inviteCode: string }>("POST", `${e(id)}/invitations/${encodeURIComponent(inviteId)}/resend`),
    join: (id: string, b: { inviteCode: string; displayName: string; city?: string }) =>
      request<{ status: string }>("POST", `${e(id)}/join`, b),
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
    setGiftStatus: (id: string, giftStatus: GiftStatus) =>
      request<{ giftStatus: GiftStatus }>("PATCH", `${e(id)}/my-assignment/status`, { giftStatus }),
    organizerSummary: (id: string) => request<Summary>("GET", `${e(id)}/organizer-summary`),

    withdraw: (id: string) => request<{ status: EventStatus }>("POST", `${e(id)}/withdraw`),
    removeParticipant: (id: string, userId: string) =>
      request<{ status: EventStatus }>("POST", `${e(id)}/participants/${encodeURIComponent(userId)}/remove`),
    recoveryPreview: (id: string) => request<RecoveryPreview>("POST", `${e(id)}/recovery/preview`),
    recoveryCommit: (id: string, previewId: string) =>
      request<{ drawVersion: number }>("POST", `${e(id)}/recovery/commit`, { previewId }),
    recoveryCancel: (id: string) => request<{ ok: true }>("POST", `${e(id)}/recovery/cancel`),

    reveal: (id: string) => request<Event>("POST", `${e(id)}/reveal`),
    myReveal: (id: string) => request<MyReveal>("GET", `${e(id)}/my-reveal`),
  };
}
export type ApiClient = ReturnType<typeof createApiClient>;
