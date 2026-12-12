# Chessr Firestore Security Specification (Phase 0)

## Data Invariants
1. **PII Isolation**: Private account info (`email`) lives strictly in `/users/{userId}` readable/writable ONLY by `userId == request.auth.uid`. Public leaderboard records in `/profiles/{userId}` contain zero PII.
2. **Identity Integrity**: Every document owner/actor field (`uid`, `whiteUid`, `ownerUid`, `actorUid`) must strictly match `request.auth.uid` on creation and remain immutable afterward.
3. **Terminal State Locking**: Once an `/matches/{matchId}` document reaches `status == 'finished'` or `status == 'abandoned'`, no further board or outcome updates are allowed (only optional one-time `eloSettled` flag lock or complete immutability). Here we lock `finished` / `abandoned` completely after final write.
4. **Master Gate Subcollection**: `/matches/{matchId}/history/{moveId}` requires fetching parent `/matches/{matchId}` via `get()` and verifying caller is `whiteUid` or `blackUid` and the match is `active`.
5. **Action-Based Updates**: Every `allow update` validates `isValid[Entity](incoming())` first and partitions mutations into strict `affectedKeys().hasOnly([...])` action branches.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time` on create/update; `createdAt` is immutable on update.

## The "Dirty Dozen" Adversarial Payloads (Must All Be Denied)
1. **Shadow Field Injection on Profile**: Creating `/profiles/{uid}` with extra field `isAdmin: true`.
2. **Identity Spoofing on Match Create**: Creating `/matches/{id}` with `whiteUid: "victim_uid"`.
3. **Unverified Email Write**: Authenticated token with `email_verified: false` writing a profile.
4. **PII Cross-Read**: User B calling `get` on `/users/{userA}` to read User A's email.
5. **Blanket List Scraping**: Listing `/users` or `/matchRecords` owned by another user.
6. **Resource Poisoning ID**: Writing `/matches/../../../giant_1500_char_string...` (fails `isValidId`).
7. **Oversized String Payload**: Updating `callsign` with a 500-char string (fails `size() <= 20`).
8. **ELO Tampering / Out-of-Bounds**: Setting `elo: 999999` or negative `wins: -5`.
9. **State Shortcutting**: Creating a match directly with `status: 'finished'` and `winner: 'w'`.
10. **Terminal State Tampering**: Updating `winner` or `statePayload` on a match where `existing().status == 'finished'`.
11. **Hijacking Active Match**: User C (neither `whiteUid` nor `blackUid`) updating an active match's `statePayload` or `blackUid`.
12. **Timestamp Forgery**: Creating a match record with client-forged `createdAt` != `request.time`, or mutating `createdAt` on update.
