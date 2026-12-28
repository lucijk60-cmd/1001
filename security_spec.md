# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Strict ownership & PII isolation**: Emails and private metadata live solely under `/users/{userId}/private/info` and are readable only by `userId` or a verified admin.
2. **No self-assigned roles**: Clients can never write to `/admins/{uid}`.
3. **Diamond extraction law**: Every record under `/users/{userId}/runs/{runId}` must prove `diamondRetained == diamondValue` on `'extracted'`, `diamondRetained == math.floor(diamondValue / 2)` on `'died'`, or `0` if uncollected; `diamondRetained + diamondLost == diamondValue` when collected.
4. **Separate currencies**: `diamondWallet` and `ghostCores` are validated as independent bounded integers on `/users/{userId}/saves/main`.
5. **Immutable receipts & leaderboard**: Run records and leaderboard entries cannot be updated or deleted by players.
6. **Terminal-state locking on reports**: Once a report reaches `status: 'resolved'`, no further updates are permitted (even by non-admin clients).
7. **Server timestamps & ID hygiene**: All `createdAt`/`updatedAt` fields must equal `request.time`, and every single-document path ID must pass `isValidId()`.

## 2. "Dirty Dozen" Adversarial Payloads (all expected: `PERMISSION_DENIED`)
1. **Identity spoof on save**: User A writes `/users/userB/saves/main` with `ownerUid: "userA"`.
2. **Shadow field on profile**: `{ ownerUid, playerName, selectedCharacterId: "vex", activeTitle: "", level: 1, kills: 0, wins: 0, updatedAt, isAdmin: true }`.
3. **Spoofed admin email**: Token has `email: "lucijk60@gmail.com"` with `email_verified: false` reading `/users/userB/private/info`.
4. **Self-assigned admin doc**: `SET /admins/{myUid}` with `{ role: "admin" }`.
5. **Diamond fraud (death 100% claim)**: Run record `{ outcome: "died", diamondCollected: true, diamondValue: 100, diamondRetained: 100, diamondLost: 0 }`.
6. **Uncollected Diamond claim**: Run record `{ outcome: "extracted", diamondCollected: false, diamondValue: 100, diamondRetained: 100, diamondLost: 0 }`.
7. **Negative wallet**: Save update `{ diamondWallet: -50 }`.
8. **Invalid ID poisoning**: Document ID `"a".repeat(200)` or `"bad/id$!"`.
9. **Client-forged timestamp**: Leaderboard create with `createdAt: "2020-01-01T00:00:00Z"`.
10. **Leaderboard tamper**: Non-admin `UPDATE /leaderboard/m_123` setting `kills: 50`.
11. **Report status escalation**: Non-admin creates report with `status: "resolved"` or updates another player's report.
12. **Blanket PII read**: User A reads `/users/userB/private/info` or lists `/reports` without being reporter/admin.
