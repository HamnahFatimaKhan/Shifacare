// Pure date/slot helpers (client + server). CLINIC_TODAY is the ONE place the clinic date is configured.
export const TODAY = process.env.CLINIC_TODAY || '2026-12-15';
export const NOW_T = '09:00';
export const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const D = (d: string) => new Date(d + 'T00:00:00Z');
export const addDays = (d: string, n: number) => { const x = D(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const dow = (d: string) => D(d).getUTCDay();
export const fmtD = (d: string) => D(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const fmtT = (t: string) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
export const slotTimes = (doc: any) => { const o: string[] = []; for (let m = doc.open_h * 60; m <= doc.close_h * 60 - 30; m += 30) o.push(`${String((m / 60) | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`); return o; };
