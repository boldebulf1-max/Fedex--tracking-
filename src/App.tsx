import { useCallback, useEffect, useState } from 'react';
import { Navbar, type ActiveRoute } from './components/Navbar';
import { HomePage } from './components/HomePage';
import { TrackingPage } from './components/TrackingPage';
import { AdminDashboard } from './components/AdminDashboard';
import {
  fetchDemoShipments,
  fetchLiveVideoConfig,
  fetchPublicShipment,
} from './lib/shipmentsService';
import type { DemoShipmentSummary, LiveVideoConfig, PublicShipment } from './types/shipment';

function extractInitialRoute(): { route: ActiveRoute; trackingNumber: string } {
  const path = window.location.pathname;
  const hash = window.location.hash;
  const params = new URLSearchParams(window.location.search);

  if (hash === '#/admin' || path === '/admin' || path === '/admin/') {
    return { route: 'admin', trackingNumber: '' };
  }

  const queryTrack = params.get('track')?.trim();
  if (queryTrack) {
    return { route: 'track', trackingNumber: queryTrack };
  }

  const shortMatch = /^\/(?:t|track)\/([^/]+)\/?$/i.exec(path);
  if (shortMatch && shortMatch[1]) {
    return { route: 'track', trackingNumber: decodeURIComponent(shortMatch[1]) };
  }

  if (path === '/track' || path === '/track/') {
    return { route: 'track', trackingNumber: '' };
  }

  return { route: 'home', trackingNumber: '' };
}

export default function App() {
  const [initialState] = useState(extractInitialRoute);
  const [activeRoute, setActiveRoute] = useState<ActiveRoute>(initialState.route);

  const [demoShipments, setDemoShipments] = useState<DemoShipmentSummary[]>([]);
  const [liveVideo, setLiveVideo] = useState<LiveVideoConfig | null>(null);
  const [liveVideoLoading, setLiveVideoLoading] = useState(true);

  const [trackingQuery, setTrackingQuery] = useState<string>(initialState.trackingNumber);
  const [trackedShipment, setTrackedShipment] = useState<PublicShipment | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState('');

  const fetchPublicBootData = useCallback(async () => {
    try {
      const [demos, video] = await Promise.all([
        fetchDemoShipments(),
        fetchLiveVideoConfig(),
      ]);
      setDemoShipments(demos);
      setLiveVideo(video);
    } catch {
      // Non-fatal fallback
    } finally {
      setLiveVideoLoading(false);
    }
  }, []);

  const performTrackingLookup = useCallback(async (rawNumber: string) => {
    const trimmed = rawNumber.trim();
    if (!trimmed) return;

    setTrackingQuery(trimmed);
    setActiveRoute('track');
    setTrackingLoading(true);
    setTrackingError('');
    setTrackedShipment(null);

    const nextUrl = `/t/${encodeURIComponent(trimmed)}`;
    window.history.replaceState({}, '', nextUrl);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const shipment = await fetchPublicShipment(trimmed);
      if (!shipment) {
        setTrackingError(
          "We couldn't find a shipment with that tracking number. Please check the number and try again."
        );
        return;
      }
      setTrackedShipment(shipment);
    } catch {
      setTrackingError(
        "We couldn't find a shipment with that tracking number. Please check the number and try again."
      );
    } finally {
      setTrackingLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPublicBootData();
    if (initialState.route === 'track' && initialState.trackingNumber) {
      performTrackingLookup(initialState.trackingNumber);
    }
  }, [fetchPublicBootData, initialState.route, initialState.trackingNumber, performTrackingLookup]);

  const handleNavigate = (route: ActiveRoute, sectionId?: string) => {
    setActiveRoute(route);

    if (route === 'admin') {
      window.history.replaceState({}, '', '/admin');
    } else if (route === 'track') {
      const path = trackingQuery ? `/t/${encodeURIComponent(trackingQuery)}` : '/track';
      window.history.replaceState({}, '', path);
    } else {
      window.history.replaceState({}, '', '/');
    }

    if (route === 'home' && sectionId) {
      requestAnimationFrame(() => {
        setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }, 40);
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        activeRoute={activeRoute}
        onNavigate={handleNavigate}
      />

      {activeRoute === 'home' && (
        <HomePage
          demoShipments={demoShipments}
          liveVideo={liveVideo}
          liveVideoLoading={liveVideoLoading}
          onTrackSubmit={performTrackingLookup}
        />
      )}

      {activeRoute === 'track' && (
        <TrackingPage
          key={trackingQuery}
          initialQuery={trackingQuery}
          shipment={trackedShipment}
          loading={trackingLoading}
          errorMessage={trackingError}
          onTrackSubmit={performTrackingLookup}
          onBackHome={() => handleNavigate('home')}
        />
      )}

      {activeRoute === 'admin' && (
        <AdminDashboard
          onViewPublicTracking={(trackingNumber) => performTrackingLookup(trackingNumber)}
          onLiveVideoUpdated={(config) => setLiveVideo(config)}
          onShipmentsChanged={fetchPublicBootData}
        />
      )}
    </div>
  );
}
