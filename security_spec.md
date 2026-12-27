# Planet Bloom — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: All unspecified paths (including `/test/connection`) deny reads and writes.
2. **Strict Ownership**: All documents under `/users/{userId}/...` are readable and writable solely when `request.auth.uid == userId` (and verified email for writes).
3. **PII Isolation**: User emails, phone numbers, and street addresses live strictly in `/users/{userId}/private/profile`, `/users/{userId}/orders/{orderId}`, and `/users/{userId}/tickets/{ticketId}` — never in `/feedback` or any shared collection.
4. **No Unbounded Arrays**: Cart items, saved items, wishlist, garden plants, reminders, orders, and order line items are stored in subcollections, never unbounded arrays.
5. **Immutable Identity & Temporal Integrity**: `uid`/`userId`/`authorId` must equal `request.auth.uid` on create and cannot change on update. `createdAt` must equal `request.time` on create and cannot change on update. `updatedAt` must equal `request.time` on create and update.
6. **Order State Progression & Terminal Lock**: Orders start at `stage == 0`, advance strictly by `+1` per update (`incoming().stage == existing().stage + 1`), and cannot be modified once `stage == 4` (Bloomed/Delivered).
7. **Atomic Order Line Items**: Creating `/users/{userId}/orders/{orderId}/items/{itemId}` requires `existsAfter()` on the parent order belonging to `request.auth.uid`.
8. **Strict Key Allowlists & Size Limits**: Every validation helper enforces `hasAll` + `hasOnly`, string length bounds, ID regex (`^[a-zA-Z0-9_\-]+$`), numeric bounds, and enum values.

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-User Profile Read**: User B attempts `GET /users/userA/private/profile`.
2. **Shadow Field Injection on Profile**: User A creates `/users/userA/private/profile` with extra ghost field `isAdmin: true`.
3. **Unverified Email Write**: User A with `email_verified: false` creates `/feedback/fb1`.
4. **Identity Spoofing on Cart**: User A creates `/users/userA/cartItems/item1` with `userId: "userB"`.
5. **ID Poisoning**: User A writes `/users/userA/wishlist/` with a 200-char ID or invalid chars (`../bad!`).
6. **Negative Price / Excessive Quantity**: User A creates cart item with `quantity: 500` or `unitPrice: -10`.
7. **Order Stage Shortcutting**: User A updates order from `stage: 0` directly to `stage: 4`.
8. **Terminal Order Tampering**: User A updates order already at `stage: 4` back to `stage: 1`.
9. **Orphaned Order Line Item**: User A creates `/users/userA/orders/ghost/items/item1` without creating parent order `ghost`.
10. **Client-Spoofed Timestamp**: User A creates `/feedback/fb2` with `createdAt: Timestamp(2099-01-01)` instead of `serverTimestamp()`.
11. **Feedback PII Leak / Author Impersonation**: User A creates `/feedback/fb3` with `authorId: "userB"` or extra field `email: "a@b.com"`.
12. **Blanket Ticket Scraping**: User B executes `LIST /users/userA/tickets`.

## 3. Verification
See `firestore.rules.test.ts` for executable rule test assertions covering all 12 payloads, and run ESLint with `@firebase/eslint-plugin-security-rules` against `DRAFT_firestore.rules` before finalizing `firestore.rules`.
