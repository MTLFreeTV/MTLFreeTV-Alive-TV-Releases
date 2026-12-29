import React, { useState, useEffect } from 'react';
import { Shield, X, Settings2, ArrowRight, Eye, EyeOff, Heart, Gift } from 'lucide-react';

export interface InterstitialAdConfig {
  enabled: boolean;
  bannerEnabled: boolean;
  chartboostAppId: string;
  chartboostAppSignature: string;
  chartboostLocation: string;
  chartboostBannerLocation: string;
  chartboostRewardedLocation: string;
  rewardedDurationSeconds: number;
  customAdTagUrl: string;
  customBannerTagUrl: string;
  customRewardedTagUrl: string;
  cooldownMinutes: number; // 0 = show every time VPN is clicked
  countdownSeconds: number;
}

export const DEFAULT_AD_CONFIG: InterstitialAdConfig = {
  enabled: true,
  bannerEnabled: true,
  chartboostAppId: '',
  chartboostAppSignature: '',
  chartboostLocation: 'VPN_Gate',
  chartboostBannerLocation: 'Player_Banner',
  chartboostRewardedLocation: 'Help_Us_Reward',
  rewardedDurationSeconds: 30,
  customAdTagUrl: '',
  customBannerTagUrl: '',
  customRewardedTagUrl: '',
  cooldownMinutes: 0,
  countdownSeconds: 5,
};

interface VpnInterstitialAdModalProps {
  isOpen: boolean;
  mode?: 'interstitial' | 'rewarded';
  initialShowSettings?: boolean;
  config: InterstitialAdConfig;
  onUpdateConfig: (next: InterstitialAdConfig) => void;
  onContinueToVpn: () => void;
  onClaimReward?: () => void;
  onCancel: () => void;
}

export const VpnInterstitialAdModal: React.FC<VpnInterstitialAdModalProps> = ({
  isOpen,
  mode = 'interstitial',
  initialShowSettings = false,
  config,
  onUpdateConfig,
  onContinueToVpn,
  onClaimReward,
  onCancel,
}) => {
  const isRewarded = mode === 'rewarded';
  const totalSeconds = isRewarded
    ? Math.max(5, config.rewardedDurationSeconds || 30)
    : Math.max(1, config.countdownSeconds || 5);

  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [showSettings, setShowSettings] = useState(initialShowSettings);
  const [showSignature, setShowSignature] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSecondsLeft(initialShowSettings ? 0 : totalSeconds);
    setShowSettings(initialShowSettings);
  }, [isOpen, initialShowSettings, totalSeconds]);

  useEffect(() => {
    if (!isOpen || showSettings || secondsLeft <= 0) return;
    const timer = setTimeout(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [isOpen, showSettings, secondsLeft]);

  if (!isOpen) return null;

  const canDismiss = secondsLeft <= 0;
  const hasChartboostCredentials = Boolean(
    config.chartboostAppId.trim() && config.chartboostAppSignature.trim()
  );

  return (
    <div
      className="fixed inset-0 z-[60] bg-zinc-950 flex flex-col text-zinc-100"
      role="dialog"
      aria-modal="true"
      aria-label="Chartboost Interstitial before VPN"
    >
      {/* Top Ad Bar */}
      <div className="px-6 py-4 border-b border-zinc-800/80 flex items-center justify-between gap-4 bg-zinc-950">
        <div className="flex items-center gap-3 text-xs text-zinc-400 min-w-0">
          <span className="font-medium text-zinc-200 whitespace-nowrap">Advertisement</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">
            {isRewarded ? 'Chartboost Rewarded Video' : 'Chartboost Interstitial'}
          </span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="hidden sm:inline font-mono text-zinc-500 truncate">
            {isRewarded
              ? config.chartboostRewardedLocation || 'Help_Us_Reward'
              : config.chartboostLocation || 'VPN_Gate'}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-white hover:bg-zinc-900 border border-zinc-800 flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Chartboost Settings</span>
          </button>

          {canDismiss ? (
            <button
              type="button"
              onClick={isRewarded && onClaimReward ? onClaimReward : onContinueToVpn}
              className="min-h-[40px] px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {isRewarded ? (
                <>
                  <Gift className="w-3.5 h-3.5" />
                  <span>Claim 2h Ad-Free Reward</span>
                </>
              ) : (
                <>
                  <span>Continue to VPN</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          ) : (
            <span className="px-3.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 font-mono tabular-nums whitespace-nowrap">
              {isRewarded ? `Reward in ${secondsLeft}s` : `Continue in ${secondsLeft}s`}
            </span>
          )}

          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-900 transition-colors"
            title="Cancel and return"
            aria-label="Close ad and cancel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Full-Screen Interstitial Stage */}
      <div className="flex-1 flex items-center justify-center p-6 overflow-y-auto relative">
        {showSettings ? (
          <div className="w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Chartboost Interstitial Configuration</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Configure your Chartboost App ID, App Signature, and VPN placement location.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="text-xs text-emerald-400 hover:text-emerald-300 font-medium"
              >
                Done
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <label className="flex items-center justify-between py-1 cursor-pointer">
                <div>
                  <span className="font-medium text-white block">Show Full-Screen Ad on VPN Click</span>
                  <span className="text-[11px] text-zinc-400">
                    Triggers Chartboost Interstitial ({config.chartboostLocation || 'VPN_Gate'}) before VPN
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={config.enabled}
                  onChange={() => onUpdateConfig({ ...config, enabled: !config.enabled })}
                  className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between py-1 cursor-pointer">
                <div>
                  <span className="font-medium text-white block">Show Banner Below Non-Fullscreen Player</span>
                  <span className="text-[11px] text-zinc-400">
                    Displays Chartboost Banner ({config.chartboostBannerLocation || 'Player_Banner'}) and auto-hides in fullscreen
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={config.bannerEnabled !== false}
                  onChange={() =>
                    onUpdateConfig({ ...config, bannerEnabled: config.bannerEnabled === false })
                  }
                  className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                />
              </label>

              <div>
                <label className="block text-zinc-300 font-medium mb-1">Chartboost App ID</label>
                <input
                  type="text"
                  value={config.chartboostAppId}
                  onChange={(e) => onUpdateConfig({ ...config, chartboostAppId: e.target.value })}
                  placeholder="e.g. 64a1b2c3d4e5f60001234567"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-zinc-300 font-medium mb-1">Chartboost App Signature</label>
                <div className="relative">
                  <input
                    type={showSignature ? 'text' : 'password'}
                    value={config.chartboostAppSignature}
                    onChange={(e) =>
                      onUpdateConfig({ ...config, chartboostAppSignature: e.target.value })
                    }
                    placeholder="Enter your Chartboost App Signature"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-3 pr-9 py-2 font-mono text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignature((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                    title={showSignature ? 'Hide signature' : 'Show signature'}
                  >
                    {showSignature ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <p className="text-[11px] text-zinc-500 mt-1">
                  Find both in Chartboost Dashboard → Apps → App Settings. Also set them in your Android <code className="text-zinc-300">local.properties</code> before building the APK.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-zinc-300 font-medium mb-1">Interstitial Location</label>
                  <input
                    type="text"
                    value={config.chartboostLocation}
                    onChange={(e) =>
                      onUpdateConfig({ ...config, chartboostLocation: e.target.value })
                    }
                    placeholder="VPN_Gate"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-zinc-300 font-medium mb-1">Banner Location</label>
                  <input
                    type="text"
                    value={config.chartboostBannerLocation || 'Player_Banner'}
                    onChange={(e) =>
                      onUpdateConfig({ ...config, chartboostBannerLocation: e.target.value })
                    }
                    placeholder="Player_Banner"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-zinc-300 font-medium mb-1">Rewarded Location</label>
                  <input
                    type="text"
                    value={config.chartboostRewardedLocation || 'Help_Us_Reward'}
                    onChange={(e) =>
                      onUpdateConfig({ ...config, chartboostRewardedLocation: e.target.value })
                    }
                    placeholder="Help_Us_Reward"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-300 font-medium mb-1">Interstitial Frequency Cap</label>
                  <select
                    value={config.cooldownMinutes}
                    onChange={(e) =>
                      onUpdateConfig({ ...config, cooldownMinutes: Number(e.target.value) })
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value={0}>Every VPN click (Demo / Test)</option>
                    <option value={3}>Once every 3 minutes</option>
                    <option value={5}>Once every 5 minutes</option>
                    <option value={15}>Once every 15 minutes</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-300 font-medium mb-1">Rewarded Ad Length</label>
                  <select
                    value={config.rewardedDurationSeconds || 30}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        rewardedDurationSeconds: Number(e.target.value),
                      })
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value={15}>15 seconds (Quick Preview)</option>
                    <option value={30}>30 seconds (Standard Rewarded)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-300 font-medium mb-1">
                    Optional Web Interstitial URL
                  </label>
                  <input
                    type="url"
                    value={config.customAdTagUrl}
                    onChange={(e) => onUpdateConfig({ ...config, customAdTagUrl: e.target.value })}
                    placeholder="https://…/interstitial"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-zinc-300 font-medium mb-1">
                    Optional Web Banner URL
                  </label>
                  <input
                    type="url"
                    value={config.customBannerTagUrl || ''}
                    onChange={(e) =>
                      onUpdateConfig({ ...config, customBannerTagUrl: e.target.value })
                    }
                    placeholder="https://…/banner"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (isRewarded ? config.customRewardedTagUrl : config.customAdTagUrl)?.trim() ? (
          <div className="w-full max-w-4xl h-[70vh] rounded-2xl overflow-hidden border border-zinc-800 bg-black">
            <iframe
              src={(isRewarded ? config.customRewardedTagUrl : config.customAdTagUrl).trim()}
              title={isRewarded ? 'Sponsored Rewarded Advertisement' : 'Sponsored Interstitial Advertisement'}
              sandbox="allow-scripts allow-popups allow-same-origin"
              className="w-full h-full border-0"
            />
          </div>
        ) : (
          <div className="w-full max-w-2xl border border-zinc-800 rounded-2xl bg-zinc-900/70 p-10 text-center space-y-6">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
              {isRewarded ? <Heart className="w-7 h-7" /> : <Shield className="w-7 h-7" />}
            </div>

            <div className="space-y-2 max-w-md mx-auto">
              <p className="text-xs text-zinc-400">
                {isRewarded
                  ? `Chartboost Rewarded Video · Location: ${config.chartboostRewardedLocation || 'Help_Us_Reward'}`
                  : `Chartboost Full-Screen Interstitial · Location: ${config.chartboostLocation || 'VPN_Gate'}`}
              </p>
              <h2 className="text-2xl font-semibold text-white text-balance">
                {isRewarded
                  ? 'Thank You for Supporting Alive TV!'
                  : 'Sponsored Full-Screen Placement Before VPN Access'}
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                {isRewarded
                  ? 'Watch this full 30-second Chartboost Rewarded video to help keep Alive TV free and unlock 2 hours of ad-free streaming (no player banner or VPN interstitial).'
                  : 'On Android & Amazon Fire TV, the Chartboost SDK pre-caches and plays your live full-screen interstitial video before opening the VPN switcher.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-5 pt-2 text-xs text-zinc-400 border-t border-zinc-800">
              <span>
                App ID:{' '}
                <strong className="font-mono text-zinc-200">
                  {hasChartboostCredentials
                    ? `${config.chartboostAppId.slice(0, 8)}...`
                    : 'Not set yet'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {isRewarded ? (
                  <>
                    Reward:{' '}
                    <strong className="text-emerald-400">2 Hours Ad-Free</strong>
                  </>
                ) : (
                  <>
                    Cooldown:{' '}
                    <strong className="text-zinc-200">
                      {config.cooldownMinutes === 0
                        ? 'Every click'
                        : `${config.cooldownMinutes} min`}
                    </strong>
                  </>
                )}
              </span>
            </div>

            <div className="pt-2 flex items-center justify-center gap-3">
              {canDismiss ? (
                <button
                  type="button"
                  onClick={isRewarded && onClaimReward ? onClaimReward : onContinueToVpn}
                  className="min-h-[48px] px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors"
                >
                  {isRewarded ? (
                    <>
                      <Gift className="w-4 h-4" />
                      <span>Claim 2 Hours Ad-Free &amp; Return</span>
                    </>
                  ) : (
                    <>
                      <span>Continue to VPN Switcher</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              ) : (
                <div className="w-72 space-y-2">
                  <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-1000 ease-linear"
                      style={{
                        width: `${Math.round(
                          ((totalSeconds - secondsLeft) / Math.max(1, totalSeconds)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                  <p className="text-xs text-zinc-400 font-mono tabular-nums">
                    {isRewarded
                      ? `Reward unlocks in ${secondsLeft}s (closing early skips reward)`
                      : `Unlocking VPN panel in ${secondsLeft}s...`}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
