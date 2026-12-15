import crypto from 'crypto';
import { cookies } from 'next/headers';
import { q } from './db';
// Session = userId + HMAC signature in an httpOnly cookie. Identity is ALWAYS derived from here, never from the client or the AI.
const sign = (s: string) => crypto.createHmac('sha256', process.env.SESSION_SECRET || 'dev-secret').update(s).digest('hex');
export const makeToken = (id: number) => id + '.' + sign(String(id));
export async function me() {
  const c = cookies().get('sid')?.value; if (!c) return null;
  const [id, sig] = c.split('.'); if (!id || sig !== sign(id)) return null;
  return (await q('select id,email,name,role from users where id=$1', [+id])).rows[0] || null;
}
