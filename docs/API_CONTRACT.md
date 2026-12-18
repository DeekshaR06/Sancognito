# API contract

Base URL: the `ApiUrl` stack output. Every call needs `Authorization: Bearer <Cognito ID token>`.
Types and validation live in `packages/contracts` (the single source of truth). Money is whole rupees; dates are `YYYY-MM-DD` (Asia/Kolkata).
Errors always look like `{"error":{"code":"...","message":"..."}}`.

| Code | HTTP | Meaning |
|---|---|---|
| UNAUTHENTICATED | 401 | No valid sign-in |
| FORBIDDEN | 403 | Signed in but not allowed (for example not the organizer) |
| NOT_FOUND | 404 | Not found, or you are not part of the event (event ids do not leak) |
| VALIDATION / INVALID_INVITE | 400 | Bad input or an invalid invitation link |
| INVALID_STATE / TOO_FEW / NO_VALID_MATCHING / SEARCH_LIMIT_REACHED / STALE_PREVIEW | 409 | Not allowed in the current state |
| NOT_IMPLEMENTED / INTERNAL | 501 / 500 | Not built / unexpected error |

`~` below means `/events/{eventId}`. "Owner" means the event organizer.

| Method and path | Who | Body | Response |
|---|---|---|---|
| POST /events | any user | CreateEvent | 201 `{eventId}` |
| GET /events | any user | | `{events: Event[]}` (mine) |
| GET ~ | member or owner | | Event |
| DELETE ~ | owner | | `{ok}` deletes everything |
| POST ~/close | owner | | Event (CANCELLED) |
| POST ~/invitations | owner | `{label}` | 201 `{inviteId, inviteCode}` (code shown once) |
| GET ~/invitations | owner | | `{invitations: [{inviteId,label,status}]}` |
| POST ~/invitations/{inviteId}/resend | owner | | `{inviteCode}` (old code stops working) |
| POST ~/join | any signed-in user with a valid code | `{inviteCode, displayName, city?}` | `{status: "ACCEPTED"}` |
| POST ~/decline | any signed-in user with a valid code | `{inviteCode}` | `{status: "DECLINED"}` |
| GET / PUT ~/me/profile | the person | Profile | ProfileView `{profile, status, missing[]}` |
| GET ~/members | member or owner | | `{members: Member[]}` names and status only |
| GET ~/me/santa-view | member | | what my Santa can see |
| GET ~/me/notifications | member | | `{notifications[]}` only mine |
| DELETE ~/me | member (not organizer) | | `{ok}` leaves and erases personal data |
| POST ~/close-registration | owner | | Event |
| POST ~/draw/preview | owner | | `{feasible, reason?, readyCount, notReadyCount}` |
| POST ~/draw | owner | | `{drawVersion}` (repeat calls return the same version) |
| GET ~/my-assignment | the giver | | `{recipient, giftStatus, drawVersion}` only the caller's own |
| PATCH ~/my-assignment/status | the giver | `{giftStatus}` | one step forward only |
| GET ~/organizer-summary | owner | | counts only |
| POST ~/withdraw | the person | | `{status}` event status (RECOVERY_PENDING after a draw) |
| POST ~/participants/{userId}/remove | owner | | `{status}` |
| POST ~/recovery/preview | owner | | `{previewId, feasible, reason?, preserved, changed, purchasedAffected, shippedAffected, expiresAt}` |
| POST ~/recovery/commit | owner | `{previewId}` | `{drawVersion}` new version; 409 STALE_PREVIEW if anything changed |
| POST ~/recovery/cancel | owner | | `{ok}` old draw kept |
| POST ~/reveal | owner | | Event (COMPLETED); once, on or after revealDate (India time) |
| GET ~/my-reveal | the person | | `{santa:{displayName, city?}}` only after the reveal |

The full assignment map is never returned by any endpoint.
