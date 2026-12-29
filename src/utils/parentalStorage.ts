export interface ParentalSettings {
  pin: string | null; // 4-digit PIN (null = disabled)
  hiddenCategories: string[]; // normalized lowercase group names
  lockedCategories: string[]; // normalized lowercase group names
  autoLockAdult: boolean;
}

const STORAGE_KEY = 'alivetv_parental_settings_v1';

export const DEFAULT_PARENTAL_SETTINGS: ParentalSettings = {
  pin: null,
  hiddenCategories: [],
  lockedCategories: [],
  autoLockAdult: true,
};

const NOISY_CATEGORY_SET = new Set([
  'undefined',
  'uncategorized',
  'unknown',
  'none',
  'null',
  'other',
  'misc',
  'miscellaneous',
  'ungrouped',
  'n/a',
]);

const ADULT_CATEGORY_REGEX =
  /\b(xxx|adult|adults|18\+|\+18|erotic|nsfw|porn|hentai|playboy|mature|onlyfans|after\s*dark)\b/i;

export function normalizeCategoryKey(group?: string | null): string {
  const cleaned = (group || '').trim().toLowerCase();
  return cleaned || 'undefined';
}

export function getDisplayCategoryName(group?: string | null): string {
  const cleaned = (group || '').trim();
  return cleaned || 'Undefined';
}

export function isNoisyCategory(group?: string | null): boolean {
  return NOISY_CATEGORY_SET.has(normalizeCategoryKey(group));
}

export function isAdultCategory(group?: string | null): boolean {
  return ADULT_CATEGORY_REGEX.test(group || '');
}

export function loadParentalSettings(): ParentalSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PARENTAL_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      pin: typeof parsed.pin === 'string' && /^\d{4}$/.test(parsed.pin) ? parsed.pin : null,
      hiddenCategories: Array.isArray(parsed.hiddenCategories)
        ? parsed.hiddenCategories.map((c: unknown) => normalizeCategoryKey(String(c)))
        : [],
      lockedCategories: Array.isArray(parsed.lockedCategories)
        ? parsed.lockedCategories.map((c: unknown) => normalizeCategoryKey(String(c)))
        : [],
      autoLockAdult: parsed.autoLockAdult !== false,
    };
  } catch {
    return DEFAULT_PARENTAL_SETTINGS;
  }
}

export function saveParentalSettings(settings: ParentalSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function isCategoryHidden(
  group: string | undefined,
  settings: ParentalSettings
): boolean {
  if (settings.hiddenCategories.length === 0) return false;
  return settings.hiddenCategories.includes(normalizeCategoryKey(group));
}

export function isCategoryProtected(
  group: string | undefined,
  settings: ParentalSettings
): boolean {
  if (!settings.pin) return false;
  const key = normalizeCategoryKey(group);
  if (settings.lockedCategories.includes(key)) return true;
  if (settings.autoLockAdult && isAdultCategory(group)) return true;
  return false;
}

export function isCategoryBlockedByParental(
  group: string | undefined,
  settings: ParentalSettings,
  isUnlockedSession: boolean
): boolean {
  if (isUnlockedSession) return false;
  return isCategoryProtected(group, settings);
}
