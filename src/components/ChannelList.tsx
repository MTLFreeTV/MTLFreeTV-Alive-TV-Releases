import React, { useEffect, useRef, useState } from 'react';
import { Star, Tv, Volume2, ChevronUp, ChevronDown, ChevronsUp } from 'lucide-react';
import { Channel, ChannelUiModel } from '../types/iptv';
import { getPlaylistColor } from '../utils/playlistColors';
import { ChannelEpgEntry, normalizeEpgKey } from '../utils/themeStorage';

interface ChannelListProps {
  channels: ChannelUiModel[];
  selectedChannel: Channel | null;
  onSelectChannel: (channel: Channel) => void;
  onExpandChannel?: (channel: Channel) => void;
  onToggleFavorite: (channel: Channel, currentFavorite: boolean) => void;
  viewMode: 'list' | 'grid';
  isLoading: boolean;
  epgPrograms?: Record<string, ChannelEpgEntry>;
  showSourceTags?: boolean;
}

const LIST_ROW_HEIGHT = 82; // Fixed height for crisp zero-jitter virtualization
const GRID_ROW_HEIGHT = 166;
const OVERSCAN_ROWS = 5;
const PAGE_JUMP_ITEMS = 50;

function getChannelEpg(
  channel: Channel,
  epgPrograms?: Record<string, ChannelEpgEntry>
): ChannelEpgEntry | undefined {
  if (!epgPrograms) return undefined;
  const byId = channel.tvgId ? epgPrograms[normalizeEpgKey(channel.tvgId)] : undefined;
  if (byId?.now || byId?.next) return byId;
  const byName = epgPrograms[normalizeEpgKey(channel.name)];
  if (byName?.now || byName?.next) return byName;
  return undefined;
}

export const ChannelList: React.FC<ChannelListProps> = ({
  channels,
  selectedChannel,
  onSelectChannel,
  onExpandChannel,
  onToggleFavorite,
  viewMode,
  isLoading,
  epgPrograms,
  showSourceTags = true,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingFocusIdxRef = useRef<number | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(640);
  const [viewportWidth, setViewportWidth] = useState(480);

  // Measure scroll container without polling
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const updateSize = () => {
      setViewportHeight(el.clientHeight || 640);
      setViewportWidth(el.clientWidth || 480);
    };
    updateSize();

    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode, channels.length === 0]);

  // Reset scroll to top when the channel list shrinks significantly (e.g. search/category filter)
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollTop > channels.length * LIST_ROW_HEIGHT) {
      el.scrollTop = 0;
      setScrollTop(0);
    }
  }, [channels.length, viewMode]);

  const handleScroll = () => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      if (scrollRef.current) {
        setScrollTop(scrollRef.current.scrollTop);
      }
    });
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Auto-scroll smoothly when selectedChannel changes (e.g. Fire TV Channel +/- keys)
  const lastAutoScrolledUrlRef = useRef<string | null>(null);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !selectedChannel || channels.length === 0) return;
    if (lastAutoScrolledUrlRef.current === selectedChannel.streamUrl) return;
    lastAutoScrolledUrlRef.current = selectedChannel.streamUrl;

    const idx = channels.findIndex((c) => c.channel.streamUrl === selectedChannel.streamUrl);
    if (idx < 0) return;

    const cols = viewMode === 'grid' && viewportWidth >= 560 ? 2 : 1;
    const rowIdx = Math.floor(idx / cols);
    const rowH = viewMode === 'grid' ? GRID_ROW_HEIGHT : LIST_ROW_HEIGHT;
    const itemTop = rowIdx * rowH;
    const itemBottom = itemTop + rowH;

    if (itemTop < el.scrollTop || itemBottom > el.scrollTop + el.clientHeight) {
      const target = Math.max(0, itemTop - Math.floor(el.clientHeight / 3));
      el.scrollTo({ top: target, behavior: 'auto' });
      setScrollTop(target);
    }
  }, [selectedChannel, channels, viewMode, viewportWidth]);

  // Focus virtualized channel row once rendered after ArrowUp/ArrowDown navigation
  useEffect(() => {
    const idx = pendingFocusIdxRef.current;
    if (idx === null || !scrollRef.current) return;
    const btn = scrollRef.current.querySelector<HTMLButtonElement>(`[data-channel-idx="${idx}"]`);
    if (btn) {
      pendingFocusIdxRef.current = null;
      btn.focus({ preventScroll: true });
    }
  }, [scrollTop, channels.length, viewMode]);

  // Allow pressing ArrowUp / ArrowDown to smoothly scroll channels up & down when browsing Live TV
  useEffect(() => {
    const onGlobalArrow = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      if (document.fullscreenElement || channels.length === 0) return;

      // Ignore if a modal overlay is currently open
      if (document.querySelector('.fixed.inset-0')) return;

      const active = document.activeElement as HTMLElement | null;
      const isTextInput =
        active &&
        (active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          (active.tagName === 'INPUT' &&
            !['button', 'submit'].includes((active as HTMLInputElement).type)));
      if (isTextInput) return;

      const container = scrollRef.current;
      if (!container) return;

      const cols = viewMode === 'grid' && viewportWidth >= 560 ? 2 : 1;
      const rowH = viewMode === 'grid' ? GRID_ROW_HEIGHT : LIST_ROW_HEIGHT;
      const maxScroll = Math.max(0, Math.ceil(channels.length / cols) * rowH - viewportHeight);

      // Case 1: Focus is currently on a channel row inside the list
      const focusedChannelBtn = active?.closest<HTMLButtonElement>('[data-channel-idx]');
      if (focusedChannelBtn && container.contains(focusedChannelBtn)) {
        const currentIdx = Number(focusedChannelBtn.dataset.channelIdx);
        if (!Number.isNaN(currentIdx)) {
          const delta = e.key === 'ArrowDown' ? cols : -cols;
          const nextIdx = currentIdx + delta;
          if (nextIdx >= 0 && nextIdx < channels.length) {
            e.preventDefault();
            e.stopPropagation();
            const nextRow = Math.floor(nextIdx / cols);
            const rowTop = nextRow * rowH;
            const rowBottom = rowTop + rowH;
            let nextScrollTop = container.scrollTop;
            if (rowBottom > container.scrollTop + container.clientHeight) {
              nextScrollTop = Math.min(maxScroll, rowBottom - container.clientHeight);
            } else if (rowTop < container.scrollTop) {
              nextScrollTop = Math.max(0, rowTop);
            }
            pendingFocusIdxRef.current = nextIdx;
            if (nextScrollTop !== container.scrollTop) {
              container.scrollTop = nextScrollTop;
              setScrollTop(nextScrollTop);
            } else {
              const immediate = container.querySelector<HTMLButtonElement>(
                `[data-channel-idx="${nextIdx}"]`
              );
              if (immediate) {
                pendingFocusIdxRef.current = null;
                immediate.focus({ preventScroll: true });
              }
            }
          }
        }
        return;
      }

      // Case 2: Nothing focused (body) -> scroll channel list up/down smoothly and focus next visible channel
      if (!active || active === document.body) {
        e.preventDefault();
        e.stopPropagation();
        const delta = e.key === 'ArrowDown' ? rowH : -rowH;
        const nextTop = Math.max(0, Math.min(maxScroll, container.scrollTop + delta));
        container.scrollTop = nextTop;
        setScrollTop(nextTop);
      }
    };

    window.addEventListener('keydown', onGlobalArrow, true);
    return () => window.removeEventListener('keydown', onGlobalArrow, true);
  }, [channels.length, viewMode, viewportWidth, viewportHeight]);

  if (isLoading && channels.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-zinc-400">
        <div className="w-10 h-10 rounded-full border-3 border-emerald-500/20 border-t-emerald-500 animate-spin mb-3" />
        <p className="text-base font-medium text-zinc-300">Loading playlists...</p>
      </div>
    );
  }

  if (channels.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
        <div className="w-14 h-14 rounded-2xl bg-zinc-800/60 border border-zinc-700/60 flex items-center justify-center text-zinc-400 mb-4">
          <Tv className="w-7 h-7" />
        </div>
        <h3 className="text-base font-semibold text-zinc-200 mb-1.5">No channels found</h3>
        <p className="text-sm text-zinc-400 max-w-xs">
          Try clearing search filters, switching categories, or checking Hidden/Locked groups in Settings.
        </p>
      </div>
    );
  }

  const renderHealthIndicator = (channel: Channel) => {
    if (!channel.healthStatus) return null;
    if (channel.healthStatus === 'online') {
      return (
        <span className="flex items-center gap-1 text-xs text-emerald-400 font-mono shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          {channel.latencyMs ? `${channel.latencyMs}ms` : 'Live'}
        </span>
      );
    }
    if (channel.healthStatus === 'slow') {
      return (
        <span className="flex items-center gap-1 text-xs text-amber-400 font-mono shrink-0">
          <span className="w-2 h-2 rounded-full bg-amber-400" />
          {channel.latencyMs ? `${channel.latencyMs}ms` : 'Slow'}
        </span>
      );
    }
    if (channel.healthStatus === 'offline') {
      return (
        <span className="flex items-center gap-1 text-xs text-rose-400 font-mono shrink-0">
          <span className="w-2 h-2 rounded-full bg-rose-500" />
          Offline
        </span>
      );
    }
    if (channel.healthStatus === 'checking') {
      return (
        <span className="flex items-center gap-1 text-xs text-zinc-400 font-mono shrink-0">
          <span className="w-2 h-2 rounded-full bg-zinc-400 animate-ping" />
          Probing...
        </span>
      );
    }
    return null;
  };

  // Virtualization window math
  const isGrid = viewMode === 'grid';
  const gridCols = isGrid && viewportWidth >= 560 ? 2 : 1;
  const rowHeight = isGrid ? GRID_ROW_HEIGHT : LIST_ROW_HEIGHT;
  const totalRows = Math.ceil(channels.length / gridCols);
  const totalHeight = totalRows * rowHeight;

  const firstVisibleRow = Math.floor(scrollTop / rowHeight);
  const visibleRowCount = Math.ceil(viewportHeight / rowHeight);

  const startRow = Math.max(0, firstVisibleRow - OVERSCAN_ROWS);
  const endRow = Math.min(totalRows, firstVisibleRow + visibleRowCount + OVERSCAN_ROWS);

  const startItemIndex = startRow * gridCols;
  const endItemIndex = Math.min(channels.length, endRow * gridCols);
  const visibleSlice = channels.slice(startItemIndex, endItemIndex);

  const displayStartNum = Math.min(channels.length, firstVisibleRow * gridCols + 1);
  const displayEndNum = Math.min(
    channels.length,
    (firstVisibleRow + Math.max(1, visibleRowCount)) * gridCols
  );

  const jumpByItems = (deltaItems: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const deltaRows = Math.round(deltaItems / gridCols);
    const nextTop = Math.max(0, Math.min(totalHeight - viewportHeight, el.scrollTop + deltaRows * rowHeight));
    el.scrollTo({ top: nextTop, behavior: 'smooth' });
    setScrollTop(nextTop);
  };

  const scrollToTop = () => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: 0, behavior: 'smooth' });
    setScrollTop(0);
  };

  const showPageJumpBar = channels.length > PAGE_JUMP_ITEMS;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Virtualized Scroll Viewport */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto overscroll-contain relative"
      >
        <div style={{ height: `${totalHeight}px`, position: 'relative', width: '100%' }}>
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              transform: `translateY(${startRow * rowHeight}px)`,
            }}
            className={isGrid ? 'p-3' : 'divide-y divide-zinc-800/50'}
          >
            {isGrid ? (
              <div
                className="grid gap-3"
                style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}
              >
                {visibleSlice.map(({ channel, isFavorite }, offsetIdx) => {
                  const absoluteIndex = startItemIndex + offsetIdx;
                  const isSelected = selectedChannel?.streamUrl === channel.streamUrl;
                  const colorOpt = getPlaylistColor(channel.sourceColor);
                  const epg = getChannelEpg(channel, epgPrograms);

                  return (
                    <div
                      key={channel.streamUrl}
                      style={{ height: `${GRID_ROW_HEIGHT - 12}px` }}
                      className={`relative rounded-2xl p-2 border transition-colors flex flex-col justify-between overflow-hidden ${
                        isSelected
                          ? 'bg-zinc-800/95 border-emerald-500/80 ring-1 ring-emerald-500/40'
                          : 'bg-zinc-900/70 hover:bg-zinc-800/70 border-zinc-800'
                      }`}
                    >
                      <button
                        type="button"
                        data-channel-idx={absoluteIndex}
                        onClick={() => {
                          if (isSelected && onExpandChannel) {
                            onExpandChannel(channel);
                          } else {
                            onSelectChannel(channel);
                          }
                        }}
                        onDoubleClick={() => {
                          onSelectChannel(channel);
                          onExpandChannel?.(channel);
                        }}
                        title={
                          isSelected
                            ? 'Click again or double-click to enlarge video'
                            : 'Click to preview · Double-click to enlarge'
                        }
                        className="w-full p-2 rounded-xl text-left flex items-center gap-3 group min-w-0"
                      >
                        <div className="w-11 h-11 rounded-xl bg-zinc-950/90 p-1.5 flex items-center justify-center border border-zinc-800 shrink-0 relative">
                          {channel.logoUrl ? (
                            <img
                              src={channel.logoUrl}
                              alt={channel.name}
                              className="max-h-full max-w-full object-contain"
                              loading="lazy"
                              decoding="async"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <Tv className="w-5 h-5 text-zinc-500" />
                          )}
                          {channel.sourceColor && (
                            <span
                              className="w-3 h-3 rounded-full absolute -top-1 -right-1 border-2 border-zinc-900"
                              style={{ backgroundColor: colorOpt.hex }}
                              title={channel.sourceName || 'Playlist source'}
                            />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <h4
                            className={`text-sm font-bold truncate transition-colors ${
                              isSelected ? 'text-emerald-400' : 'text-zinc-100 group-hover:text-white'
                            }`}
                          >
                            {channel.name}
                          </h4>
                          <div className="flex items-center gap-1.5 mt-0.5 text-xs text-zinc-400">
                            {showSourceTags && channel.sourceName && (
                              <span className="inline-flex items-center gap-1 shrink-0 max-w-[100px]">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: colorOpt.hex }}
                                />
                                <span className="truncate font-medium text-zinc-300">
                                  {channel.sourceName}
                                </span>
                              </span>
                            )}
                            <span className="truncate">{channel.group || 'Live'}</span>
                          </div>
                          {epg?.now && (
                            <p className="text-[11px] text-emerald-400 truncate mt-0.5 font-medium">
                              Now: {epg.now.title}
                            </p>
                          )}
                        </div>
                      </button>

                      <div className="flex items-center justify-between px-2 pb-0.5">
                        <div className="flex items-center gap-2 min-w-0">
                          {renderHealthIndicator(channel)}
                          {isSelected && (
                            <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                              <Volume2 className="w-3.5 h-3.5 animate-pulse" />
                              PLAYING
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onToggleFavorite(channel, isFavorite)}
                          className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                            isFavorite
                              ? 'text-amber-400 bg-amber-500/15'
                              : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800'
                          }`}
                          title={isFavorite ? 'Remove star' : 'Star channel'}
                          aria-label={isFavorite ? 'Remove star' : 'Star channel'}
                        >
                          <Star className={`w-4 h-4 ${isFavorite ? 'fill-amber-400' : ''}`} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              visibleSlice.map(({ channel, isFavorite }, offsetIdx) => {
                const absoluteIndex = startItemIndex + offsetIdx;
                const isSelected = selectedChannel?.streamUrl === channel.streamUrl;
                const colorOpt = getPlaylistColor(channel.sourceColor);
                const epg = getChannelEpg(channel, epgPrograms);

                return (
                  <div
                    key={channel.streamUrl}
                    style={{
                      height: `${LIST_ROW_HEIGHT}px`,
                      borderLeftColor: channel.sourceColor
                        ? colorOpt.hex
                        : isSelected
                        ? '#10b981'
                        : 'transparent',
                    }}
                    className={`flex items-center gap-2 px-3 transition-colors border-l-4 overflow-hidden ${
                      isSelected
                        ? 'bg-zinc-800/90 text-white'
                        : 'hover:bg-zinc-900/80 text-zinc-200'
                    }`}
                  >
                    <button
                      type="button"
                      data-channel-idx={absoluteIndex}
                      onClick={() => {
                        if (isSelected && onExpandChannel) {
                          onExpandChannel(channel);
                        } else {
                          onSelectChannel(channel);
                        }
                      }}
                      onDoubleClick={() => {
                        onSelectChannel(channel);
                        onExpandChannel?.(channel);
                      }}
                      title={
                        isSelected
                          ? 'Click again or double-click to enlarge video'
                          : 'Click to preview · Double-click to enlarge'
                      }
                      className="flex-1 h-full px-2 py-1.5 rounded-xl flex items-center gap-3 text-left min-w-0 group"
                    >
                      {/* Index number */}
                      <span className="text-xs font-mono text-zinc-500 w-8 text-right shrink-0 tabular-nums">
                        {absoluteIndex + 1}
                      </span>

                      {/* Logo */}
                      <div className="w-11 h-11 rounded-xl bg-zinc-950/90 p-1.5 flex items-center justify-center border border-zinc-800 shrink-0">
                        {channel.logoUrl ? (
                          <img
                            src={channel.logoUrl}
                            alt={channel.name}
                            className="max-h-full max-w-full object-contain"
                            loading="lazy"
                            decoding="async"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          <Tv className="w-5 h-5 text-zinc-500" />
                        )}
                      </div>

                      {/* Channel Details */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-sm sm:text-base font-semibold truncate ${
                              isSelected ? 'text-emerald-400' : 'text-zinc-100 group-hover:text-white'
                            }`}
                          >
                            {channel.name}
                          </span>
                          {channel.resolution && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-zinc-800 text-zinc-300 border border-zinc-700/60 shrink-0">
                              {channel.resolution}
                            </span>
                          )}
                          {renderHealthIndicator(channel)}
                        </div>

                        <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5 min-w-0">
                          {showSourceTags && channel.sourceName && (
                            <span className="inline-flex items-center gap-1 shrink-0 max-w-[130px] px-1.5 py-0.5 rounded bg-zinc-800/80 text-zinc-200 text-[11px] font-medium">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: colorOpt.hex }}
                              />
                              <span className="truncate">{channel.sourceName}</span>
                            </span>
                          )}
                          <span className="truncate">{channel.group || 'Live Feed'}</span>
                        </div>

                        {epg?.now && (
                          <p className="text-xs text-emerald-400 truncate mt-0.5 font-medium">
                            Now: {epg.now.title}
                          </p>
                        )}
                      </div>

                      {/* Currently Playing indicator */}
                      {isSelected && (
                        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 text-xs font-bold shrink-0">
                          <Volume2 className="w-4 h-4 animate-pulse" />
                          <span className="hidden sm:inline">LIVE</span>
                        </div>
                      )}
                    </button>

                    {/* Large Star Favorite Button */}
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(channel, isFavorite)}
                      className={`min-h-[46px] min-w-[46px] rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                        isFavorite
                          ? 'text-amber-400 bg-amber-500/10'
                          : 'text-zinc-500 hover:text-zinc-100 hover:bg-zinc-800'
                      }`}
                      title={isFavorite ? 'Remove favorite' : 'Pin to favorites'}
                      aria-label={isFavorite ? 'Remove favorite' : 'Pin to favorites'}
                    >
                      <Star className={`w-5 h-5 ${isFavorite ? 'fill-amber-400' : ''}`} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Scroll & Fast Fire TV Page Controls */}
      {channels.length > 6 && (
        <div className="px-3 py-2 border-t border-zinc-800/80 bg-zinc-900/95 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
            {displayStartNum.toLocaleString()}–{displayEndNum.toLocaleString()} of{' '}
            {channels.length.toLocaleString()}
          </span>

          <div className="flex items-center gap-1.5">
            {scrollTop > rowHeight * 2 && (
              <button
                type="button"
                onClick={scrollToTop}
                className="min-h-[38px] px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold flex items-center gap-1 transition-colors"
                title="Jump to top"
              >
                <ChevronsUp className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Top</span>
              </button>
            )}
            <button
              type="button"
              disabled={scrollTop <= 0}
              onClick={() => jumpByItems(-Math.max(gridCols, showPageJumpBar ? 8 : 4))}
              className="min-h-[38px] px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 text-xs font-semibold flex items-center gap-1 transition-colors"
              title="Scroll channels up"
              aria-label="Scroll channels up"
            >
              <ChevronUp className="w-4 h-4" />
              <span>Up</span>
            </button>
            <button
              type="button"
              disabled={displayEndNum >= channels.length}
              onClick={() => jumpByItems(Math.max(gridCols, showPageJumpBar ? 8 : 4))}
              className="min-h-[38px] px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 text-xs font-semibold flex items-center gap-1 transition-colors"
              title="Scroll channels down"
              aria-label="Scroll channels down"
            >
              <span>Down</span>
              <ChevronDown className="w-4 h-4" />
            </button>
            {showPageJumpBar && (
              <button
                type="button"
                disabled={displayEndNum >= channels.length}
                onClick={() => jumpByItems(PAGE_JUMP_ITEMS)}
                className="min-h-[38px] px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-emerald-300 text-xs font-semibold hidden sm:flex items-center gap-1 transition-colors"
                title={`Jump down ${PAGE_JUMP_ITEMS} channels`}
              >
                <span>+{PAGE_JUMP_ITEMS}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
