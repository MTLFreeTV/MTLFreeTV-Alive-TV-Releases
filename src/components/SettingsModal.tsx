import React, { useState } from 'react';
import {
  X,
  Palette,
  Sun,
  Moon,
  CalendarClock,
  RefreshCw,
  Check,
  ExternalLink,
  Layers,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Heart,
  Gift,
  Settings2,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Shield,
  Search,
  FileText,
  Download,
} from 'lucide-react';
import {
  ACCENT_PALETTES,
  AppThemeSettings,
  EpgSettings,
  OPEN_EPG_PRESETS,
} from '../utils/themeStorage';
import { PlaylistColorKey } from '../types/iptv';
import { PLAYLIST_COLORS } from '../utils/playlistColors';
import {
  ParentalSettings,
  isAdultCategory,
  isNoisyCategory,
  normalizeCategoryKey,
} from '../utils/parentalStorage';

export type SettingsTabKey = 'themes' | 'epg' | 'lists' | 'parental' | 'support';

export interface CategorySummaryItem {
  name: string;
  key: string;
  count: number;
}

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: AppThemeSettings;
  onUpdateTheme: (next: AppThemeSettings) => void;
  epgSettings: EpgSettings;
  onUpdateEpgSettings: (next: EpgSettings) => void;
  onFetchEpg: (url: string, force?: boolean) => Promise<void>;
  isLoadingEpg: boolean;
  epgStatus: {
    loaded: boolean;
    totalChannels: number;
    totalPrograms: number;
    fetchedAt: number | null;
    error: string | null;
    cached?: boolean;
  };
  regionalEnabled: boolean;
  onToggleRegionalEnabled: () => void;
  regionalColor: PlaylistColorKey;
  onChangeRegionalColor: (color: PlaylistColorKey) => void;
  onOpenPlaylistManager: () => void;
  onWatchRewardedAd: () => void;
  onOpenAdSettings: () => void;
  adFreeUntil: number;
  supporterCount: number;
  rewardedLocationName: string;
  initialTab?: SettingsTabKey;
  allCategories: CategorySummaryItem[];
  parentalSettings: ParentalSettings;
  isParentalUnlocked: boolean;
  onUpdateParentalSettings: (next: ParentalSettings) => void;
  onRequestPinAction: (mode: 'unlock' | 'setup' | 'change' | 'remove') => void;
  onLockParentalSession: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  theme,
  onUpdateTheme,
  epgSettings,
  onUpdateEpgSettings,
  onFetchEpg,
  isLoadingEpg,
  epgStatus,
  regionalEnabled,
  onToggleRegionalEnabled,
  regionalColor,
  onChangeRegionalColor,
  onOpenPlaylistManager,
  onWatchRewardedAd,
  onOpenAdSettings,
  adFreeUntil,
  supporterCount,
  rewardedLocationName,
  initialTab = 'themes',
  allCategories,
  parentalSettings,
  isParentalUnlocked,
  onUpdateParentalSettings,
  onRequestPinAction,
  onLockParentalSession,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTabKey>(initialTab);
  const [customEpgUrl, setCustomEpgUrl] = useState(epgSettings.url);
  const [groupSearch, setGroupSearch] = useState('');
  const [showPrivacyText, setShowPrivacyText] = useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const adFreeRemainingMins = Math.max(0, Math.ceil((adFreeUntil - Date.now()) / 60000));
  const isAdFreeActive = adFreeRemainingMins > 0;
  const hasPin = Boolean(parentalSettings.pin);
  const canEditProtected = !hasPin || isParentalUnlocked;

  const noisyKeysInCatalog = allCategories
    .filter((c) => isNoisyCategory(c.name))
    .map((c) => c.key);

  const allNoisyHidden =
    noisyKeysInCatalog.length > 0 &&
    noisyKeysInCatalog.every((k) => parentalSettings.hiddenCategories.includes(k));

  const toggleHideCategory = (key: string) => {
    const exists = parentalSettings.hiddenCategories.includes(key);
    const nextHidden = exists
      ? parentalSettings.hiddenCategories.filter((k) => k !== key)
      : [...parentalSettings.hiddenCategories, key];
    onUpdateParentalSettings({ ...parentalSettings, hiddenCategories: nextHidden });
  };

  const toggleLockCategory = (key: string) => {
    if (!hasPin) {
      onRequestPinAction('setup');
      return;
    }
    if (!isParentalUnlocked) {
      onRequestPinAction('unlock');
      return;
    }
    const exists = parentalSettings.lockedCategories.includes(key);
    const nextLocked = exists
      ? parentalSettings.lockedCategories.filter((k) => k !== key)
      : [...parentalSettings.lockedCategories, key];
    onUpdateParentalSettings({ ...parentalSettings, lockedCategories: nextLocked });
  };

  const handleToggleHideNoisy = () => {
    const baseNoisy = Array.from(
      new Set(['undefined', 'uncategorized', 'unknown', 'other', ...noisyKeysInCatalog])
    );
    if (allNoisyHidden) {
      onUpdateParentalSettings({
        ...parentalSettings,
        hiddenCategories: parentalSettings.hiddenCategories.filter((k) => !baseNoisy.includes(k)),
      });
    } else {
      onUpdateParentalSettings({
        ...parentalSettings,
        hiddenCategories: Array.from(new Set([...parentalSettings.hiddenCategories, ...baseNoisy])),
      });
    }
  };

  const filteredCategoryItems = allCategories.filter((cat) => {
    if (!groupSearch.trim()) return true;
    return cat.name.toLowerCase().includes(groupSearch.trim().toLowerCase());
  });

  const handleLoadEpgUrl = async (urlToLoad: string, label?: string, force = false) => {
    const clean = urlToLoad.trim();
    if (!clean) return;
    setCustomEpgUrl(clean);
    onUpdateEpgSettings({
      ...epgSettings,
      url: clean,
      presetLabel: label || 'Custom XMLTV',
    });
    await onFetchEpg(clean, force);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-zinc-900 border border-zinc-700/80 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/Alive_TV_IPTV_Logo_f1057340.png"
              alt="Alive TV"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div>
              <h3 className="text-lg font-bold text-white">Alive TV Settings</h3>
              <p className="text-xs text-zinc-400">
                Themes, Color Palettes, Open-EPG TV Guide &amp; Combined Lists
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-zinc-800 bg-zinc-950/60 p-2 gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('themes')}
            className={`flex-1 min-h-[46px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === 'themes'
                ? 'bg-emerald-600 text-white'
                : 'text-zinc-300 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <Palette className="w-4 h-4 shrink-0" />
            <span>Themes</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('epg')}
            className={`flex-1 min-h-[46px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === 'epg'
                ? 'bg-emerald-600 text-white'
                : 'text-zinc-300 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <CalendarClock className="w-4 h-4 shrink-0" />
            <span>EPG</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('lists')}
            className={`flex-1 min-h-[46px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === 'lists'
                ? 'bg-emerald-600 text-white'
                : 'text-zinc-300 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span>Lists</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('parental')}
            className={`flex-1 min-h-[46px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === 'parental'
                ? 'bg-emerald-600 text-white'
                : 'text-zinc-300 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <Lock className="w-4 h-4 shrink-0" />
            <span>Parental</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('support')}
            className={`flex-1 min-h-[46px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === 'support'
                ? 'bg-emerald-600 text-white'
                : 'text-zinc-300 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <Heart className="w-4 h-4 shrink-0" />
            <span>Help Us</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 flex-1 overflow-y-auto space-y-6">
          {activeTab === 'themes' && (
            <div className="space-y-6">
              {/* Dark / Light Mode */}
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-white">Appearance Mode</h4>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => onUpdateTheme({ ...theme, mode: 'dark' })}
                    className={`min-h-[82px] p-4 rounded-2xl border-2 text-left flex items-center justify-between gap-3 transition-colors ${
                      theme.mode === 'dark'
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-zinc-900 border border-zinc-700 flex items-center justify-center text-emerald-400">
                        <Moon className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">Dark Mode</p>
                        <p className="text-xs text-zinc-400">Ideal for TV &amp; living rooms</p>
                      </div>
                    </div>
                    {theme.mode === 'dark' && (
                      <Check className="w-5 h-5 text-emerald-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpdateTheme({ ...theme, mode: 'light' })}
                    className={`min-h-[82px] p-4 rounded-2xl border-2 text-left flex items-center justify-between gap-3 transition-colors ${
                      theme.mode === 'light'
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-zinc-100 border border-zinc-300 flex items-center justify-center text-amber-500">
                        <Sun className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">Light Mode</p>
                        <p className="text-xs text-zinc-400">Crisp daytime tablet view</p>
                      </div>
                    </div>
                    {theme.mode === 'light' && (
                      <Check className="w-5 h-5 text-emerald-400 shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              {/* Color Palette Picker */}
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-white">Color Palette</h4>
                <p className="text-xs text-zinc-400">
                  Changes highlight buttons, active tabs, and TV remote focus ring colors across Alive TV.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {ACCENT_PALETTES.map((pal) => {
                    const isSelected = theme.palette === pal.key;
                    return (
                      <button
                        key={pal.key}
                        type="button"
                        onClick={() => onUpdateTheme({ ...theme, palette: pal.key })}
                        className={`min-h-[60px] px-4 py-3 rounded-2xl border-2 flex items-center justify-between gap-3 transition-colors ${
                          isSelected
                            ? 'border-emerald-500 bg-emerald-500/10'
                            : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <span
                            className="w-6 h-6 rounded-full shrink-0 border border-white/20"
                            style={{ backgroundColor: pal.swatch }}
                          />
                          <span className="text-sm font-semibold text-white">{pal.label}</span>
                        </span>
                        {isSelected && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'epg' && (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-zinc-950/70 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-white">Open-EPG XMLTV Integration</h4>
                  <a
                    href="https://www.open-epg.com/app/guides.php"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <span>Browse open-epg.com</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Alive TV pulls live program schedules (Now Playing &amp; Up Next) from{' '}
                  <span className="text-zinc-200 font-medium">Open-EPG (.xml.gz)</span> or any custom
                  XMLTV URL from your IPTV provider. Guides are cached for 6 hours to respect Open-EPG&apos;s
                  daily download limit.
                </p>
              </div>

              {/* Status Banner */}
              {epgStatus.error && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{epgStatus.error}</span>
                </div>
              )}

              {epgStatus.loaded && !epgStatus.error && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      EPG Active · {epgStatus.totalChannels.toLocaleString()} guide channels ·{' '}
                      {epgStatus.totalPrograms.toLocaleString()} live/upcoming shows
                    </span>
                  </span>
                  {epgStatus.cached && (
                    <span className="font-mono text-[10px] opacity-80">CACHED</span>
                  )}
                </div>
              )}

              {/* Quick Open-EPG Country Guides */}
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                  Quick Open-EPG Country Guides
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {OPEN_EPG_PRESETS.map((preset) => {
                    const isSelected = epgSettings.url === preset.url;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        disabled={isLoadingEpg}
                        onClick={() => handleLoadEpgUrl(preset.url, preset.label)}
                        className={`min-h-[50px] px-4 py-2.5 rounded-xl border text-left text-sm font-semibold flex items-center justify-between gap-2 transition-colors ${
                          isSelected
                            ? 'bg-emerald-500/15 border-emerald-500/50 text-white'
                            : 'bg-zinc-950/60 hover:bg-zinc-800 border-zinc-800 text-zinc-200'
                        }`}
                      >
                        <span className="truncate">{preset.label}</span>
                        {isSelected && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom XMLTV URL */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-zinc-300">
                  Custom XMLTV / Open-EPG URL (.xml or .xml.gz)
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="url"
                    value={customEpgUrl}
                    onChange={(e) => setCustomEpgUrl(e.target.value)}
                    placeholder="https://www.open-epg.com/files/unitedstates1.xml.gz"
                    className="flex-1 min-h-[48px] bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-2.5 text-sm font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    disabled={isLoadingEpg || !customEpgUrl.trim()}
                    onClick={() => handleLoadEpgUrl(customEpgUrl, 'Custom XMLTV', true)}
                    className="min-h-[48px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shrink-0 transition-colors"
                  >
                    {isLoadingEpg ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                    <span>{isLoadingEpg ? 'Loading...' : 'Load EPG'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'lists' && (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-zinc-950/70 border border-zinc-800 space-y-2">
                <h4 className="text-sm font-bold text-white">Combined Multi-Playlist Mode</h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  All enabled playlists automatically merge into one unified Live TV, Movies, and Series
                  guide—no need to flip back and forth. Each channel shows its playlist&apos;s color tag.
                </p>
              </div>

              {/* Regional Feed Toggle + Color */}
              <div className="p-4 rounded-2xl bg-zinc-950/60 border border-zinc-800 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-white">Include Regional Country Feed</p>
                    <p className="text-xs text-zinc-400">
                      Merge public regional channels alongside your custom playlists
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleRegionalEnabled}
                    className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold border transition-colors ${
                      regionalEnabled
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-zinc-800 text-zinc-300 border-zinc-700'
                    }`}
                  >
                    {regionalEnabled ? 'Included' : 'Hidden'}
                  </button>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-zinc-400">Regional Feed Tag Color</p>
                  <div className="flex flex-wrap gap-2">
                    {PLAYLIST_COLORS.map((c) => {
                      const active = regionalColor === c.key;
                      return (
                        <button
                          key={c.key}
                          type="button"
                          onClick={() => onChangeRegionalColor(c.key)}
                          className={`min-h-[42px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors ${
                            active
                              ? 'border-emerald-500 bg-emerald-500/15 text-white'
                              : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full"
                            style={{ backgroundColor: c.hex }}
                          />
                          <span>{c.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPlaylistManager();
                }}
                className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors"
              >
                Manage &amp; Color-Code Playlists
              </button>
            </div>
          )}

          {activeTab === 'parental' && (
            <div className="space-y-5">
              {/* Parental PIN Status Card */}
              <div className="p-4 rounded-2xl bg-zinc-950/75 border border-zinc-800 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
                        hasPin
                          ? isParentalUnlocked
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                            : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                          : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                      }`}
                    >
                      {hasPin ? (
                        isParentalUnlocked ? (
                          <Unlock className="w-5 h-5" />
                        ) : (
                          <Lock className="w-5 h-5" />
                        )
                      ) : (
                        <Shield className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">
                        {hasPin
                          ? isParentalUnlocked
                            ? 'Parental PIN Active (Unlocked for This Session)'
                            : 'Parental PIN Lock Active'
                          : 'Living-Room Parental PIN Lock'}
                      </h4>
                      <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                        {hasPin
                          ? isParentalUnlocked
                            ? 'Locked groups are currently visible. Lock again when handing over the TV remote.'
                            : 'Locked categories are hidden until you enter your 4-digit PIN.'
                          : 'Set a 4-digit PIN to lock adult or restricted groups on a shared living-room TV.'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {!hasPin ? (
                    <button
                      type="button"
                      onClick={() => onRequestPinAction('setup')}
                      className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-2 transition-colors"
                    >
                      <Lock className="w-4 h-4" />
                      <span>Set 4-Digit Parental PIN</span>
                    </button>
                  ) : (
                    <>
                      {isParentalUnlocked ? (
                        <button
                          type="button"
                          onClick={onLockParentalSession}
                          className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-2 transition-colors"
                        >
                          <Lock className="w-4 h-4" />
                          <span>Lock TV Now</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onRequestPinAction('unlock')}
                          className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center gap-2 transition-colors"
                        >
                          <Unlock className="w-4 h-4" />
                          <span>Unlock with PIN</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRequestPinAction('change')}
                        className="min-h-[44px] px-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition-colors"
                      >
                        Change PIN
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestPinAction('remove')}
                        className="min-h-[44px] px-3.5 rounded-xl bg-zinc-900 hover:bg-rose-500/20 text-rose-400 border border-zinc-800 text-xs font-semibold transition-colors"
                      >
                        Remove PIN
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Quick Cleanup & Auto-Lock Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleToggleHideNoisy}
                  className={`min-h-[60px] p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-colors ${
                    allNoisyHidden
                      ? 'bg-emerald-500/15 border-emerald-500/45 text-white'
                      : 'bg-zinc-950/60 border-zinc-800 text-zinc-200 hover:border-zinc-700'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold">Hide Noisy Groups</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Hide Undefined, Uncategorized &amp; Unknown
                    </p>
                  </div>
                  <EyeOff
                    className={`w-5 h-5 shrink-0 ${
                      allNoisyHidden ? 'text-emerald-400' : 'text-zinc-500'
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!canEditProtected) {
                      onRequestPinAction('unlock');
                      return;
                    }
                    onUpdateParentalSettings({
                      ...parentalSettings,
                      autoLockAdult: !parentalSettings.autoLockAdult,
                    });
                  }}
                  className={`min-h-[60px] p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-colors ${
                    parentalSettings.autoLockAdult
                      ? 'bg-emerald-500/15 border-emerald-500/45 text-white'
                      : 'bg-zinc-950/60 border-zinc-800 text-zinc-200 hover:border-zinc-700'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold">Auto-Lock Adult / 18+</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Require PIN for XXX / Adult / 18+ groups
                    </p>
                  </div>
                  <Lock
                    className={`w-5 h-5 shrink-0 ${
                      parentalSettings.autoLockAdult ? 'text-emerald-400' : 'text-zinc-500'
                    }`}
                  />
                </button>
              </div>

              {/* Per-Category Hide / PIN-Lock Manager */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                    Categories ({allCategories.length}) ·{' '}
                    {parentalSettings.hiddenCategories.length} Hidden ·{' '}
                    {parentalSettings.lockedCategories.length} PIN-Locked
                  </p>
                  {parentalSettings.hiddenCategories.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateParentalSettings({ ...parentalSettings, hiddenCategories: [] })
                      }
                      className="text-xs font-semibold text-emerald-400 hover:underline"
                    >
                      Unhide All
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={groupSearch}
                    onChange={(e) => setGroupSearch(e.target.value)}
                    placeholder="Filter categories (e.g. Undefined, Sports, Movies)..."
                    className="w-full min-h-[44px] bg-zinc-950 border border-zinc-700 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="max-h-60 overflow-y-auto divide-y divide-zinc-800/80 border border-zinc-800 rounded-2xl bg-zinc-950/60">
                  {filteredCategoryItems.length === 0 ? (
                    <p className="p-4 text-center text-xs text-zinc-500">
                      No matching categories found.
                    </p>
                  ) : (
                    filteredCategoryItems.map((cat) => {
                      const isHidden = parentalSettings.hiddenCategories.includes(cat.key);
                      const isManualLocked = parentalSettings.lockedCategories.includes(cat.key);
                      const isAutoAdult =
                        hasPin && parentalSettings.autoLockAdult && isAdultCategory(cat.name);
                      const isLocked = isManualLocked || isAutoAdult;
                      const isNoisy = isNoisyCategory(cat.name);

                      return (
                        <div
                          key={normalizeCategoryKey(cat.name)}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-xs font-semibold truncate ${
                                  isHidden ? 'text-zinc-500 line-through' : 'text-zinc-100'
                                }`}
                              >
                                {cat.name}
                              </span>
                              <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                                {cat.count}
                              </span>
                              {isNoisy && (
                                <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 text-[10px]">
                                  Noisy
                                </span>
                              )}
                              {isAutoAdult && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 text-[10px]">
                                  18+ Auto
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleHideCategory(cat.key)}
                              className={`min-h-[38px] px-2.5 rounded-lg text-[11px] font-semibold border flex items-center gap-1 transition-colors ${
                                isHidden
                                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                                  : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                              }`}
                              title={isHidden ? 'Show category' : 'Hide category'}
                            >
                              {isHidden ? (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" />
                                  <span>Hidden</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Hide</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => toggleLockCategory(cat.key)}
                              className={`min-h-[38px] px-2.5 rounded-lg text-[11px] font-semibold border flex items-center gap-1 transition-colors ${
                                isLocked
                                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                                  : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                              }`}
                              title={isLocked ? 'Unlock category' : 'Lock category with PIN'}
                            >
                              {isLocked ? (
                                <>
                                  <Lock className="w-3.5 h-3.5" />
                                  <span>Locked</span>
                                </>
                              ) : (
                                <>
                                  <Unlock className="w-3.5 h-3.5" />
                                  <span>PIN</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'support' && (
            <div className="space-y-5">
              <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                    <Heart className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-base font-bold text-white">Support Alive TV</h4>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      Watch a voluntary 30-second Chartboost Rewarded video to help support Alive TV
                      development. As a thank-you, you unlock{' '}
                      <strong className="text-white">2 hours ad-free</strong> (hides the Player
                      Banner and VPN gate ad).
                    </p>
                  </div>
                </div>

                {isAdFreeActive && (
                  <div className="p-3.5 rounded-xl bg-zinc-950/75 border border-emerald-500/35 flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-emerald-400 flex items-center gap-2">
                      <Gift className="w-4 h-4 shrink-0" />
                      <span>
                        Ad-Free Thank-You Active · {adFreeRemainingMins} min remaining
                      </span>
                    </span>
                    {supporterCount > 0 && (
                      <span className="text-[11px] font-mono text-zinc-400">
                        Supported {supporterCount}×
                      </span>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onWatchRewardedAd();
                  }}
                  className="w-full min-h-[56px] px-5 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-base font-bold flex items-center justify-center gap-2.5 transition-colors shadow-lg shadow-emerald-600/20"
                >
                  <Heart className="w-5 h-5 fill-white" />
                  <span>Help Us — Click Here (Watch 30s Rewarded Ad)</span>
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-zinc-950/70 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-white">Chartboost Ad Configuration</p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Rewarded Location: <span className="font-mono text-zinc-200">{rewardedLocationName}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdSettings();
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold flex items-center justify-center gap-2 shrink-0 transition-colors"
                >
                  <Settings2 className="w-4 h-4 text-emerald-400" />
                  <span>Chartboost Settings</span>
                </button>
              </div>

              {/* Privacy Policy & Bring-Your-Own-Playlist Legal Disclaimer */}
              <div className="p-4 rounded-2xl bg-zinc-950/70 border border-zinc-800 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <FileText className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-white">Privacy Policy &amp; Player Disclaimer</p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Required for Amazon Appstore, Google Play, Chartboost &amp; GitHub Pages
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowPrivacyText((v) => !v)}
                      className="min-h-[40px] px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold transition-colors"
                    >
                      {showPrivacyText ? 'Hide' : 'Read'}
                    </button>
                    <a
                      href="/privacy-policy.html"
                      download="privacy-policy.html"
                      className="min-h-[40px] px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                      title="Download privacy-policy.html for your public GitHub Pages repo"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download HTML</span>
                    </a>
                  </div>
                </div>

                {showPrivacyText && (
                  <div className="p-3.5 rounded-xl bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-300 space-y-2 leading-relaxed">
                    <p>
                      <strong className="text-white">Media Player Disclaimer:</strong> Alive TV is a
                      media player only and does not host, sell, or provide any IPTV subscriptions or
                      copyrighted media streams. Users supply their own legal playlists and EPG links.
                    </p>
                    <p>
                      <strong className="text-white">Local-Only Storage:</strong> Saved playlists,
                      credentials, favorites, hidden categories, and your Parental PIN stay strictly
                      on your device.
                    </p>
                    <p>
                      <strong className="text-white">Chartboost Ads:</strong> Android &amp; Fire TV
                      builds use Chartboost SDK for Interstitial, Banner, and opt-in Rewarded ads;
                      device ad IDs are handled per Chartboost&apos;s privacy policy.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Always-Visible 'Help Us — Click Here' Footer Bar inside Settings */}
        {activeTab !== 'support' && (
          <div className="px-6 py-3.5 border-t border-zinc-800 bg-zinc-950/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Heart className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs text-zinc-300 truncate">
                {isAdFreeActive
                  ? `Thank you! Ad-free active (${adFreeRemainingMins}m left)`
                  : 'Enjoying Alive TV? Watch a 30s rewarded ad for 2h ad-free.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onWatchRewardedAd();
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 shrink-0 transition-colors"
            >
              <Heart className="w-3.5 h-3.5 fill-white" />
              <span>Help Us · Click Here</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
