/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import { Sidebar, AppView } from './components/Sidebar';
import { HomeView } from './components/HomeView';
import { VodCatalogView } from './components/VodCatalogView';
import { VideoPlayer } from './components/VideoPlayer';
import { ChannelFilterBar, ActiveSourceChip } from './components/ChannelFilterBar';
import { ChannelList } from './components/ChannelList';
import { CountryPickerDialog } from './components/CountryPickerDialog';
import { CustomPlaylistModal, ManualConnectPayload } from './components/CustomPlaylistModal';
import { AndroidSourceModal } from './components/AndroidSourceModal';
import { RevalidateModal } from './components/RevalidateModal';
import { OnboardingWizard } from './components/OnboardingWizard';
import { SettingsModal, SettingsTabKey, CategorySummaryItem } from './components/SettingsModal';
import { ParentalPinModal, PinModalMode } from './components/ParentalPinModal';
import { DiagnosticsModal } from './components/DiagnosticsModal';
import {
  VpnInterstitialAdModal,
  InterstitialAdConfig,
  DEFAULT_AD_CONFIG,
} from './components/VpnInterstitialAdModal';
import { PlayerBannerAd } from './components/PlayerBannerAd';
import { recommendVpnCountry, VpnCountrySuggestion } from './utils/vpnCountryRecommender';
import {
  ParentalSettings,
  getDisplayCategoryName,
  isCategoryBlockedByParental,
  isCategoryHidden,
  isCategoryProtected,
  loadParentalSettings,
  normalizeCategoryKey,
  saveParentalSettings,
} from './utils/parentalStorage';
import {
  NetworkVpnModal,
  NetworkStatusInfo,
  VpnProfileConfig,
  DEFAULT_PINNED_VPN_COUNTRIES,
  getVpnCountry,
} from './components/NetworkVpnModal';
import {
  Channel,
  ChannelHealthStatus,
  ChannelUiModel,
  Country,
  PlaylistColorKey,
  SavedPlaylistProfile,
  ValidationSummary,
} from './types/iptv';
import { M3uParser } from './utils/m3uParser';
import { FavoritesStorage } from './utils/favoritesStorage';
import { PlaylistStorage } from './utils/playlistStorage';
import { COUNTRIES } from './utils/presetPlaylists';
import { useTvRemoteNavigation } from './utils/useTvRemoteNavigation';
import { pickNextPlaylistColor } from './utils/playlistColors';
import {
  AppThemeSettings,
  ChannelEpgEntry,
  EpgSettings,
  applyThemeToDocument,
  loadEpgSettings,
  loadThemeSettings,
  normalizeEpgKey,
  saveEpgSettings,
  saveThemeSettings,
} from './utils/themeStorage';

const EMPTY_VALIDATION: ValidationSummary = {
  totalChecked: 0,
  onlineCount: 0,
  slowCount: 0,
  offlineCount: 0,
  lastValidatedAt: null,
  isValidating: false,
  progressPercent: 0,
};

const WIZARD_STORAGE_KEY = 'openiptv_wizard_completed_v1';
const RECENT_CHANNELS_KEY = 'openiptv_recent_channels_v1';
const AD_CONFIG_KEY = 'openiptv_vpn_ad_config_v1';
const REGIONAL_ENABLED_KEY = 'alivetv_regional_enabled_v1';
const REGIONAL_COLOR_KEY = 'alivetv_regional_color_v1';
const ADFREE_UNTIL_KEY = 'alivetv_adfree_until_v1';
const SUPPORTER_COUNT_KEY = 'alivetv_supporter_count_v1';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [isWizardOpen, setIsWizardOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(WIZARD_STORAGE_KEY) !== 'true';
    } catch {
      return true;
    }
  });

  // Theme (Dark / Light + Accent Color Palette)
  const [themeSettings, setThemeSettings] = useState<AppThemeSettings>(() => loadThemeSettings());
  useEffect(() => {
    applyThemeToDocument(themeSettings);
    saveThemeSettings(themeSettings);
  }, [themeSettings]);

  // Open-EPG XMLTV Program Guide state
  const [epgSettings, setEpgSettings] = useState<EpgSettings>(() => loadEpgSettings());
  const [epgPrograms, setEpgPrograms] = useState<Record<string, ChannelEpgEntry>>({});
  const [isLoadingEpg, setIsLoadingEpg] = useState(false);
  const [epgStatus, setEpgStatus] = useState<{
    loaded: boolean;
    totalChannels: number;
    totalPrograms: number;
    fetchedAt: number | null;
    error: string | null;
    cached?: boolean;
  }>({
    loaded: false,
    totalChannels: 0,
    totalPrograms: 0,
    fetchedAt: null,
    error: null,
  });

  const handleUpdateEpgSettings = (next: EpgSettings) => {
    setEpgSettings(next);
    saveEpgSettings(next);
  };

  const handleFetchEpg = useCallback(async (url: string, force = false) => {
    setIsLoadingEpg(true);
    setEpgStatus((prev) => ({ ...prev, error: null }));
    try {
      const res = await fetch(
        `/api/epg?url=${encodeURIComponent(url)}${force ? '&force=true' : ''}`
      );
      const data = await res.json();
      if (!res.ok) {
        setEpgStatus((prev) => ({
          ...prev,
          error: data?.error || `EPG failed (${res.status})`,
        }));
        return;
      }
      setEpgPrograms(data.programsByKey || {});
      setEpgStatus({
        loaded: true,
        totalChannels: data.totalChannels || 0,
        totalPrograms: data.totalProgramsMatched || 0,
        fetchedAt: data.fetchedAt || Date.now(),
        error: null,
        cached: Boolean(data.cached),
      });
    } catch (err: any) {
      setEpgStatus((prev) => ({
        ...prev,
        error: err?.message || 'Could not reach EPG server.',
      }));
    } finally {
      setIsLoadingEpg(false);
    }
  }, []);

  // Combined Multi-Playlist State
  const [savedProfiles, setSavedProfiles] = useState<SavedPlaylistProfile[]>(() =>
    PlaylistStorage.getProfiles()
  );
  const [regionalEnabled, setRegionalEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(REGIONAL_ENABLED_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const [regionalColor, setRegionalColor] = useState<PlaylistColorKey>(() => {
    try {
      const raw = localStorage.getItem(REGIONAL_COLOR_KEY) as PlaylistColorKey | null;
      return raw || 'sky';
    } catch {
      return 'sky';
    }
  });

  const [selectedCountry, setSelectedCountry] = useState<Country>(COUNTRIES[0]);
  const [sourceChannelsMap, setSourceChannelsMap] = useState<Record<string, Channel[]>>({});
  const [channelHealthMap, setChannelHealthMap] = useState<
    Record<string, { healthStatus: ChannelHealthStatus; latencyMs?: number; lastChecked?: number }>
  >({});
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null);
  const [selectedSourceId, setSelectedSourceId] = useState<string>('all');

  const [recentChannels, setRecentChannels] = useState<Channel[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_CHANNELS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [hideOfflineChannels, setHideOfflineChannels] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [isLoading, setIsLoading] = useState(false);

  // Revalidation & Health Telemetry State
  const [lastSyncTimestamp, setLastSyncTimestamp] = useState<number | null>(Date.now());
  const [autoRevalidateInterval, setAutoRevalidateInterval] = useState<number>(30);
  const [validationSummary, setValidationSummary] = useState<ValidationSummary>(EMPTY_VALIDATION);

  // Favorites state
  const [favorites, setFavorites] = useState<Set<string>>(() => FavoritesStorage.getAll());

  // Modals state
  const [isCountryPickerOpen, setIsCountryPickerOpen] = useState(false);
  const [isCustomPlaylistOpen, setIsCustomPlaylistOpen] = useState(false);
  const [isAndroidModalOpen, setIsAndroidModalOpen] = useState(false);
  const [isRevalidateModalOpen, setIsRevalidateModalOpen] = useState(false);
  const [isVpnModalOpen, setIsVpnModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTabKey>('themes');
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false);
  const [isPlayerLarge, setIsPlayerLarge] = useState(false);

  // Category Hiding & Living-Room Parental PIN Lock state
  const [parentalSettings, setParentalSettings] = useState<ParentalSettings>(() =>
    loadParentalSettings()
  );
  const [isParentalUnlocked, setIsParentalUnlocked] = useState(false);
  const [pinModalState, setPinModalState] = useState<{
    isOpen: boolean;
    mode: PinModalMode;
  }>({ isOpen: false, mode: 'unlock' });

  const handleUpdateParentalSettings = useCallback((next: ParentalSettings) => {
    setParentalSettings(next);
    saveParentalSettings(next);
  }, []);

  const handleRequestPinAction = useCallback((mode: PinModalMode) => {
    setPinModalState({ isOpen: true, mode });
  }, []);

  const handlePinSuccess = useCallback(
    (newPin?: string | null) => {
      const mode = pinModalState.mode;
      setPinModalState((prev) => ({ ...prev, isOpen: false }));
      if (mode === 'unlock') {
        setIsParentalUnlocked(true);
      } else if (mode === 'setup' || mode === 'change') {
        if (typeof newPin === 'string') {
          handleUpdateParentalSettings({ ...parentalSettings, pin: newPin });
          setIsParentalUnlocked(true);
        }
      } else if (mode === 'remove') {
        handleUpdateParentalSettings({ ...parentalSettings, pin: null, lockedCategories: [] });
        setIsParentalUnlocked(false);
      }
    },
    [pinModalState.mode, parentalSettings, handleUpdateParentalSettings]
  );

  const handleLockParentalSession = useCallback(() => {
    setIsParentalUnlocked(false);
    setSelectedCategory('All');
    setSelectedChannel((prev) =>
      prev && isCategoryProtected(prev.group, parentalSettings) ? null : prev
    );
  }, [parentalSettings]);

  const handleOpenSettings = useCallback((tab: SettingsTabKey = 'themes') => {
    setSettingsInitialTab(tab);
    setIsSettingsOpen(true);
  }, []);

  // Full-Screen VPN Interstitial, Banner & Rewarded Ad state
  const [isVpnAdOpen, setIsVpnAdOpen] = useState(false);
  const [adMode, setAdMode] = useState<'interstitial' | 'rewarded'>('interstitial');
  const [adOpenInSettings, setAdOpenInSettings] = useState(false);
  const [lastAdShownAt, setLastAdShownAt] = useState<number>(0);
  const [adFreeUntil, setAdFreeUntil] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(ADFREE_UNTIL_KEY);
      return raw ? Number(raw) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [supporterCount, setSupporterCount] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(SUPPORTER_COUNT_KEY);
      return raw ? Number(raw) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [adConfig, setAdConfig] = useState<InterstitialAdConfig>(() => {
    try {
      const raw = localStorage.getItem(AD_CONFIG_KEY);
      if (raw) return { ...DEFAULT_AD_CONFIG, ...JSON.parse(raw) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_AD_CONFIG;
  });

  const handleUpdateAdConfig = (next: InterstitialAdConfig) => {
    setAdConfig(next);
    try {
      localStorage.setItem(AD_CONFIG_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  };

  const isAdFreeRewardActive = Date.now() < adFreeUntil;

  const handleRequestOpenVpn = useCallback(() => {
    setAdMode('interstitial');
    setAdOpenInSettings(false);
    const cooldownMs = adConfig.cooldownMinutes * 60 * 1000;
    const isAdFreeNow = Date.now() < adFreeUntil;
    const shouldShowAd =
      !isAdFreeNow &&
      adConfig.enabled &&
      (cooldownMs === 0 || Date.now() - lastAdShownAt >= cooldownMs);

    if (shouldShowAd) {
      setIsVpnAdOpen(true);
    } else {
      setIsVpnModalOpen(true);
    }
  }, [adConfig.enabled, adConfig.cooldownMinutes, lastAdShownAt, adFreeUntil]);

  const handleWatchRewardedAd = useCallback(() => {
    setAdMode('rewarded');
    setAdOpenInSettings(false);
    setIsVpnAdOpen(true);
  }, []);

  const handleOpenAdSettings = useCallback(() => {
    setAdMode('interstitial');
    setAdOpenInSettings(true);
    setIsVpnAdOpen(true);
  }, []);

  const handleCompleteVpnAd = () => {
    setIsVpnAdOpen(false);
    if (adOpenInSettings) {
      setAdOpenInSettings(false);
      return;
    }
    setLastAdShownAt(Date.now());
    setIsVpnModalOpen(true);
  };

  const handleClaimReward = () => {
    const twoHoursFromNow = Math.max(adFreeUntil, Date.now()) + 2 * 60 * 60 * 1000;
    const nextCount = supporterCount + 1;
    setAdFreeUntil(twoHoursFromNow);
    setSupporterCount(nextCount);
    try {
      localStorage.setItem(ADFREE_UNTIL_KEY, String(twoHoursFromNow));
      localStorage.setItem(SUPPORTER_COUNT_KEY, String(nextCount));
    } catch {
      // ignore quota errors
    }
    setIsVpnAdOpen(false);
    setAdMode('interstitial');
    setIsSettingsOpen(true);
  };

  const recordChannelWatch = useCallback((channel: Channel) => {
    setSelectedChannel(channel);
    setRecentChannels((prev) => {
      const next = [channel, ...prev.filter((c) => c.streamUrl !== channel.streamUrl)].slice(0, 12);
      try {
        localStorage.setItem(RECENT_CHANNELS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  // VPN & Network Tunnel state
  const [networkInfo, setNetworkInfo] = useState<NetworkStatusInfo | null>(null);
  const [isCheckingNetwork, setIsCheckingNetwork] = useState(false);
  const [killSwitchEnabled, setKillSwitchEnabled] = useState<boolean>(true);
  const [splitTunnelEnabled, setSplitTunnelEnabled] = useState<boolean>(true);
  const [autoMatchCountry, setAutoMatchCountry] = useState<boolean>(true);
  const [pinnedVpnCountries, setPinnedVpnCountries] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('openiptv_vpn_pinned_countries_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_PINNED_VPN_COUNTRIES;
  });
  const [vpnProfiles, setVpnProfiles] = useState<VpnProfileConfig[]>(() => {
    try {
      const raw = localStorage.getItem('openiptv_vpn_profiles_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [activeVpnProfileId, setActiveVpnProfileId] = useState<string | null>(null);
  const [diagnosticVpnSuggestion, setDiagnosticVpnSuggestion] = useState<VpnCountrySuggestion | null>(
    null
  );

  const handleTogglePinnedCountry = (code: string) => {
    setPinnedVpnCountries((prev) => {
      const exists = prev.includes(code);
      const next = exists ? (prev.length > 1 ? prev.filter((c) => c !== code) : prev) : [...prev, code];
      try {
        localStorage.setItem('openiptv_vpn_pinned_countries_v1', JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const refreshNetworkInfo = useCallback(async () => {
    setIsCheckingNetwork(true);
    try {
      const res = await fetch('/api/network-info');
      if (res.ok) {
        const data = await res.json();
        setNetworkInfo(data);
      }
    } catch (err) {
      console.warn('Network check failed:', err);
    } finally {
      setIsCheckingNetwork(false);
    }
  }, []);

  const handleAddVpnProfile = (profile: VpnProfileConfig, selectImmediately = true) => {
    setVpnProfiles((prev) => {
      const next = [profile, ...prev].slice(0, 20);
      try {
        localStorage.setItem('openiptv_vpn_profiles_v1', JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
    if (selectImmediately) {
      setActiveVpnProfileId(profile.id);
    }
  };

  const handleDeleteVpnProfile = (id: string) => {
    setVpnProfiles((prev) => {
      const next = prev.filter((p) => p.id !== id);
      try {
        localStorage.setItem('openiptv_vpn_profiles_v1', JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
    if (activeVpnProfileId === id) setActiveVpnProfileId(null);
  };

  useEffect(() => {
    return FavoritesStorage.subscribe((updated) => {
      setFavorites(updated);
    });
  }, []);

  // Fetch regional playlist into sourceChannelsMap['regional']
  const loadCountryPlaylist = useCallback(async (country: Country, forceRefresh = false) => {
    setIsLoading(true);
    const directUrl = `https://iptv-org.github.io/iptv/countries/${country.code}.m3u`;
    const proxyUrl = `/api/playlist?url=${encodeURIComponent(directUrl)}${forceRefresh ? '&force=true' : ''}`;

    try {
      let text = '';
      if (!forceRefresh) {
        try {
          const res = await fetch(directUrl, { signal: AbortSignal.timeout(5000) });
          if (res.ok) text = await res.text();
        } catch {
          const res = await fetch(proxyUrl);
          if (res.ok) text = await res.text();
        }
      } else {
        const res = await fetch(proxyUrl);
        if (res.ok) text = await res.text();
      }

      if (text) {
        const parsed = M3uParser.parse(text, country.code);
        if (parsed.length > 0) {
          setSourceChannelsMap((prev) => ({ ...prev, regional: parsed }));
          setSelectedChannel((prev) => prev || parsed[0]);
          setLastSyncTimestamp(Date.now());
        }
      }
    } catch (err) {
      console.error('Error fetching country playlist:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load a SavedPlaylistProfile and MERGE it into sourceChannelsMap[profile.id]
  const loadSavedProfile = useCallback(
    async (profile: SavedPlaylistProfile, force = false): Promise<{ ok: boolean; error?: string }> => {
      setIsLoading(true);
      try {
        if (profile.authMode === 'local_file' && profile.rawContent) {
          const parsed = M3uParser.parse(profile.rawContent);
          setSourceChannelsMap((prev) => ({ ...prev, [profile.id]: parsed }));
          if (parsed[0]) setSelectedChannel((prev) => prev || parsed[0]);
          setLastSyncTimestamp(profile.lastRefreshedAt);
          return { ok: true };
        }

        if (!profile.url) {
          return { ok: false, error: 'Missing playlist URL.' };
        }

        const res = await fetch('/api/playlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: profile.url,
            username: profile.username,
            password: profile.password,
            authMode: profile.authMode,
            force,
          }),
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          return {
            ok: false,
            error: errJson.error || `Server error (${res.status}). Check URL and credentials.`,
          };
        }

        const text = await res.text();
        const parsed = M3uParser.parse(text);
        if (parsed.length === 0) {
          return {
            ok: false,
            error: 'Connected to server, but no valid M3U/M3U8 channels were found in the response.',
          };
        }

        const refreshedProfile: SavedPlaylistProfile = {
          ...profile,
          enabled: profile.enabled !== false,
          color: profile.color || 'emerald',
          lastRefreshedAt: Date.now(),
        };
        const updatedList = PlaylistStorage.saveProfile(refreshedProfile);
        setSavedProfiles(updatedList);
        setSourceChannelsMap((prev) => ({ ...prev, [refreshedProfile.id]: parsed }));
        setSelectedChannel((prev) => prev || parsed[0]);
        setLastSyncTimestamp(refreshedProfile.lastRefreshedAt);
        return { ok: true };
      } catch (err: any) {
        return {
          ok: false,
          error: err?.message || 'Network error while connecting to server.',
        };
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // Initial load: fetch regional feed AND automatically hydrate all enabled saved playlists
  useEffect(() => {
    if (regionalEnabled) {
      loadCountryPlaylist(selectedCountry);
    }
    const existingProfiles = PlaylistStorage.getProfiles();
    existingProfiles
      .filter((p) => p.enabled !== false)
      .forEach((prof) => {
        loadSavedProfile(prof, false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Toggle regional feed inclusion
  const handleToggleRegionalEnabled = () => {
    setRegionalEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(REGIONAL_ENABLED_KEY, String(next));
      } catch {
        // ignore
      }
      if (next && !sourceChannelsMap.regional) {
        loadCountryPlaylist(selectedCountry);
      }
      return next;
    });
  };

  const handleChangeRegionalColor = (color: PlaylistColorKey) => {
    setRegionalColor(color);
    try {
      localStorage.setItem(REGIONAL_COLOR_KEY, color);
    } catch {
      // ignore
    }
  };

  // Toggle a saved playlist ON/OFF in combined lineup
  const handleToggleProfileEnabled = (id: string) => {
    const target = savedProfiles.find((p) => p.id === id);
    if (!target) return;
    const nextEnabled = target.enabled === false;
    const updatedProfile: SavedPlaylistProfile = { ...target, enabled: nextEnabled };
    const updatedList = PlaylistStorage.saveProfile(updatedProfile);
    setSavedProfiles(updatedList);
    if (nextEnabled && !sourceChannelsMap[id]) {
      loadSavedProfile(updatedProfile, false);
    }
  };

  // Change color tag on a saved playlist
  const handleChangeProfileColor = (id: string, color: PlaylistColorKey) => {
    const target = savedProfiles.find((p) => p.id === id);
    if (!target) return;
    const updatedProfile: SavedPlaylistProfile = { ...target, color };
    const updatedList = PlaylistStorage.saveProfile(updatedProfile);
    setSavedProfiles(updatedList);
  };

  // Add Manual Login (URL + Username + Password) and combine it!
  const handleConnectManual = async (
    payload: ManualConnectPayload
  ): Promise<{ ok: boolean; error?: string }> => {
    const usedColors: PlaylistColorKey[] = [
      regionalColor,
      ...savedProfiles.map((p) => p.color || 'emerald'),
    ];
    const newProfile: SavedPlaylistProfile = {
      id: `profile_${Date.now()}`,
      name: payload.name,
      url: payload.url,
      username: payload.username,
      password: payload.password,
      authMode: payload.authMode,
      color: payload.color || pickNextPlaylistColor(usedColors),
      enabled: true,
      lastRefreshedAt: Date.now(),
    };
    return loadSavedProfile(newProfile, true);
  };

  const handleDeleteSavedProfile = (id: string) => {
    const updated = PlaylistStorage.deleteProfile(id);
    setSavedProfiles(updated);
    setSourceChannelsMap((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (selectedSourceId === id) setSelectedSourceId('all');
  };

  // Add Direct URL and combine it!
  const handleLoadCustomUrl = useCallback(
    async (url: string, color: PlaylistColorKey, label?: string) => {
      const result = await loadSavedProfile(
        {
          id: `url_${btoa(url).slice(0, 12)}_${Date.now().toString(36)}`,
          name:
            label ||
            (() => {
              try {
                return new URL(url).hostname;
              } catch {
                return 'Custom URL';
              }
            })(),
          url,
          authMode: 'basic_auth',
          color,
          enabled: true,
          lastRefreshedAt: Date.now(),
        },
        true
      );
      if (!result.ok) {
        throw new Error(result.error);
      }
    },
    [loadSavedProfile]
  );

  // Add local file / raw M3U paste and combine it!
  const handleLoadRawContent = (content: string, name: string, color: PlaylistColorKey) => {
    const parsed = M3uParser.parse(content);
    if (parsed.length > 0) {
      const localProfile: SavedPlaylistProfile = {
        id: `local_${Date.now()}`,
        name: name || 'Imported M3U',
        authMode: 'local_file',
        rawContent: content.length < 1_500_000 ? content : undefined,
        color,
        enabled: true,
        lastRefreshedAt: Date.now(),
      };
      if (localProfile.rawContent) {
        setSavedProfiles(PlaylistStorage.saveProfile(localProfile));
      }
      setSourceChannelsMap((prev) => ({ ...prev, [localProfile.id]: parsed }));
      setSelectedChannel((prev) => prev || parsed[0]);
      setLastSyncTimestamp(Date.now());
    }
  };

  // Revalidate all active combined sources
  const handleRevalidateSource = useCallback(async () => {
    if (regionalEnabled) {
      await loadCountryPlaylist(selectedCountry, true);
    }
    for (const prof of savedProfiles) {
      if (prof.enabled !== false) {
        await loadSavedProfile(prof, true);
      }
    }
  }, [regionalEnabled, selectedCountry, savedProfiles, loadCountryPlaylist, loadSavedProfile]);

  useEffect(() => {
    if (autoRevalidateInterval <= 0) return;
    const intervalMs = autoRevalidateInterval * 60 * 1000;
    const timer = setInterval(() => {
      handleRevalidateSource();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [autoRevalidateInterval, handleRevalidateSource]);

  const handleSelectCountry = (country: Country) => {
    setSelectedCountry(country);
    setSelectedCategory('All');
    setSearchQuery('');
    if (autoMatchCountry) {
      const targetCode = country.code.toLowerCase() === 'uk' ? 'gb' : country.code.toLowerCase();
      const matchingVpn = vpnProfiles.find((p) => p.countryCode === targetCode);
      if (matchingVpn) {
        setActiveVpnProfileId(matchingVpn.id);
      }
    }
    setRegionalEnabled(true);
    try {
      localStorage.setItem(REGIONAL_ENABLED_KEY, 'true');
    } catch {
      // ignore
    }
    loadCountryPlaylist(country);
  };

  const handleFinishWizard = (destination: AppView) => {
    try {
      localStorage.setItem(WIZARD_STORAGE_KEY, 'true');
    } catch {
      // ignore storage errors
    }
    setIsWizardOpen(false);
    setActiveView(destination);
  };

  // Combine all enabled playlists into a single color-coded channel collection!
  const { combinedChannels, activeSources } = useMemo(() => {
    const merged: Channel[] = [];
    const seenUrls = new Set<string>();
    const sources: ActiveSourceChip[] = [];

    // 1. Regional Country Feed (if enabled)
    if (regionalEnabled) {
      const regionalList = sourceChannelsMap.regional || [];
      let addedCount = 0;
      for (const ch of regionalList) {
        if (seenUrls.has(ch.streamUrl)) continue;
        seenUrls.add(ch.streamUrl);
        const health = channelHealthMap[ch.streamUrl];
        merged.push({
          ...ch,
          sourceId: 'regional',
          sourceName: `${selectedCountry.flag} ${selectedCountry.name}`,
          sourceColor: regionalColor,
          ...(health || {}),
        });
        addedCount++;
      }
      sources.push({
        id: 'regional',
        name: `${selectedCountry.flag} ${selectedCountry.name}`,
        color: regionalColor,
        count: addedCount,
      });
    }

    // 2. All Enabled Saved Playlists
    for (const prof of savedProfiles) {
      if (prof.enabled === false) continue;
      const list = sourceChannelsMap[prof.id] || [];
      const color = prof.color || 'emerald';
      let addedCount = 0;
      for (const ch of list) {
        if (seenUrls.has(ch.streamUrl)) continue;
        seenUrls.add(ch.streamUrl);
        const health = channelHealthMap[ch.streamUrl];
        merged.push({
          ...ch,
          sourceId: prof.id,
          sourceName: prof.name,
          sourceColor: color,
          ...(health || {}),
        });
        addedCount++;
      }
      sources.push({
        id: prof.id,
        name: prof.name,
        color,
        count: addedCount,
      });
    }

    return { combinedChannels: merged, activeSources: sources };
  }, [
    regionalEnabled,
    regionalColor,
    selectedCountry,
    savedProfiles,
    sourceChannelsMap,
    channelHealthMap,
  ]);

  // Run Stream Health Scanner across combined channels
  const handleRunHealthScan = async () => {
    if (combinedChannels.length === 0 || validationSummary.isValidating) return;

    setValidationSummary({
      ...EMPTY_VALIDATION,
      isValidating: true,
    });

    const BATCH_SIZE = 20;
    const channelsToScan = combinedChannels.slice(0, 80);
    const totalBatches = Math.ceil(channelsToScan.length / BATCH_SIZE);

    setChannelHealthMap((prev) => {
      const next = { ...prev };
      channelsToScan.forEach((c) => {
        next[c.streamUrl] = { healthStatus: 'checking' };
      });
      return next;
    });

    let onlineTotal = 0;
    let slowTotal = 0;
    let offlineTotal = 0;
    let checkedTotal = 0;

    for (let i = 0; i < channelsToScan.length; i += BATCH_SIZE) {
      const batch = channelsToScan.slice(i, i + BATCH_SIZE);
      const urls = batch.map((c) => c.streamUrl);

      try {
        const response = await fetch('/api/validate-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ urls }),
        });

        if (response.ok) {
          const data = await response.json();
          const results = data.results || {};

          setChannelHealthMap((prev) => {
            const next = { ...prev };
            Object.entries(results).forEach(([url, r]: [string, any]) => {
              next[url] = {
                healthStatus: r.status,
                latencyMs: r.latencyMs,
                lastChecked: Date.now(),
              };
            });
            return next;
          });

          Object.values(results).forEach((r: any) => {
            checkedTotal++;
            if (r.status === 'online') onlineTotal++;
            else if (r.status === 'slow') slowTotal++;
            else offlineTotal++;
          });
        }
      } catch (err) {
        console.warn('Batch validation chunk error:', err);
      }

      const currentBatchIdx = Math.floor(i / BATCH_SIZE) + 1;
      const progress = Math.min(100, Math.round((currentBatchIdx / totalBatches) * 100));

      setValidationSummary({
        totalChecked: checkedTotal,
        onlineCount: onlineTotal,
        slowCount: slowTotal,
        offlineCount: offlineTotal,
        lastValidatedAt: Date.now(),
        isValidating: i + BATCH_SIZE < channelsToScan.length,
        progressPercent: progress,
      });
    }

    setValidationSummary((prev) => ({
      ...prev,
      isValidating: false,
      progressPercent: 100,
      lastValidatedAt: Date.now(),
    }));
  };

  const handleToggleFavorite = (channel: Channel) => {
    FavoritesStorage.toggle(channel.streamUrl);
  };

  // Summarize all categories across combined playlists for Settings -> Parental / Hide Groups
  const { allCategoriesSummary, lockedGroupsCount } = useMemo(() => {
    const map = new Map<string, CategorySummaryItem>();
    for (const item of combinedChannels) {
      const display = getDisplayCategoryName(item.group);
      const key = normalizeCategoryKey(item.group);
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { name: display, key, count: 1 });
      }
    }
    const list = Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
    const lockedCount = list.filter((c) => isCategoryProtected(c.name, parentalSettings)).length;
    return { allCategoriesSummary: list, lockedGroupsCount: lockedCount };
  }, [combinedChannels, parentalSettings]);

  // Apply Hidden Categories & Parental PIN Lock across Live TV, Movies, and Series
  const visibleChannels = useMemo(() => {
    return combinedChannels.filter((item) => {
      if (isCategoryHidden(item.group, parentalSettings)) return false;
      if (isCategoryBlockedByParental(item.group, parentalSettings, isParentalUnlocked)) {
        return false;
      }
      return true;
    });
  }, [combinedChannels, parentalSettings, isParentalUnlocked]);

  // Partition visible channels into Live TV, Movies (VOD), and Series
  const { liveChannels, movieItems, seriesItems } = useMemo(() => {
    const live: Channel[] = [];
    const movies: Channel[] = [];
    const series: Channel[] = [];

    for (const item of visibleChannels) {
      if (item.mediaType === 'movie') {
        movies.push(item);
      } else if (item.mediaType === 'series') {
        series.push(item);
      } else {
        live.push(item);
      }
    }

    return { liveChannels: live, movieItems: movies, seriesItems: series };
  }, [visibleChannels]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    liveChannels.forEach((ch) => {
      if (ch.group && ch.group.trim()) {
        set.add(ch.group.trim());
      }
    });
    const sorted = Array.from(set).sort((a, b) => a.localeCompare(b));
    return ['All', ...sorted];
  }, [liveChannels]);

  const favoriteChannels = useMemo(() => {
    return visibleChannels.filter((ch) => favorites.has(ch.streamUrl));
  }, [visibleChannels, favorites]);

  const displayChannels: ChannelUiModel[] = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return liveChannels
      .filter((ch) => {
        if (hideOfflineChannels && ch.healthStatus === 'offline') return false;
        if (selectedSourceId !== 'all' && ch.sourceId !== selectedSourceId) return false;

        const isFav = favorites.has(ch.streamUrl);
        if (showFavoritesOnly && !isFav) return false;

        const matchesCat =
          selectedCategory === 'All' ||
          (ch.group && ch.group.toLowerCase() === selectedCategory.toLowerCase());

        const matchesQuery =
          !query ||
          ch.name.toLowerCase().includes(query) ||
          (ch.group && ch.group.toLowerCase().includes(query)) ||
          (ch.sourceName && ch.sourceName.toLowerCase().includes(query));

        return matchesCat && matchesQuery;
      })
      .map((ch) => ({
        channel: ch,
        isFavorite: favorites.has(ch.streamUrl),
      }))
      .sort((a, b) => {
        if (a.isFavorite && !b.isFavorite) return -1;
        if (!a.isFavorite && b.isFavorite) return 1;
        return a.channel.name.localeCompare(b.channel.name, undefined, { sensitivity: 'base' });
      });
  }, [
    liveChannels,
    searchQuery,
    selectedCategory,
    selectedSourceId,
    showFavoritesOnly,
    hideOfflineChannels,
    favorites,
  ]);

  const currentIndex = useMemo(() => {
    if (!selectedChannel) return -1;
    return displayChannels.findIndex((item) => item.channel.streamUrl === selectedChannel.streamUrl);
  }, [displayChannels, selectedChannel]);

  const handleNextChannel = useCallback(() => {
    if (displayChannels.length === 0) return;
    const nextIdx = (currentIndex + 1) % displayChannels.length;
    recordChannelWatch(displayChannels[nextIdx].channel);
  }, [displayChannels, currentIndex, recordChannelWatch]);

  const handlePrevChannel = useCallback(() => {
    if (displayChannels.length === 0) return;
    const prevIdx = (currentIndex - 1 + displayChannels.length) % displayChannels.length;
    recordChannelWatch(displayChannels[prevIdx].channel);
  }, [displayChannels, currentIndex, recordChannelWatch]);

  // Android TV & Firestick Remote Back button & D-pad navigation
  const handleRemoteBack = useCallback((): boolean => {
    if (pinModalState.isOpen) {
      setPinModalState((prev) => ({ ...prev, isOpen: false }));
      return true;
    }
    if (isPlayerLarge) {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      setIsPlayerLarge(false);
      return true;
    }
    if (isVpnAdOpen) {
      setIsVpnAdOpen(false);
      return true;
    }
    if (isDiagnosticsOpen) {
      setIsDiagnosticsOpen(false);
      return true;
    }
    if (isSettingsOpen) {
      setIsSettingsOpen(false);
      return true;
    }
    if (isVpnModalOpen) {
      setIsVpnModalOpen(false);
      return true;
    }
    if (isCustomPlaylistOpen) {
      setIsCustomPlaylistOpen(false);
      return true;
    }
    if (isCountryPickerOpen) {
      setIsCountryPickerOpen(false);
      return true;
    }
    if (isRevalidateModalOpen) {
      setIsRevalidateModalOpen(false);
      return true;
    }
    if (isAndroidModalOpen) {
      setIsAndroidModalOpen(false);
      return true;
    }
    if (isWizardOpen) {
      handleFinishWizard('home');
      return true;
    }
    if (activeView !== 'home') {
      setActiveView('home');
      return true;
    }
    return false;
  }, [
    pinModalState.isOpen,
    isPlayerLarge,
    isVpnAdOpen,
    isDiagnosticsOpen,
    isSettingsOpen,
    isVpnModalOpen,
    isCustomPlaylistOpen,
    isCountryPickerOpen,
    isRevalidateModalOpen,
    isAndroidModalOpen,
    isWizardOpen,
    activeView,
  ]);

  useTvRemoteNavigation({
    onBack: handleRemoteBack,
    onChannelUp: activeView === 'player' ? handleNextChannel : undefined,
    onChannelDown: activeView === 'player' ? handlePrevChannel : undefined,
  });

  // Match Open-EPG program info for currently playing channel
  const selectedChannelEpg = useMemo(() => {
    if (!selectedChannel) return undefined;
    const byId = selectedChannel.tvgId
      ? epgPrograms[normalizeEpgKey(selectedChannel.tvgId)]
      : undefined;
    if (byId?.now || byId?.next) return byId;
    return epgPrograms[normalizeEpgKey(selectedChannel.name)];
  }, [selectedChannel, epgPrograms]);

  const healthPercent =
    validationSummary.totalChecked > 0
      ? Math.round(
          ((validationSummary.onlineCount + validationSummary.slowCount) /
            validationSummary.totalChecked) *
            100
        )
      : null;

  const activeVpnProfile = vpnProfiles.find((p) => p.id === activeVpnProfileId) || null;
  const activeVpnCountry = getVpnCountry(activeVpnProfile?.countryCode);
  const activeVpnCountryLabel = activeVpnCountry
    ? `${activeVpnCountry.flag} ${activeVpnCountry.code.toUpperCase()}`
    : activeVpnProfile
    ? 'VPN Ready'
    : undefined;

  // Smart VPN country recommendation based on current channel, user location, or latest diagnostic run
  const activeVpnSuggestion = useMemo(() => {
    if (diagnosticVpnSuggestion) return diagnosticVpnSuggestion;
    return recommendVpnCountry({
      channel: selectedChannel,
      networkInfo,
      vpnProfiles,
      pinnedCountries: pinnedVpnCountries,
    });
  }, [diagnosticVpnSuggestion, selectedChannel, networkInfo, vpnProfiles, pinnedVpnCountries]);

  const handleApplySuggestedVpn = useCallback(
    (suggestion: VpnCountrySuggestion) => {
      setDiagnosticVpnSuggestion(suggestion);
      if (!pinnedVpnCountries.includes(suggestion.countryCode)) {
        handleTogglePinnedCountry(suggestion.countryCode);
      }
      if (suggestion.matchingProfileId) {
        setActiveVpnProfileId(suggestion.matchingProfileId);
      }
      setIsDiagnosticsOpen(false);
      handleRequestOpenVpn();
    },
    [pinnedVpnCountries, handleRequestOpenVpn]
  );

  return (
    <div className="flex flex-col md:flex-row h-screen w-screen bg-zinc-950 text-zinc-100 overflow-hidden font-sans">
      {/* Collapsible Left Navigation Sidebar (Alive TV) */}
      <Sidebar
        activeView={activeView}
        onChangeView={setActiveView}
        currentCountry={selectedCountry}
        activeSourcesCount={activeSources.length}
        totalChannels={liveChannels.length}
        moviesCount={movieItems.length}
        seriesCount={seriesItems.length}
        onOpenCustomPlaylist={() => setIsCustomPlaylistOpen(true)}
        onOpenAndroidSource={() => setIsAndroidModalOpen(true)}
        onOpenRevalidate={() => setIsRevalidateModalOpen(true)}
        onOpenVpn={handleRequestOpenVpn}
        onOpenWizard={() => setIsWizardOpen(true)}
        onOpenSettings={() => handleOpenSettings('themes')}
        onOpenDiagnostics={() => setIsDiagnosticsOpen(true)}
        vpnDetected={Boolean(networkInfo?.likelyVpn || activeVpnProfileId)}
        activeVpnCountryLabel={activeVpnCountryLabel}
        isValidating={validationSummary.isValidating}
        onlinePercent={healthPercent}
      />

      {/* Main Content Viewport */}
      <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {activeView === 'home' ? (
          <HomeView
            selectedCountry={selectedCountry}
            regionalEnabled={regionalEnabled}
            regionalColor={regionalColor}
            totalChannels={liveChannels.length}
            moviesCount={movieItems.length}
            seriesCount={seriesItems.length}
            selectedChannel={selectedChannel}
            recentChannels={recentChannels}
            favoriteChannels={favoriteChannels}
            savedProfiles={savedProfiles}
            pinnedVpnCountries={pinnedVpnCountries}
            vpnProfiles={vpnProfiles}
            activeVpnProfileId={activeVpnProfileId}
            onOpenPlayer={() => setActiveView('player')}
            onOpenMovies={() => setActiveView('movies')}
            onOpenSeries={() => setActiveView('series')}
            onPlayChannel={(ch) => {
              recordChannelWatch(ch);
              setActiveView('player');
            }}
            onOpenAddPlaylist={() => setIsCustomPlaylistOpen(true)}
            onOpenVpn={handleRequestOpenVpn}
            onOpenDiagnostics={() => setIsDiagnosticsOpen(true)}
            onOpenSettings={() => handleOpenSettings('themes')}
            onOpenCountryPicker={() => setIsCountryPickerOpen(true)}
            onOpenWizard={() => setIsWizardOpen(true)}
          />
        ) : activeView === 'movies' ? (
          <VodCatalogView
            key="movies"
            mode="movie"
            items={movieItems}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            onRecordWatch={recordChannelWatch}
            onOpenAddPlaylist={() => setIsCustomPlaylistOpen(true)}
            onSwitchToLiveTv={() => setActiveView('player')}
          />
        ) : activeView === 'series' ? (
          <VodCatalogView
            key="series"
            mode="series"
            items={seriesItems}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            onRecordWatch={recordChannelWatch}
            onOpenAddPlaylist={() => setIsCustomPlaylistOpen(true)}
            onSwitchToLiveTv={() => setActiveView('player')}
          />
        ) : (
          <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
            {/* Left: Video Player + Non-Fullscreen Chartboost Banner */}
            <div
              className={
                isPlayerLarge
                  ? 'fixed inset-0 z-50 w-screen h-screen bg-black flex flex-col'
                  : 'w-full lg:w-3/5 xl:w-2/3 h-72 sm:h-96 lg:h-full bg-black flex flex-col shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-800'
              }
            >
              <div className="flex-1 min-h-0 relative">
                <VideoPlayer
                  channel={selectedChannel}
                  epgEntry={selectedChannelEpg}
                  onOpenAddPlaylist={() => setIsCustomPlaylistOpen(true)}
                  onOpenDiagnostics={() => setIsDiagnosticsOpen(true)}
                  onNextChannel={handleNextChannel}
                  onPrevChannel={handlePrevChannel}
                  onToggleFavorite={handleToggleFavorite}
                  isFavorite={selectedChannel ? favorites.has(selectedChannel.streamUrl) : false}
                  isExpanded={isPlayerLarge}
                  onToggleExpand={setIsPlayerLarge}
                />
              </div>
              {!isAdFreeRewardActive && !isPlayerLarge && (
                <PlayerBannerAd config={adConfig} onOpenAdSettings={handleOpenAdSettings} />
              )}
            </div>

            {/* Right: Combined Color-Coded Channel Catalog */}
            <div className="w-full lg:w-2/5 xl:w-1/3 flex-1 flex flex-col min-h-0 bg-zinc-950">
              <ChannelFilterBar
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                categories={categories}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                selectedCountry={selectedCountry}
                onOpenCountryPicker={() => setIsCountryPickerOpen(true)}
                showFavoritesOnly={showFavoritesOnly}
                onToggleFavoritesOnly={() => setShowFavoritesOnly(!showFavoritesOnly)}
                favoritesCount={favorites.size}
                totalFilteredCount={displayChannels.length}
                viewMode={viewMode}
                onToggleViewMode={() => setViewMode(viewMode === 'list' ? 'grid' : 'list')}
                onOpenRevalidate={() => setIsRevalidateModalOpen(true)}
                hideOfflineChannels={hideOfflineChannels}
                onToggleHideOffline={() => setHideOfflineChannels(!hideOfflineChannels)}
                hasTestedHealth={validationSummary.totalChecked > 0}
                isValidating={validationSummary.isValidating}
                activeSources={activeSources}
                selectedSourceId={selectedSourceId}
                onSelectSourceId={setSelectedSourceId}
                hasParentalPin={Boolean(parentalSettings.pin)}
                isParentalUnlocked={isParentalUnlocked}
                hiddenGroupsCount={parentalSettings.hiddenCategories.length}
                lockedGroupsCount={lockedGroupsCount}
                onOpenParentalSettings={() => handleOpenSettings('parental')}
                onToggleParentalLock={() => {
                  if (isParentalUnlocked) {
                    handleLockParentalSession();
                  } else {
                    handleRequestPinAction('unlock');
                  }
                }}
              />

              <ChannelList
                channels={displayChannels}
                selectedChannel={selectedChannel}
                onSelectChannel={recordChannelWatch}
                onExpandChannel={(ch) => {
                  recordChannelWatch(ch);
                  setIsPlayerLarge(true);
                }}
                onToggleFavorite={handleToggleFavorite}
                viewMode={viewMode}
                isLoading={isLoading}
                epgPrograms={epgPrograms}
                showSourceTags={activeSources.length > 1}
              />
            </div>
          </div>
        )}
      </main>

      {/* Alive TV Settings Modal (Themes, Open-EPG, Combined Lists, Parental Lock & Help Us) */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        initialTab={settingsInitialTab}
        theme={themeSettings}
        onUpdateTheme={setThemeSettings}
        epgSettings={epgSettings}
        onUpdateEpgSettings={handleUpdateEpgSettings}
        onFetchEpg={handleFetchEpg}
        isLoadingEpg={isLoadingEpg}
        epgStatus={epgStatus}
        regionalEnabled={regionalEnabled}
        onToggleRegionalEnabled={handleToggleRegionalEnabled}
        regionalColor={regionalColor}
        onChangeRegionalColor={handleChangeRegionalColor}
        onOpenPlaylistManager={() => setIsCustomPlaylistOpen(true)}
        onWatchRewardedAd={handleWatchRewardedAd}
        onOpenAdSettings={handleOpenAdSettings}
        adFreeUntil={adFreeUntil}
        supporterCount={supporterCount}
        rewardedLocationName={adConfig.chartboostRewardedLocation || 'Help_Us_Reward'}
        allCategories={allCategoriesSummary}
        parentalSettings={parentalSettings}
        isParentalUnlocked={isParentalUnlocked}
        onUpdateParentalSettings={handleUpdateParentalSettings}
        onRequestPinAction={handleRequestPinAction}
        onLockParentalSession={handleLockParentalSession}
      />

      {/* 4-Digit Living-Room Parental PIN Modal */}
      <ParentalPinModal
        isOpen={pinModalState.isOpen}
        mode={pinModalState.mode}
        currentPin={parentalSettings.pin}
        onSuccess={handlePinSuccess}
        onCancel={() => setPinModalState((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* 5-Stage ISP Blockage & Speed Diagnostics Modal */}
      <DiagnosticsModal
        isOpen={isDiagnosticsOpen}
        onClose={() => setIsDiagnosticsOpen(false)}
        selectedChannel={selectedChannel}
        savedProfiles={savedProfiles}
        networkInfo={networkInfo}
        vpnProfiles={vpnProfiles}
        pinnedVpnCountries={pinnedVpnCountries}
        onOpenVpn={handleRequestOpenVpn}
        onApplySuggestedVpn={handleApplySuggestedVpn}
      />

      {/* First-Launch Setup Wizard */}
      <OnboardingWizard
        isOpen={isWizardOpen}
        countries={COUNTRIES}
        selectedCountry={selectedCountry}
        onSelectCountry={handleSelectCountry}
        onConnectManual={handleConnectManual}
        pinnedVpnCountries={pinnedVpnCountries}
        onTogglePinnedVpnCountry={handleTogglePinnedCountry}
        vpnProfiles={vpnProfiles}
        onAddVpnProfile={handleAddVpnProfile}
        autoMatchCountry={autoMatchCountry}
        onToggleAutoMatchCountry={() => setAutoMatchCountry((v) => !v)}
        killSwitchEnabled={killSwitchEnabled}
        onToggleKillSwitch={() => setKillSwitchEnabled((v) => !v)}
        onComplete={handleFinishWizard}
        onSkip={() => handleFinishWizard('home')}
      />

      {/* Full-Screen Chartboost Interstitial (VPN) & Rewarded (Help Us) Ad Modal */}
      <VpnInterstitialAdModal
        isOpen={isVpnAdOpen}
        mode={adMode}
        initialShowSettings={adOpenInSettings}
        config={adConfig}
        onUpdateConfig={handleUpdateAdConfig}
        onContinueToVpn={handleCompleteVpnAd}
        onClaimReward={handleClaimReward}
        onCancel={() => {
          setIsVpnAdOpen(false);
          setAdOpenInSettings(false);
          setAdMode('interstitial');
        }}
      />

      {/* Revalidate & Stream Health Modal */}
      <RevalidateModal
        isOpen={isRevalidateModalOpen}
        onClose={() => setIsRevalidateModalOpen(false)}
        selectedCountry={selectedCountry}
        activeProfile={savedProfiles.find((p) => p.enabled !== false) || null}
        customSourceUrl={undefined}
        onRevalidateSource={handleRevalidateSource}
        onRunHealthScan={handleRunHealthScan}
        validationSummary={validationSummary}
        hideOfflineChannels={hideOfflineChannels}
        onToggleHideOffline={() => setHideOfflineChannels(!hideOfflineChannels)}
        autoRevalidateInterval={autoRevalidateInterval}
        onChangeAutoRevalidateInterval={setAutoRevalidateInterval}
        lastSyncTimestamp={lastSyncTimestamp}
      />

      {/* Country Selection Modal */}
      <CountryPickerDialog
        isOpen={isCountryPickerOpen}
        onClose={() => setIsCountryPickerOpen(false)}
        countries={COUNTRIES}
        selectedCountry={selectedCountry}
        onSelectCountry={handleSelectCountry}
      />

      {/* Add & Combine Playlists Modal with Color Pickers */}
      <CustomPlaylistModal
        isOpen={isCustomPlaylistOpen}
        onClose={() => setIsCustomPlaylistOpen(false)}
        savedProfiles={savedProfiles}
        selectedCountry={selectedCountry}
        regionalEnabled={regionalEnabled}
        regionalColor={regionalColor}
        onToggleRegionalEnabled={handleToggleRegionalEnabled}
        onChangeRegionalColor={handleChangeRegionalColor}
        onToggleProfileEnabled={handleToggleProfileEnabled}
        onChangeProfileColor={handleChangeProfileColor}
        onConnectManual={handleConnectManual}
        onDeleteSavedProfile={handleDeleteSavedProfile}
        onLoadUrl={handleLoadCustomUrl}
        onLoadContent={handleLoadRawContent}
      />

      {/* Full Edition Android Studio Project Downloader */}
      <AndroidSourceModal
        isOpen={isAndroidModalOpen}
        onClose={() => setIsAndroidModalOpen(false)}
      />

      {/* Built-in VPN & Network Tunnel Modal */}
      <NetworkVpnModal
        isOpen={isVpnModalOpen}
        onClose={() => {
          setIsVpnModalOpen(false);
          setDiagnosticVpnSuggestion(null);
        }}
        networkInfo={networkInfo}
        isCheckingNetwork={isCheckingNetwork}
        onRefreshNetwork={refreshNetworkInfo}
        vpnProfiles={vpnProfiles}
        activeVpnProfileId={activeVpnProfileId}
        onAddVpnProfile={handleAddVpnProfile}
        onSelectVpnProfile={setActiveVpnProfileId}
        onDeleteVpnProfile={handleDeleteVpnProfile}
        pinnedCountries={pinnedVpnCountries}
        onTogglePinnedCountry={handleTogglePinnedCountry}
        autoMatchCountry={autoMatchCountry}
        onToggleAutoMatchCountry={() => setAutoMatchCountry((v) => !v)}
        killSwitchEnabled={killSwitchEnabled}
        onToggleKillSwitch={() => setKillSwitchEnabled((v) => !v)}
        splitTunnelEnabled={splitTunnelEnabled}
        onToggleSplitTunnel={() => setSplitTunnelEnabled((v) => !v)}
        suggestedVpn={activeVpnSuggestion}
      />
    </div>
  );
}
