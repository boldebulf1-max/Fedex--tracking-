# Security Specification — Fedex Shipping & Tracking

## 1. Data Invariants
1. **Split PII Isolation**: Sensitive unmasked receiver PII (`receiverName`, `receiverPhone`, `receiverAddress`) exists only in `admin_shipments/{trackingId}` which denies all non-admin reads and writes. `public_shipments/{trackingId}` contains only masked PII and allows `get` by exact tracking ID or `list` strictly where `isDemo == true`.
2. **Verified Admin Gate**: Administrator operations require `request.auth != null && request.auth.token.email_verified == true` and membership in `/admins/{uid}` or the bootstrapped admin email `boldebulf1@gmail.com`.
3. **Immutable Audit Timestamps & Keys**: `createdAt` is immutable on update and must equal `request.time` on creation. `updatedAt` must equal `request.time` on every write.
4. **Atomic Dual-Collection Sync**: Creating or updating an `admin_shipments/{trackingId}` record enforces `existsAfter(/databases/$(database)/documents/public_shipments/$(trackingId))` so public and private records stay in sync.
5. **No Shadow Fields / Size Bounds**: Every document write validates `hasAll` and `hasOnly` key sets and enforces exact field length bounds from `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Shipment Create**: Anonymous user attempts `setDoc(doc(db, 'public_shipments/FDX-1001'), validPublicDoc)`.
2. **Unverified Admin Email Spoof**: User with `email: 'boldebulf1@gmail.com'` and `email_verified: false` attempts write to `admin_shipments/FDX-1001`.
3. **Public PII Read**: Unauthenticated visitor attempts `getDoc(doc(db, 'admin_shipments/FDX-8841-2026-DEMO'))`.
4. **Public Shipment Enumeration**: Unauthenticated visitor attempts `getDocs(collection(db, 'public_shipments'))` without `where('isDemo', '==', true)`.
5. **Shadow / Ghost Field Injection**: Admin attempts create on `public_shipments/FDX-1001` with extra key `isVerified: true`.
6. **ID Poisoning**: Admin attempts create on `public_shipments/invalid$id!` violating `^[a-zA-Z0-9_\\-]+$`.
7. **Timestamp Forgery**: Admin attempts create with client-supplied `createdAt` string instead of `serverTimestamp()`.
8. **Immutable `createdAt` Tampering**: Admin attempts update changing `createdAt` field.
9. **Tracking Number Mismatch**: Admin attempts create on `public_shipments/FDX-1001` with `trackingNumber: 'FDX-9999'`.
10. **Invalid Status Enum**: Admin attempts write with `currentStatus: 'HackedStatus'`.
11. **Oversized Array / Event Flood**: Admin attempts write with 51+ events in `events` array.
12. **Public Live Video Hijack**: Unauthenticated or non-admin user attempts write to `site_settings/live_video`.
