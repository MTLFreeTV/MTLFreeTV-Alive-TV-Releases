const FAVORITES_STORAGE_KEY = 'openiptv_favorites_v1';

export class FavoritesStorage {
  private static listeners: Set<(favorites: Set<string>) => void> = new Set();

  static getAll(): Set<string> {
    try {
      const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (!raw) return new Set();
      const list = JSON.parse(raw);
      return new Set(Array.isArray(list) ? list : []);
    } catch {
      return new Set();
    }
  }

  static isFavorite(streamUrl: string): boolean {
    const all = this.getAll();
    return all.has(streamUrl);
  }

  static toggle(streamUrl: string): boolean {
    const all = this.getAll();
    let isNowFav = false;
    if (all.has(streamUrl)) {
      all.delete(streamUrl);
      isNowFav = false;
    } else {
      all.add(streamUrl);
      isNowFav = true;
    }
    this.save(all);
    return isNowFav;
  }

  static add(streamUrl: string): void {
    const all = this.getAll();
    if (!all.has(streamUrl)) {
      all.add(streamUrl);
      this.save(all);
    }
  }

  static remove(streamUrl: string): void {
    const all = this.getAll();
    if (all.has(streamUrl)) {
      all.delete(streamUrl);
      this.save(all);
    }
  }

  static clear(): void {
    this.save(new Set());
  }

  private static save(all: Set<string>): void {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(Array.from(all)));
      this.notifyListeners(all);
    } catch (err) {
      console.error('Failed to save favorites to localStorage:', err);
    }
  }

  static subscribe(listener: (favorites: Set<string>) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private static notifyListeners(favorites: Set<string>): void {
    this.listeners.forEach((listener) => {
      try {
        listener(new Set(favorites));
      } catch (err) {
        console.error('Favorites listener error:', err);
      }
    });
  }
}
