import React, { useState } from 'react';
import { ArrowRight, Mail, MapPin, Phone, Search, Shield, Clock, Truck } from 'lucide-react';
import type { DemoShipmentSummary, LiveVideoConfig } from '../types/shipment';
import { LiveVideoPlayer } from './LiveVideoPlayer';
import { FedexLogo } from './FedexLogo';

interface HomePageProps {
  demoShipments: DemoShipmentSummary[];
  liveVideo: LiveVideoConfig | null;
  liveVideoLoading: boolean;
  onTrackSubmit: (trackingNumber: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  demoShipments,
  liveVideo,
  liveVideoLoading,
  onTrackSubmit,
}) => {
  const [trackingInput, setTrackingInput] = useState('');
  const [inputError, setInputError] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = trackingInput.trim();
    if (!trimmed) {
      setInputError('Please enter a tracking number.');
      return;
    }
    setInputError('');
    onTrackSubmit(trimmed);
  };

  return (
    <main>
      {/* Hero & Primary Package Tracking Section */}
      <section id="track-hero" className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Left Column: Proposition + Tracking Form */}
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs sm:text-sm font-semibold text-[#1D4ED8] tracking-wide mb-3">
                Express Air &amp; Ground Courier Network
              </p>

              <h1
                className="font-display font-bold tracking-tight text-[#0B2A6F] leading-[1.08] text-balance"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)' }}
              >
                Reliable package delivery with clear, step-by-step tracking.
              </h1>

              <p className="mt-4 text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
                Enter your Fedex tracking number to inspect package details, verified scan milestones,
                delivery instructions, and protected destination status in real time.
              </p>

              {/* Large Package Tracking Input Box */}
              <form onSubmit={handleSubmit} className="mt-8" noValidate>
                <label htmlFor="hero-tracking-input" className="block text-sm font-semibold text-slate-800 mb-2">
                  Track a Shipment
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search
                      className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="hero-tracking-input"
                      type="text"
                      value={trackingInput}
                      onChange={(e) => {
                        setTrackingInput(e.target.value);
                        if (inputError) setInputError('');
                      }}
                      placeholder="Enter tracking number (e.g. FDX-8841-2026-DEMO)"
                      autoComplete="off"
                      spellCheck={false}
                      className="w-full min-h-[52px] pl-11 pr-4 py-3 text-base font-mono text-slate-900 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
                    />
                  </div>
                  <button
                    type="submit"
                    className="min-h-[52px] px-7 py-3 rounded-xl bg-[#EA580C] hover:bg-[#F96302] active:scale-[0.99] text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
                  >
                    <span>Track</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {inputError && (
                  <p className="mt-2 text-sm text-red-600 font-medium" role="alert">
                    {inputError}
                  </p>
                )}
              </form>

              {/* Sample Demonstration Numbers */}
              {demoShipments.length > 0 && (
                <div className="mt-6 pt-5 border-t border-slate-100">
                  <p className="text-xs font-medium text-slate-500 mb-2.5">
                    Sample demonstration tracking numbers (for preview):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {demoShipments.map((demo) => (
                      <button
                        key={demo.trackingNumber}
                        type="button"
                        onClick={() => onTrackSubmit(demo.trackingNumber)}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:border-[#1D4ED8] hover:bg-blue-50/50 text-left transition-colors cursor-pointer"
                      >
                        <span className="block font-mono text-xs font-semibold text-[#0B2A6F] tabular-nums">
                          {demo.trackingNumber}
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          {demo.currentStatus} · Sample Demo
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Hero Logistics Hub Photography */}
            <div className="lg:col-span-5 flex">
              <div className="relative w-full min-h-[260px] lg:min-h-[420px] rounded-2xl overflow-hidden bg-slate-900 border border-slate-200">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_courier_hub_1796134430973.jpg"
                    alt="Fedex express parcel logistics sorting facility and delivery fleet at twilight"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#0B2A6F] to-slate-900 text-white">
                    <Truck className="w-12 h-12 text-orange-400 mb-3" />
                    <p className="font-display font-semibold text-lg">Fedex Express Sortation Hub</p>
                    <p className="text-xs text-slate-300 mt-1">Regional Air &amp; Ground Dispatch</p>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent text-white">
                  <p className="text-xs font-medium text-orange-300">Memphis Central Sortation</p>
                  <p className="text-sm font-semibold mt-0.5">
                    Overnight Linehaul &amp; Final-Mile Courier Dispatch
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities Section */}
      <section id="services-section" className="py-14 sm:py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B2A6F] text-balance">
              Built for transparent dispatch and recipient privacy
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
              Every parcel moves through barcoded scan checkpoints managed by verified dispatch staff.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1 bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center mb-5">
                  <Truck className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  01. Verified Checkpoint Scans
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Each milestone—from label creation and hub arrival to final-mile van loading—is
                  logged with exact date, time, and facility location.
                </p>
              </div>
              <p className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500">
                Direct database sync · Instant customer lookup
              </p>
            </div>

            <div className="lg:col-span-1 bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#EA580C] flex items-center justify-center mb-5">
                  <Clock className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  02. Visual Package Inspection
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Dispatchers attach intake parcel photographs, verified weight, and special
                  handling notes so shippers and receivers stay aligned.
                </p>
              </div>
              <p className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500">
                Photographic intake verification · Clear delivery notes
              </p>
            </div>

            <div className="lg:col-span-1 bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0B2A6F] flex items-center justify-center mb-5">
                  <Shield className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  03. Protected Receiver Privacy
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Public tracking pages automatically mask personal phone numbers and street
                  details while confirming city, state, and postal destination.
                </p>
              </div>
              <p className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500">
                Server-enforced PII masking · Role-restricted admin access
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Live Video Section */}
      <LiveVideoPlayer
        config={liveVideo}
        loading={liveVideoLoading}
      />

      {/* Footer with Company Contact Information */}
      <footer id="contact-footer" className="bg-white border-t border-slate-200 pb-20 md:pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-slate-200">
            <div className="md:col-span-5">
              <FedexLogo size="md" />
              <p className="mt-3 text-sm text-slate-600 max-w-sm leading-relaxed">
                Independent express parcel logistics, regional freight consolidation, and
                transparent shipment tracking for businesses and individuals.
              </p>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-sm text-slate-600">
              <h3 className="font-semibold text-slate-900 mb-3">Company Contact</h3>
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#EA580C] mt-0.5 shrink-0" />
                <span>450 Express Way, Suite 200, Memphis, TN 38118</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                <span className="tabular-nums">+1 (800) 555-0199 · Mon–Sat 06:00–21:00 CT</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                <span>support@fedex-courier.example</span>
              </p>
            </div>

            <div className="md:col-span-3 space-y-2 text-sm">
              <h3 className="font-semibold text-slate-900 mb-3">Quick Links</h3>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-slate-600 hover:text-[#0B2A6F] transition-colors cursor-pointer py-1"
                >
                  Track a Shipment
                </button>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    document.getElementById('live-video-section')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="text-slate-600 hover:text-[#0B2A6F] transition-colors cursor-pointer py-1"
                >
                  Live Warehouse Video
                </button>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    document.getElementById('services-section')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="text-slate-600 hover:text-[#0B2A6F] transition-colors cursor-pointer py-1"
                >
                  Shipping Services
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
            <p>&copy; {new Date().getFullYear()} Fedex Express Logistics. All rights reserved.</p>
            <p>Privacy-protected public shipment tracking</p>
          </div>
        </div>
      </footer>
    </main>
  );
};
