# Security hardening checklist (K-F)

## Phase 1 (done in code)
- [x] Rate limiting on `/api/youtube/*`
- [x] Basic security headers on server responses
- [x] `Cache-Control: no-store` for `/api/*`
- [x] Default server bind to `127.0.0.1` (override with `HOST`)
- [x] Firestore rule fix: allow `photoDataUrl` on salon updates (matches schema)
- [x] Firestore rule hardening: non-owner salon members can only update limited metadata fields

## Phase 2 (recommended next)
- [ ] Enable Firebase App Check (Web) and enforce it for Firebase services
- [ ] Migrate media (photos/videos/audio) from Firestore data URLs to Firebase Storage
- [ ] Add Firebase Storage rules (owner-only writes, MIME/size limits)
- [ ] Add Firestore rules tests (allowed/denied cases) and run in CI
- [ ] Add CORS allowlist for API routes (if deployed cross-origin)
- [ ] Add CSP tuned for Firebase/YouTube embeds

## Phase 3 (ops/security)
- [ ] Enable 2FA on GitHub/Google/Firebase accounts
- [ ] Protect `main` branch (PR + checks)
- [ ] Add Dependabot/Renovate + dependency audit in CI
- [ ] Add monitoring and Firebase budget alerts
- [ ] Create incident playbook (token/key revocation, endpoint kill switch, backup restore)

## Notes specific to this app
- Current app stores some media as base64/data URLs in Firestore. This is convenient but risky for cost/DoS/perf.
- Public social reads are intentional for signed-in users (profiles/dumps/communities). Revisit if the app becomes private.
- Never commit or share tokens in chat/logs. Revoke exposed tokens immediately.
