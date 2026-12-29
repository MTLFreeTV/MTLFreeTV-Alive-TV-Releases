import { Channel } from '../types/iptv';
import {
  NetworkStatusInfo,
  VPN_COUNTRIES,
  VpnProfileConfig,
  getVpnCountry,
} from '../components/NetworkVpnModal';

export interface VpnCountrySuggestion {
  countryCode: string;
  countryName: string;
  flag: string;
  reason: string;
  matchType: 'geo_unlock' | 'isp_bypass' | 'nearby_fast';
  matchingProfileId?: string;
}

const DOMAIN_TLD_MAP: Record<string, string> = {
  '.co.uk': 'gb',
  '.uk': 'gb',
  '.ca': 'ca',
  '.de': 'de',
  '.fr': 'fr',
  '.nl': 'nl',
  '.es': 'es',
  '.it': 'it',
  '.jp': 'jp',
  '.au': 'au',
  '.ch': 'ch',
  '.se': 'se',
  '.sg': 'sg',
  '.br': 'br',
  '.mx': 'mx',
};

const NAME_PREFIX_MAP: [RegExp, string][] = [
  [/\b(uk|bbc|itv|channel\s*4|sky\s*uk)\b/i, 'gb'],
  [/\b(ca|cbc|ctv|tsn|sportsnet|canada)\b/i, 'ca'],
  [/\b(us|usa|abc|nbc|cbs|fox|espn|pbs)\b/i, 'us'],
  [/\b(de|ard|zdf|rtl|germany)\b/i, 'de'],
  [/\b(fr|tf1|france\s*\d|canal\+|m6)\b/i, 'fr'],
  [/\b(es|rtve|antena\s*3|spain)\b/i, 'es'],
  [/\b(it|rai|mediaset|italy)\b/i, 'it'],
  [/\b(nl|npo|netherlands)\b/i, 'nl'],
  [/\b(au|abc\s*au|sbs|seven|nine|australia)\b/i, 'au'],
  [/\b(jp|nhk|fuji\s*tv|japan)\b/i, 'jp'],
];

const NEARBY_PRIVACY_HUBS: Record<string, string[]> = {
  us: ['ca', 'us', 'gb', 'nl'],
  ca: ['ca', 'us', 'gb', 'nl'],
  mx: ['us', 'ca', 'mx'],
  gb: ['nl', 'gb', 'de', 'ch'],
  uk: ['nl', 'gb', 'de', 'ch'],
  de: ['ch', 'nl', 'de', 'se'],
  fr: ['ch', 'nl', 'de', 'fr'],
  es: ['fr', 'ch', 'nl', 'es'],
  it: ['ch', 'de', 'nl', 'it'],
  nl: ['ch', 'de', 'se', 'nl'],
  au: ['sg', 'au', 'jp'],
  jp: ['sg', 'jp', 'us'],
  br: ['br', 'us', 'ca'],
};

function detectChannelCountryCode(channel: Channel | null, streamUrl?: string): string | null {
  if (channel?.countryCode) {
    const normalized = channel.countryCode.toLowerCase().trim();
    const mapped = normalized === 'uk' ? 'gb' : normalized;
    if (VPN_COUNTRIES.some((c) => c.code === mapped)) {
      return mapped;
    }
  }

  const urlToCheck = (streamUrl || channel?.streamUrl || '').toLowerCase();
  try {
    const host = new URL(urlToCheck).hostname;
    for (const [tld, code] of Object.entries(DOMAIN_TLD_MAP)) {
      if (host.endsWith(tld)) return code;
    }
  } catch {
    // ignore URL parse error
  }

  if (channel?.name) {
    for (const [regex, code] of NAME_PREFIX_MAP) {
      if (regex.test(channel.name)) return code;
    }
  }

  return null;
}

/**
 * Recommends the best VPN exit country based on channel origin,
 * ISP blockage stage (DNS/TCP/DPI vs HTTP 403/451 geo-block), and user region.
 */
export function recommendVpnCountry(params: {
  channel: Channel | null;
  streamUrl?: string;
  blockedAtStage?: string | null;
  strength?: 'excellent' | 'good' | 'fair' | 'poor' | 'blocked';
  networkInfo?: NetworkStatusInfo | null;
  vpnProfiles: VpnProfileConfig[];
  pinnedCountries: string[];
}): VpnCountrySuggestion | null {
  const {
    channel,
    streamUrl,
    blockedAtStage,
    strength,
    networkInfo,
    vpnProfiles,
    pinnedCountries,
  } = params;

  const channelCountryCode = detectChannelCountryCode(channel, streamUrl);
  const userCountry = (networkInfo?.countryCode || '').toLowerCase();
  const normalizedUserCountry = userCountry === 'uk' ? 'gb' : userCountry;

  const findSavedFor = (code: string) =>
    vpnProfiles.find((p) => p.countryCode === code)?.id;

  // Case 1: Stage 4 Geo-Restriction (HTTP 403 / 451) -> match the channel's home country!
  if (blockedAtStage === 'Server / Geo Access' && channelCountryCode) {
    const c = getVpnCountry(channelCountryCode);
    if (c) {
      return {
        countryCode: c.code,
        countryName: c.name,
        flag: c.flag,
        reason: `Stage 4 geo-restriction detected — switch your VPN to ${c.name} to match this stream's broadcast region.`,
        matchType: 'geo_unlock',
        matchingProfileId: findSavedFor(c.code),
      };
    }
  }

  // Case 2: Stage 1 / 2 / 3 / 5 ISP Block or Carrier Throttling -> pick fast nearby privacy hub
  if (
    blockedAtStage === 'DNS Resolution' ||
    blockedAtStage === 'TCP Route & Port' ||
    blockedAtStage === 'TLS / DPI Inspection' ||
    blockedAtStage === 'Speed & Throttling' ||
    strength === 'poor' ||
    strength === 'fair'
  ) {
    const preferredOrder =
      NEARBY_PRIVACY_HUBS[normalizedUserCountry] || ['ca', 'nl', 'ch', 'us', 'gb', 'de'];

    // Prefer a nearby hub that the user already has a saved VPN profile for, or is pinned
    const pickedCode =
      preferredOrder.find((code) => Boolean(findSavedFor(code))) ||
      preferredOrder.find((code) => pinnedCountries.includes(code)) ||
      (channelCountryCode && channelCountryCode !== normalizedUserCountry
        ? channelCountryCode
        : preferredOrder[0]);

    const c = getVpnCountry(pickedCode) || VPN_COUNTRIES[0];
    return {
      countryCode: c.code,
      countryName: c.name,
      flag: c.flag,
      reason:
        blockedAtStage
          ? `Carrier blockage at ${blockedAtStage} — routing through a nearby ${c.name} node bypasses ISP filters with low latency.`
          : `ISP throttling detected — switching to a nearby ${c.name} tunnel encrypts video traffic so your carrier can't throttle it.`,
      matchType: 'isp_bypass',
      matchingProfileId: findSavedFor(c.code),
    };
  }

  // Case 3: Proactive recommendation for currently selected channel
  if (channelCountryCode) {
    const c = getVpnCountry(channelCountryCode);
    if (c) {
      return {
        countryCode: c.code,
        countryName: c.name,
        flag: c.flag,
        reason: `Best region match for ${channel?.name || 'current stream'} (${c.name} broadcast feed).`,
        matchType: 'geo_unlock',
        matchingProfileId: findSavedFor(c.code),
      };
    }
  }

  // Fallback: suggest fast privacy hub
  const fallbackCode =
    pinnedCountries.find((code) => Boolean(findSavedFor(code))) ||
    pinnedCountries[0] ||
    'ca';
  const fallback = getVpnCountry(fallbackCode) || VPN_COUNTRIES[0];
  return {
    countryCode: fallback.code,
    countryName: fallback.name,
    flag: fallback.flag,
    reason: `Fast privacy route via ${fallback.name} to prevent ISP throttling and DNS filtering.`,
    matchType: 'nearby_fast',
    matchingProfileId: findSavedFor(fallback.code),
  };
}
