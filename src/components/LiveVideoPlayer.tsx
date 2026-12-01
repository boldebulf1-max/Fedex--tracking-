import React from 'react';
import { ExternalLink, MapPin, Radio, VideoOff } from 'lucide-react';
import type { LiveVideoConfig } from '../types/shipment';

interface LiveVideoPlayerProps {
  config: LiveVideoConfig | null;
  loading: boolean;
}

export const LiveVideoPlayer: React.FC<LiveVideoPlayerProps> = ({
  config,
  loading,
}) => {
  const hasStream = Boolean(config && config.streamType !== 'none' && config.embedUrl);

  return (
    <section
      id="live-video-section"
      className="py-14 sm:py-20 bg-slate-900 text-white border-y border-slate-800"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider uppercase text-orange-400 mb-2">
              Operations Transparency
            </p>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
              Live Video
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-slate-300 leading-relaxed">
              {config?.description ||
                'Live stream space for real-time warehouse sorting and outbound dispatch monitoring.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-300">
            <span className="inline-flex items-center gap-2">
              <MapPin className="w-4 h-4 text-orange-400 shrink-0" />
              <span>{config?.location || 'Memphis Regional Hub · Bay 04'}</span>
            </span>
            {hasStream ? (
              <span className="inline-flex items-center gap-2 text-emerald-400 font-medium">
                <Radio className="w-4 h-4 shrink-0" />
                <span>Live Broadcast Active</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 text-slate-400">
                <VideoOff className="w-4 h-4 shrink-0" />
                <span>Stream Offline</span>
              </span>
            )}
          </div>
        </div>

        {/* Professional Video Player Frame */}
        <div className="rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 shadow-2xl">
          <div className="relative aspect-video w-full bg-slate-950">
            {loading ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-sm text-slate-400">Checking live stream availability...</div>
              </div>
            ) : hasStream && config ? (
              config.streamType === 'video' ? (
                <video
                  key={config.embedUrl}
                  src={config.embedUrl}
                  controls
                  playsInline
                  autoPlay
                  muted
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <iframe
                  key={config.embedUrl}
                  src={config.embedUrl}
                  title={config.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              )
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center px-6 py-10 text-center bg-[radial-gradient(circle_at_top,_rgba(29,78,216,0.18),_transparent_60%)]">
                <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mb-4">
                  <VideoOff className="w-6 h-6 text-orange-400" />
                </div>
                <h3 className="text-lg sm:text-xl font-semibold text-white">
                  Live Dispatch Feed Currently Offline
                </h3>
                <p className="mt-2 max-w-md text-xs sm:text-sm text-slate-400 leading-relaxed">
                  This player only broadcasts genuine live warehouse and dispatch camera feeds when
                  an active stream is running. Please check back during active dispatch hours.
                </p>
              </div>
            )}
          </div>

          <div className="px-4 sm:px-6 py-3.5 bg-slate-900/90 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-300">
              <span className="font-semibold text-white">
                {config?.title || 'Central Dispatch & Sorting Bay'}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400">
                {hasStream ? 'Live Dispatch Feed Connected' : 'Broadcast Offline'}
              </span>
            </div>

            {hasStream && config?.url && (
              <a
                href={config.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-orange-400 hover:text-orange-300 font-medium whitespace-nowrap shrink-0"
              >
                <span>Open source stream</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
