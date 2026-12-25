# Dragon Drift Security Specification

## 1. Data Invariants
1. **PII Isolation**: Player `email` exists strictly inside `/users/{userId}`, readable and writable only by the authenticated owner (`request.auth.uid == userId`). `/profiles/{userId}`, `/usernames/{nameKey}`, `/playerIds/{playerId}`, and `/leaderboards/{entryId}` never store emails or PII.
2. **Identity Integrity**: Every document created or updated under `/users`, `/profiles`, `/usernames`, `/playerIds`, or `/leaderboards` must carry `uid == request.auth.uid`, and `uid` is immutable after creation.
3. **Unique Player ID & Display Name**: Each player owns a permanent unique `playerId` (`DD-XXXXXX`) locked in `/playerIds/{playerId}` and a unique case-insensitive `nameKey` locked in `/usernames/{nameKey}` atomically with `getAfter(...)`. Renaming atomically deletes the previous `usernames/{oldNameKey}` reservation (`!existsAfter(...)`). Reserved impersonation names are blocked.
4. **Deterministic Leaderboard Slot**: Each player may own at most one document per `(mode, periodType, periodKey)` bucket via `entryId == uid + '_' + bucketKey`.
5. **Monotonic Personal Bests, Tail Consistency & Wallet Ceiling**: Leaderboard updates may only preserve or increase `score` and `tailLength`. User updates cannot lower `totalOrbsEarned`, personal bests, or drop previously owned skins (`ownedSkins.hasAll(existing().ownedSkins)`), and `orbBalance <= totalOrbsEarned`. Every new or raised leaderboard record and user/profile record satisfies `tailLength * 10 <= score` (matching the 10-orb-per-tail-segment game rule). Huge score leaps (`> 2,500` Light on an existing leaderboard entry) require at least 60 seconds since the previous update.
6. **Bounded Wallet & Cosmetics**: `ownedSkins` is strictly bounded (`<= 32`) and allowlisted to valid Dragon Drift skin IDs. `frameId`, `portraitId`, and `skinId` are strictly allowlisted enums (`<= 24`–`40` chars). `orbBalance`/`totalOrbsEarned` are integers in `0..100,000,000`, `bestClassic`/`bestZen`/`score` are integers in `0..50,000` (`1..50,000` on leaderboards), and `bestTail`/`tailLength` are integers in `0..400`.
7. **Strict Keys & Timestamps**: All creates enforce `hasAll` + `hasOnly`, all updates enforce `affectedKeys().hasOnly(...)`, and `createdAt`/`updatedAt` strictly equal `request.time`.
8. **Owner Account Deletion**: Verified owners may delete their own `/users/{uid}`, `/profiles/{uid}`, `/leaderboards/{entryId}`, and release `/usernames/{nameKey}` when deleting their profile. `/playerIds/{playerId}` remains permanently reserved so deleted IDs cannot be spoofed.

## 2. Attack Scenarios (All Must Fail with PERMISSION_DENIED)
1. **Cross-User Wallet Read**: User B executes `get(/users/{userA})`.
2. **PII Spoof in Profile**: User A creates `/profiles/{userA}` with an extra `email` shadow field.
3. **Impersonation Write**: User A creates `/leaderboards/{userB}_classic_all_all` with `uid: userB`.
4. **Score Downgrade / Tamper**: User A updates their leaderboard entry with `score: 1` when `existing.score == 500`.
5. **Absurd Score Injection**: User A submits `score: 999999999`.
6. **Ghost Field Shadow Update**: User A updates `/profiles/{userA}` with `isAdmin: true`.
7. **Unverified Email Write**: Token with `email_verified: false` writes to `/users/{uid}`.
8. **Oversized or Reserved Display Name**: User A sets `displayName` to `"Admin"` or a 50-character string.
9. **Duplicate Name Claim / Hoarding**: User B claims `usernames/{nameKey}` owned by User A, or User A renames without deleting their old `usernames/{oldNameKey}`.
10. **Player ID Overwrite / Reuse**: User A modifies their assigned `playerId` or tries to steal another user's `/playerIds/{id}`.
11. **Wallet Inflation Above Earned**: User A sets `orbBalance > totalOrbsEarned`.
12. **Forged Timestamp / Unbounded Array / Spam Bucket ID**: Client sends a past timestamp, 200 skin IDs, or non-deterministic leaderboard doc ID.
