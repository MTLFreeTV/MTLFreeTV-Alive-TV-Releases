import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  PictureInPicture,
  RefreshCw,
  Activity,
  ShieldCheck,
  Radio,
  ChevronLeft,
  ChevronRight,
  Tv,
  AlertCircle,
  Film,
  Clapperboard,
  Star,
  Gauge,
} from 'lucide-react';
import { Channel, AspectRatio, StreamStats } from '../types/iptv';
import { ChannelEpgEntry } from '../utils/themeStorage';

interface VideoPlayerProps {
  channel: Channel | null;
  epgEntry?: ChannelEpgEntry;
  onOpenAddPlaylist?: () => void;
  onOpenDiagnostics?: () => void;
  onNextChannel?: () => void;
  onPrevChannel?: () => void;
  onToggleFavorite?: (channel: Channel) => void;
  isFavorite?: boolean;
  isExpanded?: boolean;
  onToggleExpand?: (expanded: boolean) => void;
}

const DIRECT_VOD_REGEX = /\.(mp4|mkv|webm|mov|m4v|avi)(\?.*)?$/i;

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  channel,
  epgEntry,
  onOpenAddPlaylist,
  onOpenDiagnostics,
  onNextChannel,
  onPrevChannel,
  onToggleFavorite,
  isFavorite,
  isExpanded = false,
  onToggleExpand,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const isLargeMode = isFullscreen || isExpanded;
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [useProxy, setUseProxy] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isVod = channel?.mediaType === 'movie' || channel?.mediaType === 'series';

  const [stats, setStats] = useState<StreamStats>({
    isLive: true,
    usingProxy: false,
    resolution: 'Unknown',
    bitrate: 0,
    bufferLength: 0,
    droppedFrames: 0,
    codec: 'Auto / HLS',
  });

  const getAspectClass = () => {
    switch (aspectRatio) {
      case '16:9':
        return 'aspect-video object-contain';
      case '4:3':
        return 'aspect-[4/3] object-contain';
      case 'fill':
        return 'w-full h-full object-fill';
      case 'original':
      default:
        return 'w-full h-full object-contain';
    }
  };

  // Load and play stream (supports both HLS and direct VOD video files)
  useEffect(() => {
    const video = videoRef.current;

    if (!channel) {
      setErrorMsg(null);
      setIsLoading(false);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      if (video) {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
      return;
    }

    setErrorMsg(null);
    setIsLoading(true);
    setCurrentTime(0);
    setDuration(0);

    if (!video) return;

    video.pause();
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const targetUrl = useProxy
      ? `/api/proxy?url=${encodeURIComponent(channel.streamUrl)}`
      : channel.streamUrl;

    const isDirectVideoFile = DIRECT_VOD_REGEX.test(channel.streamUrl);

    setStats((prev) => ({
      ...prev,
      isLive: !isVod && !isDirectVideoFile,
      usingProxy: useProxy,
      codec: isDirectVideoFile ? 'HTML5 Direct VOD' : 'HLS.js / Adaptive',
    }));

    const startPlayback = () => {
      setIsLoading(false);
      video.volume = volume;
      video.muted = isMuted;
      video.play().catch(() => {
        video.muted = true;
        setIsMuted(true);
        video.play().catch(() => {});
      });
    };

    if (isDirectVideoFile) {
      const onLoaded = () => {
        setDuration(Number.isFinite(video.duration) ? video.duration : 0);
        if (video.videoWidth && video.videoHeight) {
          setStats((prev) => ({
            ...prev,
            resolution: `${video.videoWidth}x${video.videoHeight}`,
          }));
        }
        startPlayback();
      };
      const onError = () => {
        if (!useProxy) {
          setUseProxy(true);
        } else {
          setErrorMsg('Unable to play this video format directly in browser. Android LibVLC supports MKV/AVI/HEVC natively.');
          setIsLoading(false);
        }
      };

      video.src = targetUrl;
      video.addEventListener('loadedmetadata', onLoaded);
      video.addEventListener('error', onError);
      return () => {
        video.removeEventListener('loadedmetadata', onLoaded);
        video.removeEventListener('error', onError);
      };
    }

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: !isVod,
        backBufferLength: 60,
        maxBufferLength: 30,
        liveSyncDurationCount: 3,
      });

      hlsRef.current = hls;
      hls.loadSource(targetUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
        startPlayback();
        if (data.levels && data.levels.length > 0) {
          const highest = data.levels[data.levels.length - 1];
          setStats((prev) => ({
            ...prev,
            resolution: `${highest.width}x${highest.height}`,
            bitrate: Math.round(highest.bitrate / 1000),
          }));
        }
      });

      hls.on(Hls.Events.LEVEL_SWITCHED, (_, data) => {
        const level = hls.levels[data.level];
        if (level) {
          setStats((prev) => ({
            ...prev,
            resolution: `${level.width}x${level.height}`,
            bitrate: Math.round(level.bitrate / 1000),
            codec: level.videoCodec || level.audioCodec || 'H.264 / AAC',
          }));
        }
      });

      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              if (!useProxy) {
                setUseProxy(true);
              } else {
                setErrorMsg('Stream connection unreachable. The broadcaster or server may be temporarily offline.');
                setIsLoading(false);
              }
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              hls.recoverMediaError();
              break;
            default:
              hls.destroy();
              setErrorMsg('Unable to decode video format.');
              setIsLoading(false);
              break;
          }
        }
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      const onLoaded = () => startPlayback();
      const onError = () => {
        if (!useProxy) {
          setUseProxy(true);
        } else {
          setErrorMsg('Stream failed to load in browser.');
          setIsLoading(false);
        }
      };
      video.src = targetUrl;
      video.addEventListener('loadedmetadata', onLoaded);
      video.addEventListener('error', onError);
      return () => {
        video.removeEventListener('loadedmetadata', onLoaded);
        video.removeEventListener('error', onError);
      };
    } else {
      setErrorMsg('Your browser does not support HLS video playback.');
      setIsLoading(false);
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [channel, useProxy, isVod]);

  // Periodic buffer & playback time updates
  useEffect(() => {
    const interval = setInterval(() => {
      const video = videoRef.current;
      if (!video) return;

      let bufLen = 0;
      if (video.buffered.length > 0) {
        bufLen = Math.max(0, video.buffered.end(video.buffered.length - 1) - video.currentTime);
      }

      if (Number.isFinite(video.duration) && video.duration > 0) {
        setDuration(video.duration);
        setCurrentTime(video.currentTime);
      }

      setStats((prev) => ({
        ...prev,
        bufferLength: Math.round(bufLen * 10) / 10,
        droppedFrames: (video as unknown as { webkitDroppedFrameCount?: number }).webkitDroppedFrameCount || 0,
      }));
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Keep fullscreen state synced if user exits native fullscreen via Esc
  useEffect(() => {
    const onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active && isExpanded && onToggleExpand) {
        onToggleExpand(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [isExpanded, onToggleExpand]);

  // Remote & Keyboard playback controls (respects global D-Pad navigation when not in large/fullscreen mode)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;

      if (e.key === 'MediaPlayPause' || (e.code === 'Space' && target?.tagName !== 'BUTTON')) {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleMute();
      } else if (isLargeMode) {
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          e.stopPropagation();
          if (onPrevChannel) {
            onPrevChannel();
          } else {
            changeVolume(Math.min(1, volume + 0.1));
          }
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          e.stopPropagation();
          if (onNextChannel) {
            onNextChannel();
          } else {
            changeVolume(Math.max(0, volume - 0.1));
          }
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          if (isVod && videoRef.current) {
            videoRef.current.currentTime = Math.min(duration || 0, videoRef.current.currentTime + 15);
          } else {
            changeVolume(Math.min(1, volume + 0.1));
          }
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          if (isVod && videoRef.current) {
            videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 15);
          } else {
            changeVolume(Math.max(0, volume - 0.1));
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [volume, isMuted, isPlaying, isVod, duration, isLargeMode, onNextChannel, onPrevChannel]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
  };

  const changeVolume = (newVol: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = newVol;
    setVolume(newVol);
    if (newVol > 0 && isMuted) {
      video.muted = false;
      setIsMuted(false);
    }
  };

  const handleSeek = (nextTime: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(nextTime)) return;
    video.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const toggleFullscreen = () => {
    if (isLargeMode) {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
      onToggleExpand?.(false);
    } else {
      onToggleExpand?.(true);
      if (containerRef.current?.requestFullscreen) {
        containerRef.current
          .requestFullscreen()
          .then(() => setIsFullscreen(true))
          .catch(() => {
            // Expanded theater mode still active even if browser blocks native fullscreen
          });
      }
    }
  };

  const togglePiP = async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await video.requestPictureInPicture();
      }
    } catch (e) {
      console.warn('PiP error:', e);
    }
  };

  const revealControls = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying) setShowControls(false);
    }, 4500);
  };

  const cycleAspectRatio = () => {
    const ratios: AspectRatio[] = ['16:9', '4:3', 'fill', 'original'];
    const nextIdx = (ratios.indexOf(aspectRatio) + 1) % ratios.length;
    setAspectRatio(ratios[nextIdx]);
  };

  if (!channel) {
    return (
      <div className="relative w-full h-full bg-zinc-950 flex flex-col items-center justify-center p-8 text-center select-none">
        <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-4 shadow-lg shadow-emerald-950/30">
          <Tv className="w-8 h-8" />
        </div>
        <h2 className="text-lg sm:text-xl font-bold text-white mb-2">
          Select a Stream to Watch
        </h2>
        <p className="text-sm text-zinc-400 max-w-md leading-relaxed mb-6">
          Choose a channel from the catalog or load your own Server URL, Username &amp; Password, or M3U playlist.
        </p>
        {onOpenAddPlaylist && (
          <button
            type="button"
            onClick={onOpenAddPlaylist}
            className="min-h-[52px] px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors shadow-lg shadow-emerald-950/50"
          >
            Add Server URL / Credentials
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onMouseMove={revealControls}
      onFocus={revealControls}
      onClick={revealControls}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest('button, input')) return;
        toggleFullscreen();
      }}
      onMouseLeave={() => isPlaying && setShowControls(false)}
      className="player-surface relative w-full h-full bg-black flex items-center justify-center overflow-hidden select-none group"
    >
      {/* Video Element */}
      <video
        ref={videoRef}
        playsInline
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onWaiting={() => setIsLoading(true)}
        onPlaying={() => setIsLoading(false)}
        className={`${getAspectClass()} max-w-full max-h-full transition-all duration-300`}
      />

      {/* Loading Overlay */}
      {isLoading && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center z-20 pointer-events-none">
          <div className="relative">
            <div className="w-16 h-16 rounded-full border-4 border-emerald-500/20 border-t-emerald-500 animate-spin" />
            {channel.mediaType === 'movie' ? (
              <Film className="w-6 h-6 text-emerald-400 absolute inset-0 m-auto" />
            ) : channel.mediaType === 'series' ? (
              <Clapperboard className="w-6 h-6 text-emerald-400 absolute inset-0 m-auto" />
            ) : (
              <Tv className="w-6 h-6 text-emerald-400 absolute inset-0 m-auto" />
            )}
          </div>
          <p className="mt-4 text-sm font-medium text-emerald-400/90 tracking-wide flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            {isVod ? 'Buffering Video...' : 'Connecting to Live Broadcast...'}
          </p>
        </div>
      )}

      {/* Error Overlay with Large Remote-Friendly Buttons */}
      {errorMsg && (
        <div className="absolute inset-0 bg-zinc-950/92 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-30">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mb-4">
            <AlertCircle className="w-7 h-7 text-rose-400" />
          </div>
          <h3 className="text-lg font-semibold text-white mb-1.5">Stream Temporarily Unavailable</h3>
          <p className="text-sm text-zinc-400 max-w-md mb-6">{errorMsg}</p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setUseProxy(!useProxy);
              }}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors"
            >
              <ShieldCheck className="w-5 h-5" />
              <span>{useProxy ? 'Try Direct Connection' : 'Switch to Proxy Bypass'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setIsLoading(true);
                const v = videoRef.current;
                if (v) v.load();
              }}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-sm font-semibold flex items-center gap-2 transition-colors border border-zinc-700"
            >
              <RefreshCw className="w-5 h-5" />
              <span>Retry</span>
            </button>

            {onOpenDiagnostics && (
              <button
                type="button"
                onClick={onOpenDiagnostics}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-sm font-semibold flex items-center gap-2 transition-colors border border-amber-500/40"
              >
                <Gauge className="w-5 h-5" />
                <span>Check ISP Blockage</span>
              </button>
            )}

            {onNextChannel && (
              <button
                type="button"
                onClick={onNextChannel}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-sm font-semibold flex items-center gap-2 transition-colors border border-zinc-700"
              >
                <span>Next</span>
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Stream Stats Overlay */}
      {showStats && (
        <div className="absolute top-16 left-4 z-40 bg-zinc-900/95 border border-zinc-700/60 p-4 rounded-xl text-xs font-mono text-zinc-300 shadow-2xl backdrop-blur-md max-w-xs space-y-1.5">
          <div className="flex items-center justify-between pb-1.5 border-b border-zinc-800 text-emerald-400 font-semibold">
            <span className="flex items-center gap-1.5">
              <Activity className="w-4 h-4" /> Stream Info
            </span>
            <button
              type="button"
              onClick={() => setShowStats(false)}
              className="text-zinc-400 hover:text-white px-2 py-1 rounded-md"
            >
              ✕
            </button>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-zinc-500">Resolution:</span>
            <span className="font-semibold text-white">{stats.resolution}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-zinc-500">Bitrate:</span>
            <span className="font-semibold text-white">{stats.bitrate ? `${stats.bitrate} kbps` : 'Variable'}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-zinc-500">Buffer:</span>
            <span className="font-semibold text-emerald-400">{stats.bufferLength}s</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-zinc-500">Mode:</span>
            <span className="text-amber-400">{useProxy ? 'Proxy Relay' : 'Direct'}</span>
          </div>
        </div>
      )}

      {/* Top Bar inside Player */}
      <div
        className={`absolute top-0 inset-x-0 p-4 bg-gradient-to-b from-black/85 via-black/45 to-transparent z-20 flex items-center justify-between gap-3 transition-opacity duration-300 ${
          showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          {channel.logoUrl ? (
            <img
              src={channel.logoUrl}
              alt={channel.name}
              className="w-10 h-10 rounded-xl bg-zinc-800/80 p-1 object-contain border border-zinc-700/50 shrink-0"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-emerald-950/60 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              {channel.mediaType === 'movie' ? (
                <Film className="w-5 h-5" />
              ) : channel.mediaType === 'series' ? (
                <Clapperboard className="w-5 h-5" />
              ) : (
                <Tv className="w-5 h-5" />
              )}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white truncate max-w-md drop-shadow-sm">
                {channel.name}
              </h2>
              {channel.resolution && (
                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {channel.resolution}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
              <span className="truncate">{channel.group || 'Stream'}</span>
              <span>•</span>
              <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                {isVod ? (
                  channel.mediaType === 'movie' ? 'MOVIE' : 'EPISODE'
                ) : (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    LIVE
                  </>
                )}
              </span>
              {epgEntry?.now && (
                <>
                  <span>•</span>
                  <span className="text-white font-medium truncate max-w-xs">
                    Now: {epgEntry.now.title}
                  </span>
                </>
              )}
              {epgEntry?.next && (
                <span className="hidden md:inline text-zinc-400 truncate max-w-[200px]">
                  (Next: {epgEntry.next.title})
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(channel)}
              className={`min-h-[46px] min-w-[46px] rounded-xl flex items-center justify-center transition-colors border ${
                isFavorite
                  ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                  : 'bg-zinc-900/75 text-zinc-300 hover:text-white border-zinc-700/60'
              }`}
              title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            >
              <Star className={`w-5 h-5 ${isFavorite ? 'fill-amber-400' : ''}`} />
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowStats(!showStats)}
            className={`min-h-[46px] min-w-[46px] rounded-xl flex items-center justify-center transition-colors border ${
              showStats
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                : 'bg-zinc-900/75 text-zinc-300 hover:text-white border-zinc-700/60'
            }`}
            title="Stream Info"
            aria-label="Stream Info"
          >
            <Activity className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Bottom Floating Control Bar (Large Touch & Remote Targets) */}
      <div
        className={`absolute bottom-0 inset-x-0 p-4 bg-gradient-to-t from-black/95 via-black/60 to-transparent z-20 transition-opacity duration-300 flex flex-col gap-3 ${
          showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Seekable Timeline for Movies & Series VOD */}
        {isVod && duration > 0 && (
          <div className="flex items-center gap-3 px-1">
            <span className="font-mono text-xs text-zinc-300 tabular-nums w-12">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min="0"
              max={duration}
              step="1"
              value={Math.min(currentTime, duration)}
              onChange={(e) => handleSeek(parseFloat(e.target.value))}
              aria-label="Seek timeline"
              className="flex-1 h-2 bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
            />
            <span className="font-mono text-xs text-zinc-400 tabular-nums w-12 text-right">
              {formatTime(duration)}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left Controls: Prev, Play/Pause, Next, Volume */}
          <div className="flex items-center gap-2.5">
            {onPrevChannel && (
              <button
                type="button"
                onClick={onPrevChannel}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-zinc-800/90 hover:bg-zinc-700 text-zinc-100 flex items-center justify-center transition-colors"
                title="Previous"
                aria-label="Previous"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            <button
              type="button"
              onClick={togglePlay}
              className="w-12 h-12 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold shadow-lg shadow-emerald-950 flex items-center justify-center transition-transform active:scale-95"
              title={isPlaying ? 'Pause' : 'Play'}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause className="w-6 h-6 fill-zinc-950" /> : <Play className="w-6 h-6 fill-zinc-950 ml-0.5" />}
            </button>

            {onNextChannel && (
              <button
                type="button"
                onClick={onNextChannel}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-zinc-800/90 hover:bg-zinc-700 text-zinc-100 flex items-center justify-center transition-colors"
                title="Next"
                aria-label="Next"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}

            <div className="flex items-center gap-2 pl-1">
              <button
                type="button"
                onClick={toggleMute}
                className="min-h-[46px] min-w-[46px] rounded-xl bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center transition-colors"
                title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
                aria-label={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-5 h-5 text-rose-400" />
                ) : (
                  <Volume2 className="w-5 h-5" />
                )}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={(e) => changeVolume(parseFloat(e.target.value))}
                aria-label="Volume"
                className="hidden sm:block w-20 h-2 bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
            </div>

            {!isVod && (
              <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900/90 border border-zinc-700/60 text-xs font-semibold text-zinc-200">
                <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                <span>LIVE</span>
              </div>
            )}
          </div>

          {/* Right Controls: Aspect Ratio, Proxy, PiP, Fullscreen */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cycleAspectRatio}
              className="min-h-[46px] px-3.5 rounded-xl bg-zinc-800/90 hover:bg-zinc-700 text-xs font-mono font-semibold text-zinc-200 border border-zinc-700/60 transition-colors"
              title="Change Aspect Ratio"
            >
              {aspectRatio.toUpperCase()}
            </button>

            <button
              type="button"
              onClick={() => setUseProxy(!useProxy)}
              className={`min-h-[46px] px-3.5 rounded-xl text-xs font-semibold transition-colors border flex items-center gap-1.5 ${
                useProxy
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-zinc-800/90 text-zinc-300 hover:text-white border-zinc-700/60'
              }`}
              title="Toggle Proxy Relay"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{useProxy ? 'Proxy' : 'Direct'}</span>
            </button>

            <button
              type="button"
              onClick={togglePiP}
              className="min-h-[46px] min-w-[46px] rounded-xl bg-zinc-800/90 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center transition-colors"
              title="Picture in Picture"
              aria-label="Picture in Picture"
            >
              <PictureInPicture className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="min-h-[46px] min-w-[46px] rounded-xl bg-zinc-800/90 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center transition-colors"
              title={isLargeMode ? 'Exit Large / Fullscreen (Esc)' : 'Large / Fullscreen (F or Double-Click)'}
              aria-label={isLargeMode ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isLargeMode ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
