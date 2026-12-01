// Security Rules TDD Test Specification for Fedex Firestore Rules
// Verifies the Dirty Dozen payloads against @firebase/rules-unit-testing

export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Unauthenticated shipment creation must fail',
    collection: 'public_shipments',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Unverified admin email spoof must fail',
    collection: 'admin_shipments',
    operation: 'create',
    auth: { uid: 'spoof-1', email: 'boldebulf1@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Public read of admin_shipments PII must fail',
    collection: 'admin_shipments',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Unfiltered list of public_shipments must fail',
    collection: 'public_shipments',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Shadow ghost field injection must fail',
    collection: 'public_shipments',
    operation: 'create',
    extraFields: { isVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Invalid document ID poisoning must fail',
    collection: 'public_shipments',
    docId: 'invalid$id!',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Client-forged createdAt timestamp must fail',
    collection: 'public_shipments',
    operation: 'create',
    forgedTimestamp: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Mutating immutable createdAt on update must fail',
    collection: 'public_shipments',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Mismatched trackingNumber vs document ID must fail',
    collection: 'public_shipments',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Invalid currentStatus enum must fail',
    collection: 'public_shipments',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Oversized events array (>50) must fail',
    collection: 'public_shipments',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Non-admin live video setting write must fail',
    collection: 'site_settings',
    docId: 'live_video',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
] as const;
