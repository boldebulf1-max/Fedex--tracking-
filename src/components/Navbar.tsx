import React from 'react';
import { Home, PackageSearch, Phone, Video } from 'lucide-react';
import { FedexLogo } from './FedexLogo';

export type ActiveRoute = 'home' | 'track' | 'admin';

interface NavbarProps {
  activeRoute: ActiveRoute;
  onNavigate: (route: ActiveRoute, sectionId?: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeRoute,
  onNavigate,
}) => {
  return (
    <>
      {/* Desktop & Mobile Top Header (3-zone contract) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600 rounded-md cursor-pointer"
            aria-label="Fedex Home"
          >
            <FedexLogo size="md" />
          </button>

          {/* Zone 2: 4 clean single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => onNavigate('home', 'track-hero')}
              className={`py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-[#0B2A6F] ${
                activeRoute === 'home' ? 'text-[#0B2A6F] font-semibold' : ''
              }`}
            >
              Track Package
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home', 'services-section')}
              className="py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-[#0B2A6F]"
            >
              Services
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home', 'live-video-section')}
              className="py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-[#0B2A6F]"
            >
              Live Video
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home', 'contact-footer')}
              className="py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-[#0B2A6F]"
            >
              Contact
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            {activeRoute === 'admin' ? (
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#0B2A6F] text-white hover:bg-[#133B94] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
              >
                Visitor Site
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (activeRoute === 'home') {
                    const input = document.getElementById('hero-tracking-input');
                    input?.focus();
                    document.getElementById('track-hero')?.scrollIntoView({ behavior: 'smooth' });
                  } else {
                    onNavigate('home', 'track-hero');
                  }
                }}
                className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#EA580C] text-white hover:bg-[#F96302] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
              >
                Track Now
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (Android-friendly thumb zone, visitor routes only) */}
      {activeRoute !== 'admin' && (
        <nav
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-[env(safe-area-inset-bottom)]"
          aria-label="Mobile navigation"
        >
          <div className="grid grid-cols-4 h-14">
            <button
              type="button"
              onClick={() => onNavigate('home', 'track-hero')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                activeRoute === 'home' ? 'text-[#EA580C]' : 'text-slate-600'
              }`}
            >
              <Home className="w-5 h-5" />
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('track')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                activeRoute === 'track' ? 'text-[#EA580C]' : 'text-slate-600'
              }`}
            >
              <PackageSearch className="w-5 h-5" />
              <span>Track</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home', 'live-video-section')}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-600 hover:text-[#0B2A6F] transition-colors cursor-pointer"
            >
              <Video className="w-5 h-5" />
              <span>Live</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home', 'contact-footer')}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-600 hover:text-[#0B2A6F] transition-colors cursor-pointer"
            >
              <Phone className="w-5 h-5" />
              <span>Contact</span>
            </button>
          </div>
        </nav>
      )}
    </>
  );
};
