# API status (Part B updates this after every deploy)

Last updated: 18 Dec 2026. All 29 endpoints are built. Backend unit/flow tests: 51 passing (in-memory database, real matching engine).
Verified on the deployed AWS API with synthetic accounts (seed script): events, invitations, join, profiles, draw, my-assignment, gift status,
withdrawal, Santa Rescue preview and confirm, notifications, reveal, my-reveal. Not yet verified on AWS: delete event, delete my data,
retention (TTL), close exchange, remove participant, recovery cancel (covered by in-memory tests only).

| Group | Endpoints | Status |
|---|---|---|
| Events | POST /events, GET /events, GET /events/{id}, POST .../close, DELETE /events/{id} | BUILT |
| Invitations | POST/GET .../invitations, POST .../invitations/{inviteId}/resend, POST .../join, POST .../decline | BUILT |
| Profile | GET/PUT .../me/profile, GET .../members, GET .../me/santa-view, DELETE .../me | BUILT |
| Draw | POST .../close-registration, .../draw/preview, .../draw | BUILT |
| Assignment | GET .../my-assignment, PATCH .../my-assignment/status, GET .../organizer-summary | BUILT |
| Recovery | POST .../withdraw, .../participants/{userId}/remove, .../recovery/preview, .../recovery/commit, .../recovery/cancel | BUILT |
| Reveal and notices | POST .../reveal, GET .../my-reveal, GET .../me/notifications | BUILT |
