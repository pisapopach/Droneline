# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Collections**: `/leaderboard/{accountKey}` (public leaderboard, strictly secret-free & PII-free) and `/player_secrets/{accountKey}` (strictly non-readable verifier store: `allow read: if false`).
2. **Secret Isolation**: `verifier` is stored exclusively inside `/player_secrets/{accountKey}` where both `get` and `list` are permanently denied (`allow read: if false`). No password or verifier ever enters `/leaderboard/{accountKey}`.
3. **Atomic Registration**: Creating `/leaderboard/{accountKey}` requires atomically creating `/player_secrets/{accountKey}` in the same batch (`existsAfter`), and vice versa, starting with `totalSeconds == 0`. Existing accounts cannot be overwritten.
4. **Password-Verified Ownership**: Updates to `/leaderboard/{accountKey}` require an atomic batch update to `/player_secrets/{accountKey}` whose `verifier` strictly matches `existing().verifier` and sets `lastSyncAt == request.time`, verified via `getAfter(...)`.
5. **Immutable Fields**: `accountKey`, `playerId`, `nickname`, `createdAt`, and `verifier` cannot be modified after creation.
6. **Temporal Integrity**: `createdAt` on create and `updatedAt`/`lastSyncAt` on create/update must strictly equal `request.time`.
7. **Playtime Integrity**: `totalSeconds` must be an integer `0 <= totalSeconds <= 315360000`, must start at `0` on create, and on update cannot decrease or jump by more than `86400` seconds in a single write.
8. **Windowed Account Deletion**: Deleting `/leaderboard/{accountKey}` and `/player_secrets/{accountKey}` requires first setting `markedDeleted: true` with a valid `verifier` and `lastSyncAt == request.time` within the last 30 seconds.

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Reading (`get`) or querying (`list`) `/player_secrets/{accountKey}` directly.
2. Updating `/player_secrets/{accountKey}` with an incorrect `verifier` (wrong password).
3. Changing `verifier` or `accountKey` or `createdAt` in `/player_secrets/{accountKey}`.
4. Creating `/leaderboard/{accountKey}` directly without atomically creating `/player_secrets/{accountKey}` in the same batch.
5. Creating `/leaderboard/{accountKey}` with `totalSeconds > 0` (e.g., `999999`).
6. Updating `/leaderboard/{accountKey}` directly without an atomic verified write to `/player_secrets/{accountKey}` (`getAfter` check fails).
7. Shadow/Ghost field injection: adding `{ isAdmin: true, email: "x@y.com" }` to `/leaderboard/{accountKey}` or `/player_secrets/{accountKey}`.
8. Oversized or malformed document ID poisoning: writing `/leaderboard/<invalid-id>`.
9. Empty/whitespace-only nickname (`"   "`) or >24 char nickname (`"A".repeat(30)`).
10. Playtime rollback (`totalSeconds < existing().totalSeconds`) or huge jump (`+100000`) or non-integer type poisoning.
11. Client-forged timestamps (`createdAt` / `updatedAt` / `lastSyncAt` != `request.time`) or deleting without verified `markedDeleted == true`.
12. Accessing arbitrary unmodeled collections (`/users/alice`, `/admins/alice`) blocked by global deny catch-all.
