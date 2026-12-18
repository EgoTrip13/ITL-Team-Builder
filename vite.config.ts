import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const SAFE_LAMB_SLUG_RE = /^\/api\/lamb\/([a-zA-Z0-9_-]{4,80})\/?$/;
const SAFE_MEDIA_FILE_RE = /^\/media\/([a-fA-F0-9]{16,128}\.(?:webp|png|jpe?g))$/;

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

function stripSensitiveLambFields(raw: Record<string, unknown>) {
  const profile =
    raw.profile && typeof raw.profile === 'object'
      ? (raw.profile as Record<string, unknown>)
      : {};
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
    heroes: Array.isArray(raw.heroes) ? raw.heroes : [],
    titans: Array.isArray(raw.titans) ? raw.titans : [],
  };
}

function invokersPrivacyProxy(): Plugin {
  const attachMiddleware = (middlewares: {
    use: (
      handler: (
        req: import('node:http').IncomingMessage,
        res: import('node:http').ServerResponse,
        next: () => void
      ) => void
    ) => void;
  }) => {
    middlewares.use(async (req, res, next) => {
      const reqUrl = (req.url ?? '').split('?')[0];

      if (reqUrl.startsWith('/api/lamb/')) {
        res.setHeader('Vary', 'Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
        res.setHeader('X-Content-Type-Options', 'nosniff');

        const site = req.headers['sec-fetch-site'];
        if (typeof site === 'string' && site !== 'same-origin' && site !== 'none') {
          res.statusCode = 403;
          res.end(JSON.stringify({ error: 'Cross-site access denied' }));
          return;
        }

        const match = reqUrl.match(SAFE_LAMB_SLUG_RE);
        if (!match || req.method !== 'GET') {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Invalid box identifier' }));
          return;
        }

        try {
          // Forward zero visitor cookies, IPs, or referrers upstream
          const upstream = await fetch(
            `https://invokers.com/api/lamb/${encodeURIComponent(match[1])}`,
            {
              method: 'GET',
              headers: { Accept: 'application/json' },
              redirect: 'error',
            }
          );

          if (!upstream.ok) {
            res.statusCode = upstream.status === 404 ? 404 : 502;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: 'Unable to fetch shared box' }));
            return;
          }

          const rawJson = (await upstream.json()) as Record<string, unknown>;
          const minimized = stripSensitiveLambFields(rawJson);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(minimized));
        } catch {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Upstream fetch error' }));
        }
        return;
      }

      if (reqUrl.startsWith('/media/')) {
        const match = reqUrl.match(SAFE_MEDIA_FILE_RE);
        if (!match || req.method !== 'GET') {
          res.statusCode = 400;
          res.end('Invalid media asset');
          return;
        }

        try {
          const upstream = await fetch(
            `https://invokers.com/media/${match[1]}`,
            {
              method: 'GET',
              redirect: 'error',
            }
          );
          if (!upstream.ok) {
            res.statusCode = 404;
            res.end('Not found');
            return;
          }
          const contentType = upstream.headers.get('content-type') ?? 'image/webp';
          if (!contentType.startsWith('image/')) {
            res.statusCode = 415;
            res.end('Unsupported media type');
            return;
          }
          const buffer = Buffer.from(await upstream.arrayBuffer());
          res.statusCode = 200;
          res.setHeader('Content-Type', contentType);
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
          res.setHeader('Cache-Control', 'public, max-age=86400');
          res.end(buffer);
        } catch {
          res.statusCode = 502;
          res.end('Media fetch failed');
        }
        return;
      }

      next();
    });
  };

  return {
    name: 'invokers-privacy-proxy',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), invokersPrivacyProxy()],
  worker: {
    format: 'es',
  },
  server: {
    headers: SECURITY_HEADERS,
  },
  preview: {
    headers: SECURITY_HEADERS,
  },
});
