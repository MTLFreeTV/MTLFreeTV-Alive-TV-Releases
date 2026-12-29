import React, { useState } from 'react';
import {
  Play,
  Tv,
  Film,
  Clapperboard,
  KeyRound,
  Shield,
  Gauge,
  Star,
  Clock,
  Wand2,
  ChevronRight,
  Globe,
  Server,
  Palette,
} from 'lucide-react';
import { Channel, Country, PlaylistColorKey, SavedPlaylistProfile } from '../types/iptv';
import { VpnProfileConfig, getVpnCountry } from './NetworkVpnModal';
import { getPlaylistColor } from '../utils/playlistColors';

interface HomeViewProps {
  selectedCountry: Country;
  regionalEnabled: boolean;
  regionalColor: PlaylistColorKey;
  totalChannels: number;
  moviesCount: number;
  seriesCount: number;
  selectedChannel: Channel | null;
  recentChannels: Channel[];
  favoriteChannels: Channel[];
  savedProfiles: SavedPlaylistProfile[];
  pinnedVpnCountries: string[];
  vpnProfiles: VpnProfileConfig[];
  activeVpnProfileId: string | null;
  onOpenPlayer: () => void;
  onOpenMovies: () => void;
  onOpenSeries: () => void;
  onPlayChannel: (channel: Channel) => void;
  onOpenAddPlaylist: () => void;
  onOpenVpn: () => void;
  onOpenDiagnostics: () => void;
  onOpenSettings: () => void;
  onOpenCountryPicker: () => void;
  onOpenWizard: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  selectedCountry,
  regionalEnabled,
  regionalColor,
  totalChannels,
  moviesCount,
  seriesCount,
  selectedChannel,
  recentChannels,
  favoriteChannels,
  savedProfiles,
  pinnedVpnCountries,
  vpnProfiles,
  activeVpnProfileId,
  onOpenPlayer,
  onOpenMovies,
  onOpenSeries,
  onPlayChannel,
  onOpenAddPlaylist,
  onOpenVpn,
  onOpenDiagnostics,
  onOpenSettings,
  onOpenCountryPicker,
  onOpenWizard,
}) => {
  const [channelTab, setChannelTab] = useState<'recent' | 'favorites'>('recent');

  const activeVpnProfile = vpnProfiles.find((p) => p.id === activeVpnProfileId) || null;
  const activeVpnCountry = getVpnCountry(activeVpnProfile?.countryCode);
  const displayedChannels = channelTab === 'recent' ? recentChannels : favoriteChannels;
  const combinedCount =
    (regionalEnabled ? 1 : 0) + savedProfiles.filter((p) => p.enabled !== false).length;

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-950">
      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Hero / Active Broadcast Summary */}
        <section className="pb-8 border-b border-zinc-800/80 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5 text-sm text-zinc-400">
              <span className="font-semibold text-zinc-200">
                {combinedCount > 1
                  ? `${combinedCount} Combined Lists`
                  : `${selectedCountry.flag} ${selectedCountry.name} Feed`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-zinc-200">
                {totalChannels.toLocaleString()} live
              </span>
              {moviesCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-zinc-200">
                    {moviesCount.toLocaleString()} movies
                  </span>
                </>
              )}
              {seriesCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-zinc-200">
                    {seriesCount.toLocaleString()} episodes
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                {activeVpnCountry
                  ? `VPN: ${activeVpnCountry.flag} ${activeVpnCountry.name}`
                  : activeVpnProfile
                  ? `VPN: ${activeVpnProfile.name}`
                  : 'VPN: Off'}
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
              {selectedChannel
                ? `Continue watching ${selectedChannel.name}`
                : 'Alive TV — Live TV, Movies & Series'}
            </h2>

            <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
              Combine multiple color-coded playlists, check ISP blockage &amp; stream speed, or navigate with your TV remote D-pad.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenPlayer}
              className="min-h-[54px] px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center gap-2.5 transition-colors whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-white" />
              <span>{selectedChannel ? 'Resume Live TV' : 'Watch Live TV'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[54px] px-5 py-3.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-sm font-semibold border border-zinc-800 flex items-center gap-2.5 transition-colors whitespace-nowrap"
            >
              <Palette className="w-5 h-5 text-emerald-400" />
              <span>Themes &amp; EPG</span>
            </button>

            <button
              type="button"
              onClick={onOpenWizard}
              className="min-h-[54px] px-5 py-3.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-sm font-semibold border border-zinc-800 flex items-center gap-2.5 transition-colors whitespace-nowrap"
            >
              <Wand2 className="w-5 h-5 text-emerald-400" />
              <span>Setup Wizard</span>
            </button>
          </div>
        </section>

        {/* Large Remote-Friendly Main Hub Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={onOpenPlayer}
            className="min-h-[132px] p-5 rounded-2xl bg-zinc-900/75 hover:bg-zinc-900 border border-zinc-800 hover:border-emerald-500/50 text-left transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Tv className="w-6 h-6" />
              </div>
              <ChevronRight className="w-5 h-5 text-zinc-500" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Live TV</h3>
              <p className="text-sm text-zinc-400 mt-1">
                {totalChannels.toLocaleString()} combined channels with color tags &amp; EPG
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenMovies}
            className="min-h-[132px] p-5 rounded-2xl bg-zinc-900/75 hover:bg-zinc-900 border border-zinc-800 hover:border-emerald-500/50 text-left transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Film className="w-6 h-6" />
              </div>
              <ChevronRight className="w-5 h-5 text-zinc-500" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Movies</h3>
              <p className="text-sm text-zinc-400 mt-1">
                {moviesCount > 0
                  ? `${moviesCount.toLocaleString()} on-demand movies ready to play`
                  : 'Browse VOD films from your combined lists'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenSeries}
            className="min-h-[132px] p-5 rounded-2xl bg-zinc-900/75 hover:bg-zinc-900 border border-zinc-800 hover:border-emerald-500/50 text-left transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Clapperboard className="w-6 h-6" />
              </div>
              <ChevronRight className="w-5 h-5 text-zinc-500" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Series</h3>
              <p className="text-sm text-zinc-400 mt-1">
                {seriesCount > 0
                  ? `${seriesCount.toLocaleString()} episodes grouped by show & season`
                  : 'Organize TV shows and seasons automatically'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenAddPlaylist}
            className="min-h-[120px] p-5 rounded-2xl bg-zinc-900/75 hover:bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-left transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <KeyRound className="w-6 h-6 text-emerald-400" />
              <ChevronRight className="w-5 h-5 text-zinc-500" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Combine Playlists</h3>
              <p className="text-sm text-zinc-400 mt-1">
                Merge multiple Xtream &amp; M3U lists with custom color tags
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenVpn}
            className="min-h-[120px] p-5 rounded-2xl bg-zinc-900/75 hover:bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-left transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <Shield className="w-6 h-6 text-emerald-400" />
              <ChevronRight className="w-5 h-5 text-zinc-500" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">VPN &amp; Countries</h3>
              <p className="text-sm text-zinc-400 mt-1">
                {vpnProfiles.length > 0
                  ? `${vpnProfiles.length} saved server${vpnProfiles.length > 1 ? 's' : ''} ready`
                  : 'Configure VpnHood, WireGuard or OpenVPN'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenDiagnostics}
            className="min-h-[120px] p-5 rounded-2xl bg-zinc-900/75 hover:bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-left transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <Gauge className="w-6 h-6 text-emerald-400" />
              <ChevronRight className="w-5 h-5 text-zinc-500" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">ISP Blockage &amp; Speed Test</h3>
              <p className="text-sm text-zinc-400 mt-1">
                Pinpoint DNS, TCP, TLS/DPI, or geo-blocks &amp; measure Mbps
              </p>
            </div>
          </button>
        </section>

        {/* Two-Column Workspace */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left 7 Cols: Recently Watched & Favorites */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h3 className="text-lg font-bold text-white">Quick Resume</h3>
              <div className="inline-flex p-1 rounded-xl bg-zinc-900 border border-zinc-800 text-sm">
                <button
                  type="button"
                  onClick={() => setChannelTab('recent')}
                  className={`min-h-[44px] px-4 py-2 rounded-lg font-semibold transition-colors flex items-center gap-2 ${
                    channelTab === 'recent'
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  <span>Recent</span>
                  <span className="font-mono tabular-nums text-zinc-400">{recentChannels.length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChannelTab('favorites')}
                  className={`min-h-[44px] px-4 py-2 rounded-lg font-semibold transition-colors flex items-center gap-2 ${
                    channelTab === 'favorites'
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Star className="w-4 h-4" />
                  <span>Favorites</span>
                  <span className="font-mono tabular-nums text-zinc-400">{favoriteChannels.length}</span>
                </button>
              </div>
            </div>

            {displayedChannels.length === 0 ? (
              <div className="p-8 rounded-2xl border border-zinc-800 bg-zinc-900/40 text-center space-y-4">
                <p className="text-base font-semibold text-zinc-200">
                  {channelTab === 'recent'
                    ? 'Nothing watched yet'
                    : 'No favorites starred yet'}
                </p>
                <p className="text-sm text-zinc-400 max-w-sm mx-auto">
                  {channelTab === 'recent'
                    ? 'Channels, movies, and episodes you play will appear here for one-click resume.'
                    : 'Star any channel, movie, or episode to pin it here.'}
                </p>
                <button
                  type="button"
                  onClick={onOpenPlayer}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-sm font-semibold transition-colors"
                >
                  Browse Live TV
                </button>
              </div>
            ) : (
              <div className="divide-y divide-zinc-800/80 border border-zinc-800 rounded-2xl bg-zinc-900/40 overflow-hidden">
                {displayedChannels.slice(0, 8).map((ch) => {
                  const colorOpt = getPlaylistColor(ch.sourceColor);
                  return (
                    <button
                      key={ch.streamUrl}
                      type="button"
                      onClick={() => onPlayChannel(ch)}
                      className="w-full min-h-[68px] px-4 py-3.5 hover:bg-zinc-900 transition-colors flex items-center justify-between gap-4 text-left group"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center shrink-0 overflow-hidden p-1">
                          {ch.logoUrl ? (
                            <img
                              src={ch.logoUrl}
                              alt={ch.name}
                              referrerPolicy="no-referrer"
                              className="max-w-full max-h-full object-contain"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : ch.mediaType === 'movie' ? (
                            <Film className="w-5 h-5 text-zinc-500" />
                          ) : ch.mediaType === 'series' ? (
                            <Clapperboard className="w-5 h-5 text-zinc-500" />
                          ) : (
                            <Tv className="w-5 h-5 text-zinc-500" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-base font-semibold text-zinc-100 group-hover:text-emerald-400 transition-colors truncate">
                            {ch.name}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-zinc-400 truncate mt-0.5">
                            {ch.sourceName && (
                              <span className="inline-flex items-center gap-1 text-zinc-300 font-medium">
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: colorOpt.hex }}
                                />
                                <span>{ch.sourceName}</span>
                              </span>
                            )}
                            <span>{ch.group || 'Stream'}</span>
                          </div>
                        </div>
                      </div>
                      <span className="min-h-[40px] px-3.5 py-2 rounded-xl bg-zinc-800/80 group-hover:bg-emerald-600 text-zinc-200 group-hover:text-white text-sm font-semibold flex items-center gap-1.5 shrink-0 transition-colors">
                        <Play className="w-4 h-4 fill-current" />
                        <span>Play</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right 5 Cols: Combined Playlists & VPN Countries */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-white">Combined Playlists</h3>
                <button
                  type="button"
                  onClick={onOpenCountryPicker}
                  className="min-h-[42px] px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-sm font-medium text-emerald-400 flex items-center gap-1.5 transition-colors"
                >
                  <Globe className="w-4 h-4" />
                  <span>Country</span>
                </button>
              </div>

              <div className="divide-y divide-zinc-800/80 border border-zinc-800 rounded-2xl bg-zinc-900/40 overflow-hidden">
                <button
                  type="button"
                  onClick={onOpenAddPlaylist}
                  className="w-full min-h-[64px] px-4 py-3.5 hover:bg-zinc-900 transition-colors flex items-center justify-between gap-3 text-left"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: getPlaylistColor(regionalColor).hex }}
                    />
                    <span className="text-xl leading-none">{selectedCountry.flag}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {selectedCountry.name} Regional Feed
                      </p>
                      <p className="text-xs text-zinc-400">
                        {regionalEnabled ? 'Active in combined guide' : 'Hidden'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-zinc-500 shrink-0" />
                </button>

                {savedProfiles.map((prof) => {
                  const colorOpt = getPlaylistColor(prof.color);
                  return (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={onOpenAddPlaylist}
                      className="w-full min-h-[64px] px-4 py-3.5 hover:bg-zinc-900 transition-colors flex items-center justify-between gap-3 text-left"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: colorOpt.hex }}
                        />
                        <Server className="w-5 h-5 text-emerald-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{prof.name}</p>
                          <p className="text-xs text-zinc-400 truncate">
                            {prof.enabled !== false ? 'Combined ON' : 'Hidden'} ·{' '}
                            {prof.authMode.replace('_', ' ')}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-zinc-500 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pinned VPN Countries */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-white">VPN Countries</h3>
                <button
                  type="button"
                  onClick={onOpenVpn}
                  className="min-h-[42px] px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-sm font-medium text-emerald-400 transition-colors"
                >
                  Manage VPN
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {pinnedVpnCountries.map((code) => {
                  const country = getVpnCountry(code);
                  if (!country) return null;
                  const count = vpnProfiles.filter((p) => p.countryCode === code).length;
                  const isActive = activeVpnProfile?.countryCode === code;

                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={onOpenVpn}
                      className={`min-h-[62px] px-3.5 py-3 rounded-xl border text-left transition-colors flex items-center gap-3 ${
                        isActive
                          ? 'bg-emerald-500/15 border-emerald-500/50 text-white'
                          : 'bg-zinc-900/50 hover:bg-zinc-900 border-zinc-800 text-zinc-200'
                      }`}
                    >
                      <span className="text-lg leading-none">{country.flag}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{country.name}</p>
                        <p className="text-xs text-zinc-400 truncate">
                          {isActive
                            ? 'Active'
                            : count > 0
                            ? `${count} server${count > 1 ? 's' : ''}`
                            : 'Not set'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
