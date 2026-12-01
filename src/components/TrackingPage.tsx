import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Lock,
  MapPin,
  Package,
  Phone,
  Search,
  Truck,
  User,
  Weight,
  ZoomIn,
  X,
} from 'lucide-react';
import type { PublicShipment, ShipmentStatus } from '../types/shipment';
import { SHIPMENT_STATUSES } from '../types/shipment';

interface TrackingPageProps {
  initialQuery: string;
  shipment: PublicShipment | null;
  loading: boolean;
  errorMessage: string;
  onTrackSubmit: (trackingNumber: string) => void;
  onBackHome: () => void;
}

export const TrackingPage: React.FC<TrackingPageProps> = ({
  initialQuery,
  shipment,
  loading,
  errorMessage,
  onTrackSubmit,
  onBackHome,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setImgFailed(false);
    onTrackSubmit(trimmed);
  };

  const handleCopyTracking = async (trackingNumber: string) => {
    try {
      await navigator.clipboard.writeText(trackingNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted context
    }
  };

  const getStatusBadgeClasses = (status: ShipmentStatus): string => {
    switch (status) {
      case 'Delivered':
        return 'text-emerald-700 bg-emerald-50 border-emerald-200';
      case 'Out for Delivery':
        return 'text-orange-700 bg-orange-50 border-orange-200';
      case 'Arrived at Facility':
      case 'In Transit':
        return 'text-blue-700 bg-blue-50 border-blue-200';
      default:
        return 'text-slate-700 bg-slate-100 border-slate-200';
    }
  };

  const occurredEventByStatus = new Map<ShipmentStatus, { date: string; time: string; isEstimated: boolean }>();
  if (shipment) {
    // Oldest event first so we capture the actual milestone scan
    const chronological = [...shipment.events].reverse();
    for (const ev of chronological) {
      if (!occurredEventByStatus.has(ev.status)) {
        occurredEventByStatus.set(ev.status, {
          date: ev.eventDate,
          time: ev.eventTime,
          isEstimated: ev.isEstimated,
        });
      }
    }
  }

  const currentStageIndex = shipment ? SHIPMENT_STATUSES.indexOf(shipment.currentStatus) : -1;

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 pb-24 md:pb-16">
      {/* Top Lookup Bar */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBackHome}
              className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-[#0B2A6F] hover:text-[#EA580C] transition-colors self-start cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Home</span>
            </button>

            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5 w-full md:max-w-xl">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Enter another tracking number"
                  aria-label="Tracking number"
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 text-base sm:text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-lg bg-[#EA580C] hover:bg-[#F96302] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                Track
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        {/* Loading Skeleton */}
        {loading && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 animate-pulse">
            <div className="h-6 bg-slate-200 rounded w-1/3" />
            <div className="h-24 bg-slate-100 rounded-xl" />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="h-64 bg-slate-100 rounded-xl" />
              <div className="h-64 bg-slate-100 rounded-xl lg:col-span-2" />
            </div>
          </div>
        )}

        {/* Empty / Not Found State */}
        {!loading && errorMessage && (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center max-w-2xl mx-auto mt-6">
            <div className="w-14 h-14 rounded-2xl bg-orange-50 text-[#EA580C] flex items-center justify-center mx-auto mb-4">
              <Package className="w-7 h-7" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#0B2A6F]">
              Shipment Not Found
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
              {errorMessage}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={onBackHome}
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#0B2A6F] hover:bg-[#133B94] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Return to Homepage
              </button>
            </div>
          </div>
        )}

        {/* Blank Initial Prompt (when user taps Track tab on mobile before entering a number) */}
        {!loading && !errorMessage && !shipment && (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center max-w-2xl mx-auto mt-6">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center mx-auto mb-4">
              <Search className="w-6 h-6" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#0B2A6F]">
              Enter a Tracking Number
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Type your Fedex tracking number above to view live shipment status, package photo,
              and milestone timeline.
            </p>
          </div>
        )}

        {/* Populated Shipment Details */}
        {!loading && !errorMessage && shipment && (
          <div className="space-y-6">
            {/* Sample Demonstration Warning Banner (only shown for demo shipments) */}
            {shipment.isDemo && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 sm:px-5 py-3.5 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs sm:text-sm">
                  <span className="font-bold">Sample Demonstration Shipment:</span>{' '}
                  This record is sample demonstration data created for preview purposes, not an active live delivery.
                </div>
                <span className="text-xs font-mono font-semibold text-amber-800 whitespace-nowrap shrink-0">
                  SAMPLE DATA
                </span>
              </div>
            )}

            {/* Primary Status Header + Milestone Stepper */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-200">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1.5">
                    <span>Tracking Number</span>
                    <span aria-hidden="true">·</span>
                    <span>Updated {shipment.updatedAt.slice(0, 10)}</span>
                    {shipment.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-amber-700">Demonstration Record</span>
                      </>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-2xl sm:text-3xl font-bold font-mono tracking-tight text-[#0B2A6F] tabular-nums">
                      {shipment.trackingNumber}
                    </h1>
                    <button
                      type="button"
                      onClick={() => handleCopyTracking(shipment.trackingNumber)}
                      className="min-h-[36px] px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      aria-label="Copy tracking number"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:items-end gap-1.5">
                  <span
                    className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border text-sm font-semibold w-fit ${getStatusBadgeClasses(
                      shipment.currentStatus
                    )}`}
                  >
                    <Truck className="w-4 h-4 shrink-0" />
                    <span>{shipment.currentStatus}</span>
                  </span>
                  <p className="text-xs sm:text-sm text-slate-600">
                    Estimated Delivery:{' '}
                    <span className="font-semibold text-slate-900 font-mono tabular-nums">
                      {shipment.estimatedDeliveryDate}
                    </span>
                  </p>
                </div>
              </div>

              {/* 6-Stage Milestone Stepper */}
              <div className="pt-6">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h2 className="text-sm font-semibold text-slate-800">
                    Shipment Milestones
                  </h2>
                  <span className="text-xs text-slate-500">
                    Verified checkpoints only
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {SHIPMENT_STATUSES.map((stage, idx) => {
                    const recorded = occurredEventByStatus.get(stage);
                    const hasOccurred = Boolean(recorded && !recorded.isEstimated);
                    const isCurrent = idx === currentStageIndex;
                    const isCompletedPath = hasOccurred || (idx <= currentStageIndex && !recorded?.isEstimated);

                    return (
                      <div
                        key={stage}
                        className={`rounded-xl border p-3.5 transition-colors ${
                          isCurrent
                            ? 'border-[#EA580C] bg-orange-50/60'
                            : isCompletedPath
                            ? 'border-blue-200 bg-blue-50/40'
                            : 'border-slate-200 bg-slate-50/60 opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                              isCurrent
                                ? 'bg-[#EA580C] text-white'
                                : isCompletedPath
                                ? 'bg-[#0B2A6F] text-white'
                                : 'bg-slate-200 text-slate-500'
                            }`}
                          >
                            {isCompletedPath ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500">
                            {recorded
                              ? recorded.isEstimated
                                ? 'Estimated'
                                : shipment.isDemo
                                ? 'Demo'
                                : 'Verified'
                              : isCompletedPath
                              ? shipment.isDemo
                                ? 'Demo'
                                : 'Active'
                              : 'Pending'}
                          </span>
                        </div>
                        <p
                          className={`text-xs font-semibold leading-snug ${
                            isCurrent
                              ? 'text-[#EA580C]'
                              : isCompletedPath
                              ? 'text-[#0B2A6F]'
                              : 'text-slate-500'
                          }`}
                        >
                          {stage}
                        </p>
                        {recorded ? (
                          <p className="mt-1 text-[11px] font-mono text-slate-600 tabular-nums">
                            {recorded.date} · {recorded.time}
                          </p>
                        ) : (
                          <p className="mt-1 text-[11px] text-slate-400">
                            {isCompletedPath ? 'Milestone reached' : 'Not yet reached'}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Three Detailed Sections: Package Info, Receiver Info, Delivery Info + Timeline */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column (5 cols): Package Information + Receiver Information */}
              <div className="lg:col-span-5 space-y-6">
                {/* PACKAGE INFORMATION */}
                <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-base sm:text-lg font-bold text-[#0B2A6F] flex items-center gap-2">
                      <Package className="w-5 h-5 text-[#EA580C]" />
                      <span>Package Information</span>
                    </h2>
                  </div>

                  {/* Clear Package Picture */}
                  <div className="p-5 sm:p-6 border-b border-slate-100">
                    <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200 group">
                      {shipment.packageImage && !imgFailed ? (
                        <>
                          <img
                            src={shipment.packageImage}
                            alt={`Package photo for ${shipment.trackingNumber}`}
                            referrerPolicy="no-referrer"
                            onError={() => setImgFailed(true)}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setZoomOpen(true)}
                            className="absolute bottom-3 right-3 min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1.5 backdrop-blur-sm transition-colors cursor-pointer"
                          >
                            <ZoomIn className="w-3.5 h-3.5" />
                            <span>Inspect Photo</span>
                          </button>
                        </>
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600">
                          <Package className="w-10 h-10 text-[#0B2A6F] mb-2" />
                          <p className="text-sm font-semibold text-slate-800">No Package Photo Attached</p>
                          <p className="text-xs text-slate-500 mt-0.5">{shipment.packageId}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  <dl className="px-5 sm:px-6 py-5 space-y-4 text-sm">
                    <div className="flex items-start justify-between gap-4">
                      <dt className="text-slate-500 shrink-0">Package ID</dt>
                      <dd className="font-mono font-semibold text-slate-900 text-right tabular-nums">
                        {shipment.packageId}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-4">
                      <dt className="text-slate-500 shrink-0">Tracking Number</dt>
                      <dd className="font-mono font-semibold text-[#0B2A6F] text-right tabular-nums break-all">
                        {shipment.trackingNumber}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-4">
                      <dt className="text-slate-500 shrink-0 flex items-center gap-1.5">
                        <Weight className="w-3.5 h-3.5 text-slate-400" />
                        <span>Weight</span>
                      </dt>
                      <dd className="font-mono font-medium text-slate-900 text-right tabular-nums">
                        {shipment.packageWeight}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-4">
                      <dt className="text-slate-500 shrink-0 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>Shipment Date</span>
                      </dt>
                      <dd className="font-mono font-medium text-slate-900 text-right tabular-nums">
                        {shipment.shipmentDate}
                      </dd>
                    </div>
                    <div className="pt-3 border-t border-slate-100">
                      <dt className="text-slate-500 mb-1">Package Description</dt>
                      <dd className="text-slate-900 font-medium leading-relaxed">
                        {shipment.packageDescription}
                      </dd>
                    </div>
                  </dl>
                </section>

                {/* RECEIVER INFORMATION (Privacy Masked) */}
                <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                    <h2 className="text-base sm:text-lg font-bold text-[#0B2A6F] flex items-center gap-2">
                      <User className="w-5 h-5 text-[#1D4ED8]" />
                      <span>Receiver Information</span>
                    </h2>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                      <Lock className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      <span>Privacy Protected</span>
                    </span>
                  </div>

                  <dl className="px-5 sm:px-6 py-5 space-y-4 text-sm">
                    <div className="flex items-start justify-between gap-4">
                      <dt className="text-slate-500 shrink-0">Receiver Name</dt>
                      <dd className="font-semibold text-slate-900 text-right">
                        {shipment.receiverName}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-4">
                      <dt className="text-slate-500 shrink-0 flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>Phone Number</span>
                      </dt>
                      <dd className="font-mono font-medium text-slate-800 text-right tabular-nums">
                        {shipment.receiverPhone}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-4">
                      <dt className="text-slate-500 shrink-0">Delivery Address</dt>
                      <dd className="text-slate-800 text-right font-medium">
                        {shipment.receiverAddress}
                      </dd>
                    </div>
                    <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100">
                      <div>
                        <dt className="text-xs text-slate-500">City</dt>
                        <dd className="font-semibold text-slate-900 mt-0.5">{shipment.receiverCity}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">State</dt>
                        <dd className="font-semibold text-slate-900 mt-0.5">{shipment.receiverState}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Postal Code</dt>
                        <dd className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                          {shipment.receiverPostalCode}
                        </dd>
                      </div>
                    </div>
                  </dl>

                  <div className="px-5 sm:px-6 py-3 bg-slate-50 border-t border-slate-100 text-xs text-slate-500 flex items-start gap-2">
                    <Lock className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <span>
                      Full phone numbers and street numbers are masked on public tracking pages to
                      safeguard recipient privacy.
                    </span>
                  </div>
                </section>
              </div>

              {/* Right Column (7 cols): Delivery Information & Tracking Timeline */}
              <div className="lg:col-span-7 space-y-6">
                {/* DELIVERY INFORMATION */}
                <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="px-5 sm:px-6 py-4 border-b border-slate-200">
                    <h2 className="text-base sm:text-lg font-bold text-[#0B2A6F] flex items-center gap-2">
                      <MapPin className="w-5 h-5 text-[#EA580C]" />
                      <span>Delivery Information</span>
                    </h2>
                  </div>

                  <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-5 border-b border-slate-100">
                    <div>
                      <p className="text-xs font-medium text-slate-500">Current Shipment Status</p>
                      <p className="mt-1 text-base font-bold text-[#0B2A6F]">
                        {shipment.currentStatus}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-500">Estimated Delivery Date</p>
                      <p className="mt-1 text-base font-bold font-mono text-slate-900 tabular-nums">
                        {shipment.estimatedDeliveryDate}
                      </p>
                    </div>
                    <div className="sm:col-span-2">
                      <p className="text-xs font-medium text-slate-500">Current Shipment Location</p>
                      <p className="mt-1 text-base font-semibold text-slate-900">
                        {shipment.currentLocation}
                      </p>
                    </div>
                    <div className="sm:col-span-2 bg-slate-50 rounded-xl border border-slate-200 p-4">
                      <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 mb-1">
                        <FileText className="w-3.5 h-3.5 text-[#1D4ED8]" />
                        <span>Delivery Instructions</span>
                      </p>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {shipment.deliveryInstructions}
                      </p>
                    </div>
                  </div>

                  {/* TRACKING HISTORY TIMELINE */}
                  <div className="p-5 sm:p-6">
                    <div className="flex items-center justify-between gap-2 mb-5">
                      <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#1D4ED8]" />
                        <span>Tracking History</span>
                      </h3>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {shipment.events.length} {shipment.events.length === 1 ? 'event' : 'events'}
                      </span>
                    </div>

                    {shipment.events.length === 0 ? (
                      <p className="text-sm text-slate-500 py-6 text-center">
                        No tracking scan events have been recorded yet.
                      </p>
                    ) : (
                      <ol className="relative space-y-6 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
                        {shipment.events.map((ev, index) => {
                          const isLatest = index === 0;
                          return (
                            <li key={ev.id} className="relative pl-9">
                              <span
                                className={`absolute left-0 top-1 w-6 h-6 rounded-full flex items-center justify-center border ${
                                  isLatest
                                    ? 'bg-[#EA580C] border-[#EA580C] text-white'
                                    : ev.isEstimated
                                    ? 'bg-slate-100 border-slate-300 text-slate-500'
                                    : 'bg-white border-[#0B2A6F] text-[#0B2A6F]'
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </span>

                              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`text-sm font-bold ${
                                      isLatest ? 'text-[#EA580C]' : 'text-slate-900'
                                    }`}
                                  >
                                    {ev.status}
                                  </span>
                                  {ev.isEstimated && (
                                    <span className="text-xs font-medium text-amber-700">
                                      · Estimated
                                    </span>
                                  )}
                                  {shipment.isDemo && (
                                    <span className="text-xs font-medium text-slate-500">
                                      · Demo Data
                                    </span>
                                  )}
                                </div>
                                <time className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
                                  {ev.eventDate} · {ev.eventTime}
                                </time>
                              </div>

                              <p className="text-xs sm:text-sm font-medium text-[#0B2A6F] mt-0.5">
                                {ev.location}
                              </p>
                              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                                {ev.description}
                              </p>
                            </li>
                          );
                        })}
                      </ol>
                    )}
                  </div>
                </section>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Package Photo Lightbox Modal */}
      {zoomOpen && shipment?.packageImage && !imgFailed && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged package photograph"
        >
          <div
            className="relative max-w-3xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900 font-mono">
                {shipment.trackingNumber} — Package Inspection Photo
              </span>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
                aria-label="Close photo preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center max-h-[75vh]">
              <img
                src={shipment.packageImage}
                alt={`Enlarged package for ${shipment.trackingNumber}`}
                referrerPolicy="no-referrer"
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
