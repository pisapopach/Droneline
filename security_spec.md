# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Collection**: `/leaderboard/{uid}` is the sole Firestore collection.
2. **PII Isolation**: Public leaderboard documents store ONLY `uid`, `nickname`, `totalSeconds`, `createdAt`, and `updatedAt`. Email addresses, phone numbers, and private metadata are NEVER written to Firestore documents.
3. **Identity Integrity**: Only verified Google-authenticated users (`request.auth != null && request.auth.token.email_verified == true`) can create or update `/leaderboard/{uid}` where `uid == request.auth.uid` and `incoming().uid == request.auth.uid`.
4. **Immutable Fields**: `uid` and `createdAt` can never change after creation.
5. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must strictly equal `request.time`.
6. **Playtime Integrity**: `totalSeconds` must be an integer `0 <= totalSeconds <= 315360000`, and on update cannot decrease or jump by more than `86400` seconds in a single write.
7. **Nickname Bounds**: `nickname` must be a trimmed non-empty string (`1..24` chars, matching `^[^\n\r\t]+$`).

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated create to `/leaderboard/user123`.
2. Unverified email token (`email_verified: false`) writing to `/leaderboard/user123`.
3. Cross-user write: `auth.uid == "alice"` attempting write to `/leaderboard/bob`.
4. Identity spoofing: `auth.uid == "alice"` writing to `/leaderboard/alice` with `{ uid: "bob", ... }`.
5. Shadow/Ghost field injection: adding `{ isAdmin: true, email: "x@y.com" }` to `/leaderboard/alice`.
6. Oversized document ID poisoning: writing `/leaderboard/<200-char-invalid-id$%>`.
7. Empty or whitespace-only nickname (`"   "`) or >24 char nickname (`"A".repeat(30)`).
8. Type poisoning: `totalSeconds: "999999"` (string instead of int) or negative `totalSeconds: -5`.
9. Playtime rollback or huge jump on update (`totalSeconds` decreased or `+1000000` in one write).
10. Client-forged timestamps (`createdAt` / `updatedAt` != `request.time`) or modifying `createdAt` on update.
11. Deleting another player's or any leaderboard entry (`/leaderboard/{uid}` delete denied).
12. Accessing arbitrary unmodeled collections (`/users/alice`, `/admins/alice`) blocked by global deny catch-all.
