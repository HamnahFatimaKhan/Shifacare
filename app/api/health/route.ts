import { q } from '@/lib/db';
export const dynamic = 'force-dynamic';
// Deployment self-check: open https://YOUR-SITE/api/health after deploying.
export async function GET() {
  const env = { DATABASE_URL: !!process.env.DATABASE_URL, SESSION_SECRET: !!process.env.SESSION_SECRET, OPENROUTER_API_KEY: !!process.env.OPENROUTER_API_KEY };
  try {
    const users = +(await q('select count(*)::int c from users')).rows[0].c, doctors = +(await q('select count(*)::int c from doctors')).rows[0].c;
    return Response.json({ ok: users > 0 && doctors > 0, db: 'connected', users, doctors, env, hint: users ? undefined : 'Tables are empty — run db/setup.sql in the Supabase SQL editor.' });
  } catch (e: any) {
    return Response.json({ ok: false, db: 'error', error: String(e?.message || e), env, hint: /does not exist/.test(e?.message) ? 'Tables missing — run db/setup.sql in the Supabase SQL editor.' : 'Check DATABASE_URL (use the Supabase "Transaction pooler" string, port 6543).' }, { status: 500 });
  }
}
