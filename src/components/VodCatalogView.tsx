import React, { useMemo, useState } from 'react';
import {
  Film,
  Clapperboard,
  Search,
  Star,
  Play,
  ArrowLeft,
  KeyRound,
  Tv,
  X,
  ChevronLeft,
  ChevronRight,
  Layers,
} from 'lucide-react';
import { Channel } from '../types/iptv';
import { VideoPlayer } from './VideoPlayer';

interface VodCatalogViewProps {
  mode: 'movie' | 'series';
  items: Channel[];
  favorites: Set<string>;
  onToggleFavorite: (channel: Channel) => void;
  onRecordWatch: (channel: Channel) => void;
  onOpenAddPlaylist: () => void;
  onSwitchToLiveTv: () => void;
}

interface SeriesGroup {
  key: string;
  title: string;
  logoUrl?: string;
  group: string;
  year?: string;
  seasons: Map<number, Channel[]>;
  allEpisodes: Channel[];
}

export const VodCatalogView: React.FC<VodCatalogViewProps> = ({
  mode,
  items,
  favorites,
  onToggleFavorite,
  onRecordWatch,
  onOpenAddPlaylist,
  onSwitchToLiveTv,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const VOD_PAGE_SIZE = 48;

  // Reset to page 1 when filters or mode change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedGenre, favoritesOnly, mode]);

  // Selected show for Series drill-down
  const [selectedSeriesKey, setSelectedSeriesKey] = useState<string | null>(null);
  const [selectedSeason, setSelectedSeason] = useState<number>(1);

  // Active playing Movie or Episode in integrated Theater Player
  const [playingItem, setPlayingItem] = useState<Channel | null>(null);

  const isMovie = mode === 'movie';

  // Unique genres / groups
  const genres = useMemo(() => {
    const set = new Set<string>();
    items.forEach((item) => {
      if (item.group && item.group.trim()) {
        set.add(item.group.trim());
      }
    });
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [items]);

  // Filtered items
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (favoritesOnly && !favorites.has(item.streamUrl)) return false;
      if (selectedGenre !== 'All' && (item.group || '').toLowerCase() !== selectedGenre.toLowerCase()) {
        return false;
      }
      if (q) {
        const hay = `${item.name} ${item.seriesTitle || ''} ${item.group || ''} ${item.year || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, favoritesOnly, favorites, selectedGenre, searchQuery]);

  // Group episodes into Series shows
  const seriesGroups = useMemo<SeriesGroup[]>(() => {
    if (isMovie) return [];
    const map = new Map<string, SeriesGroup>();

    for (const ep of filteredItems) {
      const title = (ep.seriesTitle || ep.name).trim();
      const key = title.toLowerCase();
      let group = map.get(key);
      if (!group) {
        group = {
          key,
          title,
          logoUrl: ep.logoUrl,
          group: ep.group || 'Series',
          year: ep.year,
          seasons: new Map<number, Channel[]>(),
          allEpisodes: [],
        };
        map.set(key, group);
      }
      if (!group.logoUrl && ep.logoUrl) group.logoUrl = ep.logoUrl;
      const seasonNum = ep.season || 1;
      const list = group.seasons.get(seasonNum) || [];
      list.push(ep);
      group.seasons.set(seasonNum, list);
      group.allEpisodes.push(ep);
    }

    // Sort episodes within each season
    for (const g of map.values()) {
      for (const [sNum, eps] of g.seasons.entries()) {
        eps.sort((a, b) => (a.episode || 0) - (b.episode || 0) || a.name.localeCompare(b.name));
        g.seasons.set(sNum, eps);
      }
      g.allEpisodes.sort(
        (a, b) =>
          (a.season || 1) - (b.season || 1) ||
          (a.episode || 0) - (b.episode || 0) ||
          a.name.localeCompare(b.name)
      );
    }

    return Array.from(map.values()).sort((a, b) => a.title.localeCompare(b.title));
  }, [filteredItems, isMovie]);

  const activeSeries = useMemo(() => {
    if (!selectedSeriesKey) return null;
    return seriesGroups.find((g) => g.key === selectedSeriesKey) || null;
  }, [seriesGroups, selectedSeriesKey]);

  const activeSeasonNumbers = useMemo(() => {
    if (!activeSeries) return [];
    return Array.from(activeSeries.seasons.keys()).sort((a, b) => a - b);
  }, [activeSeries]);

  const activeSeasonEpisodes = useMemo(() => {
    if (!activeSeries) return [];
    const exact = activeSeries.seasons.get(selectedSeason);
    if (exact && exact.length > 0) return exact;
    const firstSeason = activeSeasonNumbers[0];
    return firstSeason !== undefined ? activeSeries.seasons.get(firstSeason) || [] : [];
  }, [activeSeries, selectedSeason, activeSeasonNumbers]);

  const handlePlay = (item: Channel) => {
    onRecordWatch(item);
    setPlayingItem(item);
  };

  // Theater playback navigation (Next / Previous movie or episode)
  const playbackQueue = isMovie
    ? filteredItems
    : activeSeries
    ? activeSeries.allEpisodes
    : filteredItems;

  const playingIndex = playingItem
    ? playbackQueue.findIndex((i) => i.streamUrl === playingItem.streamUrl)
    : -1;

  const handleNextItem = () => {
    if (playbackQueue.length === 0 || playingIndex === -1) return;
    const next = playbackQueue[(playingIndex + 1) % playbackQueue.length];
    handlePlay(next);
  };

  const handlePrevItem = () => {
    if (playbackQueue.length === 0 || playingIndex === -1) return;
    const prev = playbackQueue[(playingIndex - 1 + playbackQueue.length) % playbackQueue.length];
    handlePlay(prev);
  };

  // 1. Integrated Full-Viewport Theater Player when watching a Movie or Episode
  if (playingItem) {
    return (
      <div className="flex-1 flex flex-col min-h-0 bg-black">
        <div className="px-4 py-3 bg-zinc-950 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setPlayingItem(null)}
              className="min-h-[48px] px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold border border-zinc-700 flex items-center gap-2 transition-colors shrink-0"
            >
              <ArrowLeft className="w-5 h-5 text-emerald-400" />
              <span>{isMovie ? 'Back to Movies' : activeSeries ? `Back to ${activeSeries.title}` : 'Back to Series'}</span>
            </button>
            <div className="min-w-0">
              <p className="text-base font-bold text-white truncate">{playingItem.name}</p>
              <p className="text-xs text-zinc-400 truncate">
                {playingItem.group || (isMovie ? 'Movie' : 'Series')}
                {playingItem.year ? ` · ${playingItem.year}` : ''}
                {playingItem.resolution ? ` · ${playingItem.resolution}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {playbackQueue.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrevItem}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-sm font-medium border border-zinc-800 transition-colors"
                >
                  {isMovie ? 'Previous' : 'Prev Episode'}
                </button>
                <button
                  type="button"
                  onClick={handleNextItem}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors"
                >
                  {isMovie ? 'Next Movie' : 'Next Episode'}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 relative">
          <VideoPlayer
            channel={playingItem}
            onOpenAddPlaylist={onOpenAddPlaylist}
            onNextChannel={playbackQueue.length > 1 ? handleNextItem : undefined}
            onPrevChannel={playbackQueue.length > 1 ? handlePrevItem : undefined}
            onToggleFavorite={onToggleFavorite}
            isFavorite={favorites.has(playingItem.streamUrl)}
          />
        </div>
      </div>
    );
  }

  // 2. Series Show Detail View (Seasons + Episodes)
  if (!isMovie && activeSeries) {
    return (
      <div className="flex-1 overflow-y-auto bg-zinc-950">
        <div className="max-w-6xl mx-auto px-6 py-7 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-zinc-800/80">
            <div className="flex items-center gap-4 min-w-0">
              <button
                type="button"
                onClick={() => setSelectedSeriesKey(null)}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold border border-zinc-700 flex items-center gap-2 transition-colors shrink-0"
              >
                <ArrowLeft className="w-5 h-5 text-emerald-400" />
                <span>All Series</span>
              </button>

              <div className="min-w-0">
                <h2 className="text-2xl font-bold text-white truncate">{activeSeries.title}</h2>
                <p className="text-sm text-zinc-400">
                  {activeSeries.group} · {activeSeasonNumbers.length} Season
                  {activeSeasonNumbers.length !== 1 ? 's' : ''} · {activeSeries.allEpisodes.length} Episode
                  {activeSeries.allEpisodes.length !== 1 ? 's' : ''}
                </p>
              </div>
            </div>

            {activeSeasonEpisodes[0] && (
              <button
                type="button"
                onClick={() => handlePlay(activeSeasonEpisodes[0])}
                className="min-h-[52px] px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center gap-2.5 transition-colors"
              >
                <Play className="w-5 h-5 fill-white" />
                <span>Play Episode 1</span>
              </button>
            )}
          </div>

          {/* Season Picker Row */}
          {activeSeasonNumbers.length > 0 && (
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {activeSeasonNumbers.map((sNum) => {
                const isSelected = sNum === selectedSeason || (!activeSeries.seasons.has(selectedSeason) && sNum === activeSeasonNumbers[0]);
                const epCount = activeSeries.seasons.get(sNum)?.length || 0;
                return (
                  <button
                    key={sNum}
                    type="button"
                    onClick={() => setSelectedSeason(sNum)}
                    className={`min-h-[48px] px-5 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors border shrink-0 flex items-center gap-2 ${
                      isSelected
                        ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                        : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border-zinc-800'
                    }`}
                  >
                    <Layers className="w-4 h-4" />
                    <span>Season {sNum}</span>
                    <span className={`font-mono text-xs ${isSelected ? 'text-zinc-900' : 'text-zinc-400'}`}>
                      ({epCount})
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Episodes List (Large Remote-Friendly Rows) */}
          <div className="space-y-3">
            {activeSeasonEpisodes.map((ep, idx) => {
              const isFav = favorites.has(ep.streamUrl);
              const epLabel = `S${String(ep.season || 1).padStart(2, '0')}E${String(
                ep.episode || idx + 1
              ).padStart(2, '0')}`;

              return (
                <div
                  key={ep.streamUrl}
                  className="flex items-center gap-3 rounded-2xl bg-zinc-900/70 border border-zinc-800 hover:border-zinc-700 p-2 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => handlePlay(ep)}
                    className="flex-1 min-h-[64px] px-4 py-3 rounded-xl hover:bg-zinc-800/80 transition-colors flex items-center justify-between gap-4 text-left"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <span className="px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 font-mono text-xs font-bold text-emerald-400 shrink-0">
                        {epLabel}
                      </span>
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-white truncate">{ep.name}</p>
                        <p className="text-xs text-zinc-400 truncate mt-0.5">
                          {ep.group || 'Series'}
                          {ep.resolution ? ` · ${ep.resolution}` : ''}
                        </p>
                      </div>
                    </div>

                    <span className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600/20 border border-emerald-500/30 text-emerald-300 text-sm font-semibold flex items-center gap-2 shrink-0">
                      <Play className="w-4 h-4 fill-emerald-300" />
                      <span>Play</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleFavorite(ep)}
                    className={`min-h-[52px] min-w-[52px] rounded-xl flex items-center justify-center border transition-colors shrink-0 ${
                      isFav
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                    title={isFav ? 'Remove from favorites' : 'Add to favorites'}
                    aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                  >
                    <Star className={`w-5 h-5 ${isFav ? 'fill-amber-400' : ''}`} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // 3. Main Catalog Grid (Movies or Series)
  return (
    <div className="flex-1 overflow-y-auto bg-zinc-950">
      <div className="max-w-7xl mx-auto px-6 py-7 space-y-6">
        {/* Header + Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-zinc-800/80">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              {isMovie ? (
                <Film className="w-7 h-7 text-emerald-400" />
              ) : (
                <Clapperboard className="w-7 h-7 text-emerald-400" />
              )}
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                {isMovie ? 'Movies' : 'Series'}
              </h2>
              <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 font-mono tabular-nums text-xs text-zinc-300">
                {isMovie
                  ? `${filteredItems.length.toLocaleString()} titles`
                  : `${seriesGroups.length.toLocaleString()} shows`}
              </span>
            </div>
            <p className="text-sm text-zinc-400">
              {isMovie
                ? 'On-demand movies detected from your Xtream login or M3U playlists.'
                : 'TV shows and episodic series grouped automatically by show and season.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative flex-1 sm:flex-none sm:w-72">
              <Search className="w-5 h-5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isMovie ? 'Search movies...' : 'Search series...'}
                className="w-full min-h-[48px] bg-zinc-900 border border-zinc-700/70 rounded-xl pl-11 pr-10 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-400 hover:text-white"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Favorites Filter */}
            <button
              type="button"
              onClick={() => setFavoritesOnly((v) => !v)}
              className={`min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-semibold border flex items-center gap-2 transition-colors ${
                favoritesOnly
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                  : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border-zinc-800'
              }`}
            >
              <Star className={`w-4 h-4 ${favoritesOnly ? 'fill-amber-400 text-amber-400' : ''}`} />
              <span>Favorites</span>
            </button>

            {/* Add Server / M3U Button */}
            <button
              type="button"
              onClick={onOpenAddPlaylist}
              className="min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors"
            >
              <KeyRound className="w-4 h-4" />
              <span>Add Server / M3U</span>
            </button>
          </div>
        </div>

        {/* Genre Filter Bar */}
        {genres.length > 1 && (
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
            {genres.map((genre) => {
              const active = selectedGenre === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setSelectedGenre(genre)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors border shrink-0 ${
                    active
                      ? 'bg-emerald-500 text-zinc-950 font-semibold border-emerald-400'
                      : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border-zinc-800'
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        )}

        {/* Empty State */}
        {(isMovie ? filteredItems.length === 0 : seriesGroups.length === 0) ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-10 text-center max-w-2xl mx-auto space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
              {isMovie ? <Film className="w-8 h-8" /> : <Clapperboard className="w-8 h-8" />}
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-bold text-white">
                {items.length === 0
                  ? isMovie
                    ? 'No Movies in Current Playlist'
                    : 'No Series in Current Playlist'
                  : 'No Matches Found'}
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                {items.length === 0
                  ? isMovie
                    ? 'Public country feeds mainly contain live TV. Connect your Xtream Codes login (Server URL, Username & Password) or upload an M3U playlist with Movies/VOD to browse and play them here.'
                    : 'Public country feeds mainly contain live TV. Connect your Xtream Codes login or load an M3U playlist containing Series / Episodes (S01E01) to organize them by show and season.'
                  : 'Try clearing your search query or switching back to the All category.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onOpenAddPlaylist}
                className="min-h-[52px] px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center gap-2.5 transition-colors"
              >
                <KeyRound className="w-5 h-5" />
                <span>Connect Xtream / M3U Server</span>
              </button>
              <button
                type="button"
                onClick={onSwitchToLiveTv}
                className="min-h-[52px] px-6 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-sm font-semibold border border-zinc-700 flex items-center gap-2.5 transition-colors"
              >
                <Tv className="w-5 h-5 text-emerald-400" />
                <span>Go to Live TV</span>
              </button>
            </div>
          </div>
        ) : isMovie ? (
          /* Movies Poster Grid (Paged for low-RAM Fire TV Sticks) */
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredItems
                .slice((currentPage - 1) * VOD_PAGE_SIZE, currentPage * VOD_PAGE_SIZE)
                .map((movie) => {
                  const isFav = favorites.has(movie.streamUrl);
              return (
                <div
                  key={movie.streamUrl}
                  className="rounded-2xl bg-zinc-900/70 border border-zinc-800 hover:border-zinc-700 overflow-hidden flex flex-col transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => handlePlay(movie)}
                    className="flex-1 flex flex-col text-left group"
                  >
                    <div className="relative w-full aspect-video bg-zinc-950 flex items-center justify-center overflow-hidden border-b border-zinc-800/80">
                      {movie.logoUrl ? (
                        <img
                          src={movie.logoUrl}
                          alt={movie.name}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <Film className="w-12 h-12 text-zinc-700 group-hover:text-emerald-400 transition-colors" />
                      )}

                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end justify-between p-3">
                        <div className="flex items-center gap-1.5">
                          {movie.year && (
                            <span className="px-2 py-0.5 rounded-md bg-black/75 text-zinc-200 font-mono text-xs">
                              {movie.year}
                            </span>
                          )}
                          {movie.resolution && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono text-xs font-bold">
                              {movie.resolution}
                            </span>
                          )}
                        </div>
                        <span className="w-10 h-10 rounded-full bg-emerald-500 text-zinc-950 flex items-center justify-center shadow-lg">
                          <Play className="w-5 h-5 fill-zinc-950 ml-0.5" />
                        </span>
                      </div>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                      <h3 className="text-base font-bold text-white group-hover:text-emerald-400 transition-colors line-clamp-2">
                        {movie.name}
                      </h3>
                      <p className="text-xs text-zinc-400 truncate">{movie.group || 'Movie'}</p>
                    </div>
                  </button>

                  <div className="px-4 pb-3 pt-1 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handlePlay(movie)}
                      className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-zinc-800 hover:bg-emerald-600 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Watch Now</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(movie)}
                      className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center border transition-colors ${
                        isFav
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                      title={isFav ? 'Remove from favorites' : 'Save to favorites'}
                      aria-label={isFav ? 'Remove from favorites' : 'Save to favorites'}
                    >
                      <Star className={`w-5 h-5 ${isFav ? 'fill-amber-400' : ''}`} />
                    </button>
                  </div>
                </div>
              );
            })}
            </div>

            {filteredItems.length > VOD_PAGE_SIZE && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-800/80">
                <span className="text-xs font-mono text-zinc-400">
                  Page {currentPage} of {Math.ceil(filteredItems.length / VOD_PAGE_SIZE)} ({filteredItems.length.toLocaleString()} movies)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="min-h-[46px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-white text-sm font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Prev Page</span>
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= Math.ceil(filteredItems.length / VOD_PAGE_SIZE)}
                    onClick={() =>
                      setCurrentPage((p) =>
                        Math.min(Math.ceil(filteredItems.length / VOD_PAGE_SIZE), p + 1)
                      )
                    }
                    className="min-h-[46px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-white text-sm font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <span>Next Page</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Series Show Grid (Paged for low-RAM Fire TV Sticks) */
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {seriesGroups
                .slice((currentPage - 1) * VOD_PAGE_SIZE, currentPage * VOD_PAGE_SIZE)
                .map((show) => (
              <button
                key={show.key}
                type="button"
                onClick={() => {
                  const seasons = Array.from(show.seasons.keys()).sort((a, b) => a - b);
                  setSelectedSeason(seasons[0] || 1);
                  setSelectedSeriesKey(show.key);
                }}
                className="rounded-2xl bg-zinc-900/70 hover:bg-zinc-900 border border-zinc-800 hover:border-emerald-500/50 overflow-hidden flex flex-col text-left transition-colors group"
              >
                <div className="relative w-full aspect-video bg-zinc-950 flex items-center justify-center overflow-hidden border-b border-zinc-800/80">
                  {show.logoUrl ? (
                    <img
                      src={show.logoUrl}
                      alt={show.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <Clapperboard className="w-12 h-12 text-zinc-700 group-hover:text-emerald-400 transition-colors" />
                  )}

                  <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
                    <span className="px-2.5 py-1 rounded-lg bg-black/80 text-emerald-300 font-mono text-xs font-semibold">
                      {show.seasons.size} Season{show.seasons.size !== 1 ? 's' : ''}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-black/80 text-zinc-200 font-mono text-xs">
                      {show.allEpisodes.length} Ep
                    </span>
                  </div>
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-white group-hover:text-emerald-400 transition-colors truncate">
                      {show.title}
                    </h3>
                    <p className="text-xs text-zinc-400 truncate mt-1">
                      {show.group}
                      {show.year ? ` · ${show.year}` : ''}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-zinc-500 group-hover:text-emerald-400 shrink-0" />
                </div>
              </button>
              ))}
            </div>

            {seriesGroups.length > VOD_PAGE_SIZE && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-800/80">
                <span className="text-xs font-mono text-zinc-400">
                  Page {currentPage} of {Math.ceil(seriesGroups.length / VOD_PAGE_SIZE)} ({seriesGroups.length.toLocaleString()} series)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="min-h-[46px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-white text-sm font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Prev Page</span>
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= Math.ceil(seriesGroups.length / VOD_PAGE_SIZE)}
                    onClick={() =>
                      setCurrentPage((p) =>
                        Math.min(Math.ceil(seriesGroups.length / VOD_PAGE_SIZE), p + 1)
                      )
                    }
                    className="min-h-[46px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-white text-sm font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <span>Next Page</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
