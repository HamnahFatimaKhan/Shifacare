import crypto from 'crypto';
import { cookies } from 'next/headers';
import { q } from './db';
// Session = userId + HMAC signature in an httpOnly cookie. Identity is ALWAYS derived from here, never from the client or the AI.
const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s && process.env.NODE_ENV === 'production') throw new Error('SESSION_SECRET is not set.');
  return s || 'dev-secret';
};
const sign = (s: string) => crypto.createHmac('sha256', secret()).update(s).digest('hex');
const same = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const makeToken = (id: number) => id + '.' + sign(String(id));
export async function me() {
  const c = cookies().get('sid')?.value; if (!c) return null;
  const [id, sig] = c.split('.'); if (!id || !sig || !same(sig, sign(id))) return null;
  return (await q('select id,email,name,role from users where id=$1', [+id])).rows[0] || null;
}
