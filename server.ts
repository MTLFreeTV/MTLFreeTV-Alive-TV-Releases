import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import zlib from 'zlib';
import dns from 'dns/promises';
import net from 'net';
import tls from 'tls';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // CORS headers for all API routes
  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  // In-memory cache for public playlists to speed up switching
  const playlistCache = new Map<string, { content: string; timestamp: number }>();
  const CACHE_TTL = 15 * 60 * 1000; // 15 mins

  // Clear playlist cache endpoint
  app.post('/api/clear-cache', (req, res) => {
    playlistCache.clear();
    res.json({ ok: true, message: 'Server playlist cache cleared' });
  });

  // Helper to validate HTTP(S) URLs
  const isValidHttpUrl = (raw: string): boolean => {
    try {
      const parsed = new URL(raw);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  };

  // Authenticated POST endpoint for Manual Login (URL + Username + Password / Xtream Codes / Basic Auth)
  app.post('/api/playlist', express.json(), async (req, res) => {
    const {
      url,
      username,
      password,
      authMode = 'basic_auth',
      force = false,
    } = (req.body || {}) as {
      url?: string;
      username?: string;
      password?: string;
      authMode?: 'xtream_m3u8' | 'xtream_ts' | 'basic_auth';
      force?: boolean;
    };

    if (!url || !isValidHttpUrl(url.trim())) {
      return res.status(400).json({ error: 'Please enter a valid http:// or https:// server or playlist URL.' });
    }

    const cleanUrl = url.trim();
    const cleanUser = username?.trim() || '';
    const cleanPass = password || '';
    let targetUrl = cleanUrl;
    const headers: Record<string, string> = {
      'User-Agent': 'OpenIPTV-Web/1.0 (compatible; LibVLC/3.0.0; Android)',
    };

    if (force) {
      headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
      headers['Pragma'] = 'no-cache';
    }

    if ((authMode === 'xtream_m3u8' || authMode === 'xtream_ts') && cleanUser) {
      const base = cleanUrl.replace(/\/+$/, '');
      const output = authMode === 'xtream_ts' ? 'ts' : 'm3u8';
      const qs = new URLSearchParams({
        username: cleanUser,
        password: cleanPass,
        type: 'm3u_plus',
        output,
      });
      targetUrl = `${base}/get.php?${qs.toString()}`;
    } else if (cleanUser) {
      const basicToken = Buffer.from(`${cleanUser}:${cleanPass}`).toString('base64');
      headers['Authorization'] = `Basic ${basicToken}`;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const response = await fetch(targetUrl, {
        signal: controller.signal,
        headers,
      });
      clearTimeout(timeout);

      if (!response.ok) {
        return res.status(response.status).json({
          error: `Server responded with ${response.status} (${response.statusText || 'Unauthorized / Not Found'}). Check your URL and credentials.`,
        });
      }

      const text = await response.text();
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('X-Cache', 'AUTH-BYPASS');
      res.setHeader('X-Refreshed-At', new Date().toISOString());
      return res.send(text);
    } catch (err: any) {
      return res.status(502).json({
        error: 'Could not reach the server. Verify the URL, port, and network availability.',
        details: err?.message,
      });
    }
  });

  // Proxy endpoint to fetch remote M3U playlist with optional cache bypass
  app.get('/api/playlist', async (req, res) => {
    const url = req.query.url as string;
    const force = req.query.force === 'true' || req.query.refresh === 'true';

    if (!url || !isValidHttpUrl(url)) {
      return res.status(400).json({ error: 'Missing or invalid url parameter' });
    }

    if (!force) {
      const cached = playlistCache.get(url);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('X-Cache', 'HIT');
        res.setHeader('X-Cached-At', new Date(cached.timestamp).toISOString());
        return res.send(cached.content);
      }
    } else {
      playlistCache.delete(url);
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'OpenIPTV-Web/1.0 (compatible; LibVLC/3.0.0; Android)',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
        },
      });
      clearTimeout(timeout);

      if (!response.ok) {
        return res.status(response.status).json({ error: `Upstream error: ${response.statusText}` });
      }

      const text = await response.text();
      playlistCache.set(url, { content: text, timestamp: Date.now() });

      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('X-Cache', force ? 'BYPASS' : 'MISS');
      res.setHeader('X-Refreshed-At', new Date().toISOString());
      return res.send(text);
    } catch (err: any) {
      return res.status(502).json({ error: 'Failed to fetch playlist', details: err?.message });
    }
  });

  // Batch stream health validator endpoint
  app.post('/api/validate-batch', express.json(), async (req, res) => {
    const { urls } = req.body as { urls?: string[] };
    if (!urls || !Array.isArray(urls)) {
      return res.status(400).json({ error: 'urls array required' });
    }

    // Limit to max 30 per batch to prevent server socket exhaustion
    const slice = urls.slice(0, 30);

    const results: Record<string, {
      online: boolean;
      status: 'online' | 'slow' | 'offline';
      latencyMs: number;
      httpStatus?: number;
      contentType?: string;
    }> = {};

    await Promise.allSettled(
      slice.map(async (streamUrl) => {
        const startTime = Date.now();
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 3500);

          // Fast HEAD check first; fallback to Range GET for servers that reject HEAD
          let response = await fetch(streamUrl, {
            method: 'HEAD',
            signal: controller.signal,
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
            },
          });

          if (response.status === 405 || response.status === 501) {
            // Some HLS servers reject HEAD; try small byte range
            response = await fetch(streamUrl, {
              method: 'GET',
              signal: controller.signal,
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
                'Range': 'bytes=0-100',
              },
            });
          }
          clearTimeout(timeout);

          const latencyMs = Date.now() - startTime;
          const isOk = response.ok || response.status === 206 || response.status === 302 || response.status === 301;
          const status = !isOk ? 'offline' : (latencyMs > 800 ? 'slow' : 'online');

          results[streamUrl] = {
            online: isOk,
            status,
            latencyMs,
            httpStatus: response.status,
            contentType: response.headers.get('content-type') || undefined,
          };
        } catch {
          const latencyMs = Date.now() - startTime;
          results[streamUrl] = {
            online: false,
            status: 'offline',
            latencyMs,
          };
        }
      })
    );

    res.json({ results, validatedAt: Date.now() });
  });

  // Stream proxy endpoint for CORS-restricted streams / HLS manifests / TS segments
  app.get('/api/proxy', async (req, res) => {
    const streamUrl = req.query.url as string;
    if (!streamUrl) {
      return res.status(400).json({ error: 'Missing url parameter' });
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);

      const upstream = await fetch(streamUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': new URL(streamUrl).origin,
        },
      });
      clearTimeout(timeout);

      const contentType = upstream.headers.get('content-type') || 'application/vnd.apple.mpegurl';
      res.setHeader('Content-Type', contentType);
      res.setHeader('Access-Control-Allow-Origin', '*');

      // If it's an M3U8 manifest, rewrite relative segment paths to go through proxy
      if (contentType.includes('mpegurl') || streamUrl.endsWith('.m3u8')) {
        const text = await upstream.text();
        const baseUrl = streamUrl.substring(0, streamUrl.lastIndexOf('/') + 1);

        const modified = text.split('\n').map((line) => {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('#')) return line;
          
          let fullUrl = trimmed;
          if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
            try {
              fullUrl = new URL(trimmed, baseUrl).toString();
            } catch {
              fullUrl = baseUrl + trimmed;
            }
          }
          return `/api/proxy?url=${encodeURIComponent(fullUrl)}`;
        }).join('\n');

        return res.send(modified);
      }

      // For binary streams/segments (.ts, audio, video)
      if (upstream.body) {
        const reader = upstream.body.getReader();
        const pump = async () => {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            res.write(value);
          }
          res.end();
        };
        return pump();
      } else {
        const arrayBuf = await upstream.arrayBuffer();
        return res.send(Buffer.from(arrayBuf));
      }
    } catch (err: any) {
      if (!res.headersSent) {
        return res.status(502).json({ error: 'Proxy request failed', details: err?.message });
      }
    }
  });

  // Stream health check endpoint
  app.get('/api/check-stream', async (req, res) => {
    const streamUrl = req.query.url as string;
    if (!streamUrl) {
      return res.status(400).json({ error: 'Missing url parameter' });
    }

    const startTime = Date.now();
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);

      const response = await fetch(streamUrl, {
        method: 'HEAD',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        },
      });
      clearTimeout(timeout);

      const latency = Date.now() - startTime;
      res.json({
        ok: response.ok,
        status: response.status,
        contentType: response.headers.get('content-type'),
        latencyMs: latency,
      });
    } catch (err: any) {
      res.json({
        ok: false,
        error: err?.message,
        latencyMs: Date.now() - startTime,
      });
    }
  });

  // Network / Exit IP inspection endpoint (used by System VPN Monitor & Network Inspector)
  app.get('/api/network-info', async (req, res) => {
    try {
      const forwarded = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim();
      const clientIp = forwarded || req.socket.remoteAddress || '';
      const isPrivateIp =
        !clientIp ||
        clientIp === '::1' ||
        clientIp.startsWith('127.') ||
        clientIp.startsWith('10.') ||
        clientIp.startsWith('192.168.') ||
        clientIp.startsWith('::ffff:127.');

      const lookupUrl = isPrivateIp
        ? 'https://ipwho.is/'
        : `https://ipwho.is/${encodeURIComponent(clientIp)}`;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const upstream = await fetch(lookupUrl, { signal: controller.signal });
      clearTimeout(timeout);

      if (upstream.ok) {
        const data: any = await upstream.json();
        const org = String(data?.connection?.org || data?.connection?.isp || '').toLowerCase();
        const vpnKeywords = ['vpn', 'mullvad', 'nord', 'proton', 'surfshark', 'expressvpn', 'pia', 'private internet', 'wireguard', 'cloudflare', 'digitalocean', 'hetzner', 'ovh', 'linode', 'vultr', 'm247', 'datacamp'];
        const likelyVpn = Boolean(data?.security?.vpn || data?.security?.proxy || vpnKeywords.some((k) => org.includes(k)));

        return res.json({
          ip: data?.ip || clientIp || 'Unknown',
          city: data?.city || '',
          country: data?.country || '',
          countryCode: data?.country_code || '',
          isp: data?.connection?.isp || data?.connection?.org || 'Unknown ISP',
          likelyVpn,
          checkedAt: Date.now(),
        });
      }

      return res.json({
        ip: clientIp || 'Unknown',
        city: '',
        country: '',
        countryCode: '',
        isp: 'Unavailable',
        likelyVpn: false,
        checkedAt: Date.now(),
      });
    } catch {
      return res.json({
        ip: 'Unavailable',
        city: '',
        country: '',
        countryCode: '',
        isp: 'Lookup timed out',
        likelyVpn: false,
        checkedAt: Date.now(),
      });
    }
  });

  // Open-EPG / XMLTV Program Guide endpoint (supports .xml and .xml.gz with 6-hour cache)
  const epgCache = new Map<string, { payload: any; timestamp: number }>();
  const EPG_CACHE_TTL = 6 * 60 * 60 * 1000; // 6 hours (respects Open-EPG daily download limits)

  const parseXmltvDate = (raw: string): number => {
    // Format: YYYYMMDDHHMMSS +HHMM (or -HHMM or UTC)
    const match = raw.trim().match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\s*([+-]\d{4})?/);
    if (!match) return 0;
    const [, yr, mo, dy, hr, mi, sc, tz] = match;
    const isoTz = tz ? `${tz.slice(0, 3)}:${tz.slice(3)}` : 'Z';
    const ts = Date.parse(`${yr}-${mo}-${dy}T${hr}:${mi}:${sc}${isoTz}`);
    return Number.isFinite(ts) ? ts : 0;
  };

  const decodeXmlEntities = (str: string): string =>
    str
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .trim();

  const normalizeEpgLookup = (raw: string): string =>
    raw
      .toLowerCase()
      .replace(/\([^)]*\)/g, '')
      .replace(/\[[^\]]*\]/g, '')
      .replace(/\b(hd|fhd|uhd|4k|sd|1080p|720p|us|uk|ca)\b/g, '')
      .replace(/[^a-z0-9]/g, '')
      .trim();

  const isPublicHttpUrl = (raw: string): boolean => {
    if (!isValidHttpUrl(raw)) return false;
    try {
      const { hostname } = new URL(raw);
      const lower = hostname.toLowerCase();
      if (
        lower === 'localhost' ||
        lower === '127.0.0.1' ||
        lower === '0.0.0.0' ||
        lower === '::1' ||
        lower.startsWith('10.') ||
        lower.startsWith('192.168.') ||
        lower.startsWith('169.254.') ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(lower)
      ) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  };

  app.get('/api/epg', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    const force = req.query.force === 'true';

    if (!rawUrl || !isPublicHttpUrl(rawUrl)) {
      return res.status(400).json({ error: 'Please provide a valid public http(s) XMLTV (.xml or .xml.gz) URL.' });
    }

    if (!force) {
      const cached = epgCache.get(rawUrl);
      if (cached && Date.now() - cached.timestamp < EPG_CACHE_TTL) {
        return res.json({ ...cached.payload, cached: true });
      }
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25000);
      const upstream = await fetch(rawUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'AliveTV-EPG/1.0',
          Accept: 'application/xml, text/xml, application/gzip, */*',
        },
      });
      clearTimeout(timeout);

      if (!upstream.ok) {
        return res.status(upstream.status).json({
          error: `EPG server responded with ${upstream.status}. Note: Open-EPG limits repeated downloads per file per day.`,
        });
      }

      const arrayBuf = await upstream.arrayBuffer();
      let buf = Buffer.from(arrayBuf);

      // Auto-decompress GZIP (.xml.gz or gzip magic header 0x1f 0x8b)
      if (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b) {
        buf = zlib.gunzipSync(buf);
      }

      const xml = buf.toString('utf8');
      const nowMs = Date.now();
      const windowEndMs = nowMs + 6 * 60 * 60 * 1000;

      // Map channel ID -> normalized display names
      const channelAliases = new Map<string, string[]>();
      const channelRegex = /<channel\s+[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/channel>/gi;
      let chMatch: RegExpExecArray | null;
      while ((chMatch = channelRegex.exec(xml)) !== null) {
        const chId = decodeXmlEntities(chMatch[1]);
        const body = chMatch[2];
        const aliases: string[] = [normalizeEpgLookup(chId)];
        const nameRegex = /<display-name[^>]*>([\s\S]*?)<\/display-name>/gi;
        let nameMatch: RegExpExecArray | null;
        while ((nameMatch = nameRegex.exec(body)) !== null) {
          const norm = normalizeEpgLookup(decodeXmlEntities(nameMatch[1]));
          if (norm && !aliases.includes(norm)) aliases.push(norm);
        }
        channelAliases.set(chId, aliases.filter(Boolean));
      }

      // Extract currently airing & next upcoming program per channel
      const programsByKey: Record<
        string,
        {
          now?: { title: string; desc?: string; start: number; stop: number };
          next?: { title: string; desc?: string; start: number; stop: number };
        }
      > = {};

      let matchedPrograms = 0;
      const progRegex = /<programme\s+([^>]+)>([\s\S]*?)<\/programme>/gi;
      let pMatch: RegExpExecArray | null;
      while ((pMatch = progRegex.exec(xml)) !== null) {
        const attrs = pMatch[1];
        const startAttr = attrs.match(/start="([^"]+)"/i)?.[1];
        const stopAttr = attrs.match(/stop="([^"]+)"/i)?.[1];
        const chAttr = attrs.match(/channel="([^"]+)"/i)?.[1];
        if (!startAttr || !stopAttr || !chAttr) continue;

        const start = parseXmltvDate(startAttr);
        const stop = parseXmltvDate(stopAttr);
        if (!start || !stop || stop <= nowMs || start > windowEndMs) continue;

        const body = pMatch[2];
        const titleRaw = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
        if (!titleRaw) continue;
        const title = decodeXmlEntities(titleRaw);
        const descRaw = body.match(/<desc[^>]*>([\s\S]*?)<\/desc>/i)?.[1];
        const desc = descRaw ? decodeXmlEntities(descRaw).slice(0, 180) : undefined;

        const chId = decodeXmlEntities(chAttr);
        const keys = channelAliases.get(chId) || [normalizeEpgLookup(chId)];
        const isNow = start <= nowMs && stop > nowMs;
        const progObj = { title, desc, start, stop };

        for (const k of keys) {
          if (!k) continue;
          if (!programsByKey[k]) programsByKey[k] = {};
          if (isNow) {
            programsByKey[k].now = progObj;
          } else if (
            !programsByKey[k].next ||
            start < programsByKey[k].next!.start
          ) {
            programsByKey[k].next = progObj;
          }
        }
        matchedPrograms++;
      }

      const payload = {
        ok: true,
        sourceUrl: rawUrl,
        totalChannels: channelAliases.size,
        totalProgramsMatched: matchedPrograms,
        programsByKey,
        fetchedAt: Date.now(),
        cached: false,
      };

      epgCache.set(rawUrl, { payload, timestamp: Date.now() });
      return res.json(payload);
    } catch (err: any) {
      return res.status(502).json({
        error: 'Could not load or parse the EPG XMLTV guide.',
        details: err?.message,
      });
    }
  });

  // 5-Stage ISP Blockage, Connection Strength & Stream Speed Diagnostics Endpoint
  app.post('/api/diagnose-stream', express.json(), async (req, res) => {
    const rawUrl = String(req.body?.url || '').trim();
    if (!rawUrl || !isPublicHttpUrl(rawUrl)) {
      return res.status(400).json({ error: 'Please provide a valid public http(s) stream or server URL to diagnose.' });
    }

    type StageStatus = 'pass' | 'warn' | 'blocked' | 'skipped';
    interface DiagnosticStage {
      id: string;
      name: string;
      status: StageStatus;
      latencyMs: number;
      summary: string;
      detail: string;
    }

    const parsed = new URL(rawUrl);
    const hostname = parsed.hostname;
    const isHttps = parsed.protocol === 'https:';
    const port = parsed.port ? Number(parsed.port) : isHttps ? 443 : 80;
    const stages: DiagnosticStage[] = [];
    let resolvedIp = '';
    let blockedAtStage: string | null = null;
    let verdict = 'All connection stages look healthy.';
    let recommendation = 'No carrier blockage detected. Your stream path is clear.';
    let speedMbps = 0;
    let strength: 'excellent' | 'good' | 'fair' | 'poor' | 'blocked' = 'good';

    // STAGE 1: DNS Resolution + DoH Comparison (Detects ISP DNS Sinkhole / Hijack)
    const dnsStart = Date.now();
    try {
      const lookup = await dns.lookup(hostname);
      resolvedIp = lookup.address;
      const dnsMs = Date.now() - dnsStart;

      const isSinkhole =
        resolvedIp === '0.0.0.0' ||
        resolvedIp === '127.0.0.1' ||
        resolvedIp === '::' ||
        resolvedIp === '::1';

      if (isSinkhole) {
        blockedAtStage = 'DNS Resolution';
        stages.push({
          id: 'dns',
          name: '1. DNS Resolution',
          status: 'blocked',
          latencyMs: dnsMs,
          summary: `Sinkholed (${resolvedIp})`,
          detail: 'Your ISP DNS returned a null/loopback IP. This is a classic carrier DNS block.',
        });
      } else {
        // Optional quick compare against Cloudflare DoH
        let dohNote = `Resolved to ${resolvedIp}`;
        try {
          const dohCtrl = new AbortController();
          const dohTimer = setTimeout(() => dohCtrl.abort(), 2500);
          const dohRes = await fetch(
            `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(hostname)}&type=A`,
            { headers: { Accept: 'application/dns-json' }, signal: dohCtrl.signal }
          );
          clearTimeout(dohTimer);
          if (dohRes.ok) {
            const dohJson: any = await dohRes.json();
            const dohIps: string[] = (dohJson?.Answer || [])
              .filter((a: any) => a.type === 1)
              .map((a: any) => a.data);
            if (dohIps.length > 0) {
              dohNote = dohIps.includes(resolvedIp)
                ? `Resolved to ${resolvedIp} (Matches DoH)`
                : `Resolved to ${resolvedIp} (Public DoH: ${dohIps[0]})`;
            }
          }
        } catch {
          // ignore DoH comparison timeout
        }

        stages.push({
          id: 'dns',
          name: '1. DNS Resolution',
          status: 'pass',
          latencyMs: dnsMs,
          summary: resolvedIp,
          detail: dohNote,
        });
      }
    } catch (err: any) {
      const dnsMs = Date.now() - dnsStart;
      blockedAtStage = 'DNS Resolution';
      stages.push({
        id: 'dns',
        name: '1. DNS Resolution',
        status: 'blocked',
        latencyMs: dnsMs,
        summary: 'DNS Lookup Failed',
        detail: `Domain could not be resolved (${err?.code || err?.message || 'ENOTFOUND'}). Often caused by ISP DNS blocking or an expired domain.`,
      });
    }

    // STAGE 2: TCP Socket Connection (Detects IP / Port Firewall Block)
    if (blockedAtStage) {
      stages.push({
        id: 'tcp',
        name: '2. TCP Route & Port',
        status: 'skipped',
        latencyMs: 0,
        summary: 'Skipped',
        detail: 'Could not test TCP connection because DNS resolution failed.',
      });
    } else {
      const tcpStart = Date.now();
      const tcpResult = await new Promise<{ ok: boolean; err?: string; ms: number }>((resolve) => {
        const socket = net.createConnection({ host: resolvedIp || hostname, port });
        let settled = false;
        const done = (ok: boolean, err?: string) => {
          if (settled) return;
          settled = true;
          socket.destroy();
          resolve({ ok, err, ms: Date.now() - tcpStart });
        };
        socket.setTimeout(4500);
        socket.on('connect', () => done(true));
        socket.on('timeout', () => done(false, 'TIMEOUT'));
        socket.on('error', (e: any) => done(false, e?.code || e?.message || 'ECONNREFUSED'));
      });

      if (tcpResult.ok) {
        stages.push({
          id: 'tcp',
          name: '2. TCP Route & Port',
          status: tcpResult.ms > 600 ? 'warn' : 'pass',
          latencyMs: tcpResult.ms,
          summary: `Port ${port} Open (${tcpResult.ms}ms)`,
          detail:
            tcpResult.ms > 600
              ? 'High TCP round-trip latency detected. Route may be congested or throttled.'
              : `Direct TCP socket connected cleanly on port ${port}.`,
        });
      } else {
        blockedAtStage = 'TCP Route & Port';
        stages.push({
          id: 'tcp',
          name: '2. TCP Route & Port',
          status: 'blocked',
          latencyMs: tcpResult.ms,
          summary: `Blocked (${tcpResult.err})`,
          detail:
            tcpResult.err === 'TIMEOUT'
              ? `Packets to port ${port} were silently dropped. Strong sign of an ISP IP/port firewall block or offline server.`
              : `Connection actively rejected (${tcpResult.err}) on port ${port}.`,
        });
      }
    }

    // STAGE 3: TLS / SNI Handshake (Detects Carrier DPI Reset on HTTPS)
    if (blockedAtStage) {
      stages.push({
        id: 'tls',
        name: '3. TLS / DPI Inspection',
        status: 'skipped',
        latencyMs: 0,
        summary: 'Skipped',
        detail: 'Skipped due to earlier stage blockage.',
      });
    } else if (!isHttps) {
      stages.push({
        id: 'tls',
        name: '3. TLS / DPI Inspection',
        status: 'pass',
        latencyMs: 0,
        summary: 'Plain HTTP (No TLS)',
        detail: 'Stream uses unencrypted HTTP. Note: unencrypted streams are easier for carriers to inspect or throttle without VPN.',
      });
    } else {
      const tlsStart = Date.now();
      const tlsResult = await new Promise<{ ok: boolean; protocol?: string; err?: string; ms: number }>((resolve) => {
        const socket = tls.connect({
          host: resolvedIp || hostname,
          port,
          servername: hostname,
          rejectUnauthorized: false,
          timeout: 4500,
        });
        let settled = false;
        const done = (ok: boolean, protocol?: string, err?: string) => {
          if (settled) return;
          settled = true;
          socket.destroy();
          resolve({ ok, protocol, err, ms: Date.now() - tlsStart });
        };
        socket.on('secureConnect', () => done(true, socket.getProtocol() || 'TLS'));
        socket.on('timeout', () => done(false, undefined, 'TLS_TIMEOUT'));
        socket.on('error', (e: any) => done(false, undefined, e?.code || e?.message || 'TLS_RESET'));
      });

      if (tlsResult.ok) {
        stages.push({
          id: 'tls',
          name: '3. TLS / DPI Inspection',
          status: 'pass',
          latencyMs: tlsResult.ms,
          summary: `${tlsResult.protocol || 'TLS'} Handshake OK`,
          detail: 'Encrypted handshake succeeded without ISP SNI/DPI reset.',
        });
      } else {
        blockedAtStage = 'TLS / DPI Inspection';
        stages.push({
          id: 'tls',
          name: '3. TLS / DPI Inspection',
          status: 'blocked',
          latencyMs: tlsResult.ms,
          summary: `DPI / TLS Reset (${tlsResult.err})`,
          detail: 'TCP connected, but the TLS handshake was reset or dropped—strong indicator of ISP Deep Packet Inspection (SNI blocking).',
        });
      }
    }

    // STAGE 4 & 5: HTTP Portal Response + Stream Speed / Throttling Measurement
    if (blockedAtStage) {
      stages.push(
        {
          id: 'http',
          name: '4. Server / Geo Access',
          status: 'skipped',
          latencyMs: 0,
          summary: 'Skipped',
          detail: 'Skipped due to earlier stage blockage.',
        },
        {
          id: 'speed',
          name: '5. Speed & Throttling',
          status: 'skipped',
          latencyMs: 0,
          summary: 'Skipped',
          detail: 'Cannot measure throughput while connection is blocked.',
        }
      );
    } else {
      const httpStart = Date.now();
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const upstream = await fetch(rawUrl, {
          method: 'GET',
          signal: controller.signal,
          headers: {
            'User-Agent': 'AliveTV/1.0 (Android TV; LibVLC)',
            Range: 'bytes=0-524287',
          },
        });
        const ttfbMs = Date.now() - httpStart;
        const contentType = upstream.headers.get('content-type') || '';

        if (upstream.status === 451 || upstream.status === 403) {
          clearTimeout(timeout);
          blockedAtStage = 'Server / Geo Access';
          stages.push(
            {
              id: 'http',
              name: '4. Server / Geo Access',
              status: 'blocked',
              latencyMs: ttfbMs,
              summary: `HTTP ${upstream.status} Blocked`,
              detail:
                upstream.status === 451
                  ? 'HTTP 451 Legal / Regional Carrier Block returned.'
                  : 'HTTP 403 Forbidden — likely Geo-Restricted to another country or IP-blocked by provider.',
            },
            {
              id: 'speed',
              name: '5. Speed & Throttling',
              status: 'skipped',
              latencyMs: 0,
              summary: 'Skipped',
              detail: 'Server refused media delivery.',
            }
          );
        } else if (upstream.status === 401) {
          clearTimeout(timeout);
          blockedAtStage = 'Server / Geo Access';
          stages.push(
            {
              id: 'http',
              name: '4. Server / Geo Access',
              status: 'blocked',
              latencyMs: ttfbMs,
              summary: 'HTTP 401 Unauthorized',
              detail: 'Server reached, but credentials or token expired/invalid.',
            },
            {
              id: 'speed',
              name: '5. Speed & Throttling',
              status: 'skipped',
              latencyMs: 0,
              summary: 'Skipped',
              detail: 'Authentication required before streaming.',
            }
          );
        } else if (!upstream.ok && upstream.status !== 206) {
          clearTimeout(timeout);
          blockedAtStage = 'Server / Geo Access';
          stages.push(
            {
              id: 'http',
              name: '4. Server / Geo Access',
              status: 'blocked',
              latencyMs: ttfbMs,
              summary: `HTTP ${upstream.status}`,
              detail: `Stream server responded with error ${upstream.status} (${upstream.statusText || 'Unavailable'}).`,
            },
            {
              id: 'speed',
              name: '5. Speed & Throttling',
              status: 'skipped',
              latencyMs: 0,
              summary: 'Skipped',
              detail: 'Stream unavailable for speed probe.',
            }
          );
        } else {
          stages.push({
            id: 'http',
            name: '4. Server / Geo Access',
            status: 'pass',
            latencyMs: ttfbMs,
            summary: `HTTP ${upstream.status} OK (${ttfbMs}ms TTFB)`,
            detail: `Stream responded cleanly (${contentType.split(';')[0] || 'media'}).`,
          });

          // STAGE 5: Download chunk (or first HLS segment) to measure real throughput speed
          const dlStart = Date.now();
          let bytesRead = 0;
          const maxBytes = 512 * 1024;
          let textPreview = '';

          if (upstream.body) {
            const reader = upstream.body.getReader();
            const chunks: Uint8Array[] = [];
            while (bytesRead < maxBytes) {
              const { done, value } = await reader.read();
              if (done || !value) break;
              bytesRead += value.byteLength;
              if (chunks.length < 4) chunks.push(value);
            }
            reader.cancel().catch(() => {});
            if (contentType.includes('mpegurl') || rawUrl.toLowerCase().includes('.m3u8')) {
              textPreview = Buffer.concat(chunks).toString('utf8');
            }
          }
          clearTimeout(timeout);

          // If this was a small M3U8 manifest (< 32KB), also probe the first actual video segment for real stream speed!
          if (textPreview && bytesRead < 32768) {
            const segLine = textPreview
              .split(/\r?\n/)
              .map((l) => l.trim())
              .find((l) => l && !l.startsWith('#'));
            if (segLine) {
              try {
                const segUrl = new URL(segLine, rawUrl).toString();
                if (isPublicHttpUrl(segUrl)) {
                  const segCtrl = new AbortController();
                  const segTimer = setTimeout(() => segCtrl.abort(), 5000);
                  const segRes = await fetch(segUrl, {
                    signal: segCtrl.signal,
                    headers: { 'User-Agent': 'AliveTV/1.0', Range: 'bytes=0-524287' },
                  });
                  if (segRes.ok && segRes.body) {
                    const segReader = segRes.body.getReader();
                    while (bytesRead < maxBytes) {
                      const { done, value } = await segReader.read();
                      if (done || !value) break;
                      bytesRead += value.byteLength;
                    }
                    segReader.cancel().catch(() => {});
                  }
                  clearTimeout(segTimer);
                }
              } catch {
                // fallback to manifest throughput
              }
            }
          }

          const dlElapsedSec = Math.max(0.05, (Date.now() - dlStart) / 1000);
          speedMbps = Math.round(((bytesRead * 8) / (dlElapsedSec * 1_000_000)) * 10) / 10;

          if (bytesRead === 0) {
            blockedAtStage = 'Speed & Throttling';
            strength = 'blocked';
            stages.push({
              id: 'speed',
              name: '5. Speed & Throttling',
              status: 'blocked',
              latencyMs: Date.now() - dlStart,
              summary: '0 Mbps (Stream Stalled)',
              detail: 'Server accepted the request but delivered 0 bytes—possible carrier traffic shaping or dead feed.',
            });
          } else if (speedMbps >= 12) {
            strength = 'excellent';
            stages.push({
              id: 'speed',
              name: '5. Speed & Throttling',
              status: 'pass',
              latencyMs: Date.now() - dlStart,
              summary: `${speedMbps} Mbps · Excellent (4K / UHD Ready)`,
              detail: `Downloaded ${Math.round(bytesRead / 1024)} KB with strong, unthrottled throughput.`,
            });
          } else if (speedMbps >= 4) {
            strength = 'good';
            stages.push({
              id: 'speed',
              name: '5. Speed & Throttling',
              status: 'pass',
              latencyMs: Date.now() - dlStart,
              summary: `${speedMbps} Mbps · Good (1080p HD Ready)`,
              detail: `Downloaded ${Math.round(bytesRead / 1024)} KB cleanly. Plenty of headroom for Full HD.`,
            });
          } else if (speedMbps >= 1.5) {
            strength = 'fair';
            stages.push({
              id: 'speed',
              name: '5. Speed & Throttling',
              status: 'warn',
              latencyMs: Date.now() - dlStart,
              summary: `${speedMbps} Mbps · Fair (Possible Throttling)`,
              detail: 'Throughput is borderline for HD streaming. Your ISP may be throttling video traffic—try enabling VPN.',
            });
          } else {
            strength = 'poor';
            stages.push({
              id: 'speed',
              name: '5. Speed & Throttling',
              status: 'warn',
              latencyMs: Date.now() - dlStart,
              summary: `${speedMbps} Mbps · Heavily Throttled / Slow`,
              detail: 'Very low stream speed detected. Likely ISP bandwidth throttling or overloaded stream server.',
            });
          }
        }
      } catch (err: any) {
        blockedAtStage = 'Server / Geo Access';
        strength = 'blocked';
        stages.push(
          {
            id: 'http',
            name: '4. Server / Geo Access',
            status: 'blocked',
            latencyMs: Date.now() - httpStart,
            summary: 'Request Dropped / Timed Out',
            detail: `HTTP stream request failed (${err?.message || 'Timeout'}). Carrier DPI or server block suspected.`,
          },
          {
            id: 'speed',
            name: '5. Speed & Throttling',
            status: 'skipped',
            latencyMs: 0,
            summary: 'Skipped',
            detail: 'Could not measure speed because HTTP delivery failed.',
          }
        );
      }
    }

    if (blockedAtStage) {
      strength = 'blocked';
      if (blockedAtStage === 'DNS Resolution') {
        verdict = 'Blocked at Stage 1: ISP DNS Block or Invalid Domain';
        recommendation = 'Your carrier may be blocking DNS lookups. Enable your VPN in Alive TV or switch to encrypted DNS (1.1.1.1 / 8.8.8.8).';
      } else if (blockedAtStage === 'TCP Route & Port') {
        verdict = 'Blocked at Stage 2: Carrier IP / Port Firewall Block';
        recommendation = 'Direct connection to this server IP/port was blocked or dropped. Connect through a VPN country in Alive TV to bypass ISP routing blocks.';
      } else if (blockedAtStage === 'TLS / DPI Inspection') {
        verdict = 'Blocked at Stage 3: ISP Deep Packet Inspection (DPI / SNI Reset)';
        recommendation = 'Your ISP allowed the TCP connection but killed the TLS handshake. Turn on VpnHood or WireGuard VPN to encrypt traffic past carrier DPI.';
      } else if (blockedAtStage === 'Server / Geo Access') {
        verdict = 'Blocked at Stage 4: Geo-Restriction or Provider Block';
        recommendation = 'Your ISP did not block the connection—the broadcaster or portal refused access from this region/IP. Switch your VPN Country or verify credentials.';
      } else {
        verdict = 'Blocked at Stage 5: Stream Stalled / Traffic Shaped';
        recommendation = 'The connection opened but media data stalled. Try toggling Proxy Relay in the player or routing via VPN.';
      }
    } else if (strength === 'poor' || strength === 'fair') {
      verdict = `No hard block found, but stream speed is throttled (${speedMbps} Mbps)`;
      recommendation = 'Your ISP may be throttling video streams. Try connecting a nearby VPN country to test if throughput jumps.';
    } else {
      verdict = `Clear Path — All 5 stages passed (${speedMbps} Mbps)`;
      recommendation = 'No carrier blockage detected. Connection strength is ready for smooth playback.';
    }

    return res.json({
      ok: true,
      testedUrl: rawUrl,
      hostname,
      port,
      resolvedIp,
      blockedAtStage,
      strength,
      speedMbps,
      verdict,
      recommendation,
      stages,
      testedAt: Date.now(),
    });
  });

  // Serve public static folder (assets, zips, icons)
  app.use(express.static(path.resolve(__dirname, 'public')));

  // Setup Vite in Dev or Static in Production
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Alive TV server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
