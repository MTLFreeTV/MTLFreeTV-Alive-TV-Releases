export type ChannelHealthStatus = 'online' | 'slow' | 'offline' | 'checking' | 'unknown';

export type PlaylistAuthMode = 'xtream_m3u8' | 'xtream_ts' | 'basic_auth' | 'local_file';

export type PlaylistColorKey =
  | 'emerald'
  | 'sky'
  | 'violet'
  | 'amber'
  | 'rose'
  | 'cyan'
  | 'orange'
  | 'pink';

export interface SavedPlaylistProfile {
  id: string;
  name: string;
  url?: string;
  username?: string;
  password?: string;
  authMode: PlaylistAuthMode;
  rawContent?: string;
  color?: PlaylistColorKey;
  enabled?: boolean;
  lastRefreshedAt: number;
}

export type MediaType = 'live' | 'movie' | 'series';

export interface Channel {
  id: string;
  name: string;
  tvgId?: string;
  logoUrl?: string;
  group?: string;
  streamUrl: string;
  countryCode?: string;
  resolution?: string;
  language?: string;
  mediaType?: MediaType;
  seriesTitle?: string;
  season?: number;
  episode?: number;
  year?: string;
  sourceId?: string;
  sourceName?: string;
  sourceColor?: PlaylistColorKey;
  healthStatus?: ChannelHealthStatus;
  latencyMs?: number;
  lastChecked?: number;
}

export interface ChannelUiModel {
  channel: Channel;
  isFavorite: boolean;
}

export interface Country {
  code: string;
  name: string;
  flag: string;
  popular?: boolean;
}

export type AspectRatio = '16:9' | '4:3' | 'fill' | 'original';

export interface StreamStats {
  resolution?: string;
  bitrate?: number;
  bufferLength?: number;
  droppedFrames?: number;
  latencyMs?: number;
  codec?: string;
  isLive: boolean;
  usingProxy: boolean;
}

export interface ValidationSummary {
  totalChecked: number;
  onlineCount: number;
  slowCount: number;
  offlineCount: number;
  lastValidatedAt: number | null;
  isValidating: boolean;
  progressPercent: number;
}
