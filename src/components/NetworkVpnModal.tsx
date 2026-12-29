import React, { useState, useEffect } from 'react';
import {
  X,
  Shield,
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  Upload,
  Trash2,
  Lock,
  Globe,
  Sliders,
  Info,
  KeyRound,
  ExternalLink,
  Plus,
  Check,
  MapPin,
  Sparkles,
} from 'lucide-react';
import type { VpnCountrySuggestion } from '../utils/vpnCountryRecommender';

export interface VpnCountryOption {
  code: string;
  name: string;
  flag: string;
  keywords: string[];
}

export const VPN_COUNTRIES: VpnCountryOption[] = [
  { code: 'ca', name: 'Canada', flag: '🇨🇦', keywords: ['ca', 'can', 'canada', 'toronto', 'montreal', 'vancouver'] },
  { code: 'us', name: 'United States', flag: '🇺🇸', keywords: ['us', 'usa', 'united-states', 'nyc', 'la', 'miami', 'dallas', 'chicago', 'ashburn'] },
  { code: 'gb', name: 'United Kingdom', flag: '🇬🇧', keywords: ['uk', 'gb', 'gbr', 'britain', 'london', 'manchester'] },
  { code: 'de', name: 'Germany', flag: '🇩🇪', keywords: ['de', 'deu', 'germany', 'frankfurt', 'berlin', 'munich'] },
  { code: 'nl', name: 'Netherlands', flag: '🇳🇱', keywords: ['nl', 'nld', 'netherlands', 'amsterdam'] },
  { code: 'fr', name: 'France', flag: '🇫🇷', keywords: ['fr', 'fra', 'france', 'paris', 'marseille'] },
  { code: 'ch', name: 'Switzerland', flag: '🇨🇭', keywords: ['ch', 'che', 'swiss', 'switzerland', 'zurich'] },
  { code: 'se', name: 'Sweden', flag: '🇸🇪', keywords: ['se', 'swe', 'sweden', 'stockholm'] },
  { code: 'es', name: 'Spain', flag: '🇪🇸', keywords: ['es', 'esp', 'spain', 'madrid', 'barcelona'] },
  { code: 'it', name: 'Italy', flag: '🇮🇹', keywords: ['it', 'ita', 'italy', 'milan', 'rome'] },
  { code: 'jp', name: 'Japan', flag: '🇯🇵', keywords: ['jp', 'jpn', 'japan', 'tokyo', 'osaka'] },
  { code: 'au', name: 'Australia', flag: '🇦🇺', keywords: ['au', 'aus', 'australia', 'sydney', 'melbourne'] },
  { code: 'sg', name: 'Singapore', flag: '🇸🇬', keywords: ['sg', 'sgp', 'singapore'] },
  { code: 'br', name: 'Brazil', flag: '🇧🇷', keywords: ['br', 'bra', 'brazil', 'saopaulo'] },
];

export const DEFAULT_PINNED_VPN_COUNTRIES = ['ca', 'us', 'gb', 'de', 'nl', 'jp'];

export function getVpnCountry(code?: string): VpnCountryOption | undefined {
  if (!code) return undefined;
  const normalized = code.toLowerCase() === 'uk' ? 'gb' : code.toLowerCase();
  return VPN_COUNTRIES.find((c) => c.code === normalized);
}

export function detectCountryFromText(text: string): string | undefined {
  const tokens = text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  for (const country of VPN_COUNTRIES) {
    if (tokens.some((tok) => country.keywords.includes(tok))) {
      return country.code;
    }
  }
  return undefined;
}

export interface VpnProfileConfig {
  id: string;
  name: string;
  protocol: 'wireguard' | 'openvpn' | 'vpnhood';
  countryCode?: string;
  endpoint: string;
  dns?: string;
  allowedIps?: string;
  rawConfig: string;
  addedAt: number;
}

export interface NetworkStatusInfo {
  ip: string;
  city: string;
  country: string;
  countryCode: string;
  isp: string;
  likelyVpn: boolean;
  checkedAt: number;
}

interface NetworkVpnModalProps {
  isOpen: boolean;
  onClose: () => void;
  networkInfo: NetworkStatusInfo | null;
  isCheckingNetwork: boolean;
  onRefreshNetwork: () => Promise<void>;
  vpnProfiles: VpnProfileConfig[];
  activeVpnProfileId: string | null;
  onAddVpnProfile: (profile: VpnProfileConfig, selectImmediately?: boolean) => void;
  onSelectVpnProfile: (id: string | null) => void;
  onDeleteVpnProfile: (id: string) => void;
  pinnedCountries: string[];
  onTogglePinnedCountry: (code: string) => void;
  autoMatchCountry: boolean;
  onToggleAutoMatchCountry: () => void;
  killSwitchEnabled: boolean;
  onToggleKillSwitch: () => void;
  splitTunnelEnabled: boolean;
  onToggleSplitTunnel: () => void;
  suggestedVpn?: VpnCountrySuggestion | null;
}

function parseVpnConfig(fileName: string, raw: string, fallbackCountryCode?: string): VpnProfileConfig {
  const isWireGuard = raw.includes('[Interface]') || fileName.toLowerCase().endsWith('.conf');
  let endpoint = 'Configured in file';
  let dns: string | undefined;
  let allowedIps: string | undefined;

  if (isWireGuard) {
    const epMatch = raw.match(/^\s*Endpoint\s*=\s*(.+)$/im);
    const dnsMatch = raw.match(/^\s*DNS\s*=\s*(.+)$/im);
    const allowMatch = raw.match(/^\s*AllowedIPs\s*=\s*(.+)$/im);
    if (epMatch) endpoint = epMatch[1].trim();
    if (dnsMatch) dns = dnsMatch[1].trim();
    if (allowMatch) allowedIps = allowMatch[1].trim();
  } else {
    const remoteMatch = raw.match(/^\s*remote\s+([^\s]+)(?:\s+(\d+))?/im);
    if (remoteMatch) {
      endpoint = remoteMatch[2] ? `${remoteMatch[1]}:${remoteMatch[2]}` : remoteMatch[1];
    }
  }

  const detectedCode = detectCountryFromText(`${fileName} ${endpoint}`) || fallbackCountryCode;

  return {
    id: `vpn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: fileName.replace(/\.(conf|ovpn)$/i, '') || (isWireGuard ? 'WireGuard Profile' : 'OpenVPN Profile'),
    protocol: isWireGuard ? 'wireguard' : 'openvpn',
    countryCode: detectedCode,
    endpoint,
    dns,
    allowedIps,
    rawConfig: raw,
    addedAt: Date.now(),
  };
}

export const NetworkVpnModal: React.FC<NetworkVpnModalProps> = ({
  isOpen,
  onClose,
  networkInfo,
  isCheckingNetwork,
  onRefreshNetwork,
  vpnProfiles,
  activeVpnProfileId,
  onAddVpnProfile,
  onSelectVpnProfile,
  onDeleteVpnProfile,
  pinnedCountries,
  onTogglePinnedCountry,
  autoMatchCountry,
  onToggleAutoMatchCountry,
  killSwitchEnabled,
  onToggleKillSwitch,
  splitTunnelEnabled,
  onToggleSplitTunnel,
  suggestedVpn,
}) => {
  const [importMode, setImportMode] = useState<'vpnhood' | 'config'>('vpnhood');
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>(pinnedCountries[0] || 'ca');
  const [showCountryEditor, setShowCountryEditor] = useState(false);
  const [vpnHoodName, setVpnHoodName] = useState('');
  const [vpnHoodKey, setVpnHoodKey] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && !networkInfo) {
      onRefreshNetwork();
    }
  }, [isOpen, networkInfo, onRefreshNetwork]);

  if (!isOpen) return null;

  const activeProfile = vpnProfiles.find((p) => p.id === activeVpnProfileId) || null;
  const activeCountry = getVpnCountry(activeProfile?.countryCode);

  const handleConfigUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setImportError(null);
    setImportNotice(null);

    let importedCount = 0;
    files.forEach((file, idx) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = ev.target?.result as string;
        if (!text || text.trim().length < 10) {
          setImportError(`"${file.name}" does not look like a valid .conf or .ovpn profile.`);
          return;
        }
        const parsed = parseVpnConfig(file.name, text, files.length === 1 ? selectedCountryCode : undefined);
        onAddVpnProfile(parsed, idx === 0);
        if (parsed.countryCode && !pinnedCountries.includes(parsed.countryCode)) {
          onTogglePinnedCountry(parsed.countryCode);
        }
        importedCount++;
        if (importedCount === files.length) {
          setImportNotice(
            files.length > 1
              ? `Imported ${importedCount} country VPN profiles.`
              : `Saved "${parsed.name}"${parsed.countryCode ? ` (${getVpnCountry(parsed.countryCode)?.name})` : ''}.`
          );
        }
      };
      reader.readAsText(file);
    });
    e.target.value = '';
  };

  const handleAddVpnHoodKey = (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    setImportNotice(null);
    const trimmed = vpnHoodKey.trim();
    if (!/^(vh|vpnhood):\/\//i.test(trimmed)) {
      setImportError('Enter a valid VpnHood access key starting with vh:// or vpnhood://');
      return;
    }

    const country = getVpnCountry(selectedCountryCode);
    const profile: VpnProfileConfig = {
      id: `vh_${Date.now()}`,
      name: vpnHoodName.trim() || `${country ? country.name : 'VpnHood'} Server`,
      protocol: 'vpnhood',
      countryCode: selectedCountryCode,
      endpoint: trimmed.length > 42 ? `${trimmed.slice(0, 42)}...` : trimmed,
      rawConfig: trimmed,
      addedAt: Date.now(),
    };
    onAddVpnProfile(profile, true);
    if (!pinnedCountries.includes(selectedCountryCode)) {
      onTogglePinnedCountry(selectedCountryCode);
    }
    setImportNotice(`Saved VpnHood key for ${country?.flag || ''} ${country?.name || selectedCountryCode}.`);
    setVpnHoodName('');
    setVpnHoodKey('');
  };

  const handleCountryCardClick = (code: string) => {
    setSelectedCountryCode(code);
    setImportError(null);
    setImportNotice(null);
    const matchingProfile = vpnProfiles.find((p) => p.countryCode === code);
    if (matchingProfile) {
      onSelectVpnProfile(matchingProfile.id);
    } else {
      const c = getVpnCountry(code);
      setImportNotice(`No server saved for ${c?.name || code} yet — paste a VpnHood key or import a .conf/.ovpn below.`);
    }
  };

  const pinnedCountryObjs = pinnedCountries
    .map((code) => getVpnCountry(code))
    .filter((c): c is VpnCountryOption => Boolean(c));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-zinc-900 border border-zinc-700/80 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
                networkInfo?.likelyVpn || activeProfile
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                  : 'bg-zinc-800 border-zinc-700 text-zinc-300'
              }`}
            >
              {networkInfo?.likelyVpn || activeProfile ? (
                <ShieldCheck className="w-4 h-4" />
              ) : (
                <Shield className="w-4 h-4" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <span>Built-in VPN &amp; Country Switcher</span>
                {activeCountry && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    {activeCountry.flag} {activeCountry.code.toUpperCase()}
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-zinc-400">
                Assign multiple countries with VpnHood (vh://), WireGuard (.conf) &amp; OpenVPN (.ovpn)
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
          {/* Smart Suggested VPN Country */}
          {suggestedVpn && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="text-2xl leading-none shrink-0 mt-0.5">{suggestedVpn.flag}</span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Recommended Country: {suggestedVpn.countryName}</span>
                  </p>
                  <p className="text-[11px] text-zinc-300 mt-0.5 leading-relaxed">
                    {suggestedVpn.reason}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!pinnedCountries.includes(suggestedVpn.countryCode)) {
                    onTogglePinnedCountry(suggestedVpn.countryCode);
                  }
                  handleCountryCardClick(suggestedVpn.countryCode);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {suggestedVpn.matchingProfileId
                    ? `Switch to ${suggestedVpn.countryCode.toUpperCase()}`
                    : `Select ${suggestedVpn.countryCode.toUpperCase()}`}
                </span>
              </button>
            </div>
          )}

          {/* Live Exit Network Card */}
          <div className="p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-emerald-400" />
                Current Network Route
              </span>
              <button
                onClick={onRefreshNetwork}
                disabled={isCheckingNetwork}
                className="flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300 disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${isCheckingNetwork ? 'animate-spin' : ''}`} />
                <span>Recheck</span>
              </button>
            </div>

            {networkInfo ? (
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800">
                  <span className="text-zinc-500 block">Status</span>
                  <span
                    className={`font-semibold flex items-center gap-1 mt-0.5 ${
                      networkInfo.likelyVpn ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {networkInfo.likelyVpn ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" /> VPN / Relay Detected
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="w-3.5 h-3.5" /> Direct ISP Connection
                      </>
                    )}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800">
                  <span className="text-zinc-500 block">Exit IP</span>
                  <span className="font-mono text-zinc-200 mt-0.5 block truncate">{networkInfo.ip}</span>
                </div>
                <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800">
                  <span className="text-zinc-500 block">Location</span>
                  <span className="text-zinc-200 mt-0.5 block truncate">
                    {[networkInfo.city, networkInfo.country].filter(Boolean).join(', ') || 'Unknown'}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800">
                  <span className="text-zinc-500 block">Provider / ASN</span>
                  <span className="text-zinc-200 mt-0.5 block truncate">{networkInfo.isp}</span>
                </div>
              </div>
            ) : (
              <div className="py-3 text-center text-zinc-500">Checking network status...</div>
            )}
          </div>

          {/* Multi-Country Quick Switcher */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                Your VPN Countries ({pinnedCountryObjs.length})
              </span>
              <button
                type="button"
                onClick={() => setShowCountryEditor((v) => !v)}
                className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-medium"
              >
                <Plus className="w-3 h-3" />
                <span>{showCountryEditor ? 'Done Editing' : 'Choose Countries'}</span>
              </button>
            </div>

            {/* Customize pinned country shortlist */}
            {showCountryEditor && (
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
                <p className="text-[11px] text-zinc-400">
                  Toggle the countries you want in your quick-switch VPN list:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {VPN_COUNTRIES.map((country) => {
                    const isPinned = pinnedCountries.includes(country.code);
                    return (
                      <button
                        key={country.code}
                        type="button"
                        onClick={() => onTogglePinnedCountry(country.code)}
                        className={`px-2 py-1 rounded-lg text-[11px] border flex items-center gap-1 transition-colors ${
                          isPinned
                            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        <span>{country.flag}</span>
                        <span>{country.name}</span>
                        {isPinned && <Check className="w-3 h-3 text-emerald-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Country Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {pinnedCountryObjs.map((country) => {
                const profilesForCountry = vpnProfiles.filter((p) => p.countryCode === country.code);
                const hasProfile = profilesForCountry.length > 0;
                const isActiveCountry = activeProfile?.countryCode === country.code;
                const isSelectedSlot = selectedCountryCode === country.code;

                return (
                  <button
                    key={country.code}
                    type="button"
                    onClick={() => handleCountryCardClick(country.code)}
                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-1.5 ${
                      isActiveCountry
                        ? 'bg-emerald-500/15 border-emerald-500/60 ring-1 ring-emerald-500/30'
                        : isSelectedSlot
                        ? 'bg-zinc-800/80 border-zinc-600'
                        : 'bg-zinc-950/70 hover:bg-zinc-800/60 border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-base leading-none shrink-0">{country.flag}</span>
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-white block truncate">
                          {country.name}
                        </span>
                        <span
                          className={`text-[10px] block truncate ${
                            isActiveCountry
                              ? 'text-emerald-400 font-medium'
                              : hasProfile
                              ? 'text-zinc-400'
                              : 'text-zinc-600'
                          }`}
                        >
                          {isActiveCountry
                            ? 'Active'
                            : hasProfile
                            ? `${profilesForCountry.length} server${profilesForCountry.length > 1 ? 's' : ''}`
                            : 'Add key/file'}
                        </span>
                      </div>
                    </div>
                    {hasProfile && (
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isActiveCountry ? 'bg-emerald-400 animate-pulse' : 'bg-emerald-500/50'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Add VPN Profile for Selected Country */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                Assign Server / Key
              </span>
              <div className="flex p-0.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setImportMode('vpnhood');
                    setImportError(null);
                  }}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    importMode === 'vpnhood'
                      ? 'bg-emerald-600 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  VpnHood (vh://)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImportMode('config');
                    setImportError(null);
                  }}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    importMode === 'config'
                      ? 'bg-emerald-600 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  WireGuard / OpenVPN
                </button>
              </div>
            </div>

            {importMode === 'vpnhood' ? (
              <form
                onSubmit={handleAddVpnHoodKey}
                className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-medium text-zinc-300 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                    Add VpnHood Access Key
                  </label>
                  <a
                    href="https://github.com/vpnhood/vpnhood"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <span>VpnHood Docs</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={selectedCountryCode}
                    onChange={(e) => setSelectedCountryCode(e.target.value)}
                    className="bg-zinc-900 border border-zinc-700/80 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    {VPN_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={vpnHoodName}
                    onChange={(e) => setVpnHoodName(e.target.value)}
                    placeholder="Label (e.g. Toronto Node)"
                    className="bg-zinc-900 border border-zinc-700/80 rounded-lg px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <input
                  type="text"
                  value={vpnHoodKey}
                  onChange={(e) => setVpnHoodKey(e.target.value)}
                  placeholder="vh://eyJ... or vpnhood://..."
                  required
                  className="w-full bg-zinc-900 border border-zinc-700/80 rounded-lg px-3 py-2 text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
                />
                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-[10px] text-zinc-500">
                    Each country uses its own VpnHood server access key
                  </span>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold transition-colors shrink-0"
                  >
                    Save for {getVpnCountry(selectedCountryCode)?.flag}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-400">
                    Default country (auto-detected from filename if possible):
                  </span>
                  <select
                    value={selectedCountryCode}
                    onChange={(e) => setSelectedCountryCode(e.target.value)}
                    className="bg-zinc-950 border border-zinc-700/80 rounded-lg px-2 py-1 text-[11px] text-white focus:outline-none focus:border-emerald-500"
                  >
                    {VPN_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="border-2 border-dashed border-zinc-700 hover:border-emerald-500/70 rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer transition-colors bg-zinc-950/50 text-center">
                  <Upload className="w-6 h-6 text-emerald-400 mb-1.5" />
                  <span className="text-xs font-semibold text-zinc-200">
                    Import One or Multiple WireGuard (.conf) / OpenVPN (.ovpn) Files
                  </span>
                  <span className="text-[11px] text-zinc-500 mt-0.5">
                    Select multiple country files at once (e.g. ca-tor.conf, us-nyc.conf, uk-lon.conf)
                  </span>
                  <input
                    type="file"
                    multiple
                    accept=".conf,.ovpn,text/plain"
                    onChange={handleConfigUpload}
                    className="hidden"
                  />
                </label>
              </div>
            )}

            {importError && <p className="text-[11px] text-rose-400">{importError}</p>}
            {importNotice && <p className="text-[11px] text-emerald-400">{importNotice}</p>}

            {/* Saved VPN Profiles List */}
            {vpnProfiles.length > 0 && (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {vpnProfiles.map((prof) => {
                  const isActive = prof.id === activeVpnProfileId;
                  const profCountry = getVpnCountry(prof.countryCode);
                  return (
                    <div
                      key={prof.id}
                      onClick={() => onSelectVpnProfile(isActive ? null : prof.id)}
                      className={`p-2.5 rounded-xl border cursor-pointer flex items-center justify-between gap-2 transition-all ${
                        isActive
                          ? 'bg-emerald-500/15 border-emerald-500/50'
                          : 'bg-zinc-950/70 hover:bg-zinc-800/70 border-zinc-800'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-base leading-none shrink-0">
                          {profCountry?.flag || '🌐'}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-white truncate">{prof.name}</span>
                            <span className="px-1.5 py-0.2 rounded bg-zinc-800 text-emerald-300 font-mono text-[9px] uppercase">
                              {prof.protocol}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-zinc-400 truncate block">
                            {profCountry ? `${profCountry.name} • ` : ''}
                            {prof.protocol === 'vpnhood' ? prof.endpoint : prof.endpoint}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {prof.protocol === 'vpnhood' && (
                          <a
                            href={prof.rawConfig}
                            onClick={(e) => e.stopPropagation()}
                            className="text-[10px] px-2 py-0.5 rounded-md font-medium bg-zinc-800 hover:bg-zinc-700 text-emerald-300 border border-zinc-700"
                            title="Open access key in VpnHood! Client"
                          >
                            Launch
                          </a>
                        )}
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-md font-medium ${
                            isActive
                              ? 'bg-emerald-500 text-zinc-950'
                              : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {isActive ? 'Selected' : 'Use'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteVpnProfile(prof.id);
                          }}
                          className="p-1 rounded-lg text-zinc-500 hover:text-rose-400"
                          title="Delete VPN profile"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Tunnel Policies */}
          <div className="space-y-2 pt-1">
            <span className="font-semibold text-zinc-300 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-emerald-400" />
              Tunnel &amp; Routing Policies
            </span>

            <label className="flex items-center justify-between p-3 rounded-xl bg-zinc-950/70 border border-zinc-800 cursor-pointer">
              <div>
                <span className="font-semibold text-white block">Auto-Match VPN to Channel Country</span>
                <span className="text-[11px] text-zinc-400">
                  Automatically switch to your saved VPN profile when you pick a matching IPTV country
                </span>
              </div>
              <input
                type="checkbox"
                checked={autoMatchCountry}
                onChange={onToggleAutoMatchCountry}
                className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl bg-zinc-950/70 border border-zinc-800 cursor-pointer">
              <div>
                <span className="font-semibold text-white block">Stream Kill Switch</span>
                <span className="text-[11px] text-zinc-400">
                  Pause playback immediately if the VPN tunnel drops
                </span>
              </div>
              <input
                type="checkbox"
                checked={killSwitchEnabled}
                onChange={onToggleKillSwitch}
                className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl bg-zinc-950/70 border border-zinc-800 cursor-pointer">
              <div>
                <span className="font-semibold text-white block">App-Only Split Tunneling</span>
                <span className="text-[11px] text-zinc-400">
                  Route only Alive TV traffic through the VPN tunnel (leaves other apps direct)
                </span>
              </div>
              <input
                type="checkbox"
                checked={splitTunnelEnabled}
                onChange={onToggleSplitTunnel}
                className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
              />
            </label>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/80 border border-zinc-800 flex items-start gap-2 text-[11px] text-zinc-400">
            <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Each exit country requires a server or key in that country (from your own VpnHood servers, Mullvad, ProtonVPN, Surfshark, or WireGuard/OpenVPN provider). Import several country configs once to switch locations with a single tap.
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-zinc-800 bg-zinc-950/60 flex items-center justify-between">
          <span className="text-[11px] text-zinc-500">
            {vpnProfiles.length > 0
              ? `${vpnProfiles.length} VPN server${vpnProfiles.length > 1 ? 's' : ''} saved across ${
                  new Set(vpnProfiles.map((p) => p.countryCode).filter(Boolean)).size
                } countr${
                  new Set(vpnProfiles.map((p) => p.countryCode).filter(Boolean)).size === 1 ? 'y' : 'ies'
                }`
              : 'Supports multi-country VpnHood, WireGuard & OpenVPN'}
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
