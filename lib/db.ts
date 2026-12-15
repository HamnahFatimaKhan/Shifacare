import { Pool } from 'pg';
const g = globalThis as any;

function makePool(): Pool {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('DATABASE_URL is not set (add it to .env.local, or to Vercel → Settings → Environment Variables).');
  const local = /localhost|127\.0\.0\.1/.test(raw);
  // Remove ?sslmode=... from the URL: pg would let it override the `ssl` option below and Supabase's
  // certificate chain would then be rejected ("self-signed certificate in certificate chain").
  const url = raw.replace(/([?&])sslmode=[^&]*&?/i, '$1').replace(/[?&]$/, '');
  const p = new Pool({
    connectionString: url,
    ssl: local ? false : { rejectUnauthorized: false },
    max: 3,
    connectionTimeoutMillis: 8000, // fail fast instead of hanging forever when the DB is unreachable
    idleTimeoutMillis: 10000,
    statement_timeout: 15000,
  });
  p.on('error', e => console.error('[pg pool]', e.message));
  return p;
}

// Lazy: the pool is created on first query, so `next build` works without DATABASE_URL.
export const getPool = (): Pool => (g.__pool ??= makePool());
export const pool: Pool = new Proxy({} as Pool, { get: (_t, k) => { const p: any = getPool(); const v = p[k]; return typeof v === 'function' ? v.bind(p) : v; } });
export const q = (s: string, p?: any[]) => getPool().query(s, p);
