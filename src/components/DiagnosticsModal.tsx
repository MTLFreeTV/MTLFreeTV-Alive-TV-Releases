import React, { useState, useEffect } from 'react';
import {
  X,
  Activity,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  MinusCircle,
  Gauge,
  Play,
  Loader2,
  Wifi,
  Shield,
  Sparkles,
} from 'lucide-react';
import { Channel, SavedPlaylistProfile } from '../types/iptv';
import { NetworkStatusInfo, VpnProfileConfig } from './NetworkVpnModal';
import { recommendVpnCountry, VpnCountrySuggestion } from '../utils/vpnCountryRecommender';

interface DiagnosticStage {
  id: string;
  name: string;
  status: 'pass' | 'warn' | 'blocked' | 'skipped';
  latencyMs: number;
  summary: string;
  detail: string;
}

interface DiagnosticResult {
  testedUrl: string;
  hostname: string;
  port: number;
  resolvedIp: string;
  blockedAtStage: string | null;
  strength: 'excellent' | 'good' | 'fair' | 'poor' | 'blocked';
  speedMbps: number;
  verdict: string;
  recommendation: string;
  stages: DiagnosticStage[];
  testedAt: number;
}

interface DiagnosticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedChannel: Channel | null;
  savedProfiles: SavedPlaylistProfile[];
  networkInfo: NetworkStatusInfo | null;
  vpnProfiles: VpnProfileConfig[];
  pinnedVpnCountries: string[];
  onOpenVpn: () => void;
  onApplySuggestedVpn: (suggestion: VpnCountrySuggestion) => void;
}

export const DiagnosticsModal: React.FC<DiagnosticsModalProps> = ({
  isOpen,
  onClose,
  selectedChannel,
  savedProfiles,
  networkInfo,
  vpnProfiles,
  pinnedVpnCountries,
  onOpenVpn,
  onApplySuggestedVpn,
}) => {
  const [targetUrl, setTargetUrl] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState<DiagnosticResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      const defaultUrl =
        selectedChannel?.streamUrl ||
        savedProfiles.find((p) => p.url)?.url ||
        'https://iptv-org.github.io/iptv/countries/us.m3u';
      setTargetUrl(defaultUrl);
    }
  }, [isOpen, selectedChannel, savedProfiles]);

  if (!isOpen) return null;

  const runDiagnostics = async (overrideUrl?: string) => {
    const urlToTest = (overrideUrl ?? targetUrl).trim();
    if (!urlToTest) return;
    setIsRunning(true);
    setErrorMsg(null);
    setResult(null);

    try {
      const res = await fetch('/api/diagnose-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlToTest }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'Diagnostic test failed.');
      } else {
        setResult(data);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while running diagnostics.');
    } finally {
      setIsRunning(false);
    }
  };

  const renderStageIcon = (status: DiagnosticStage['status']) => {
    switch (status) {
      case 'pass':
        return <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />;
      case 'warn':
        return <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />;
      case 'blocked':
        return <XCircle className="w-5 h-5 text-rose-400 shrink-0" />;
      case 'skipped':
        return <MinusCircle className="w-5 h-5 text-zinc-500 shrink-0" />;
    }
  };

  const getStrengthBars = (strength: DiagnosticResult['strength']) => {
    switch (strength) {
      case 'excellent':
        return { count: 4, label: 'Excellent (4K Ready)', color: 'bg-emerald-400', text: 'text-emerald-400' };
      case 'good':
        return { count: 3, label: 'Good (HD Ready)', color: 'bg-emerald-400', text: 'text-emerald-400' };
      case 'fair':
        return { count: 2, label: 'Fair (Throttled)', color: 'bg-amber-400', text: 'text-amber-400' };
      case 'poor':
        return { count: 1, label: 'Poor / Slow', color: 'bg-rose-400', text: 'text-rose-400' };
      default:
        return { count: 0, label: 'Blocked', color: 'bg-rose-500', text: 'text-rose-400' };
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-zinc-900 border border-zinc-700/80 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Gauge className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Connection &amp; ISP Blockage Diagnostics
              </h3>
              <p className="text-xs text-zinc-400">
                Pinpoints DNS blocks, IP/port firewalls, carrier DPI resets, geo-blocks &amp; stream speed
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            aria-label="Close diagnostics"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 flex-1 overflow-y-auto space-y-5">
          {/* Target URL + Quick Picks */}
          <div className="space-y-3">
            <label className="block text-xs font-bold text-zinc-300">
              Stream or IPTV Server URL to Test
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="url"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="https://stream-or-provider-url..."
                className="flex-1 min-h-[48px] bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-2.5 text-sm font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                disabled={isRunning || !targetUrl.trim()}
                onClick={() => runDiagnostics()}
                className="min-h-[48px] px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shrink-0 transition-colors"
              >
                {isRunning ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Play className="w-4 h-4 fill-white" />
                )}
                <span>{isRunning ? 'Testing 5 Stages...' : 'Run Blockage Test'}</span>
              </button>
            </div>

            {/* Quick pick targets */}
            <div className="flex flex-wrap items-center gap-2">
              {selectedChannel && (
                <button
                  type="button"
                  onClick={() => {
                    setTargetUrl(selectedChannel.streamUrl);
                    runDiagnostics(selectedChannel.streamUrl);
                  }}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  Test Current Channel: {selectedChannel.name.slice(0, 24)}
                </button>
              )}
              {savedProfiles
                .filter((p) => p.url)
                .slice(0, 2)
                .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setTargetUrl(p.url!);
                      runDiagnostics(p.url!);
                    }}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 transition-colors"
                  >
                    Test Server: {p.name}
                  </button>
                ))}
            </div>
          </div>

          {errorMsg && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm flex items-center gap-2.5">
              <XCircle className="w-5 h-5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Running Indicator */}
          {isRunning && (
            <div className="p-8 rounded-2xl bg-zinc-950/70 border border-zinc-800 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-emerald-400 animate-spin mx-auto" />
              <p className="text-sm font-bold text-white">Probing DNS, TCP Port, TLS/DPI, HTTP &amp; Throughput Speed...</p>
              <p className="text-xs text-zinc-400">Checking each stage to locate any carrier blockage</p>
            </div>
          )}

          {/* Results Dashboard */}
          {result && !isRunning && (
            <div className="space-y-4">
              {/* Verdict & Speed Strength Summary */}
              <div
                className={`p-5 rounded-2xl border space-y-4 ${
                  result.blockedAtStage
                    ? 'bg-rose-500/10 border-rose-500/35'
                    : result.strength === 'poor' || result.strength === 'fair'
                    ? 'bg-amber-500/10 border-amber-500/35'
                    : 'bg-emerald-500/10 border-emerald-500/35'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    {result.blockedAtStage ? (
                      <ShieldAlert className="w-7 h-7 text-rose-400 shrink-0 mt-0.5" />
                    ) : (
                      <ShieldCheck className="w-7 h-7 text-emerald-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <h4 className="text-base font-bold text-white">{result.verdict}</h4>
                      <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                        {result.recommendation}
                      </p>
                    </div>
                  </div>

                  {/* Speed & Signal Strength Meter */}
                  {(() => {
                    const barInfo = getStrengthBars(result.strength);
                    return (
                      <div className="px-4 py-3 rounded-xl bg-zinc-950/80 border border-zinc-800 shrink-0 min-w-[165px]">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-[11px] font-semibold text-zinc-400 flex items-center gap-1">
                            <Wifi className="w-3.5 h-3.5" /> Signal
                          </span>
                          <div className="flex items-end gap-1 h-4">
                            {[1, 2, 3, 4].map((lvl) => (
                              <span
                                key={lvl}
                                className={`w-1.5 rounded-sm ${
                                  lvl <= barInfo.count ? barInfo.color : 'bg-zinc-700'
                                }`}
                                style={{ height: `${lvl * 25}%` }}
                              />
                            ))}
                          </div>
                        </div>
                        <p className={`text-lg font-extrabold font-mono tabular-nums ${barInfo.text}`}>
                          {result.blockedAtStage ? 'BLOCKED' : `${result.speedMbps} Mbps`}
                        </p>
                        <p className="text-[11px] text-zinc-400">{barInfo.label}</p>
                      </div>
                    );
                  })()}
                </div>

                {(() => {
                  const suggestion = recommendVpnCountry({
                    channel: selectedChannel,
                    streamUrl: result.testedUrl,
                    blockedAtStage: result.blockedAtStage,
                    strength: result.strength,
                    networkInfo,
                    vpnProfiles,
                    pinnedCountries: pinnedVpnCountries,
                  });
                  const needsVpn = Boolean(
                    result.blockedAtStage || result.strength === 'poor' || result.strength === 'fair'
                  );

                  return (
                    <div className="pt-2 space-y-3">
                      {suggestion && (
                        <div className="p-3.5 rounded-xl bg-zinc-950/85 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span className="text-2xl leading-none shrink-0 mt-0.5">{suggestion.flag}</span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                                  <Sparkles className="w-3.5 h-3.5" />
                                  Suggested VPN Country: {suggestion.countryName}
                                </span>
                                {suggestion.matchingProfileId && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-semibold">
                                    Profile Ready
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-zinc-300 mt-0.5 leading-relaxed">
                                {suggestion.reason}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onApplySuggestedVpn(suggestion)}
                            className="min-h-[46px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-2 shrink-0 transition-colors"
                          >
                            <Shield className="w-4 h-4" />
                            <span>
                              {suggestion.matchingProfileId
                                ? `Switch VPN to ${suggestion.countryName}`
                                : `Use ${suggestion.countryName} VPN`}
                            </span>
                          </button>
                        </div>
                      )}

                      {needsVpn && !suggestion && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenVpn();
                          }}
                          className="min-h-[46px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors"
                        >
                          <Shield className="w-4 h-4" />
                          <span>Bypass Block with VPN</span>
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* 5-Stage Pipeline Breakdown */}
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                  <span>5-Stage Blockage Breakdown ({result.hostname}:{result.port})</span>
                </p>

                <div className="divide-y divide-zinc-800/80 border border-zinc-800 rounded-2xl bg-zinc-950/60 overflow-hidden">
                  {result.stages.map((stage) => (
                    <div
                      key={stage.id}
                      className={`p-4 flex items-start justify-between gap-4 ${
                        stage.status === 'blocked' ? 'bg-rose-500/8' : ''
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        {renderStageIcon(stage.status)}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-white">{stage.name}</span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                                stage.status === 'pass'
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : stage.status === 'warn'
                                  ? 'bg-amber-500/15 text-amber-400'
                                  : stage.status === 'blocked'
                                  ? 'bg-rose-500/15 text-rose-400'
                                  : 'bg-zinc-800 text-zinc-400'
                              }`}
                            >
                              {stage.summary}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-400 mt-1 leading-relaxed">{stage.detail}</p>
                        </div>
                      </div>

                      {stage.latencyMs > 0 && (
                        <span className="font-mono tabular-nums text-xs text-zinc-400 shrink-0">
                          {stage.latencyMs}ms
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
