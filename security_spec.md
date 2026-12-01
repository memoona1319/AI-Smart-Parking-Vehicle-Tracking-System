# SmartPark AI — Firestore Security Specification

## 1. Data Invariants
1. **Owner & Role Integrity**: A normal user can never self-assign `role: 'admin'` on `/users/{userId}` or `accountType: 'admin'` on `/userProfiles/{userId}`, nor escalate roles on update. Admin access is determined strictly by `/users/$(request.auth.uid).data.role == 'admin'` or verified runtime admin email (`memoonashakeel154@gmail.com` with `email_verified == true`).
2. **PII Isolation**: `/users/{userId}` and `/userProfiles/{userId}` contain PII (`email`, `phone`, `phoneNumber`, `address`, `dateOfBirth`, `profileImage`). Only the owner (`request.auth.uid == userId`) or an Admin can `get` or `list` these records.
3. **Strict Ownership on Private Collections**: `/vehicles`, `/bookings`, `/parkingHistory`, `/payments`, `/trackingRecords`, `/notifications`, `/alerts`, and `/slotLocks` enforce `resource.data.userId == request.auth.uid || isAdmin()` (plus `userId == 'ALL'` reads on `/notifications` and `/alerts`) on reads/updates/deletes and `request.resource.data.userId == request.auth.uid` on user creates.
4. **Relational & Deduplication Integrity**: Creating a booking requires verifying the target location, slot, and vehicle exist (`exists()`/`get()`). Creating a `parkingHistory` record verifies the referenced `bookingId` exists and belongs to the owner (or is created by an Admin) and uses `historyId == bookingId` to prevent duplicates.
5. **Terminal State Locking**: Once a booking reaches `'Completed'` or `'Cancelled'`, or a payment reaches `'Paid'` or `'Refunded'`, non-admin users cannot revert or mutate it. Completed `parkingHistory` entries cannot be modified or deleted by non-admin users.
6. **Temporal Integrity**: All `createdAt`, `updatedAt`, and `recordedAt` timestamps must match `request.time`.
7. **Immutable Admin Audit Logs**: `/adminLogs/{logId}` records can only be read or created by verified Administrators (with `adminUid == request.auth.uid`) and can never be updated or deleted.

## 2. "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Admin Escalation on Signup**: `POST /users/{uid}` with `role: 'admin'` or `POST /userProfiles/{uid}` with `accountType: 'admin'` by non-admin user -> DENIED.
2. **Role Tampering on Profile Update**: `PATCH /userProfiles/{uid}` changing `accountType` from `'user'` to `'admin'` -> DENIED.
3. **PII Cross-User Read**: User A reads `GET /userProfiles/{userB}` -> DENIED.
4. **Unverified Email Write**: Unverified account (`email_verified == false`) attempts `POST /vehicles/{id}` or `POST /alerts/{id}` -> DENIED.
5. **Shadow / Ghost Field Injection**: `POST /alerts/{id}` adding extra field `bypassAdmin: true` -> DENIED.
6. **ID Poisoning**: Document ID > 128 chars or containing invalid symbols (`bad$id!`) -> DENIED.
7. **Parking History Forgery**: User A creates `/parkingHistory/{id}` referencing User B's `bookingId` or mutates an existing history `totalAmount` -> DENIED.
8. **Booking Hijack**: User A updates or cancels User B's booking -> DENIED.
9. **Terminal State Mutation**: User attempts to change a `'Cancelled'` booking back to `'Confirmed'` -> DENIED.
10. **Client-Forged Timestamp**: `POST /alerts/{id}` or `POST /bookings/{id}` with past/future `createdAt` not equal to `request.time` -> DENIED.
11. **Non-Admin Broadcast / Facility Tampering**: Normal user attempts to create an `'ALL'` system broadcast alert in `/alerts/{id}`, create/delete `/parkingLocations`, or change `/parkingSlots` `pricePerHour` -> DENIED.
12. **Blanket List Scraping**: User A queries `LIST /parkingHistory` or `LIST /payments` without `userId == request.auth.uid` -> DENIED.
