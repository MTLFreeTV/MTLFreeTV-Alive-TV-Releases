import React, { useState, useEffect } from 'react';
import {
  X,
  Link2,
  Upload,
  FileText,
  CheckCircle2,
  KeyRound,
  Eye,
  EyeOff,
  Trash2,
  Server,
  AlertCircle,
  Loader2,
  Layers,
  Globe,
} from 'lucide-react';
import {
  Country,
  PlaylistAuthMode,
  PlaylistColorKey,
  SavedPlaylistProfile,
} from '../types/iptv';
import { PlaylistStorage } from '../utils/playlistStorage';
import {
  PLAYLIST_COLORS,
  getPlaylistColor,
  pickNextPlaylistColor,
} from '../utils/playlistColors';

export interface ManualConnectPayload {
  name: string;
  url: string;
  username?: string;
  password?: string;
  authMode: 'xtream_m3u8' | 'xtream_ts' | 'basic_auth';
  color?: PlaylistColorKey;
}

interface CustomPlaylistModalProps {
  isOpen: boolean;
  onClose: () => void;
  savedProfiles: SavedPlaylistProfile[];
  selectedCountry: Country;
  regionalEnabled: boolean;
  regionalColor: PlaylistColorKey;
  onToggleRegionalEnabled: () => void;
  onChangeRegionalColor: (color: PlaylistColorKey) => void;
  onToggleProfileEnabled: (id: string) => void;
  onChangeProfileColor: (id: string, color: PlaylistColorKey) => void;
  onConnectManual: (payload: ManualConnectPayload) => Promise<{ ok: boolean; error?: string }>;
  onDeleteSavedProfile: (id: string) => void;
  onLoadUrl: (url: string, color: PlaylistColorKey, label?: string) => Promise<void>;
  onLoadContent: (content: string, name: string, color: PlaylistColorKey) => void;
}

export const CustomPlaylistModal: React.FC<CustomPlaylistModalProps> = ({
  isOpen,
  onClose,
  savedProfiles,
  selectedCountry,
  regionalEnabled,
  regionalColor,
  onToggleRegionalEnabled,
  onChangeRegionalColor,
  onToggleProfileEnabled,
  onChangeProfileColor,
  onConnectManual,
  onDeleteSavedProfile,
  onLoadUrl,
  onLoadContent,
}) => {
  const [tab, setTab] = useState<'manage' | 'manual' | 'url' | 'file' | 'presets'>('manual');
  const [profileName, setProfileName] = useState('');
  const [serverUrl, setServerUrl] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authMode, setAuthMode] = useState<'xtream_m3u8' | 'xtream_ts' | 'basic_auth'>('xtream_m3u8');
  const [selectedColor, setSelectedColor] = useState<PlaylistColorKey>('emerald');

  const [customUrl, setCustomUrl] = useState('');
  const [customUrlName, setCustomUrlName] = useState('');
  const [rawM3u, setRawM3u] = useState('');
  const [fileName, setFileName] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      const used: PlaylistColorKey[] = [
        regionalColor,
        ...savedProfiles.map((p) => p.color || 'emerald'),
      ];
      setSelectedColor(pickNextPlaylistColor(used));
    }
  }, [isOpen, savedProfiles, regionalColor]);

  if (!isOpen) return null;

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serverUrl.trim()) return;
    setErrorMsg(null);
    setIsConnecting(true);
    try {
      const result = await onConnectManual({
        name: profileName.trim() || (username.trim() ? `${username.trim()} Server` : 'Custom Playlist'),
        url: serverUrl.trim(),
        username: username.trim() || undefined,
        password: password || undefined,
        authMode,
        color: selectedColor,
      });
      if (result.ok) {
        setProfileName('');
        setServerUrl('');
        setUsername('');
        setPassword('');
        onClose();
      } else {
        setErrorMsg(result.error || 'Could not load playlist. Check URL, username, and password.');
      }
    } finally {
      setIsConnecting(false);
    }
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customUrl.trim()) return;
    setErrorMsg(null);
    setIsConnecting(true);
    try {
      await onLoadUrl(customUrl.trim(), selectedColor, customUrlName.trim() || undefined);
      setCustomUrl('');
      setCustomUrlName('');
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load playlist from URL.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        onLoadContent(text, file.name, selectedColor);
        onClose();
      }
    };
    reader.readAsText(file);
  };

  const handleRawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawM3u.trim()) return;
    onLoadContent(rawM3u.trim(), 'Pasted M3U Playlist', selectedColor);
    setRawM3u('');
    onClose();
  };

  const samplePlaylists = [
    {
      name: 'Global News Channels',
      url: 'https://iptv-org.github.io/iptv/categories/news.m3u',
      desc: '24/7 International News broadcasters',
    },
    {
      name: 'World Sports & Outdoor Feeds',
      url: 'https://iptv-org.github.io/iptv/categories/sports.m3u',
      desc: 'Sports, racing, sailing, and live events',
    },
    {
      name: 'International Music Channels',
      url: 'https://iptv-org.github.io/iptv/categories/music.m3u',
      desc: 'Live concerts, festivals, and music TV',
    },
    {
      name: 'Movies & Classic Cinema Feeds',
      url: 'https://iptv-org.github.io/iptv/categories/movies.m3u',
      desc: 'Movie channels and cinema streams',
    },
  ];

  const getAuthLabel = (mode: PlaylistAuthMode) => {
    switch (mode) {
      case 'xtream_m3u8':
        return 'Xtream HLS';
      case 'xtream_ts':
        return 'Xtream TS';
      case 'basic_auth':
        return 'M3U URL';
      case 'local_file':
        return 'Local File';
    }
  };

  const renderColorPicker = () => (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-zinc-300">
        Playlist Identification Color (shown on every channel from this list)
      </label>
      <div className="flex flex-wrap items-center gap-2">
        {PLAYLIST_COLORS.map((c) => {
          const isSelected = selectedColor === c.key;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => setSelectedColor(c.key)}
              className={`min-h-[42px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors ${
                isSelected
                  ? 'border-emerald-500 bg-emerald-500/15 text-white'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <span
                className="w-3.5 h-3.5 rounded-full shrink-0"
                style={{ backgroundColor: c.hex }}
              />
              <span>{c.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const enabledCount =
    (regionalEnabled ? 1 : 0) + savedProfiles.filter((p) => p.enabled !== false).length;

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
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Add &amp; Combine Playlists
              </h3>
              <p className="text-xs text-zinc-400">
                New lists automatically combine with your active lists ({enabledCount} active)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switch */}
        <div className="flex flex-wrap border-b border-zinc-800 bg-zinc-950/50 p-1.5 gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTab('manage');
              setErrorMsg(null);
            }}
            className={`flex-1 min-h-[44px] px-3 text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-1.5 ${
              tab === 'manage' ? 'bg-emerald-600 text-white' : 'text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Combined ({enabledCount})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('manual');
              setErrorMsg(null);
            }}
            className={`flex-1 min-h-[44px] px-3 text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-1.5 ${
              tab === 'manual' ? 'bg-emerald-600 text-white' : 'text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span>Server Login</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('url');
              setErrorMsg(null);
            }}
            className={`flex-1 min-h-[44px] px-3 text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-1.5 ${
              tab === 'url' ? 'bg-emerald-600 text-white' : 'text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <Link2 className="w-4 h-4" />
            <span>M3U URL</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('file');
              setErrorMsg(null);
            }}
            className={`flex-1 min-h-[44px] px-3 text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-1.5 ${
              tab === 'file' ? 'bg-emerald-600 text-white' : 'text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>Upload File</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('presets');
              setErrorMsg(null);
            }}
            className={`flex-1 min-h-[44px] px-3 text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-1.5 ${
              tab === 'presets' ? 'bg-emerald-600 text-white' : 'text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Curations</span>
          </button>
        </div>

        {/* Content */}
        <div className="p-5 flex-1 overflow-y-auto space-y-4">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* TAB: Manage Combined Lists & Colors */}
          {tab === 'manage' && (
            <div className="space-y-4">
              <p className="text-xs text-zinc-400 leading-relaxed">
                Toggle playlists ON to combine all their Live TV, Movies, and Series into one unified guide. Pick a distinct color for each list so you can instantly tell where every channel comes from.
              </p>

              {/* Regional Feed Card */}
              <div className="p-4 rounded-2xl border border-zinc-800 bg-zinc-950/70 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: getPlaylistColor(regionalColor).hex }}
                    />
                    <Globe className="w-5 h-5 text-zinc-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {selectedCountry.flag} {selectedCountry.name} Regional Feed
                      </p>
                      <p className="text-xs text-zinc-400">Built-in public regional playlist</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleRegionalEnabled}
                    className={`min-h-[44px] px-4 rounded-xl text-xs font-bold border transition-colors shrink-0 ${
                      regionalEnabled
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-zinc-800 text-zinc-300 border-zinc-700'
                    }`}
                  >
                    {regionalEnabled ? 'Combined ON' : 'Hidden'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {PLAYLIST_COLORS.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => onChangeRegionalColor(c.key)}
                      title={`Set regional feed color to ${c.label}`}
                      className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-transform ${
                        regionalColor === c.key ? 'border-white scale-110' : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      aria-label={`Set regional color to ${c.label}`}
                    />
                  ))}
                </div>
              </div>

              {/* Saved Custom Playlists */}
              {savedProfiles.length === 0 ? (
                <div className="p-6 rounded-2xl border border-dashed border-zinc-800 text-center space-y-3">
                  <p className="text-sm font-semibold text-zinc-200">No custom playlists added yet</p>
                  <p className="text-xs text-zinc-400">
                    Add your Xtream Server Login, M3U URL, or local M3U file and it will automatically merge with your guide.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('manual')}
                    className="min-h-[46px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold"
                  >
                    Add First Playlist
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {savedProfiles.map((prof) => {
                    const isEnabled = prof.enabled !== false;
                    const colorOpt = getPlaylistColor(prof.color);
                    return (
                      <div
                        key={prof.id}
                        className="p-4 rounded-2xl border border-zinc-800 bg-zinc-950/70 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="w-3.5 h-3.5 rounded-full shrink-0"
                              style={{ backgroundColor: colorOpt.hex }}
                            />
                            <Server className="w-5 h-5 text-emerald-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-white truncate">
                                  {prof.name}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[10px] font-mono">
                                  {getAuthLabel(prof.authMode)}
                                </span>
                              </div>
                              <p className="text-xs text-zinc-400 font-mono truncate">
                                {prof.username ? `${prof.username} @ ` : ''}
                                {PlaylistStorage.sanitizeDisplayUrl(prof.url)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onToggleProfileEnabled(prof.id)}
                              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border transition-colors ${
                                isEnabled
                                  ? 'bg-emerald-600 text-white border-emerald-500'
                                  : 'bg-zinc-800 text-zinc-300 border-zinc-700'
                              }`}
                            >
                              {isEnabled ? 'Combined ON' : 'Hidden'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteSavedProfile(prof.id)}
                              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-rose-400 hover:bg-zinc-900 border border-zinc-800 transition-colors"
                              title="Remove playlist"
                              aria-label="Remove playlist"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {PLAYLIST_COLORS.map((c) => (
                            <button
                              key={c.key}
                              type="button"
                              onClick={() => onChangeProfileColor(prof.id, c.key)}
                              title={`Set ${prof.name} color to ${c.label}`}
                              className={`w-8 h-8 rounded-full border-2 transition-transform ${
                                (prof.color || 'emerald') === c.key
                                  ? 'border-white scale-110'
                                  : 'border-transparent opacity-70 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: c.hex }}
                              aria-label={`Set ${prof.name} color to ${c.label}`}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB: Manual Login */}
          {tab === 'manual' && (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Connection Format
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setAuthMode('xtream_m3u8')}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                      authMode === 'xtream_m3u8'
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                    }`}
                  >
                    Xtream (HLS)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('xtream_ts')}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                      authMode === 'xtream_ts'
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                    }`}
                  >
                    Xtream (MPEG-TS)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('basic_auth')}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                      authMode === 'basic_auth'
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                    }`}
                  >
                    M3U + Basic Auth
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Playlist Name
                </label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="e.g. Sports Provider, Family TV, Movies VOD"
                  className="w-full min-h-[46px] bg-zinc-950 border border-zinc-700/80 rounded-xl px-4 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  {authMode === 'basic_auth' ? 'Playlist M3U / M3U8 URL' : 'Server / Portal URL'}
                </label>
                <input
                  type="url"
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  placeholder={
                    authMode === 'basic_auth'
                      ? 'https://provider.example.com/playlist.m3u'
                      : 'http://server.example.com:8080'
                  }
                  required
                  className="w-full min-h-[46px] bg-zinc-950 border border-zinc-700/80 rounded-xl px-4 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Username {authMode === 'basic_auth' && <span className="text-zinc-500">(optional)</span>}
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required={authMode !== 'basic_auth'}
                    autoComplete="off"
                    placeholder="Enter username"
                    className="w-full min-h-[46px] bg-zinc-950 border border-zinc-700/80 rounded-xl px-4 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Password {authMode === 'basic_auth' && <span className="text-zinc-500">(optional)</span>}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required={authMode !== 'basic_auth'}
                      autoComplete="off"
                      placeholder="Enter password"
                      className="w-full min-h-[46px] bg-zinc-950 border border-zinc-700/80 rounded-xl pl-4 pr-11 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-zinc-400 hover:text-white"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {renderColorPicker()}

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[48px] px-5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isConnecting}
                  className="min-h-[48px] px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center gap-2"
                >
                  {isConnecting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isConnecting ? 'Connecting...' : 'Add & Combine List'}</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB: Direct URL */}
          {tab === 'url' && (
            <form onSubmit={handleUrlSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Playlist Label (optional)
                </label>
                <input
                  type="text"
                  value={customUrlName}
                  onChange={(e) => setCustomUrlName(e.target.value)}
                  placeholder="e.g. UK Sports, News List"
                  className="w-full min-h-[46px] bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  M3U / M3U8 Playlist Web URL
                </label>
                <input
                  type="url"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://example.com/playlist.m3u"
                  required
                  className="w-full min-h-[46px] bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              {renderColorPicker()}

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[48px] px-5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isConnecting}
                  className="min-h-[48px] px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center gap-2"
                >
                  {isConnecting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Add &amp; Combine URL</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB: Upload File */}
          {tab === 'file' && (
            <div className="space-y-4">
              {renderColorPicker()}

              <label className="border-2 border-dashed border-zinc-700 hover:border-emerald-500/80 rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer transition-colors bg-zinc-950/40 text-center">
                <Upload className="w-8 h-8 text-emerald-400 mb-2" />
                <span className="text-sm font-semibold text-zinc-200">
                  {fileName || 'Click to browse or drop .m3u / .m3u8 file'}
                </span>
                <span className="text-xs text-zinc-500 mt-1">
                  Combines automatically with your existing playlists
                </span>
                <input
                  type="file"
                  accept=".m3u,.m3u8,text/plain"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Or Paste Raw M3U Content
                </label>
                <textarea
                  rows={4}
                  value={rawM3u}
                  onChange={(e) => setRawM3u(e.target.value)}
                  placeholder={'#EXTM3U\n#EXTINF:-1 tvg-logo="...", Channel Name\nhttps://...'}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl p-3 text-xs font-mono text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {rawM3u.trim() && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleRawSubmit}
                    className="min-h-[48px] px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors"
                  >
                    Add &amp; Combine Pasted M3U
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB: Curations */}
          {tab === 'presets' && (
            <div className="space-y-4">
              {renderColorPicker()}
              <div className="space-y-2.5">
                {samplePlaylists.map((item) => (
                  <button
                    key={item.url}
                    type="button"
                    disabled={isConnecting}
                    onClick={async () => {
                      setIsConnecting(true);
                      try {
                        await onLoadUrl(item.url, selectedColor, item.name);
                        onClose();
                      } catch (err: any) {
                        setErrorMsg(err?.message || 'Failed to add playlist');
                      } finally {
                        setIsConnecting(false);
                      }
                    }}
                    className="w-full min-h-[64px] p-4 rounded-xl bg-zinc-950/80 hover:bg-zinc-800/80 border border-zinc-800 hover:border-emerald-500/50 text-left transition-colors flex items-center justify-between gap-3 group"
                  >
                    <div>
                      <h4 className="text-sm font-bold text-white group-hover:text-emerald-400 transition-colors">
                        {item.name}
                      </h4>
                      <p className="text-xs text-zinc-400 mt-0.5">{item.desc}</p>
                    </div>
                    <CheckCircle2 className="w-5 h-5 text-zinc-500 group-hover:text-emerald-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
