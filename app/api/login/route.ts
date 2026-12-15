import { q } from '@/lib/db';
import { verify } from '@/lib/pw';
import { makeToken } from '@/lib/auth';
export async function POST(req: Request) {
  const { email, password } = await req.json();
  const u = (await q('select * from users where email=$1', [String(email || '').trim().toLowerCase()])).rows[0];
  if (!u || !verify(String(password || ''), u.pw)) return Response.json({ error: 'Invalid email or password' }, { status: 401 });
  const res = Response.json({ role: u.role });
  res.headers.append('Set-Cookie', `sid=${makeToken(u.id)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=86400${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
  return res;
}
