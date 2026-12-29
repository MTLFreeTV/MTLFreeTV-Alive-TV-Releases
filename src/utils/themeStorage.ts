export type ThemeMode = 'dark' | 'light';
export type AccentPalette = 'emerald' | 'blue' | 'violet' | 'rose' | 'amber' | 'cyan';

export interface AppThemeSettings {
  mode: ThemeMode;
  palette: AccentPalette;
}

export interface EpgSettings {
  url: string;
  presetLabel: string;
  autoLoad: boolean;
}

export interface EpgProgramInfo {
  title: string;
  desc?: string;
  start: number;
  stop: number;
}

export interface ChannelEpgEntry {
  now?: EpgProgramInfo;
  next?: EpgProgramInfo;
}

export const OPEN_EPG_PRESETS: { label: string; countryCode: string; url: string }[] = [
  { label: 'United States (Open-EPG)', countryCode: 'us', url: 'https://www.open-epg.com/files/unitedstates1.xml.gz' },
  { label: 'Canada (Open-EPG)', countryCode: 'ca', url: 'https://www.open-epg.com/files/canada1.xml.gz' },
  { label: 'United Kingdom (Open-EPG)', countryCode: 'gb', url: 'https://www.open-epg.com/files/unitedkingdom1.xml.gz' },
  { label: 'Germany (Open-EPG)', countryCode: 'de', url: 'https://www.open-epg.com/files/germany1.xml.gz' },
  { label: 'France (Open-EPG)', countryCode: 'fr', url: 'https://www.open-epg.com/files/france1.xml.gz' },
  { label: 'Spain (Open-EPG)', countryCode: 'es', url: 'https://www.open-epg.com/files/spain1.xml.gz' },
  { label: 'Australia (Open-EPG)', countryCode: 'au', url: 'https://www.open-epg.com/files/australia1.xml.gz' },
  { label: 'Italy (Open-EPG)', countryCode: 'it', url: 'https://www.open-epg.com/files/italy1.xml.gz' },
];

export const ACCENT_PALETTES: {
  key: AccentPalette;
  label: string;
  swatch: string;
  previewRing: string;
}[] = [
  { key: 'emerald', label: 'Emerald', swatch: '#10b981', previewRing: '#34d399' },
  { key: 'blue', label: 'Ocean Blue', swatch: '#3b82f6', previewRing: '#60a5fa' },
  { key: 'violet', label: 'Royal Violet', swatch: '#8b5cf6', previewRing: '#a78bfa' },
  { key: 'rose', label: 'Crimson Rose', swatch: '#f43f5e', previewRing: '#fb7185' },
  { key: 'amber', label: 'Warm Amber', swatch: '#f59e0b', previewRing: '#fbbf24' },
  { key: 'cyan', label: 'Electric Cyan', swatch: '#06b6d4', previewRing: '#22d3ee' },
];

const THEME_STORAGE_KEY = 'alivetv_theme_settings_v1';
const EPG_STORAGE_KEY = 'alivetv_epg_settings_v1';

export const DEFAULT_THEME: AppThemeSettings = {
  mode: 'dark',
  palette: 'emerald',
};

export const DEFAULT_EPG: EpgSettings = {
  url: OPEN_EPG_PRESETS[0].url,
  presetLabel: OPEN_EPG_PRESETS[0].label,
  autoLoad: false,
};

export function loadThemeSettings(): AppThemeSettings {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw) return { ...DEFAULT_THEME, ...JSON.parse(raw) };
  } catch {
    // ignore storage errors
  }
  return DEFAULT_THEME;
}

export function saveThemeSettings(settings: AppThemeSettings): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

export function applyThemeToDocument(settings: AppThemeSettings): void {
  const root = document.documentElement;
  root.setAttribute('data-theme', settings.mode);
  root.setAttribute('data-accent', settings.palette);
}

export function loadEpgSettings(): EpgSettings {
  try {
    const raw = localStorage.getItem(EPG_STORAGE_KEY);
    if (raw) return { ...DEFAULT_EPG, ...JSON.parse(raw) };
  } catch {
    // ignore storage errors
  }
  return DEFAULT_EPG;
}

export function saveEpgSettings(settings: EpgSettings): void {
  try {
    localStorage.setItem(EPG_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

export function normalizeEpgKey(raw?: string): string {
  if (!raw) return '';
  return raw
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\b(hd|fhd|uhd|4k|sd|1080p|720p|us|uk|ca)\b/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}
