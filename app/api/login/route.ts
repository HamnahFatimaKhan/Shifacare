import { q } from '@/lib/db';
import { verify } from '@/lib/pw';
import { makeToken } from '@/lib/auth';
export const dynamic = 'force-dynamic';
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body?.email || '').trim().toLowerCase(), password = String(body?.password || '');
    if (!email || !password) return Response.json({ error: 'Please enter your email and password.' }, { status: 400 });
    const u = (await q('select * from users where email=$1', [email])).rows[0];
    if (!u || !verify(password, u.pw)) return Response.json({ error: 'Invalid email or password' }, { status: 401 });
    const res = Response.json({ role: u.role });
    res.headers.append('Set-Cookie', `sid=${makeToken(u.id)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=86400${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
    return res;
  } catch (e: any) {
    console.error('[login]', e);
    return Response.json({ error: 'Server problem: ' + (/DATABASE_URL|SESSION_SECRET/.test(e?.message) ? e.message : 'could not reach the database. Open /api/health for details.') }, { status: 500 });
  }
}
