import { PlaylistColorKey } from '../types/iptv';

export interface PlaylistColorOption {
  key: PlaylistColorKey;
  label: string;
  hex: string;
  dotClass: string;
  badgeClass: string;
  borderClass: string;
}

export const PLAYLIST_COLORS: PlaylistColorOption[] = [
  {
    key: 'emerald',
    label: 'Emerald',
    hex: '#10b981',
    dotClass: 'bg-emerald-400',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    borderClass: 'border-l-emerald-400',
  },
  {
    key: 'sky',
    label: 'Sky Blue',
    hex: '#38bdf8',
    dotClass: 'bg-sky-400',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    borderClass: 'border-l-sky-400',
  },
  {
    key: 'violet',
    label: 'Violet',
    hex: '#a78bfa',
    dotClass: 'bg-violet-400',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-500/40',
    borderClass: 'border-l-violet-400',
  },
  {
    key: 'amber',
    label: 'Amber',
    hex: '#fbbf24',
    dotClass: 'bg-amber-400',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    borderClass: 'border-l-amber-400',
  },
  {
    key: 'rose',
    label: 'Rose',
    hex: '#fb7185',
    dotClass: 'bg-rose-400',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    borderClass: 'border-l-rose-400',
  },
  {
    key: 'cyan',
    label: 'Cyan',
    hex: '#22d3ee',
    dotClass: 'bg-cyan-400',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
    borderClass: 'border-l-cyan-400',
  },
  {
    key: 'orange',
    label: 'Orange',
    hex: '#fb923c',
    dotClass: 'bg-orange-400',
    badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
    borderClass: 'border-l-orange-400',
  },
  {
    key: 'pink',
    label: 'Pink',
    hex: '#f472b6',
    dotClass: 'bg-pink-400',
    badgeClass: 'bg-pink-500/15 text-pink-300 border-pink-500/40',
    borderClass: 'border-l-pink-400',
  },
];

export function getPlaylistColor(key?: PlaylistColorKey): PlaylistColorOption {
  return PLAYLIST_COLORS.find((c) => c.key === key) || PLAYLIST_COLORS[0];
}

export function pickNextPlaylistColor(usedColors: PlaylistColorKey[]): PlaylistColorKey {
  const unused = PLAYLIST_COLORS.find((c) => !usedColors.includes(c.key));
  return unused ? unused.key : PLAYLIST_COLORS[usedColors.length % PLAYLIST_COLORS.length].key;
}
