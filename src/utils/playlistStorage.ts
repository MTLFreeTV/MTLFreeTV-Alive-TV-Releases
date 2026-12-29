import { SavedPlaylistProfile } from '../types/iptv';

const PROFILES_KEY = 'openiptv_saved_playlists_v1';

export class PlaylistStorage {
  static getProfiles(): SavedPlaylistProfile[] {
    try {
      const raw = localStorage.getItem(PROFILES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  static saveProfile(profile: SavedPlaylistProfile): SavedPlaylistProfile[] {
    const existing = this.getProfiles().filter((p) => p.id !== profile.id);
    const updated = [profile, ...existing].slice(0, 20);
    try {
      localStorage.setItem(PROFILES_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error('Failed to persist playlist profile:', err);
    }
    return updated;
  }

  static deleteProfile(id: string): SavedPlaylistProfile[] {
    const updated = this.getProfiles().filter((p) => p.id !== id);
    try {
      localStorage.setItem(PROFILES_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error('Failed to delete playlist profile:', err);
    }
    return updated;
  }

  static sanitizeDisplayUrl(url?: string): string {
    if (!url) return 'Imported Local M3U File';
    try {
      const parsed = new URL(url);
      if (parsed.searchParams.has('password')) {
        parsed.searchParams.set('password', '••••••••');
      }
      if (parsed.password) {
        parsed.password = '••••••••';
      }
      return parsed.toString();
    } catch {
      return url;
    }
  }
}
