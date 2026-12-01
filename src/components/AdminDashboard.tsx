import React, { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Camera,
  CheckCircle2,
  Edit3,
  Eye,
  Lock,
  LogOut,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Truck,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { BOOTSTRAP_ADMIN_EMAIL, auth, googleProvider } from '../lib/firebase';
import {
  addTrackingEventToShipment,
  checkIsAdminUser,
  compressPackageImageFile,
  deleteShipmentRecord,
  deleteTrackingEventFromShipment,
  fetchLiveVideoConfig,
  saveLiveVideoConfig,
  saveShipmentRecord,
  seedSampleDataIfEmpty,
  subscribeAdminShipments,
} from '../lib/shipmentsService';
import type {
  AdminShipment,
  LiveVideoConfig,
  ShipmentFormPayload,
  ShipmentStatus,
  TrackingEventFormPayload,
} from '../types/shipment';
import { SHIPMENT_STATUSES } from '../types/shipment';

interface AdminDashboardProps {
  onViewPublicTracking: (trackingNumber: string) => void;
  onLiveVideoUpdated: (config: LiveVideoConfig) => void;
  onShipmentsChanged: () => void;
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function nowTimeHM(): string {
  return new Date().toTimeString().slice(0, 5);
}

function createEmptyShipmentForm(): ShipmentFormPayload {
  const randomCode = Math.floor(1000 + Math.random() * 9000);
  const pkgNum = Math.floor(10000 + Math.random() * 90000);
  return {
    packageId: `PKG-${pkgNum}-US`,
    trackingNumber: `FDX-${randomCode}-${new Date().getFullYear()}`,
    packageImage: '',
    packageDescription: '',
    packageWeight: '',
    shipmentDate: todayISO(),
    receiverName: '',
    receiverPhone: '',
    receiverAddress: '',
    receiverCity: '',
    receiverState: '',
    receiverPostalCode: '',
    currentStatus: 'Shipment Created',
    currentLocation: '',
    estimatedDeliveryDate: todayISO(),
    deliveryInstructions: 'Standard signature release upon arrival.',
    isDemo: false,
  };
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onViewPublicTracking,
  onLiveVideoUpdated,
  onShipmentsChanged,
}) => {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState<'shipments' | 'video'>('shipments');
  const [shipments, setShipments] = useState<AdminShipment[]>([]);
  const [loadingShipments, setLoadingShipments] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [bannerNotice, setBannerNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Create / Edit Shipment Modal state
  const [shipmentModalOpen, setShipmentModalOpen] = useState(false);
  const [editingShipment, setEditingShipment] = useState<AdminShipment | null>(null);
  const [shipmentForm, setShipmentForm] = useState<ShipmentFormPayload>(createEmptyShipmentForm());
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Update Status / Tracking History Modal state
  const [eventsModalShipmentId, setEventsModalShipmentId] = useState<string | null>(null);
  const eventsModalShipment =
    shipments.find((s) => s.trackingNumber === eventsModalShipmentId) ?? null;

  const [eventForm, setEventForm] = useState<TrackingEventFormPayload>({
    status: 'In Transit',
    location: '',
    description: '',
    eventDate: todayISO(),
    eventTime: nowTimeHM(),
    isEstimated: false,
    syncShipmentStatus: true,
  });
  const [eventSaving, setEventSaving] = useState(false);
  const [eventError, setEventError] = useState('');

  // Delete confirmation state
  const [confirmDeleteTracking, setConfirmDeleteTracking] = useState<string | null>(null);

  // Live Video form state
  const [videoForm, setVideoForm] = useState({
    url: '',
    title: 'Central Dispatch & Sorting Bay',
    location: 'Memphis Regional Hub · Bay 04',
    description:
      'Live stream space for real-time warehouse sorting and outbound dispatch monitoring.',
  });
  const [videoSaving, setVideoSaving] = useState(false);
  const [videoMessage, setVideoMessage] = useState('');

  const showNotice = (type: 'success' | 'error', text: string) => {
    setBannerNotice({ type, text });
    setTimeout(() => {
      setBannerNotice((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (!user) {
        setIsAuthorizedAdmin(false);
        setAuthReady(true);
        return;
      }
      if (!user.emailVerified) {
        setIsAuthorizedAdmin(false);
        setAuthError('Your Google account email must be verified to access the admin dashboard.');
        setAuthReady(true);
        return;
      }
      const allowed = await checkIsAdminUser(user.uid, user.email);
      setIsAuthorizedAdmin(allowed);
      if (!allowed) {
        setAuthError(
          `Signed in as ${user.email}, which is not an authorized administrator account.`
        );
      } else {
        setAuthError('');
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!authReady || !isAuthorizedAdmin) return;

    let unsubscribeSnapshots: (() => void) | undefined;
    let active = true;

    (async () => {
      try {
        await seedSampleDataIfEmpty();
        const videoConfig = await fetchLiveVideoConfig();
        if (active) {
          setVideoForm({
            url: videoConfig.url,
            title: videoConfig.title,
            location: videoConfig.location,
            description: videoConfig.description,
          });
        }
        onShipmentsChanged();
      } catch (err) {
        if (active) {
          showNotice(
            'error',
            err instanceof Error ? err.message : 'Unable to initialize admin database.'
          );
        }
      }

      if (!active) return;
      unsubscribeSnapshots = subscribeAdminShipments(
        (list) => {
          setShipments(list);
          setLoadingShipments(false);
        },
        (err) => {
          setLoadingShipments(false);
          showNotice('error', err.message);
        }
      );
    })();

    return () => {
      active = false;
      if (unsubscribeSnapshots) unsubscribeSnapshots();
    };
  }, [authReady, isAuthorizedAdmin, onShipmentsChanged]);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google Sign-In could not be completed. Please allow popups and try again.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setShipments([]);
    setAuthError('');
  };

  const openCreateModal = () => {
    setEditingShipment(null);
    setShipmentForm(createEmptyShipmentForm());
    setFormError('');
    setShipmentModalOpen(true);
  };

  const openEditModal = (s: AdminShipment) => {
    setEditingShipment(s);
    setShipmentForm({
      packageId: s.packageId,
      trackingNumber: s.trackingNumber,
      packageImage: s.packageImage,
      packageDescription: s.packageDescription,
      packageWeight: s.packageWeight,
      shipmentDate: s.shipmentDate,
      receiverName: s.receiverName,
      receiverPhone: s.receiverPhone,
      receiverAddress: s.receiverAddress,
      receiverCity: s.receiverCity,
      receiverState: s.receiverState,
      receiverPostalCode: s.receiverPostalCode,
      currentStatus: s.currentStatus,
      currentLocation: s.currentLocation,
      estimatedDeliveryDate: s.estimatedDeliveryDate,
      deliveryInstructions: s.deliveryInstructions,
      isDemo: s.isDemo,
    });
    setFormError('');
    setShipmentModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setFormError('');
    try {
      const compressedDataUrl = await compressPackageImageFile(file);
      setShipmentForm((prev) => ({ ...prev, packageImage: compressedDataUrl }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormSaving(true);
    setFormError('');

    try {
      const savedTracking = await saveShipmentRecord(shipmentForm, editingShipment);
      setShipmentModalOpen(false);
      onShipmentsChanged();
      showNotice(
        'success',
        editingShipment
          ? `Updated shipment ${savedTracking}.`
          : `Created new shipment ${savedTracking}.`
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save shipment record.');
    } finally {
      setFormSaving(false);
    }
  };

  const handleDeleteShipment = async (trackingNumber: string) => {
    try {
      await deleteShipmentRecord(trackingNumber);
      setConfirmDeleteTracking(null);
      onShipmentsChanged();
      showNotice('success', `Deleted shipment ${trackingNumber}.`);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Failed to delete shipment.');
    }
  };

  const openEventsModal = (s: AdminShipment) => {
    setEventsModalShipmentId(s.trackingNumber);
    setEventForm({
      status: s.currentStatus,
      location: s.currentLocation,
      description: '',
      eventDate: todayISO(),
      eventTime: nowTimeHM(),
      isEstimated: false,
      syncShipmentStatus: true,
    });
    setEventError('');
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventsModalShipment) return;
    setEventSaving(true);
    setEventError('');
    try {
      await addTrackingEventToShipment(eventsModalShipment, eventForm);
      setEventForm((prev) => ({ ...prev, description: '' }));
      onShipmentsChanged();
      showNotice('success', `Tracking timeline updated for ${eventsModalShipment.trackingNumber}.`);
    } catch (err) {
      setEventError(err instanceof Error ? err.message : 'Failed to add tracking event.');
    } finally {
      setEventSaving(false);
    }
  };

  const handleDeleteEvent = async (shipment: AdminShipment, eventId: number) => {
    try {
      await deleteTrackingEventFromShipment(shipment, eventId);
      onShipmentsChanged();
    } catch (err) {
      setEventError(err instanceof Error ? err.message : 'Could not remove tracking event.');
    }
  };

  const handleSaveLiveVideo = async (e: React.FormEvent, clearUrl = false) => {
    e.preventDefault();
    setVideoSaving(true);
    setVideoMessage('');
    const payload = clearUrl ? { ...videoForm, url: '' } : videoForm;
    try {
      const updatedConfig = await saveLiveVideoConfig(payload);
      setVideoForm({
        url: updatedConfig.url,
        title: updatedConfig.title,
        location: updatedConfig.location,
        description: updatedConfig.description,
      });
      onLiveVideoUpdated(updatedConfig);
      showNotice(
        'success',
        updatedConfig.url
          ? 'Live video stream link updated on homepage.'
          : 'Live video stream disconnected.'
      );
    } catch (err) {
      setVideoMessage(err instanceof Error ? err.message : 'Could not save live video settings.');
    } finally {
      setVideoSaving(false);
    }
  };

  // --- AUTHENTICATION GATE ---
  if (!authReady) {
    return (
      <main className="min-h-[calc(100vh-4rem)] bg-slate-50 flex items-center justify-center px-4 py-12">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Verifying administrator session...
        </div>
      </main>
    );
  }

  if (!currentUser || !isAuthorizedAdmin) {
    return (
      <main className="min-h-[calc(100vh-4rem)] bg-slate-50 flex items-center justify-center px-4 py-12 pb-24">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#0B2A6F] flex items-center justify-center mb-5">
            {currentUser ? <ShieldAlert className="w-6 h-6 text-red-600" /> : <Lock className="w-6 h-6" />}
          </div>

          <h1 className="text-2xl font-bold text-[#0B2A6F]">
            Administrator Sign In
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Authorized dispatch administrators only. Sign in with your verified Google administrator
            account (<span className="font-mono text-xs text-slate-800">{BOOTSTRAP_ADMIN_EMAIL}</span>)
            to manage shipments and live camera links.
          </p>

          {authError && (
            <div className="mt-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
              {authError}
            </div>
          )}

          <div className="mt-6 space-y-3">
            {!currentUser ? (
              <button
                type="button"
                disabled={signingIn}
                onClick={handleGoogleSignIn}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0B2A6F] hover:bg-[#133B94] disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                {signingIn ? 'Opening Google Sign-In...' : 'Sign In with Google'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 font-semibold text-sm transition-colors cursor-pointer"
              >
                Sign Out &amp; Switch Account
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }

  const filteredShipments = shipments.filter((s) => {
    const matchesStatus = statusFilter === 'ALL' || s.currentStatus === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      s.trackingNumber.toLowerCase().includes(q) ||
      s.packageId.toLowerCase().includes(q) ||
      s.receiverName.toLowerCase().includes(q) ||
      s.receiverCity.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 pb-24 md:pb-16">
      {/* Admin Top Workspace Bar */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" />
              <span>Private Dispatch Console · {currentUser.email}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#0B2A6F] mt-0.5">
              Administrator Dashboard
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTab('shipments')}
                className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === 'shipments'
                    ? 'bg-white text-[#0B2A6F] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Truck className="w-4 h-4" />
                <span>Shipments</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('video')}
                className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === 'video'
                    ? 'bg-white text-[#0B2A6F] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Video className="w-4 h-4" />
                <span>Live Video</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {bannerNotice && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm font-medium flex items-center justify-between gap-3 ${
              bannerNotice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{bannerNotice.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setBannerNotice(null)}
              className="p-1 rounded hover:bg-black/5 cursor-pointer"
              aria-label="Dismiss message"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* TAB 1: SHIPMENTS MANAGER */}
        {activeTab === 'shipments' && (
          <section className="space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-col sm:flex-row gap-3 flex-1">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search tracking #, package ID, receiver, city..."
                    className="w-full min-h-[44px] pl-10 pr-4 py-2 text-base sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by shipment status"
                  className="min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                >
                  <option value="ALL">All Statuses ({shipments.length})</option>
                  {SHIPMENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={openCreateModal}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#F96302] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create New Shipment</span>
              </button>
            </div>

            {loadingShipments ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                Loading Firestore shipment records...
              </div>
            ) : filteredShipments.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
                <p className="text-base font-semibold text-slate-900">No matching shipments found</p>
                <p className="text-sm text-slate-500 mt-1">
                  Create a new shipment record or adjust your search filter.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredShipments.map((s) => (
                  <article
                    key={s.trackingNumber}
                    className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="w-20 h-16 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0">
                        {s.packageImage ? (
                          <img
                            src={s.packageImage}
                            alt={s.packageDescription}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-400">
                            <Camera className="w-5 h-5" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                          <span className="font-mono font-bold text-sm text-[#0B2A6F] tabular-nums">
                            {s.trackingNumber}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="font-mono text-slate-600 tabular-nums">{s.packageId}</span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              s.isDemo ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          >
                            {s.isDemo ? 'Sample Demo' : 'Genuine Delivery'}
                          </span>
                        </div>

                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {s.packageDescription} ({s.packageWeight})
                        </p>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                          <span>
                            Receiver: <strong className="text-slate-800">{s.receiverName}</strong> ({s.receiverPhone})
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span>
                            {s.receiverCity}, {s.receiverState} {s.receiverPostalCode}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs pt-0.5">
                          <span className="font-semibold text-[#EA580C]">
                            Status: {s.currentStatus}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-slate-600">Location: {s.currentLocation}</span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            Est. {s.estimatedDeliveryDate}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                      <button
                        type="button"
                        onClick={() => onViewPublicTracking(s.trackingNumber)}
                        className="min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Public</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEventsModal(s)}
                        className="min-h-[42px] px-3 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-semibold text-[#0B2A6F] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        <span>Update Status &amp; History</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(s)}
                        className="min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      {confirmDeleteTracking === s.trackingNumber ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteShipment(s.trackingNumber)}
                            className="min-h-[42px] px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-semibold text-white cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTracking(null)}
                            className="min-h-[42px] px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTracking(s.trackingNumber)}
                          className="min-h-[42px] min-w-[42px] px-2.5 py-2 rounded-lg border border-slate-200 hover:border-red-200 hover:bg-red-50 text-slate-500 hover:text-red-600 inline-flex items-center justify-center cursor-pointer"
                          aria-label={`Delete shipment ${s.trackingNumber}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: LIVE VIDEO SETTINGS */}
        {activeTab === 'video' && (
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 max-w-3xl">
            <h2 className="text-xl font-bold text-[#0B2A6F]">
              Manage Live Video Stream Link
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Connect a genuine authorized camera stream (YouTube Live, Vimeo Live, Twitch embed, or
              direct HTTPS MP4/WebM camera stream). Leave the URL blank to show the offline state.
            </p>

            <form onSubmit={(e) => handleSaveLiveVideo(e, false)} className="mt-6 space-y-5">
              <div>
                <label htmlFor="video-url" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Live Video Embed Link (HTTPS)
                </label>
                <input
                  id="video-url"
                  type="url"
                  value={videoForm.url}
                  onChange={(e) => setVideoForm((prev) => ({ ...prev, url: e.target.value }))}
                  placeholder="https://www.youtube.com/watch?v=... or https://..."
                  className="w-full min-h-[48px] px-3.5 py-2.5 text-base sm:text-sm font-mono border border-slate-300 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  YouTube and Vimeo links are automatically converted to secure embed players.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="video-title" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Stream Title
                  </label>
                  <input
                    id="video-title"
                    type="text"
                    value={videoForm.title}
                    onChange={(e) => setVideoForm((prev) => ({ ...prev, title: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label htmlFor="video-location" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Camera / Facility Location
                  </label>
                  <input
                    id="video-location"
                    type="text"
                    value={videoForm.location}
                    onChange={(e) => setVideoForm((prev) => ({ ...prev, location: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="video-desc" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Stream Description
                </label>
                <textarea
                  id="video-desc"
                  rows={2}
                  value={videoForm.description}
                  onChange={(e) => setVideoForm((prev) => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              {videoMessage && (
                <p className="text-sm text-red-600 font-medium" role="alert">
                  {videoMessage}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={videoSaving}
                  className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#F96302] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {videoSaving ? 'Saving...' : 'Save Live Video Settings'}
                </button>
                {videoForm.url && (
                  <button
                    type="button"
                    disabled={videoSaving}
                    onClick={(e) => handleSaveLiveVideo(e, true)}
                    className="min-h-[48px] px-5 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Disconnect Stream
                  </button>
                )}
              </div>
            </form>
          </section>
        )}
      </div>

      {/* CREATE / EDIT SHIPMENT MODAL */}
      {shipmentModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingShipment ? 'Edit shipment record' : 'Create new shipment record'}
        >
          <div className="bg-white w-full sm:max-w-3xl max-h-[92vh] rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-[#0B2A6F]">
                {editingShipment ? 'Edit Shipment Record' : 'Create New Shipment'}
              </h2>
              <button
                type="button"
                onClick={() => setShipmentModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveShipment} className="overflow-y-auto p-5 sm:p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Record Classification</p>
                  <p className="text-xs text-slate-500">
                    Actual customer shipments should remain set to Genuine Delivery.
                  </p>
                </div>
                <div className="inline-flex p-1 rounded-lg bg-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setShipmentForm((p) => ({ ...p, isDemo: false }))}
                    className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      !shipmentForm.isDemo ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Genuine Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setShipmentForm((p) => ({ ...p, isDemo: true }))}
                    className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      shipmentForm.isDemo ? 'bg-white text-amber-700 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Sample Demo
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-sm font-bold text-[#0B2A6F] border-b border-slate-100 pb-2">
                  Package Information
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tracking Number *
                    </label>
                    <input
                      type="text"
                      required
                      value={shipmentForm.trackingNumber}
                      onChange={(e) =>
                        setShipmentForm((p) => ({ ...p, trackingNumber: e.target.value.toUpperCase() }))
                      }
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Package ID *
                    </label>
                    <input
                      type="text"
                      required
                      value={shipmentForm.packageId}
                      onChange={(e) => setShipmentForm((p) => ({ ...p, packageId: e.target.value }))}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Package Picture
                  </label>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <div className="w-32 h-24 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center">
                      {shipmentForm.packageImage ? (
                        <img
                          src={shipmentForm.packageImage}
                          alt="Package preview"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Camera className="w-6 h-6 text-slate-400" />
                      )}
                    </div>
                    <div className="space-y-2 flex-1 w-full">
                      <div className="flex flex-wrap gap-2">
                        <label className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B2A6F] hover:bg-[#133B94] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
                          <Upload className="w-4 h-4" />
                          <span>{uploadingPhoto ? 'Compressing...' : 'Upload Package Photo'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handlePhotoUpload}
                            className="sr-only"
                          />
                        </label>
                        {shipmentForm.packageImage && (
                          <button
                            type="button"
                            onClick={() => setShipmentForm((p) => ({ ...p, packageImage: '' }))}
                            className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 cursor-pointer"
                          >
                            Remove Photo
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        Accepts PNG, JPEG, or WebP from Android camera or device gallery.
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Package Description *
                  </label>
                  <input
                    type="text"
                    required
                    value={shipmentForm.packageDescription}
                    onChange={(e) =>
                      setShipmentForm((p) => ({ ...p, packageDescription: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Package Weight *
                    </label>
                    <input
                      type="text"
                      required
                      value={shipmentForm.packageWeight}
                      onChange={(e) => setShipmentForm((p) => ({ ...p, packageWeight: e.target.value }))}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Shipment Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={shipmentForm.shipmentDate}
                      onChange={(e) => setShipmentForm((p) => ({ ...p, shipmentDate: e.target.value }))}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-sm font-bold text-[#0B2A6F] border-b border-slate-100 pb-2">
                  Receiver Information (Full details private; masked on public view)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Receiver Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={shipmentForm.receiverName}
                      onChange={(e) => setShipmentForm((p) => ({ ...p, receiverName: e.target.value }))}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Receiver Phone Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={shipmentForm.receiverPhone}
                      onChange={(e) => setShipmentForm((p) => ({ ...p, receiverPhone: e.target.value }))}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Delivery Street Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={shipmentForm.receiverAddress}
                    onChange={(e) => setShipmentForm((p) => ({ ...p, receiverAddress: e.target.value }))}
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">City *</label>
                    <input
                      type="text"
                      required
                      value={shipmentForm.receiverCity}
                      onChange={(e) => setShipmentForm((p) => ({ ...p, receiverCity: e.target.value }))}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">State *</label>
                    <input
                      type="text"
                      required
                      value={shipmentForm.receiverState}
                      onChange={(e) => setShipmentForm((p) => ({ ...p, receiverState: e.target.value }))}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Postal Code *
                    </label>
                    <input
                      type="text"
                      required
                      value={shipmentForm.receiverPostalCode}
                      onChange={(e) =>
                        setShipmentForm((p) => ({ ...p, receiverPostalCode: e.target.value }))
                      }
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-sm font-bold text-[#0B2A6F] border-b border-slate-100 pb-2">
                  Delivery Information
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Current Shipment Status *
                    </label>
                    <select
                      value={shipmentForm.currentStatus}
                      onChange={(e) =>
                        setShipmentForm((p) => ({
                          ...p,
                          currentStatus: e.target.value as ShipmentStatus,
                        }))
                      }
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl"
                    >
                      {SHIPMENT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Estimated Delivery Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={shipmentForm.estimatedDeliveryDate}
                      onChange={(e) =>
                        setShipmentForm((p) => ({ ...p, estimatedDeliveryDate: e.target.value }))
                      }
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Current Shipment Location *
                  </label>
                  <input
                    type="text"
                    required
                    value={shipmentForm.currentLocation}
                    onChange={(e) => setShipmentForm((p) => ({ ...p, currentLocation: e.target.value }))}
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Delivery Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={shipmentForm.deliveryInstructions}
                    onChange={(e) =>
                      setShipmentForm((p) => ({ ...p, deliveryInstructions: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              {formError && (
                <p className="text-sm text-red-600 font-medium" role="alert">
                  {formError}
                </p>
              )}

              <div className="pt-2 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShipmentModalOpen(false)}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSaving}
                  className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#F96302] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {formSaving
                    ? 'Saving...'
                    : editingShipment
                    ? 'Save Changes'
                    : 'Create Shipment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UPDATE STATUS & TRACKING HISTORY MODAL */}
      {eventsModalShipment && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Manage shipment status and tracking events"
        >
          <div className="bg-white w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div>
                <p className="text-xs font-mono text-slate-500">{eventsModalShipment.trackingNumber}</p>
                <h2 className="text-lg font-bold text-[#0B2A6F]">
                  Update Status &amp; Add Tracking Event
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEventsModalShipmentId(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-5 sm:p-6 space-y-6">
              <form onSubmit={handleAddEvent} className="space-y-4 bg-slate-50 rounded-2xl border border-slate-200 p-4 sm:p-5">
                <h3 className="text-sm font-bold text-slate-900">Log New Checkpoint Event</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Milestone Status *
                    </label>
                    <select
                      value={eventForm.status}
                      onChange={(e) =>
                        setEventForm((p) => ({ ...p, status: e.target.value as ShipmentStatus }))
                      }
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-xl"
                    >
                      {SHIPMENT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Facility / Scan Location *
                    </label>
                    <input
                      type="text"
                      required
                      value={eventForm.location}
                      onChange={(e) => setEventForm((p) => ({ ...p, location: e.target.value }))}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
                    <input
                      type="date"
                      required
                      value={eventForm.eventDate}
                      onChange={(e) => setEventForm((p) => ({ ...p, eventDate: e.target.value }))}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono bg-white border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Time *</label>
                    <input
                      type="time"
                      required
                      value={eventForm.eventTime}
                      onChange={(e) => setEventForm((p) => ({ ...p, eventTime: e.target.value }))}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono bg-white border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status Description *
                  </label>
                  <input
                    type="text"
                    required
                    value={eventForm.description}
                    onChange={(e) => setEventForm((p) => ({ ...p, description: e.target.value }))}
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-xl"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer min-h-[36px]">
                    <input
                      type="checkbox"
                      checked={eventForm.syncShipmentStatus}
                      onChange={(e) =>
                        setEventForm((p) => ({ ...p, syncShipmentStatus: e.target.checked }))
                      }
                      className="w-4 h-4 rounded accent-[#EA580C]"
                    />
                    <span>Update shipment&apos;s current status &amp; location</span>
                  </label>

                  <label className="inline-flex items-center gap-2 cursor-pointer min-h-[36px]">
                    <input
                      type="checkbox"
                      checked={eventForm.isEstimated}
                      onChange={(e) =>
                        setEventForm((p) => ({ ...p, isEstimated: e.target.checked }))
                      }
                      className="w-4 h-4 rounded accent-[#1D4ED8]"
                    />
                    <span>Mark as estimated milestone</span>
                  </label>
                </div>

                {eventError && (
                  <p className="text-sm text-red-600 font-medium" role="alert">
                    {eventError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={eventSaving}
                  className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#F96302] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {eventSaving ? 'Saving Event...' : 'Add Tracking Event'}
                </button>
              </form>

              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Recorded Timeline ({eventsModalShipment.events.length})
                </h3>
                <div className="space-y-2.5">
                  {eventsModalShipment.events.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-xl border border-slate-200 p-3.5 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-[#0B2A6F]">{ev.status}</span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {ev.eventDate} {ev.eventTime}
                          </span>
                          {ev.isEstimated && (
                            <span className="text-amber-700 font-medium">· Estimated</span>
                          )}
                        </div>
                        <p className="text-xs font-medium text-slate-700 mt-0.5">{ev.location}</p>
                        <p className="text-xs text-slate-600 mt-0.5">{ev.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(eventsModalShipment, ev.id)}
                        className="min-h-[38px] min-w-[38px] rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 flex items-center justify-center shrink-0 cursor-pointer"
                        aria-label="Delete tracking event"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
