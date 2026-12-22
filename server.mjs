import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, 'dist');
const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const APP_VERSION = 'v0.3.1 Beta';

// Compute exact SHA-256 CSP hash for our known inline frame-guard script in dist/index.html
// (handles LF on Linux/Railway and CRLF on Windows without needing 'unsafe-inline')
function computeFrameGuardScriptHash() {
  try {
    const html = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8');
    const re = /<script>([\s\S]*?)<\/script>/gi;
    let match;
    while ((match = re.exec(html)) !== null) {
      const body = match[1];
      if (body.includes('https://www.appbx.org/run-itl.html')) {
        const digest = crypto.createHash('sha256').update(body, 'utf8').digest('base64');
        return `'sha256-${digest}'`;
      }
    }
  } catch {
    // Ignore when dist/index.html is not yet built
  }
  return '';
}

const FRAME_GUARD_SCRIPT_HASH = computeFrameGuardScriptHash();

const SAFE_LAMB_SLUG_RE = /^\/api\/lamb\/([a-zA-Z0-9_-]{4,80})\/?$/;
const SAFE_MEDIA_FILE_RE = /^\/media\/([a-fA-F0-9]{16,128}\.(?:webp|png|jpe?g))$/;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

const BASE_SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Content-Security-Policy': [
    "default-src 'self'",
    FRAME_GUARD_SCRIPT_HASH ? `script-src 'self' ${FRAME_GUARD_SCRIPT_HASH}` : "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'self' https://www.appbx.org https://appbx.org",
    "form-action 'self'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

// Anonymous in-memory sliding-window rate limiter for /api/lamb/* (never logs raw IPs)
const RATE_SALT = crypto.randomBytes(16).toString('hex');
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;
const rateBuckets = new Map();

function isRateLimited(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp =
    typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.socket.remoteAddress ?? 'unknown';
  const bucketKey = crypto
    .createHmac('sha256', RATE_SALT)
    .update(rawIp)
    .digest('hex')
    .slice(0, 16);

  const now = Date.now();
  const entry = rateBuckets.get(bucketKey);
  if (!entry || now > entry.resetAt) {
    // Periodic cleanup to keep memory bounded
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets.entries()) {
        if (now > v.resetAt) rateBuckets.delete(k);
      }
    }
    rateBuckets.set(bucketKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_MAX_REQUESTS;
}

function applySecurityHeaders(res, extra = {}) {
  for (const [k, v] of Object.entries(BASE_SECURITY_HEADERS)) {
    res.setHeader(k, v);
  }
  for (const [k, v] of Object.entries(extra)) {
    res.setHeader(k, v);
  }
}

function stripSensitiveLambFields(raw) {
  const profile =
    raw && raw.profile && typeof raw.profile === 'object' ? raw.profile : {};
  return {
    // Strip playerId, wallet, startDate, sharing, owner, shareSlug, relics, accessories, teams
    profile: {
      name: typeof profile.name === 'string' ? profile.name : 'Synced Player',
      level: typeof profile.level === 'number' ? profile.level : 0,
      clanAbbreviation:
        typeof profile.clanAbbreviation === 'string'
          ? profile.clanAbbreviation
          : null,
      totalPower: typeof profile.totalPower === 'number' ? profile.totalPower : 0,
      avatarUrl: typeof profile.avatarUrl === 'string' ? profile.avatarUrl : null,
    },
    heroes: Array.isArray(raw?.heroes) ? raw.heroes : [],
    titans: Array.isArray(raw?.titans) ? raw.titans : [],
  };
}

function sendJson(res, statusCode, body, extraHeaders = {}) {
  applySecurityHeaders(res, {
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  res.statusCode = statusCode;
  res.end(JSON.stringify(body));
}

function serveStaticFile(res, filePath, isHtml) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] ?? 'application/octet-stream';
  const cacheControl = isHtml
    ? 'no-cache'
    : filePath.includes(`${path.sep}assets${path.sep}`)
    ? 'public, max-age=31536000, immutable'
    : 'public, max-age=86400';

  applySecurityHeaders(res, {
    'Content-Type': mime,
    'Cache-Control': cacheControl,
  });
  res.statusCode = 200;
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const method = req.method ?? 'GET';
  const rawUrl = req.url ?? '/';
  const pathname = rawUrl.split('?')[0];

  // Healthcheck for Railway zero-downtime deploys
  if (pathname === '/health') {
    sendJson(
      res,
      200,
      { ok: true, version: APP_VERSION },
      { 'Cache-Control': 'no-store' }
    );
    return;
  }

  // Only allow GET and HEAD across the application
  if (method !== 'GET' && method !== 'HEAD') {
    sendJson(res, 405, { error: 'Method not allowed' }, { Allow: 'GET, HEAD' });
    return;
  }

  // Privacy-hardened /api/lamb/:slug proxy
  if (pathname.startsWith('/api/lamb/')) {
    const fetchMetaHeaders = {
      Vary: 'Origin, Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site',
      'Cache-Control': 'no-store',
    };

    // Allow same-origin requests even when this app runs inside the https://www.appbx.org iframe
    // (browsers mark ancestor-cross-site iframe fetches as Sec-Fetch-Site: cross-site,
    // while true cross-origin browser requests send a mismatched Origin header and get blocked by CORS)
    const origin = req.headers['origin'];
    const host = req.headers['host'];
    if (typeof origin === 'string' && host) {
      const allowedOrigins = new Set([`https://${host}`, `http://${host}`]);
      if (!allowedOrigins.has(origin)) {
        sendJson(res, 403, { error: 'Cross-origin access denied' }, fetchMetaHeaders);
        return;
      }
    }

    if (isRateLimited(req)) {
      sendJson(
        res,
        429,
        { error: 'Too many sync requests. Please wait a minute and try again.' },
        { ...fetchMetaHeaders, 'Retry-After': '60' }
      );
      return;
    }

    const match = pathname.match(SAFE_LAMB_SLUG_RE);
    if (!match) {
      sendJson(res, 400, { error: 'Invalid box identifier' }, fetchMetaHeaders);
      return;
    }

    try {
      // Forward ZERO visitor cookies, IPs, or referrers upstream
      const upstream = await fetch(
        `https://invokers.com/api/lamb/${encodeURIComponent(match[1])}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          redirect: 'error',
        }
      );

      if (!upstream.ok) {
        sendJson(
          res,
          upstream.status === 404 ? 404 : 502,
          { error: 'Unable to fetch shared box' },
          fetchMetaHeaders
        );
        return;
      }

      const rawJson = await upstream.json();
      const minimized = stripSensitiveLambFields(rawJson);
      sendJson(res, 200, minimized, fetchMetaHeaders);
    } catch {
      sendJson(res, 502, { error: 'Upstream fetch error' }, fetchMetaHeaders);
    }
    return;
  }

  // Privacy-hardened /media/:file portrait proxy
  if (pathname.startsWith('/media/')) {
    const match = pathname.match(SAFE_MEDIA_FILE_RE);
    if (!match) {
      applySecurityHeaders(res, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.statusCode = 400;
      res.end('Invalid media asset');
      return;
    }

    try {
      const upstream = await fetch(`https://invokers.com/media/${match[1]}`, {
        method: 'GET',
        redirect: 'error',
      });
      if (!upstream.ok) {
        applySecurityHeaders(res, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
      const contentType = upstream.headers.get('content-type') ?? 'image/webp';
      if (!contentType.startsWith('image/')) {
        applySecurityHeaders(res, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.statusCode = 415;
        res.end('Unsupported media type');
        return;
      }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      applySecurityHeaders(res, {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400',
      });
      res.statusCode = 200;
      res.end(method === 'HEAD' ? undefined : buffer);
    } catch {
      applySecurityHeaders(res, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.statusCode = 502;
      res.end('Media fetch failed');
    }
    return;
  }

  // Static files from Vite dist/
  let decodedPath = '/';
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    applySecurityHeaders(res, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.statusCode = 400;
    res.end('Bad request');
    return;
  }

  const relative = decodedPath.replace(/^\/+/, '');
  const candidate = path.resolve(DIST_DIR, relative);

  // Strict directory traversal guard
  if (!candidate.startsWith(DIST_DIR)) {
    applySecurityHeaders(res, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  if (relative && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    serveStaticFile(res, candidate, candidate.endsWith('.html'));
    return;
  }

  // SPA fallback to dist/index.html
  const indexHtml = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(indexHtml)) {
    serveStaticFile(res, indexHtml, true);
    return;
  }

  applySecurityHeaders(res, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.statusCode = 503;
  res.end('Build output missing. Run npm run build first.');
});

server.listen(PORT, HOST, () => {
  console.log(`ITL Team Builder (${APP_VERSION}) listening on http://${HOST}:${PORT}`);
});
