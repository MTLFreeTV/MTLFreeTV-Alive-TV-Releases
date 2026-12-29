import { Channel, MediaType } from '../types/iptv';

const SERIES_EPISODE_PATTERNS = [
  /^(.*?)\s+S(\d{1,2})\s*E(\d{1,3})\b/i,
  /^(.*?)\s+Season\s*(\d{1,2})\s*(?:Episode|Ep\.?)\s*(\d{1,3})\b/i,
  /^(.*?)\s+(\d{1,2})x(\d{1,3})\b/i,
];

const SERIES_GROUP_REGEX = /\b(series|tv\s*shows?|episodes?|seasons?|shows?|anime\s*series|mini\s*series|sitcoms?)\b/i;
const MOVIE_GROUP_REGEX = /\b(movies?|vod|cinema|films?|box\s*office|4k\s*movies?|hd\s*movies?|classic\s*movies?|action\s*movies?|comedy\s*movies?|horror\s*movies?)\b/i;
const VOD_FILE_EXT_REGEX = /\.(mp4|mkv|avi|mov|webm|m4v)(\?.*)?$/i;
const YEAR_REGEX = /\b((?:19|20)\d{2})\b/;

function classifyMedia(
  name: string,
  group: string | undefined,
  streamUrl: string
): {
  mediaType: MediaType;
  seriesTitle?: string;
  season?: number;
  episode?: number;
  year?: string;
} {
  const lowerUrl = streamUrl.toLowerCase();
  const groupStr = group || '';
  const yearMatch = name.match(YEAR_REGEX);
  const year = yearMatch ? yearMatch[1] : undefined;

  // 1. Check explicit episode patterns (e.g. "Show Name S01E02")
  for (const pattern of SERIES_EPISODE_PATTERNS) {
    const match = name.match(pattern);
    if (match) {
      const rawTitle = match[1].replace(/[-–|:]+$/, '').trim();
      return {
        mediaType: 'series',
        seriesTitle: rawTitle || name,
        season: parseInt(match[2], 10),
        episode: parseInt(match[3], 10),
        year,
      };
    }
  }

  // 2. Check Xtream / M3U Series URL path or group-title
  if (lowerUrl.includes('/series/') || SERIES_GROUP_REGEX.test(groupStr)) {
    const cleanedTitle = name.replace(/\s*\((?:19|20)\d{2}\)\s*/g, '').trim();
    return {
      mediaType: 'series',
      seriesTitle: cleanedTitle || name,
      season: 1,
      episode: 1,
      year,
    };
  }

  // 3. Check Xtream / M3U Movie URL path, VOD file extension, or Movies group-title
  if (
    lowerUrl.includes('/movie/') ||
    lowerUrl.includes('/vod/') ||
    VOD_FILE_EXT_REGEX.test(lowerUrl) ||
    MOVIE_GROUP_REGEX.test(groupStr)
  ) {
    return {
      mediaType: 'movie',
      year,
    };
  }

  return {
    mediaType: 'live',
    year,
  };
}

export class M3uParser {
  /**
   * Parses standard and extended M3U/M3U8 playlist strings into Channel objects
   * and classifies Live TV, Movies (VOD), and Series episodes.
   */
  static parse(content: string, defaultCountryCode: string = ''): Channel[] {
    const list: Channel[] = [];
    const lines = content.split(/\r?\n/);

    let tempName = 'Unknown Channel';
    let tempTvgId: string | undefined = undefined;
    let tempLogo: string | undefined = undefined;
    let tempGroup: string | undefined = undefined;
    let tempCountry: string | undefined = defaultCountryCode;
    let tempResolution: string | undefined = undefined;

    const tvgIdRegex = /tvg-id="([^"]+)"/i;
    const logoRegex = /tvg-logo="([^"]+)"/i;
    const groupRegex = /group-title="([^"]+)"/i;
    const countryRegex = /tvg-country="([^"]+)"/i;
    const resRegex = /(?:1080p|720p|4k|uhd|fhd|hd|sd|480p|360p)/i;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      if (line.startsWith('#EXTINF:')) {
        const commaIdx = line.lastIndexOf(',');
        if (commaIdx !== -1) {
          tempName = line.substring(commaIdx + 1).trim();
        } else {
          tempName = 'Live Stream';
        }

        const tvgIdMatch = line.match(tvgIdRegex);
        tempTvgId = tvgIdMatch ? tvgIdMatch[1].trim() : undefined;

        const logoMatch = line.match(logoRegex);
        tempLogo = logoMatch ? logoMatch[1].trim() : undefined;

        const groupMatch = line.match(groupRegex);
        tempGroup = groupMatch ? groupMatch[1].trim() : undefined;

        const countryMatch = line.match(countryRegex);
        if (countryMatch) {
          tempCountry = countryMatch[1].trim().toLowerCase();
        } else {
          tempCountry = defaultCountryCode;
        }

        const resMatch = line.match(resRegex);
        tempResolution = resMatch ? resMatch[0].toUpperCase() : undefined;
      } else if (
        (line.startsWith('http://') || line.startsWith('https://')) &&
        !line.startsWith('#')
      ) {
        const cleanName = tempName || 'Unnamed Stream';
        if (!tempResolution) {
          const nameResMatch = cleanName.match(resRegex);
          if (nameResMatch) tempResolution = nameResMatch[0].toUpperCase();
        }

        const streamUrl = line;
        const id = `${cleanName}-${streamUrl}`.replace(/[^a-zA-Z0-9]/g, '_');
        const classification = classifyMedia(cleanName, tempGroup, streamUrl);

        list.push({
          id,
          name: cleanName,
          tvgId: tempTvgId,
          logoUrl: tempLogo,
          group: tempGroup || (classification.mediaType === 'movie' ? 'Movies' : classification.mediaType === 'series' ? 'Series' : 'General'),
          streamUrl,
          countryCode: tempCountry,
          resolution: tempResolution,
          mediaType: classification.mediaType,
          seriesTitle: classification.seriesTitle,
          season: classification.season,
          episode: classification.episode,
          year: classification.year,
        });

        tempName = 'Unknown Channel';
        tempTvgId = undefined;
        tempLogo = undefined;
        tempGroup = undefined;
        tempCountry = defaultCountryCode;
        tempResolution = undefined;
      }
    }

    return list;
  }
}
