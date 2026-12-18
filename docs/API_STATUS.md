# API status (Part B updates this after every deploy)

Last updated: 18 Dec 2026. Anything not marked BUILT returns `501 NOT_IMPLEMENTED`.

| Endpoint | Status |
|---|---|
| POST /events, GET /events, GET /events/{id} | BUILT (deploying) |
| POST/GET /events/{id}/invitations, POST .../invitations/{inviteId}/resend | BUILT (deploying) |
| POST /events/{id}/join, POST /events/{id}/decline | BUILT (deploying) |
| GET/PUT /events/{id}/me/profile, GET /events/{id}/members | BUILT (deploying) |
| close-registration, draw/preview, draw | BUILT, tested with a stand-in matcher. Works for real only after Part C's generateDraw is merged |
| my-assignment, my-assignment/status, organizer-summary | BUILT (deploying) |
| withdraw, participants/{id}/remove, recovery/preview, commit, cancel | PLANNED 19 Dec |
| reveal, my-reveal, me/notifications, me/santa-view | PLANNED 19 Dec |
| close, DELETE event, DELETE me | PLANNED 20 Dec (P1) |
