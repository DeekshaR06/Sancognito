# Database (Amazon DynamoDB, on-demand)

One table with keys `pk` and `sk`, one index `gsi1` (`gsi1pk`, `gsi1sk`), and TTL on `expiresAt` (epoch seconds).

| Item | pk | sk | Notes |
|---|---|---|---|
| Event | `EVENT#{eventId}` | `META` | settings, status, drawVersion, stateVersion, reveal fields. No TTL (disclosed setup data) |
| Participant | `EVENT#{eventId}` | `MEMBER#{userId}` | status, private profile (budget, answers, wishlist, exclusions, nominations) |
| Invitation | `EVENT#{eventId}` | `INVITE#{inviteId}` | label, status, hash of the code (never the code) |
| Code lookup | `EVENT#{eventId}` | `CODE#{sha256}` | removed when the code is used or replaced |
| Assignment | `EVENT#{eventId}` | `ASSIGN#{version}#G#{giverId}` | one item per giver per draw version; old versions kept. `gsi1pk = EVENT#id#R#recipient` |
| Recovery preview | `EVENT#{eventId}` | `PREVIEW#{previewId}` | server only, expires after 30 minutes |
| My events | `USER#{userId}` | `EVENT#{eventId}` | role (organizer or member) |
| Notification | `NOTIF#{eventId}#{userId}` | `{time}#{id}` | private message, no names |

## Access patterns
- Create an event, join, save a profile: transactional writes with conditions.
- List my events: query `USER#{me}` begins with `EVENT#`, then get each `META`.
- Members, invitations, assignments of a version: query one `pk` with an `sk` prefix.
- My assignment: get `ASSIGN#{drawVersion}#G#{me}`.
- Who is my Santa (after reveal): scan the version's assignment items for my id (at most 40).

## Concurrency
- `stateVersion` on the event: every state change uses a conditional write on it. Recovery previews record the version they were made at; a preview is rejected if anything changed since (a withdrawal, join, profile edit or gift status change).
- Draw: conditional on the event state, so repeated or simultaneous requests never create two draws.

## Retention
At the reveal, all private items (participants, invitations, assignments, previews, notices) get `expiresAt` = reveal time + 30 days. DynamoDB deletes them within about two days after that. Deleting an event or a person's data removes items immediately.
