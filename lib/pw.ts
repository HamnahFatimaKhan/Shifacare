import crypto from 'crypto';
export const hash = (pw: string) => { const s = crypto.randomBytes(8).toString('hex'); return s + ':' + crypto.scryptSync(pw, s, 32).toString('hex'); };
export const verify = (pw: string, h: string) => { const [s, x] = h.split(':'); return crypto.timingSafeEqual(Buffer.from(x, 'hex'), crypto.scryptSync(pw, s, 32)); };
