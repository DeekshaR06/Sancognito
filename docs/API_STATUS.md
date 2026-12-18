# API status (Part B updates this after every deploy)

Last updated: 18 Dec 2026. Anything not marked BUILT returns `501 NOT_IMPLEMENTED`.

| Endpoint | Status |
|---|---|
| POST /events, GET /events, GET /events/{id} | BUILT (deploying) |
| POST/GET /events/{id}/invitations, POST .../invitations/{inviteId}/resend | BUILT (deploying) |
| POST /events/{id}/join, POST /events/{id}/decline | BUILT (deploying) |
| GET/PUT /events/{id}/me/profile, GET /events/{id}/members | BUILT (deploying) |
| close-registration, draw/preview, draw | BUILT. Real matching engine is now in packages/matching (draw tests use a stand-in; demo-data test uses the real engine) |
| my-assignment, my-assignment/status, organizer-summary | BUILT (deploying) |
| withdraw, participants/{id}/remove, recovery/preview, commit, cancel | BUILT (tested with the real engine; deploying) |
| reveal, my-reveal, me/notifications, me/santa-view | BUILT (deploying) |
| POST close | BUILT (deploying) |
| DELETE event, DELETE me | PLANNED 20 Dec (P1) |
