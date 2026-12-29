import React from 'react';
import {
  Search,
  X,
  Globe,
  Star,
  LayoutGrid,
  ListFilter,
  RefreshCw,
  CheckCircle2,
  Layers,
  Lock,
  Unlock,
  EyeOff,
} from 'lucide-react';
import { Country, PlaylistColorKey } from '../types/iptv';
import { CATEGORY_ICONS } from '../utils/presetPlaylists';
import { getPlaylistColor } from '../utils/playlistColors';

export interface ActiveSourceChip {
  id: string;
  name: string;
  color: PlaylistColorKey;
  count: number;
}

interface ChannelFilterBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  categories: string[];
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  selectedCountry: Country;
  onOpenCountryPicker: () => void;
  showFavoritesOnly: boolean;
  onToggleFavoritesOnly: () => void;
  favoritesCount: number;
  totalFilteredCount: number;
  viewMode: 'list' | 'grid';
  onToggleViewMode: () => void;
  onOpenRevalidate?: () => void;
  hideOfflineChannels?: boolean;
  onToggleHideOffline?: () => void;
  hasTestedHealth?: boolean;
  isValidating?: boolean;
  activeSources?: ActiveSourceChip[];
  selectedSourceId?: string;
  onSelectSourceId?: (id: string) => void;
  hasParentalPin?: boolean;
  isParentalUnlocked?: boolean;
  hiddenGroupsCount?: number;
  lockedGroupsCount?: number;
  onOpenParentalSettings?: () => void;
  onToggleParentalLock?: () => void;
}

export const ChannelFilterBar: React.FC<ChannelFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  categories,
  selectedCategory,
  onSelectCategory,
  selectedCountry,
  onOpenCountryPicker,
  showFavoritesOnly,
  onToggleFavoritesOnly,
  favoritesCount,
  totalFilteredCount,
  viewMode,
  onToggleViewMode,
  onOpenRevalidate,
  hideOfflineChannels,
  onToggleHideOffline,
  hasTestedHealth,
  isValidating,
  activeSources = [],
  selectedSourceId = 'all',
  onSelectSourceId,
  hasParentalPin = false,
  isParentalUnlocked = false,
  hiddenGroupsCount = 0,
  lockedGroupsCount = 0,
  onOpenParentalSettings,
  onToggleParentalLock,
}) => {
  return (
    <div className="bg-zinc-900/95 border-b border-zinc-800/80 px-4 py-3.5 space-y-3 backdrop-blur-md">
      {/* Top Row: Source Selector + Search Field + Favorites Filter + View Mode */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenCountryPicker}
          className="min-h-[48px] flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-semibold text-sm border border-zinc-700/70 transition-colors shrink-0"
          title="Select Country or Region"
        >
          <span className="text-lg leading-none">{selectedCountry.flag}</span>
          <span>{selectedCountry.name}</span>
          <Globe className="w-4 h-4 text-zinc-400" />
        </button>

        {/* Search Input */}
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={`Search ${totalFilteredCount} channels...`}
            className="w-full min-h-[48px] bg-zinc-950/90 border border-zinc-700/70 rounded-xl pl-10 pr-10 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-zinc-400 hover:text-white rounded-lg"
              title="Clear search"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Favorites Filter Button */}
        <button
          type="button"
          onClick={onToggleFavoritesOnly}
          className={`min-h-[48px] flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold border transition-colors shrink-0 ${
            showFavoritesOnly
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
              : 'bg-zinc-800 text-zinc-200 hover:text-white border-zinc-700/70 hover:bg-zinc-700'
          }`}
          title="Filter to favorite starred channels"
        >
          <Star
            className={`w-4 h-4 ${showFavoritesOnly ? 'fill-amber-400 text-amber-400' : 'text-zinc-400'}`}
          />
          <span>Favorites</span>
          {favoritesCount > 0 && (
            <span
              className={`px-2 py-0.5 rounded-md text-xs font-mono font-bold ${
                showFavoritesOnly ? 'bg-amber-400 text-zinc-950' : 'bg-zinc-700 text-zinc-100'
              }`}
            >
              {favoritesCount}
            </span>
          )}
        </button>

        {/* Revalidate Source Quick Button */}
        {onOpenRevalidate && (
          <button
            type="button"
            onClick={onOpenRevalidate}
            className={`min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border transition-colors shrink-0 ${
              isValidating
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white border-zinc-700/70'
            }`}
            title="Revalidate playlist source & verify stream health"
            aria-label="Revalidate playlist"
          >
            <RefreshCw className={`w-5 h-5 ${isValidating ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
        )}

        {/* List / Grid View Toggle */}
        <button
          type="button"
          onClick={onToggleViewMode}
          className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white border border-zinc-700/70 transition-colors shrink-0"
          title={viewMode === 'list' ? 'Switch to Grid View' : 'Switch to List View'}
          aria-label={viewMode === 'list' ? 'Switch to Grid View' : 'Switch to List View'}
        >
          {viewMode === 'list' ? (
            <LayoutGrid className="w-5 h-5" />
          ) : (
            <ListFilter className="w-5 h-5" />
          )}
        </button>
      </div>

      {/* Combined Playlist Color Filter Chips (shown when 2+ lists are combined) */}
      {activeSources.length > 1 && onSelectSourceId && (
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => onSelectSourceId('all')}
            className={`min-h-[40px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors ${
              selectedSourceId === 'all'
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'bg-zinc-800/80 text-zinc-300 border-zinc-700/60 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>All Combined ({activeSources.length})</span>
          </button>

          {activeSources.map((src) => {
            const isSelected = selectedSourceId === src.id;
            const colorOpt = getPlaylistColor(src.color);
            return (
              <button
                key={src.id}
                type="button"
                onClick={() => onSelectSourceId(src.id)}
                className={`min-h-[40px] flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-zinc-800 text-white border-emerald-500'
                    : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: colorOpt.hex }}
                />
                <span>{src.name}</span>
                <span className="font-mono text-[11px] text-zinc-400">({src.count})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Bottom Row: Large Genre / Category Filter Buttons + Parental / Hide Groups */}
      {categories.length > 1 || hasTestedHealth || onOpenParentalSettings ? (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {hasTestedHealth && onToggleHideOffline && (
            <button
              type="button"
              onClick={onToggleHideOffline}
              className={`min-h-[42px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm whitespace-nowrap transition-colors font-semibold border shrink-0 ${
                hideOfflineChannels
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                  : 'bg-zinc-800/80 text-zinc-300 hover:text-white border-zinc-700/60'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Active Only</span>
            </button>
          )}

          {hasParentalPin && onToggleParentalLock && (
            <button
              type="button"
              onClick={onToggleParentalLock}
              className={`min-h-[42px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm whitespace-nowrap transition-colors font-semibold border shrink-0 ${
                isParentalUnlocked
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                  : 'bg-rose-500/15 text-rose-300 border-rose-500/40 hover:bg-rose-500/25'
              }`}
              title={
                isParentalUnlocked
                  ? 'Re-lock restricted categories'
                  : 'Enter Parental PIN to unlock restricted categories'
              }
            >
              {isParentalUnlocked ? (
                <>
                  <Unlock className="w-4 h-4" />
                  <span>Unlocked · Lock</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>{lockedGroupsCount > 0 ? `${lockedGroupsCount} Locked` : 'PIN Lock'}</span>
                </>
              )}
            </button>
          )}

          {onOpenParentalSettings && (
            <button
              type="button"
              onClick={onOpenParentalSettings}
              className="min-h-[42px] flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs whitespace-nowrap transition-colors font-semibold border shrink-0 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border-zinc-800"
              title="Hide noisy groups or configure Parental PIN lock"
            >
              <EyeOff className="w-3.5 h-3.5 text-zinc-400" />
              <span>
                {hiddenGroupsCount > 0 ? `Groups (${hiddenGroupsCount} hidden)` : 'Hide / Lock'}
              </span>
            </button>
          )}

          {categories.map((cat) => {
            const isSelected = selectedCategory === cat;
            const icon = CATEGORY_ICONS[cat] || '📺';
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className={`min-h-[42px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm whitespace-nowrap transition-colors font-semibold shrink-0 border ${
                  isSelected
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : 'bg-zinc-800/80 text-zinc-300 hover:text-white hover:bg-zinc-800 border-zinc-800'
                }`}
              >
                <span>{icon}</span>
                <span>{cat}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};
