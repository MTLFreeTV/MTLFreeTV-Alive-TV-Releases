import React, { useState } from 'react';
import {
  X,
  RefreshCw,
  Activity,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Sparkles,
  Filter,
  Check,
  KeyRound,
} from 'lucide-react';
import { Country, SavedPlaylistProfile, ValidationSummary } from '../types/iptv';
import { PlaylistStorage } from '../utils/playlistStorage';

interface RevalidateModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCountry: Country;
  activeProfile: SavedPlaylistProfile | null;
  customSourceUrl?: string;
  onRevalidateSource: () => Promise<void>;
  onRunHealthScan: () => Promise<void>;
  validationSummary: ValidationSummary;
  hideOfflineChannels: boolean;
  onToggleHideOffline: () => void;
  autoRevalidateInterval: number; // in minutes (0 = disabled)
  onChangeAutoRevalidateInterval: (mins: number) => void;
  lastSyncTimestamp: number | null;
}

export const RevalidateModal: React.FC<RevalidateModalProps> = ({
  isOpen,
  onClose,
  selectedCountry,
  activeProfile,
  customSourceUrl,
  onRevalidateSource,
  onRunHealthScan,
  validationSummary,
  hideOfflineChannels,
  onToggleHideOffline,
  autoRevalidateInterval,
  onChangeAutoRevalidateInterval,
  lastSyncTimestamp,
}) => {
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncSuccess, setSyncSuccess] = useState(false);

  if (!isOpen) return null;

  const isUserSource = Boolean(activeProfile) || Boolean(customSourceUrl);

  const sourceDisplay = activeProfile
    ? PlaylistStorage.sanitizeDisplayUrl(activeProfile.url)
    : customSourceUrl
    ? PlaylistStorage.sanitizeDisplayUrl(customSourceUrl)
    : `https://iptv-org.github.io/iptv/countries/${selectedCountry.code}.m3u`;

  const canRefetchRemote = activeProfile
    ? Boolean(activeProfile.url && activeProfile.authMode !== 'local_file')
    : true;

  const handleSyncClick = async () => {
    setIsSyncing(true);
    setSyncSuccess(false);
    try {
      await onRevalidateSource();
      setSyncSuccess(true);
      setTimeout(() => setSyncSuccess(false), 3000);
    } finally {
      setIsSyncing(false);
    }
  };

  const healthPercent =
    validationSummary.totalChecked > 0
      ? Math.round(
          ((validationSummary.onlineCount + validationSummary.slowCount) /
            validationSummary.totalChecked) *
            100
        )
      : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-zinc-900 border border-zinc-700/80 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Source Revalidation &amp; Health</h3>
              <p className="text-[11px] text-zinc-400">
                Refresh live feeds &amp; verify broadcast stream connectivity
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 flex-1 overflow-y-auto space-y-4 text-xs">
          {/* Active Source Card */}
          <div className="p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400 font-medium flex items-center gap-1.5 min-w-0">
                {!isUserSource && <span>{selectedCountry.flag}</span>}
                {isUserSource && <KeyRound className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                <span>{isUserSource ? 'Active Playlist:' : 'Active Feed:'}</span>
                <span className="text-white font-semibold truncate">
                  {activeProfile?.name || selectedCountry.name}
                </span>
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-emerald-400 shrink-0">
                {isUserSource ? 'USER PLAYLIST' : 'LIVE REPOSITORY'}
              </span>
            </div>

            <div className="text-[11px] font-mono text-zinc-400 bg-zinc-900/90 p-2 rounded-lg break-all border border-zinc-800/80">
              {sourceDisplay}
              {activeProfile?.username && (
                <span className="block text-emerald-400/90 mt-1">
                  Authenticated user: {activeProfile.username}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3 text-zinc-400" />
                {lastSyncTimestamp
                  ? `Last refreshed: ${new Date(lastSyncTimestamp).toLocaleTimeString()}`
                  : 'Not synced yet'}
              </span>
              <span className="text-zinc-400">
                {isUserSource ? 'Fetches a fresh copy directly from source' : 'Bypasses server & browser cache'}
              </span>
            </div>
          </div>

          {/* Action Buttons: Sync & Scan */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Sync Playlist Button */}
                <button
                  onClick={handleSyncClick}
                  disabled={!canRefetchRemote || isSyncing || validationSummary.isValidating}
                  className={`p-3 rounded-xl border flex flex-col justify-between text-left transition-all relative overflow-hidden disabled:opacity-50 ${
                    syncSuccess
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-white'
                      : 'bg-zinc-950/70 hover:bg-zinc-800/60 border-zinc-700/60 text-zinc-200 hover:border-zinc-500'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-1">
                    <span className="font-semibold text-xs flex items-center gap-1.5 text-white">
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-emerald-400' : 'text-emerald-400'}`}
                      />
                      Re-fetch Source
                    </span>
                    {syncSuccess && <Check className="w-4 h-4 text-emerald-400" />}
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-tight">
                    {canRefetchRemote
                      ? 'Pull latest M3U updates, newly added channels, and revised URLs directly from the host.'
                      : 'Local imported files cannot be re-fetched remotely.'}
                  </p>
                </button>

                {/* Health Scan Button */}
                <button
                  onClick={onRunHealthScan}
                  disabled={validationSummary.isValidating || isSyncing}
                  className={`p-3 rounded-xl border flex flex-col justify-between text-left transition-all ${
                    validationSummary.isValidating
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                      : 'bg-zinc-950/70 hover:bg-zinc-800/60 border-zinc-700/60 text-zinc-200 hover:border-zinc-500'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-1">
                    <span className="font-semibold text-xs flex items-center gap-1.5 text-white">
                      <Activity
                        className={`w-3.5 h-3.5 ${
                          validationSummary.isValidating ? 'animate-pulse text-emerald-400' : 'text-emerald-400'
                        }`}
                      />
                      Probe Stream Health
                    </span>
                    {validationSummary.isValidating && (
                      <span className="text-[10px] font-mono text-emerald-400 animate-pulse">
                        {validationSummary.progressPercent}%
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-tight">
                    Ping each stream in real-time to detect online, delayed, or unreachable broadcasts.
                  </p>
                </button>
              </div>

              {/* Health Scan Progress & Stats */}
              {(validationSummary.totalChecked > 0 || validationSummary.isValidating) && (
                <div className="p-3.5 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      Health Scan Telemetry
                    </span>
                    {healthPercent !== null && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        {healthPercent}% Operational
                      </span>
                    )}
                  </div>

                  {validationSummary.isValidating && (
                    <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                        style={{ width: `${validationSummary.progressPercent}%` }}
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800">
                      <div className="flex items-center justify-center gap-1 text-emerald-400 font-bold text-sm">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {validationSummary.onlineCount}
                      </div>
                      <span className="text-[10px] text-zinc-500">Fast &lt;800ms</span>
                    </div>

                    <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800">
                      <div className="flex items-center justify-center gap-1 text-amber-400 font-bold text-sm">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {validationSummary.slowCount}
                      </div>
                      <span className="text-[10px] text-zinc-500">Slow / Delayed</span>
                    </div>

                    <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800">
                      <div className="flex items-center justify-center gap-1 text-rose-400 font-bold text-sm">
                        <XCircle className="w-3.5 h-3.5" />
                        {validationSummary.offlineCount}
                      </div>
                      <span className="text-[10px] text-zinc-500">Unreachable</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Filtering & Automation Toggles */}
              <div className="space-y-3 pt-1">
                <label className="flex items-center justify-between p-3 rounded-xl bg-zinc-950/70 border border-zinc-800/80 cursor-pointer hover:border-zinc-700 transition-colors">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-zinc-900 flex items-center justify-center text-zinc-400">
                      <Filter className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <span className="font-semibold text-white block">
                        Hide Offline / Unreachable Channels
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        Only display streams confirmed to be active right now
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={hideOfflineChannels}
                    onChange={onToggleHideOffline}
                    className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                  />
                </label>

                <div className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-white block">Auto-Sync Schedule</span>
                      <span className="text-[11px] text-zinc-400">
                        Periodically recheck configured source in background
                      </span>
                    </div>
                    <select
                      value={autoRevalidateInterval}
                      onChange={(e) => onChangeAutoRevalidateInterval(Number(e.target.value))}
                      className="bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-emerald-500"
                    >
                      <option value={0}>Manual Only</option>
                      <option value={15}>Every 15 minutes</option>
                      <option value={30}>Every 30 minutes</option>
                      <option value={60}>Every 1 hour</option>
                    </select>
                  </div>
                </div>
              </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-zinc-800 bg-zinc-950/60 flex items-center justify-between">
          <span className="text-[11px] text-zinc-500">
            {isUserSource
              ? 'Syncs directly from your configured playlist URL'
              : 'Source updates upstream automatically on GitHub'}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-medium text-xs transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
