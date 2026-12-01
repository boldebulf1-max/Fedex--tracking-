import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
} from './firebase';
import type {
  AdminShipment,
  DemoShipmentSummary,
  LiveVideoConfig,
  PublicShipment,
  ShipmentFormPayload,
  ShipmentStatus,
  TrackingEvent,
  TrackingEventFormPayload,
} from '../types/shipment';
import { SHIPMENT_STATUSES } from '../types/shipment';

export function normalizeTrackingNumber(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function maskReceiverName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Protected Recipient';
  if (parts.length === 1) {
    const first = parts[0];
    return first.length <= 2
      ? `${first[0]}•`
      : `${first.slice(0, 2)}${'•'.repeat(Math.min(4, first.length - 2))}`;
  }
  const firstName = parts[0];
  const lastInitial = parts[parts.length - 1][0]?.toUpperCase() ?? '';
  return `${firstName} ${lastInitial}.`;
}

export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '•••-••••';
  const lastFour = digits.slice(-4);
  return `(•••) •••-${lastFour}`;
}

export function maskStreetAddress(address: string): string {
  const cleaned = address.trim();
  if (!cleaned) return 'Protected Street Address';
  const withoutUnit = cleaned.split(',')[0]?.trim() ?? cleaned;
  const tokens = withoutUnit.split(/\s+/);
  if (tokens.length <= 1) return '•••• (Protected Address)';
  const streetPart = /^\d+/.test(tokens[0])
    ? tokens.slice(1).join(' ')
    : tokens.slice(Math.max(1, tokens.length - 2)).join(' ');
  return `•••• ${streetPart} (Protected)`;
}

export function resolveLiveVideoStream(rawUrl: string): {
  valid: boolean;
  normalizedUrl: string;
  embedUrl: string;
  streamType: 'iframe' | 'video' | 'none';
  error?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: true, normalizedUrl: '', embedUrl: '', streamType: 'none' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      normalizedUrl: '',
      embedUrl: '',
      streamType: 'none',
      error: 'Please enter a valid HTTPS stream or embed URL.',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalizedUrl: '',
      embedUrl: '',
      streamType: 'none',
      error: 'Live stream URLs must use HTTPS for security.',
    };
  }

  const host = parsed.hostname.toLowerCase();

  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(parsed.pathname)) {
    return {
      valid: true,
      normalizedUrl: parsed.toString().slice(0, 500),
      embedUrl: parsed.toString().slice(0, 500),
      streamType: 'video',
    };
  }

  if (host === 'youtu.be') {
    const videoId = parsed.pathname.replace(/^\//, '').split('/')[0];
    if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return {
        valid: true,
        normalizedUrl: parsed.toString().slice(0, 500),
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=0&rel=0`,
        streamType: 'iframe',
      };
    }
  }

  if (
    host === 'youtube.com' ||
    host === 'www.youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'www.youtube-nocookie.com'
  ) {
    if (parsed.pathname.startsWith('/embed/')) {
      return {
        valid: true,
        normalizedUrl: parsed.toString().slice(0, 500),
        embedUrl: parsed.toString().slice(0, 500),
        streamType: 'iframe',
      };
    }
    if (parsed.pathname.startsWith('/live/')) {
      const videoId = parsed.pathname.replace('/live/', '').split('/')[0];
      if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return {
          valid: true,
          normalizedUrl: parsed.toString().slice(0, 500),
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=0&rel=0`,
          streamType: 'iframe',
        };
      }
    }
    const vParam = parsed.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{6,20}$/.test(vParam)) {
      return {
        valid: true,
        normalizedUrl: parsed.toString().slice(0, 500),
        embedUrl: `https://www.youtube-nocookie.com/embed/${vParam}?autoplay=0&rel=0`,
        streamType: 'iframe',
      };
    }
  }

  if (host === 'vimeo.com' || host === 'www.vimeo.com') {
    const vimeoId = parsed.pathname.replace(/^\//, '').split('/')[0];
    if (vimeoId && /^\d+$/.test(vimeoId)) {
      return {
        valid: true,
        normalizedUrl: parsed.toString().slice(0, 500),
        embedUrl: `https://player.vimeo.com/video/${vimeoId}`,
        streamType: 'iframe',
      };
    }
  }

  return {
    valid: true,
    normalizedUrl: parsed.toString().slice(0, 500),
    embedUrl: parsed.toString().slice(0, 500),
    streamType: 'iframe',
  };
}

export async function compressPackageImageFile(file: File): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Please choose a PNG, JPEG, or WebP image file.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Please choose an image smaller than 10 MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image format.'));
    el.src = dataUrl;
  });

  const maxDim = 900;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas unavailable for image compression.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.78;
  let result = canvas.toDataURL('image/jpeg', quality);
  while (result.length > 320000 && quality > 0.35) {
    quality -= 0.12;
    result = canvas.toDataURL('image/jpeg', quality);
  }
  if (result.length > 345000) {
    throw new Error('Image is too complex after compression. Please select a smaller photo.');
  }
  return result;
}

function formatFirestoreTimestamp(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function sanitizePackageImage(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('data:image/')) {
    return trimmed.slice(0, 350000);
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:') {
      return u.toString().slice(0, 500);
    }
  } catch {
    return '';
  }
  return '';
}

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function sortEventsNewestFirst(events: TrackingEvent[]): TrackingEvent[] {
  return [...events].sort((a, b) => {
    const keyA = `${a.eventDate} ${a.eventTime}`;
    const keyB = `${b.eventDate} ${b.eventTime}`;
    if (keyA !== keyB) return keyB.localeCompare(keyA);
    return b.id - a.id;
  });
}

function mapDocToPublicShipment(id: string, data: Record<string, unknown>): PublicShipment {
  const rawEvents = Array.isArray(data.events) ? (data.events as TrackingEvent[]) : [];
  return {
    id,
    packageId: String(data.packageId ?? ''),
    trackingNumber: String(data.trackingNumber ?? id),
    packageImage: String(data.packageImage ?? ''),
    packageDescription: String(data.packageDescription ?? ''),
    packageWeight: String(data.packageWeight ?? ''),
    shipmentDate: String(data.shipmentDate ?? ''),
    receiverName: String(data.receiverName ?? ''),
    receiverPhone: String(data.receiverPhone ?? ''),
    receiverAddress: String(data.receiverAddress ?? ''),
    receiverCity: String(data.receiverCity ?? ''),
    receiverState: String(data.receiverState ?? ''),
    receiverPostalCode: String(data.receiverPostalCode ?? ''),
    currentStatus: (SHIPMENT_STATUSES.includes(data.currentStatus as ShipmentStatus)
      ? data.currentStatus
      : 'Shipment Created') as ShipmentStatus,
    currentLocation: String(data.currentLocation ?? ''),
    estimatedDeliveryDate: String(data.estimatedDeliveryDate ?? ''),
    deliveryInstructions: String(data.deliveryInstructions ?? ''),
    isDemo: Boolean(data.isDemo),
    privacyMasked: true,
    updatedAt: formatFirestoreTimestamp(data.updatedAt),
    events: sortEventsNewestFirst(rawEvents),
  };
}

function mapDocToAdminShipment(id: string, data: Record<string, unknown>): AdminShipment {
  const pub = mapDocToPublicShipment(id, data);
  return {
    id: pub.id,
    packageId: pub.packageId,
    trackingNumber: pub.trackingNumber,
    packageImage: pub.packageImage,
    packageDescription: pub.packageDescription,
    packageWeight: pub.packageWeight,
    shipmentDate: pub.shipmentDate,
    receiverName: pub.receiverName,
    receiverPhone: pub.receiverPhone,
    receiverAddress: pub.receiverAddress,
    receiverCity: pub.receiverCity,
    receiverState: pub.receiverState,
    receiverPostalCode: pub.receiverPostalCode,
    currentStatus: pub.currentStatus,
    currentLocation: pub.currentLocation,
    estimatedDeliveryDate: pub.estimatedDeliveryDate,
    deliveryInstructions: pub.deliveryInstructions,
    isDemo: pub.isDemo,
    createdAt: formatFirestoreTimestamp(data.createdAt),
    createdAtRaw: data.createdAt,
    updatedAt: pub.updatedAt,
    events: pub.events,
  };
}

// Built-in sample demonstration records used as preview fallback before first admin seed
interface DemoSeedRecord {
  adminData: Omit<AdminShipment, 'id' | 'createdAt' | 'updatedAt' | 'createdAtRaw'>;
}

const SAMPLE_DEMO_RECORDS: DemoSeedRecord[] = [
  {
    adminData: {
      packageId: 'PKG-88410-US',
      trackingNumber: 'FDX-8841-2026-DEMO',
      packageImage: '/src/assets/images/pkg_electronics_crate_1796134431021.jpg',
      packageDescription: 'Precision Optical Calibration Unit (Reinforced Strapped Carton)',
      packageWeight: '4.8 kg',
      shipmentDate: '2026-11-28',
      receiverName: 'Elena Rodriguez',
      receiverPhone: '(512) 555-0194',
      receiverAddress: '1420 Congress Ave, Suite 410',
      receiverCity: 'Austin',
      receiverState: 'TX',
      receiverPostalCode: '78701',
      currentStatus: 'Out for Delivery',
      currentLocation: 'Austin Local Courier Depot, TX',
      estimatedDeliveryDate: '2026-12-01',
      deliveryInstructions: 'Signature required upon delivery at reception desk.',
      isDemo: true,
      events: [
        {
          id: 5,
          status: 'Out for Delivery',
          location: 'Austin Local Courier Depot, TX',
          description: 'Loaded onto courier van #412 for final-mile delivery today.',
          eventDate: '2026-12-01',
          eventTime: '07:45',
          isEstimated: false,
        },
        {
          id: 4,
          status: 'Arrived at Facility',
          location: 'Austin Metro Distribution Hub, TX',
          description: 'Arrived at destination metro facility and cleared automated sort.',
          eventDate: '2026-11-30',
          eventTime: '06:25',
          isEstimated: false,
        },
        {
          id: 3,
          status: 'In Transit',
          location: 'Dallas Regional Sort, TX',
          description: 'Departed intermediate sort facility aboard express freight corridor.',
          eventDate: '2026-11-29',
          eventTime: '22:10',
          isEstimated: false,
        },
        {
          id: 2,
          status: 'Processing',
          location: 'Memphis Air Hub, TN',
          description: 'Sample parcel weighed, scanned, and routed for priority air linehaul.',
          eventDate: '2026-11-28',
          eventTime: '16:40',
          isEstimated: false,
        },
        {
          id: 1,
          status: 'Shipment Created',
          location: 'Memphis Origin Facility, TN',
          description: 'Sample shipping label created and electronic manifest registered.',
          eventDate: '2026-11-28',
          eventTime: '09:15',
          isEstimated: false,
        },
      ],
    },
  },
  {
    adminData: {
      packageId: 'PKG-41902-US',
      trackingNumber: 'FDX-4190-2026-DEMO',
      packageImage: '/src/assets/images/pkg_medical_cooler_1796134431750.jpg',
      packageDescription: 'Insulated Thermal Diagnostic Kit (Sealed Hard-Shell Cooler)',
      packageWeight: '6.2 kg',
      shipmentDate: '2026-11-29',
      receiverName: 'Marcus Vance',
      receiverPhone: '(617) 555-0148',
      receiverAddress: '780 Boylston Street, Floor 3',
      receiverCity: 'Boston',
      receiverState: 'MA',
      receiverPostalCode: '02199',
      currentStatus: 'In Transit',
      currentLocation: 'Newark Air Freight Terminal, NJ',
      estimatedDeliveryDate: '2026-12-02',
      deliveryInstructions: 'Keep upright. Deliver directly to laboratory receiving bay B.',
      isDemo: true,
      events: [
        {
          id: 3,
          status: 'In Transit',
          location: 'Newark Air Freight Terminal, NJ',
          description: 'In transit through Northeast corridor towards Boston hub.',
          eventDate: '2026-12-01',
          eventTime: '04:20',
          isEstimated: false,
        },
        {
          id: 2,
          status: 'Processing',
          location: 'Philadelphia Dispatch Center, PA',
          description: 'Thermal seal verified and barcoded for expedited transfer.',
          eventDate: '2026-11-29',
          eventTime: '14:30',
          isEstimated: false,
        },
        {
          id: 1,
          status: 'Shipment Created',
          location: 'Philadelphia Dispatch Center, PA',
          description: 'Sample priority cold-chain order generated.',
          eventDate: '2026-11-29',
          eventTime: '11:05',
          isEstimated: false,
        },
      ],
    },
  },
  {
    adminData: {
      packageId: 'PKG-77239-US',
      trackingNumber: 'FDX-7723-2026-DEMO',
      packageImage: '/src/assets/images/pkg_atelier_parcel_1796134432347.jpg',
      packageDescription: 'CNC Spindle Assembly Crate with Corner Impact Guards',
      packageWeight: '14.5 kg',
      shipmentDate: '2026-11-25',
      receiverName: 'Hannah Lindqvist',
      receiverPhone: '(612) 555-0172',
      receiverAddress: '310 North 2nd Street, Loading Dock 2',
      receiverCity: 'Minneapolis',
      receiverState: 'MN',
      receiverPostalCode: '55401',
      currentStatus: 'Delivered',
      currentLocation: 'Minneapolis Loading Dock 2, MN',
      estimatedDeliveryDate: '2026-11-28',
      deliveryInstructions: 'Deliver to warehouse dock 2; call extension 204 on arrival.',
      isDemo: true,
      events: [
        {
          id: 6,
          status: 'Delivered',
          location: 'Minneapolis Loading Dock 2, MN',
          description: 'Sample delivery completed and signed at Loading Dock 2.',
          eventDate: '2026-11-28',
          eventTime: '11:42',
          isEstimated: false,
        },
        {
          id: 5,
          status: 'Out for Delivery',
          location: 'Minneapolis Metro Hub, MN',
          description: 'Assigned to commercial route driver.',
          eventDate: '2026-11-28',
          eventTime: '08:10',
          isEstimated: false,
        },
        {
          id: 4,
          status: 'Arrived at Facility',
          location: 'Minneapolis Metro Hub, MN',
          description: 'Unloaded at Twin Cities sorting bay.',
          eventDate: '2026-11-27',
          eventTime: '05:30',
          isEstimated: false,
        },
        {
          id: 3,
          status: 'In Transit',
          location: 'Madison Linehaul Relay, WI',
          description: 'En route via Midwest express linehaul.',
          eventDate: '2026-11-26',
          eventTime: '19:50',
          isEstimated: false,
        },
        {
          id: 2,
          status: 'Processing',
          location: 'Chicago Consolidation Center, IL',
          description: 'Reinforced corner guards inspected and manifest sealed.',
          eventDate: '2026-11-25',
          eventTime: '13:15',
          isEstimated: false,
        },
        {
          id: 1,
          status: 'Shipment Created',
          location: 'Chicago Consolidation Center, IL',
          description: 'Sample freight order created by shipper.',
          eventDate: '2026-11-25',
          eventTime: '08:00',
          isEstimated: false,
        },
      ],
    },
  },
];

function buildMaskedPublicPayload(
  payload: ShipmentFormPayload,
  events: TrackingEvent[],
  createdAtValue: unknown
): Record<string, unknown> {
  const trackingNumber = normalizeTrackingNumber(payload.trackingNumber);
  return {
    packageId: clampString(payload.packageId, 64),
    trackingNumber: clampString(trackingNumber, 40),
    packageImage: sanitizePackageImage(payload.packageImage),
    packageDescription: clampString(payload.packageDescription, 400),
    packageWeight: clampString(payload.packageWeight, 40),
    shipmentDate: clampString(payload.shipmentDate, 20),
    receiverName: clampString(maskReceiverName(payload.receiverName), 120),
    receiverPhone: clampString(maskPhoneNumber(payload.receiverPhone), 40),
    receiverAddress: clampString(maskStreetAddress(payload.receiverAddress), 240),
    receiverCity: clampString(payload.receiverCity, 80),
    receiverState: clampString(payload.receiverState, 40),
    receiverPostalCode: clampString(payload.receiverPostalCode, 24),
    currentStatus: payload.currentStatus,
    currentLocation: clampString(payload.currentLocation, 140),
    estimatedDeliveryDate: clampString(payload.estimatedDeliveryDate, 20),
    deliveryInstructions: clampString(payload.deliveryInstructions || 'Standard signature release.', 400),
    isDemo: Boolean(payload.isDemo),
    events: events.slice(0, 50),
    createdAt: createdAtValue,
    updatedAt: serverTimestamp(),
  };
}

function buildAdminPayload(
  payload: ShipmentFormPayload,
  events: TrackingEvent[],
  createdAtValue: unknown
): Record<string, unknown> {
  const trackingNumber = normalizeTrackingNumber(payload.trackingNumber);
  return {
    packageId: clampString(payload.packageId, 64),
    trackingNumber: clampString(trackingNumber, 40),
    packageImage: sanitizePackageImage(payload.packageImage),
    packageDescription: clampString(payload.packageDescription, 400),
    packageWeight: clampString(payload.packageWeight, 40),
    shipmentDate: clampString(payload.shipmentDate, 20),
    receiverName: clampString(payload.receiverName, 120),
    receiverPhone: clampString(payload.receiverPhone, 40),
    receiverAddress: clampString(payload.receiverAddress, 240),
    receiverCity: clampString(payload.receiverCity, 80),
    receiverState: clampString(payload.receiverState, 40),
    receiverPostalCode: clampString(payload.receiverPostalCode, 24),
    currentStatus: payload.currentStatus,
    currentLocation: clampString(payload.currentLocation, 140),
    estimatedDeliveryDate: clampString(payload.estimatedDeliveryDate, 20),
    deliveryInstructions: clampString(payload.deliveryInstructions || 'Standard signature release.', 400),
    isDemo: Boolean(payload.isDemo),
    events: events.slice(0, 50),
    createdAt: createdAtValue,
    updatedAt: serverTimestamp(),
  };
}

// --- PUBLIC READ OPERATIONS (No authentication required) ---

export async function fetchDemoShipments(): Promise<DemoShipmentSummary[]> {
  const path = 'public_shipments';
  try {
    const q = query(collection(db, path), where('isDemo', '==', true), limit(6));
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs.map((d) => {
        const data = d.data();
        return {
          trackingNumber: String(data.trackingNumber ?? d.id),
          currentStatus: data.currentStatus as ShipmentStatus,
          packageDescription: String(data.packageDescription ?? ''),
          receiverCity: String(data.receiverCity ?? ''),
          receiverState: String(data.receiverState ?? ''),
        };
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }

  return SAMPLE_DEMO_RECORDS.map((r) => ({
    trackingNumber: r.adminData.trackingNumber,
    currentStatus: r.adminData.currentStatus,
    packageDescription: r.adminData.packageDescription,
    receiverCity: r.adminData.receiverCity,
    receiverState: r.adminData.receiverState,
  }));
}

export async function fetchPublicShipment(rawTrackingNumber: string): Promise<PublicShipment | null> {
  const trackingNumber = normalizeTrackingNumber(rawTrackingNumber);
  if (!trackingNumber || trackingNumber.length < 4 || trackingNumber.length > 40) {
    return null;
  }
  const docPath = `public_shipments/${trackingNumber}`;
  try {
    const snap = await getDoc(doc(db, 'public_shipments', trackingNumber));
    if (snap.exists()) {
      return mapDocToPublicShipment(snap.id, snap.data() as Record<string, unknown>);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, docPath);
  }

  // Fallback to sample demo records only if Firestore hasn't been seeded by admin yet
  const demoMatch = SAMPLE_DEMO_RECORDS.find((r) => r.adminData.trackingNumber === trackingNumber);
  if (demoMatch) {
    const d = demoMatch.adminData;
    return {
      id: d.trackingNumber,
      packageId: d.packageId,
      trackingNumber: d.trackingNumber,
      packageImage: d.packageImage,
      packageDescription: d.packageDescription,
      packageWeight: d.packageWeight,
      shipmentDate: d.shipmentDate,
      receiverName: maskReceiverName(d.receiverName),
      receiverPhone: maskPhoneNumber(d.receiverPhone),
      receiverAddress: maskStreetAddress(d.receiverAddress),
      receiverCity: d.receiverCity,
      receiverState: d.receiverState,
      receiverPostalCode: d.receiverPostalCode,
      currentStatus: d.currentStatus,
      currentLocation: d.currentLocation,
      estimatedDeliveryDate: d.estimatedDeliveryDate,
      deliveryInstructions: d.deliveryInstructions,
      isDemo: true,
      privacyMasked: true,
      updatedAt: new Date().toISOString(),
      events: sortEventsNewestFirst(d.events),
    };
  }

  return null;
}

export async function fetchLiveVideoConfig(): Promise<LiveVideoConfig> {
  const fallback: LiveVideoConfig = {
    url: '',
    embedUrl: '',
    streamType: 'none',
    title: 'Central Dispatch & Sorting Bay',
    location: 'Memphis Regional Hub · Bay 04',
    description:
      'Live stream space for real-time warehouse sorting and outbound dispatch monitoring.',
    updatedAt: '',
  };

  try {
    const snap = await getDoc(doc(db, 'site_settings', 'live_video'));
    if (!snap.exists()) return fallback;
    const d = snap.data();
    return {
      url: String(d.url ?? ''),
      embedUrl: String(d.embedUrl ?? ''),
      streamType: (d.streamType === 'iframe' || d.streamType === 'video' ? d.streamType : 'none'),
      title: String(d.title ?? fallback.title),
      location: String(d.location ?? fallback.location),
      description: String(d.description ?? fallback.description),
      updatedAt: d.updatedAt ? formatFirestoreTimestamp(d.updatedAt) : '',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'site_settings/live_video');
  }
}

// --- ADMIN OPERATIONS (Verified Admin Authentication required) ---

export async function checkIsAdminUser(uid: string, email: string | null | undefined): Promise<boolean> {
  if (!email) return false;
  if (email.toLowerCase() === 'boldebulf1@gmail.com') return true;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function seedSampleDataIfEmpty(): Promise<void> {
  const existingSnap = await getDocs(query(collection(db, 'admin_shipments'), limit(1)));
  if (!existingSnap.empty) return;

  const batch = writeBatch(db);
  for (const sample of SAMPLE_DEMO_RECORDS) {
    const d = sample.adminData;
    const payload: ShipmentFormPayload = {
      packageId: d.packageId,
      trackingNumber: d.trackingNumber,
      packageImage: d.packageImage,
      packageDescription: d.packageDescription,
      packageWeight: d.packageWeight,
      shipmentDate: d.shipmentDate,
      receiverName: d.receiverName,
      receiverPhone: d.receiverPhone,
      receiverAddress: d.receiverAddress,
      receiverCity: d.receiverCity,
      receiverState: d.receiverState,
      receiverPostalCode: d.receiverPostalCode,
      currentStatus: d.currentStatus,
      currentLocation: d.currentLocation,
      estimatedDeliveryDate: d.estimatedDeliveryDate,
      deliveryInstructions: d.deliveryInstructions,
      isDemo: true,
    };
    const nowTs = serverTimestamp();
    batch.set(
      doc(db, 'public_shipments', d.trackingNumber),
      buildMaskedPublicPayload(payload, d.events, nowTs)
    );
    batch.set(
      doc(db, 'admin_shipments', d.trackingNumber),
      buildAdminPayload(payload, d.events, nowTs)
    );
  }

  const videoSnap = await getDoc(doc(db, 'site_settings', 'live_video'));
  if (!videoSnap.exists()) {
    batch.set(doc(db, 'site_settings', 'live_video'), {
      url: '',
      embedUrl: '',
      streamType: 'none',
      title: 'Central Dispatch & Sorting Bay',
      location: 'Memphis Regional Hub · Bay 04',
      description:
        'Live stream space for real-time warehouse sorting and outbound dispatch monitoring.',
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'admin_shipments');
  }
}

export function subscribeAdminShipments(
  onData: (shipments: AdminShipment[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'admin_shipments';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        mapDocToAdminShipment(d.id, d.data() as Record<string, unknown>)
      );
      list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveShipmentRecord(
  form: ShipmentFormPayload,
  existingShipment?: AdminShipment | null
): Promise<string> {
  const trackingNumber = normalizeTrackingNumber(form.trackingNumber);
  if (!/^[A-Z0-9_-]{4,40}$/.test(trackingNumber)) {
    throw new Error('Tracking number must be 4–40 characters (letters, numbers, hyphens, or underscores).');
  }

  const normalizedForm: ShipmentFormPayload = {
    ...form,
    trackingNumber,
  };

  const isEditing = Boolean(existingShipment);
  const oldTrackingNumber = existingShipment?.trackingNumber;
  const isRename = Boolean(isEditing && oldTrackingNumber && oldTrackingNumber !== trackingNumber);

  // Prevent overwriting a different existing shipment on create or rename
  if (!isEditing || isRename) {
    const existingTarget = await getDoc(doc(db, 'admin_shipments', trackingNumber));
    if (existingTarget.exists()) {
      throw new Error(
        `Tracking number ${trackingNumber} already exists. Please enter a unique tracking number.`
      );
    }
  }

  const events: TrackingEvent[] = isEditing && existingShipment
    ? existingShipment.events.slice(0, 50)
    : [
        {
          id: Date.now(),
          status: normalizedForm.currentStatus,
          location: clampString(normalizedForm.currentLocation, 140),
          description: `Shipment recorded with status: ${normalizedForm.currentStatus}.`,
          eventDate: clampString(normalizedForm.shipmentDate, 20),
          eventTime: new Date().toTimeString().slice(0, 5),
          isEstimated: false,
        },
      ];

  const createdAtVal =
    isEditing && !isRename && existingShipment?.createdAtRaw
      ? existingShipment.createdAtRaw
      : serverTimestamp();

  const batch = writeBatch(db);
  batch.set(
    doc(db, 'public_shipments', trackingNumber),
    buildMaskedPublicPayload(normalizedForm, events, createdAtVal)
  );
  batch.set(
    doc(db, 'admin_shipments', trackingNumber),
    buildAdminPayload(normalizedForm, events, createdAtVal)
  );

  if (isRename && oldTrackingNumber) {
    batch.delete(doc(db, 'public_shipments', oldTrackingNumber));
    batch.delete(doc(db, 'admin_shipments', oldTrackingNumber));
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, isEditing ? OperationType.UPDATE : OperationType.CREATE, `admin_shipments/${trackingNumber}`);
  }

  return trackingNumber;
}

export async function deleteShipmentRecord(trackingNumber: string): Promise<void> {
  const id = normalizeTrackingNumber(trackingNumber);
  const batch = writeBatch(db);
  batch.delete(doc(db, 'admin_shipments', id));
  batch.delete(doc(db, 'public_shipments', id));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admin_shipments/${id}`);
  }
}

export async function addTrackingEventToShipment(
  shipment: AdminShipment,
  eventPayload: TrackingEventFormPayload
): Promise<void> {
  const newEvent: TrackingEvent = {
    id: Date.now(),
    status: eventPayload.status,
    location: clampString(eventPayload.location, 140),
    description: clampString(eventPayload.description, 400),
    eventDate: clampString(eventPayload.eventDate, 20),
    eventTime: clampString(eventPayload.eventTime, 12),
    isEstimated: Boolean(eventPayload.isEstimated),
  };

  const nextEvents = sortEventsNewestFirst([newEvent, ...shipment.events]).slice(0, 50);
  const shouldSyncStatus = eventPayload.syncShipmentStatus !== false && !eventPayload.isEstimated;

  const updatedForm: ShipmentFormPayload = {
    packageId: shipment.packageId,
    trackingNumber: shipment.trackingNumber,
    packageImage: shipment.packageImage,
    packageDescription: shipment.packageDescription,
    packageWeight: shipment.packageWeight,
    shipmentDate: shipment.shipmentDate,
    receiverName: shipment.receiverName,
    receiverPhone: shipment.receiverPhone,
    receiverAddress: shipment.receiverAddress,
    receiverCity: shipment.receiverCity,
    receiverState: shipment.receiverState,
    receiverPostalCode: shipment.receiverPostalCode,
    currentStatus: shouldSyncStatus ? eventPayload.status : shipment.currentStatus,
    currentLocation: shouldSyncStatus ? newEvent.location : shipment.currentLocation,
    estimatedDeliveryDate: shipment.estimatedDeliveryDate,
    deliveryInstructions: shipment.deliveryInstructions,
    isDemo: shipment.isDemo,
  };

  const createdAtVal = shipment.createdAtRaw ?? serverTimestamp();
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'public_shipments', shipment.trackingNumber),
    buildMaskedPublicPayload(updatedForm, nextEvents, createdAtVal)
  );
  batch.set(
    doc(db, 'admin_shipments', shipment.trackingNumber),
    buildAdminPayload(updatedForm, nextEvents, createdAtVal)
  );

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `admin_shipments/${shipment.trackingNumber}`);
  }
}

export async function deleteTrackingEventFromShipment(
  shipment: AdminShipment,
  eventId: number
): Promise<void> {
  const nextEvents = shipment.events.filter((e) => e.id !== eventId);
  const form: ShipmentFormPayload = {
    packageId: shipment.packageId,
    trackingNumber: shipment.trackingNumber,
    packageImage: shipment.packageImage,
    packageDescription: shipment.packageDescription,
    packageWeight: shipment.packageWeight,
    shipmentDate: shipment.shipmentDate,
    receiverName: shipment.receiverName,
    receiverPhone: shipment.receiverPhone,
    receiverAddress: shipment.receiverAddress,
    receiverCity: shipment.receiverCity,
    receiverState: shipment.receiverState,
    receiverPostalCode: shipment.receiverPostalCode,
    currentStatus: shipment.currentStatus,
    currentLocation: shipment.currentLocation,
    estimatedDeliveryDate: shipment.estimatedDeliveryDate,
    deliveryInstructions: shipment.deliveryInstructions,
    isDemo: shipment.isDemo,
  };

  const createdAtVal = shipment.createdAtRaw ?? serverTimestamp();
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'public_shipments', shipment.trackingNumber),
    buildMaskedPublicPayload(form, nextEvents, createdAtVal)
  );
  batch.set(
    doc(db, 'admin_shipments', shipment.trackingNumber),
    buildAdminPayload(form, nextEvents, createdAtVal)
  );

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `admin_shipments/${shipment.trackingNumber}`);
  }
}

export async function saveLiveVideoConfig(input: {
  url: string;
  title: string;
  location: string;
  description: string;
}): Promise<LiveVideoConfig> {
  const resolved = resolveLiveVideoStream(input.url);
  if (!resolved.valid) {
    throw new Error(resolved.error || 'Invalid live video URL.');
  }

  const title = clampString(input.title || 'Central Dispatch & Sorting Bay', 120);
  const location = clampString(input.location || 'Memphis Regional Hub · Bay 04', 120);
  const description = clampString(
    input.description ||
      'Live stream space for real-time warehouse sorting and outbound dispatch monitoring.',
    320
  );

  const docData = {
    url: resolved.normalizedUrl,
    embedUrl: resolved.embedUrl,
    streamType: resolved.streamType,
    title,
    location,
    description,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'site_settings', 'live_video'), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'site_settings/live_video');
  }

  return {
    url: resolved.normalizedUrl,
    embedUrl: resolved.embedUrl,
    streamType: resolved.streamType,
    title,
    location,
    description,
    updatedAt: new Date().toISOString(),
  };
}
