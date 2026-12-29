import React, { useEffect, useState } from 'react';
import { Settings2, Megaphone } from 'lucide-react';
import { InterstitialAdConfig } from './VpnInterstitialAdModal';

interface PlayerBannerAdProps {
  config: InterstitialAdConfig;
  onOpenAdSettings: () => void;
}

/**
 * Chartboost Banner Ad slot rendered below the video player
 * ONLY when the player is NOT in fullscreen mode.
 */
export const PlayerBannerAd: React.FC<PlayerBannerAdProps> = ({
  config,
  onOpenAdSettings,
}) => {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    () => Boolean(typeof document !== 'undefined' && document.fullscreenElement)
  );

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Never show banner ad in fullscreen or when disabled
  if (isFullscreen || config.bannerEnabled === false) {
    return null;
  }

  const locationName = config.chartboostBannerLocation?.trim() || 'Player_Banner';
  const hasAppId = Boolean(config.chartboostAppId?.trim());

  return (
    <div
      className="w-full bg-zinc-950 border-t border-zinc-800/80 px-4 py-2.5 shrink-0"
      aria-label="Chartboost Banner Advertisement"
    >
      {config.customBannerTagUrl?.trim() ? (
        <div className="w-full max-w-3xl mx-auto h-[60px] rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900">
          <iframe
            src={config.customBannerTagUrl.trim()}
            title="Sponsored Banner Ad"
            sandbox="allow-scripts allow-popups allow-same-origin"
            className="w-full h-full border-0"
          />
        </div>
      ) : (
        <div className="w-full max-w-3xl mx-auto min-h-[58px] px-4 py-2 rounded-xl bg-zinc-900/90 border border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
              <Megaphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-mono text-[10px] font-bold uppercase">
                  Ad
                </span>
                <span className="text-xs font-semibold text-white truncate">
                  Chartboost Banner · {locationName}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                {hasAppId
                  ? `Ready for Amazon / Android TV SDK (${config.chartboostAppId.slice(0, 8)}…) · Hidden automatically in fullscreen`
                  : 'Shown below non-fullscreen player · Auto-hides in fullscreen'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAdSettings}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors"
            title="Configure Chartboost Ad Locations"
          >
            <Settings2 className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Ad Settings</span>
          </button>
        </div>
      )}
    </div>
  );
};
