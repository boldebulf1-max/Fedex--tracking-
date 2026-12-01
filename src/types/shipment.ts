export const SHIPMENT_STATUSES = [
  'Shipment Created',
  'Processing',
  'In Transit',
  'Arrived at Facility',
  'Out for Delivery',
  'Delivered',
] as const;

export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export interface TrackingEvent {
  id: number;
  status: ShipmentStatus;
  location: string;
  description: string;
  eventDate: string;
  eventTime: string;
  isEstimated: boolean;
}

export interface PublicShipment {
  id: string;
  packageId: string;
  trackingNumber: string;
  packageImage: string;
  packageDescription: string;
  packageWeight: string;
  shipmentDate: string;
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  receiverCity: string;
  receiverState: string;
  receiverPostalCode: string;
  currentStatus: ShipmentStatus;
  currentLocation: string;
  estimatedDeliveryDate: string;
  deliveryInstructions: string;
  isDemo: boolean;
  privacyMasked: boolean;
  updatedAt: string;
  events: TrackingEvent[];
}

export interface AdminShipment extends Omit<PublicShipment, 'privacyMasked'> {
  createdAt: string;
  createdAtRaw?: unknown;
}

export interface DemoShipmentSummary {
  trackingNumber: string;
  currentStatus: ShipmentStatus;
  packageDescription: string;
  receiverCity: string;
  receiverState: string;
}

export interface LiveVideoConfig {
  url: string;
  embedUrl: string;
  streamType: 'iframe' | 'video' | 'none';
  title: string;
  location: string;
  description: string;
  updatedAt: string;
}

export interface ShipmentFormPayload {
  packageId: string;
  trackingNumber: string;
  packageImage: string;
  packageDescription: string;
  packageWeight: string;
  shipmentDate: string;
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  receiverCity: string;
  receiverState: string;
  receiverPostalCode: string;
  currentStatus: ShipmentStatus;
  currentLocation: string;
  estimatedDeliveryDate: string;
  deliveryInstructions: string;
  isDemo: boolean;
}

export interface TrackingEventFormPayload {
  status: ShipmentStatus;
  location: string;
  description: string;
  eventDate: string;
  eventTime: string;
  isEstimated: boolean;
  syncShipmentStatus?: boolean;
}
