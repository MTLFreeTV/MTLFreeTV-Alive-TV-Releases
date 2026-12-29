import React, { useState } from 'react';
import {
  Tv,
  Globe,
  KeyRound,
  Shield,
  Check,
  ChevronRight,
  ChevronLeft,
  Upload,
  Loader2,
  AlertCircle,
  Eye,
  EyeOff,
  X,
} from 'lucide-react';
import { Country } from '../types/iptv';
import { ManualConnectPayload } from './CustomPlaylistModal';
import {
  VPN_COUNTRIES,
  VpnProfileConfig,
  detectCountryFromText,
  getVpnCountry,
} from './NetworkVpnModal';

interface OnboardingWizardProps {
  isOpen: boolean;
  countries: Country[];
  selectedCountry: Country;
  onSelectCountry: (country: Country) => void;
  onConnectManual: (payload: ManualConnectPayload) => Promise<{ ok: boolean; error?: string }>;
  pinnedVpnCountries: string[];
  onTogglePinnedVpnCountry: (code: string) => void;
  vpnProfiles: VpnProfileConfig[];
  onAddVpnProfile: (profile: VpnProfileConfig, selectImmediately?: boolean) => void;
  autoMatchCountry: boolean;
  onToggleAutoMatchCountry: () => void;
  killSwitchEnabled: boolean;
  onToggleKillSwitch: () => void;
  onComplete: (destination: 'home' | 'player') => void;
  onSkip: () => void;
}

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  isOpen,
  countries,
  selectedCountry,
  onSelectCountry,
  onConnectManual,
  pinnedVpnCountries,
  onTogglePinnedVpnCountry,
  vpnProfiles,
  onAddVpnProfile,
  autoMatchCountry,
  onToggleAutoMatchCountry,
  killSwitchEnabled,
  onToggleKillSwitch,
  onComplete,
  onSkip,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [sourceMode, setSourceMode] = useState<'country' | 'manual'>('country');

  // Manual server login state
  const [profileName, setProfileName] = useState('');
  const [serverUrl, setServerUrl] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authMode, setAuthMode] = useState<'xtream_m3u8' | 'xtream_ts' | 'basic_auth'>('xtream_m3u8');
  const [isConnecting, setIsConnecting] = useState(false);
  const [manualError, setManualError] = useState<string | null>(null);
  const [connectedServerLabel, setConnectedServerLabel] = useState<string | null>(null);

  // Quick VpnHood key entry in Step 2
  const [vpnHoodCountry, setVpnHoodCountry] = useState(pinnedVpnCountries[0] || 'ca');
  const [vpnHoodKey, setVpnHoodKey] = useState('');
  const [vpnNotice, setVpnNotice] = useState<string | null>(null);
  const [vpnError, setVpnError] = useState<string | null>(null);

  if (!isOpen) return null;

  const popularCountries = countries.slice(0, 12);

  const handleManualConnectInWizard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serverUrl.trim()) return;
    setManualError(null);
    setIsConnecting(true);
    try {
      const label = profileName.trim() || (username.trim() ? `${username.trim()} Server` : 'Custom Server');
      const res = await onConnectManual({
        name: label,
        url: serverUrl.trim(),
        username: username.trim() || undefined,
        password: password || undefined,
        authMode,
      });
      if (res.ok) {
        setConnectedServerLabel(label);
        setStep(2);
      } else {
        setManualError(res.error || 'Could not connect. Check your Server URL, username, and password.');
      }
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSaveWizardVpnHood = () => {
    setVpnError(null);
    setVpnNotice(null);
    const trimmed = vpnHoodKey.trim();
    if (!/^(vh|vpnhood):\/\//i.test(trimmed)) {
      setVpnError('Paste a valid VpnHood key starting with vh:// or vpnhood://');
      return;
    }
    const c = getVpnCountry(vpnHoodCountry);
    onAddVpnProfile(
      {
        id: `vh_${Date.now()}`,
        name: `${c?.name || vpnHoodCountry.toUpperCase()} VpnHood`,
        protocol: 'vpnhood',
        countryCode: vpnHoodCountry,
        endpoint: trimmed.length > 40 ? `${trimmed.slice(0, 40)}...` : trimmed,
        rawConfig: trimmed,
        addedAt: Date.now(),
      },
      true
    );
    if (!pinnedVpnCountries.includes(vpnHoodCountry)) {
      onTogglePinnedVpnCountry(vpnHoodCountry);
    }
    setVpnHoodKey('');
    setVpnNotice(`Saved VpnHood key for ${c?.flag || ''} ${c?.name || vpnHoodCountry}.`);
  };

  const handleImportVpnConfigs = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setVpnError(null);
    setVpnNotice(null);
    let count = 0;

    files.forEach((file, idx) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = ev.target?.result as string;
        if (!text || text.trim().length < 10) return;
        const isWg = text.includes('[Interface]') || file.name.toLowerCase().endsWith('.conf');
        const epMatch = isWg
          ? text.match(/^\s*Endpoint\s*=\s*(.+)$/im)
          : text.match(/^\s*remote\s+([^\s]+)(?:\s+(\d+))?/im);
        const endpoint = epMatch
          ? epMatch[2]
            ? `${epMatch[1]}:${epMatch[2]}`
            : epMatch[1].trim()
          : 'Configured in file';
        const detected = detectCountryFromText(`${file.name} ${endpoint}`) || vpnHoodCountry;

        onAddVpnProfile(
          {
            id: `vpn_${Date.now()}_${idx}`,
            name: file.name.replace(/\.(conf|ovpn)$/i, ''),
            protocol: isWg ? 'wireguard' : 'openvpn',
            countryCode: detected,
            endpoint,
            rawConfig: text,
            addedAt: Date.now(),
          },
          idx === 0
        );
        if (detected && !pinnedVpnCountries.includes(detected)) {
          onTogglePinnedVpnCountry(detected);
        }
        count++;
        if (count === files.length) {
          setVpnNotice(`Imported ${count} VPN profile${count > 1 ? 's' : ''}.`);
        }
      };
      reader.readAsText(file);
    });
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Bar */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/Alive_TV_IPTV_Logo_f1057340.png"
              alt="Alive TV"
              className="w-10 h-10 object-contain shrink-0"
            />
            <div>
              <h2 className="text-base font-bold text-white">Welcome to Alive TV</h2>
              <p className="text-xs text-zinc-400">
                Quick setup · Step {step} of 3
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSkip}
            className="text-xs text-zinc-400 hover:text-white flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Skip Setup</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="px-6 py-3 bg-zinc-950/60 border-b border-zinc-800/80 grid grid-cols-3 gap-3 text-xs">
          {[
            { num: 1 as const, label: '01. Channel Source' },
            { num: 2 as const, label: '02. VPN Countries' },
            { num: 3 as const, label: '03. Ready to Watch' },
          ].map((item) => {
            const isCurrent = step === item.num;
            const isDone = step > item.num;
            return (
              <button
                key={item.num}
                type="button"
                onClick={() => setStep(item.num)}
                className={`flex items-center gap-2 text-left py-1 border-b-2 transition-colors whitespace-nowrap ${
                  isCurrent
                    ? 'border-emerald-500 text-white font-semibold'
                    : isDone
                    ? 'border-emerald-500/40 text-emerald-400'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {isDone && <Check className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-6 flex-1 overflow-y-auto space-y-5">
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-semibold text-white">Choose your starting channel source</h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Start with a regional country feed or sign in directly with your IPTV server URL, username, and password.
                </p>
              </div>

              {/* Segmented Source Toggle */}
              <div className="inline-flex p-1 rounded-xl bg-zinc-950 border border-zinc-800 text-xs">
                <button
                  type="button"
                  onClick={() => setSourceMode('country')}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                    sourceMode === 'country'
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Regional Country Feed</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('manual')}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                    sourceMode === 'manual'
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Manual Server Login</span>
                </button>
              </div>

              {sourceMode === 'country' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {popularCountries.map((country) => {
                    const isSelected = selectedCountry.code === country.code;
                    return (
                      <button
                        key={country.code}
                        type="button"
                        onClick={() => onSelectCountry(country)}
                        className={`px-3.5 py-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-emerald-500/15 border-emerald-500/60 text-white'
                            : 'bg-zinc-950/60 border-zinc-800 text-zinc-300 hover:bg-zinc-800/60'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="text-base leading-none">{country.flag}</span>
                          <span className="text-xs font-medium truncate">{country.name}</span>
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <form onSubmit={handleManualConnectInWizard} className="space-y-3.5">
                  {manualError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                      <span>{manualError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'xtream_m3u8' as const, label: 'Xtream (HLS)' },
                      { id: 'xtream_ts' as const, label: 'Xtream (TS)' },
                      { id: 'basic_auth' as const, label: 'M3U + Auth' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAuthMode(opt.id)}
                        className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                          authMode === opt.id
                            ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                            : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Profile Name</label>
                      <input
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        placeholder="e.g. Home IPTV"
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Server / Portal URL</label>
                      <input
                        type="url"
                        value={serverUrl}
                        onChange={(e) => setServerUrl(e.target.value)}
                        placeholder="http://server.example.com:8080"
                        required
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Username</label>
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        required={authMode !== 'basic_auth'}
                        placeholder="Username"
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Password</label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required={authMode !== 'basic_auth'}
                          placeholder="Password"
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-3 pr-9 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                        >
                          {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isConnecting}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      {isConnecting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{isConnecting ? 'Connecting...' : 'Verify & Save Server'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-semibold text-white">Set up your preferred VPN countries</h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Pin the locations you want in your quick-switcher and optionally add a VpnHood key or WireGuard/OpenVPN configs now.
                </p>
              </div>

              {/* Pin Countries */}
              <div className="space-y-2">
                <span className="text-xs font-medium text-zinc-300 block">
                  Quick-Switch Countries ({pinnedVpnCountries.length} selected)
                </span>
                <div className="flex flex-wrap gap-2">
                  {VPN_COUNTRIES.map((country) => {
                    const isPinned = pinnedVpnCountries.includes(country.code);
                    return (
                      <button
                        key={country.code}
                        type="button"
                        onClick={() => onTogglePinnedVpnCountry(country.code)}
                        className={`px-3 py-1.5 rounded-lg text-xs border flex items-center gap-1.5 transition-colors ${
                          isPinned
                            ? 'bg-emerald-500/15 border-emerald-500/50 text-white font-medium'
                            : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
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

              {/* Optional quick import */}
              <div className="pt-3 border-t border-zinc-800 space-y-3">
                <span className="text-xs font-medium text-zinc-300 block">
                  Optional: Add a VpnHood Key or Import Config Files
                </span>

                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={vpnHoodCountry}
                    onChange={(e) => setVpnHoodCountry(e.target.value)}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 sm:w-40"
                  >
                    {VPN_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={vpnHoodKey}
                    onChange={(e) => setVpnHoodKey(e.target.value)}
                    placeholder="Paste vh://... access key"
                    className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={handleSaveWizardVpnHood}
                    className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    Add Key
                  </button>
                </div>

                <label className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-dashed border-zinc-700 hover:border-emerald-500/70 bg-zinc-950/60 text-xs text-zinc-300 cursor-pointer transition-colors">
                  <Upload className="w-4 h-4 text-emerald-400" />
                  <span>Import WireGuard (.conf) or OpenVPN (.ovpn) files</span>
                  <input
                    type="file"
                    multiple
                    accept=".conf,.ovpn,text/plain"
                    onChange={handleImportVpnConfigs}
                    className="hidden"
                  />
                </label>

                {vpnError && <p className="text-xs text-rose-400">{vpnError}</p>}
                {vpnNotice && <p className="text-xs text-emerald-400">{vpnNotice}</p>}
              </div>

              {/* Policy Toggles */}
              <div className="pt-3 border-t border-zinc-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-950/70 border border-zinc-800 cursor-pointer">
                  <div>
                    <span className="text-xs font-medium text-white block">Auto-Match Country</span>
                    <span className="text-[11px] text-zinc-500">Match VPN to IPTV region</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoMatchCountry}
                    onChange={onToggleAutoMatchCountry}
                    className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-950/70 border border-zinc-800 cursor-pointer">
                  <div>
                    <span className="text-xs font-medium text-white block">Stream Kill Switch</span>
                    <span className="text-[11px] text-zinc-500">Pause stream if VPN drops</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={killSwitchEnabled}
                    onChange={onToggleKillSwitch}
                    className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                  />
                </label>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-semibold text-white">You are all set</h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Review your setup below. You can change your playlist, VPN countries, or re-run this wizard from the Home page anytime.
                </p>
              </div>

              <div className="divide-y divide-zinc-800 border border-zinc-800 rounded-xl bg-zinc-950/60 text-xs">
                <div className="px-4 py-3 flex items-center justify-between gap-4">
                  <span className="text-zinc-400">Starting Source</span>
                  <span className="text-white font-medium">
                    {connectedServerLabel
                      ? connectedServerLabel
                      : `${selectedCountry.flag} ${selectedCountry.name} Regional Feed`}
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-4">
                  <span className="text-zinc-400">Pinned VPN Countries</span>
                  <span className="text-white font-medium text-right">
                    {pinnedVpnCountries
                      .map((code) => getVpnCountry(code))
                      .filter(Boolean)
                      .map((c) => `${c!.flag} ${c!.code.toUpperCase()}`)
                      .join(' · ')}
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-4">
                  <span className="text-zinc-400">Saved VPN Servers / Keys</span>
                  <span className="text-white font-mono tabular-nums">
                    {vpnProfiles.length} configured
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-4">
                  <span className="text-zinc-400">Protection Rules</span>
                  <span className="text-zinc-200">
                    {autoMatchCountry ? 'Auto-Match On' : 'Manual VPN'} · {killSwitchEnabled ? 'Kill Switch On' : 'Kill Switch Off'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Open the <strong className="text-zinc-200">VPN</strong> panel anytime from the top bar or Home dashboard to switch countries or import more servers.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-6 py-4 border-t border-zinc-800 bg-zinc-950/60 flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <span className="text-xs text-zinc-500">Saved locally on this device</span>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <span>Continue</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onComplete('player')}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors"
              >
                Open Live TV
              </button>
              <button
                type="button"
                onClick={() => onComplete('home')}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
              >
                Go to Home Dashboard
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
