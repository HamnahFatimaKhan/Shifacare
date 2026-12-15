import crypto from 'crypto';
export const hash = (pw: string) => { const s = crypto.randomBytes(8).toString('hex'); return s + ':' + crypto.scryptSync(pw, s, 32).toString('hex'); };
export const verify = (pw: string, h: string) => {
  try {
    const [s, x] = String(h || '').split(':'); if (!s || !x) return false;
    const a = Buffer.from(x, 'hex'), b = crypto.scryptSync(pw, s, 32);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch { return false; }
};
