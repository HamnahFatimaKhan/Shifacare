import { pool, q } from './db';
import { TODAY, NOW_T, WD, addDays, dow, fmtD, fmtT, slotTimes } from './clinic';
export class Err extends Error {}

// ALL rules live here (backend), never in the AI. Returns an explanation if the slot is NOT bookable.
export async function check(c: any, doc: any, d: string, t: string, excl = 0): Promise<string | null> {
  const wd = dow(d);
  if (wd === 0 || wd === 6) return `ShifaCare is closed on ${WD[wd]}s.`;
  if (!doc.days.includes(wd)) return `${doc.name} does not work on ${WD[wd]}s (available: ${doc.days.map((x: number) => WD[x]).join(', ')}).`;
  if (d < TODAY || (d === TODAY && t <= NOW_T)) return 'That time is in the past.';
  const s = slotTimes(doc);
  if (!s.includes(t)) return `${doc.name} sees patients ${fmtT(s[0])}–${fmtT(`${doc.close_h}:00`)} in 30-minute slots (last slot ${fmtT(s[s.length - 1])}).`;
  const r = await c.query(`select 1 from appointments where doctor_id=$1 and d=$2 and t=$3 and status='BOOKED' and id<>$4`, [doc.id, d, t, excl]);
  return r.rowCount ? `${fmtD(d)} at ${fmtT(t)} is already booked with ${doc.name}.` : null;
}

// Nearest genuinely free slots (next 14 days), closest to `near` on the first day.
export async function freeSlots(doc: any, from: string, near: string | null, n = 4) {
  const booked = new Set((await q(`select d||t k from appointments where doctor_id=$1 and status='BOOKED' and d>=$2`, [doc.id, from])).rows.map((r: any) => r.k));
  const out: { d: string; t: string }[] = [];
  for (let i = 0; i < 15 && out.length < n; i++) {
    const d = addDays(from, i);
    if (d < TODAY || !doc.days.includes(dow(d))) continue;
    let ts = slotTimes(doc).filter(t => !booked.has(d + t) && !(d === TODAY && t <= NOW_T));
    if (near && i === 0) { const m = (x: string) => +x.slice(0, 2) * 60 + +x.slice(3); ts = ts.sort((a, b) => Math.abs(m(a) - m(near)) - Math.abs(m(b) - m(near))); }
    out.push(...ts.map(t => ({ d, t })));
  }
  return out.slice(0, n);
}

// Atomic book / reschedule / cancel. Revalidates everything; unique partial index is the final guard against races.
export async function apply(u: any, a: any): Promise<string> {
  const c = await pool.connect();
  try {
    await c.query('begin');
    const doc = (await c.query('select * from doctors where id=$1', [a.doctorId])).rows[0];
    let old: any = null;
    if (a.type !== 'book') {
      old = (await c.query(`select * from appointments where id=$1 and patient_id=$2 and status='BOOKED' for update`, [a.apptId, u.id])).rows[0];
      if (!old) throw new Err('That appointment is no longer active.');
    }
    if (a.type !== 'cancel') { const e = await check(c, doc, a.d, a.t, old?.id || 0); if (e) throw new Err(e); }
    let id = old?.id, msg = '', act = '';
    if (a.type === 'book') {
      id = (await c.query(`insert into appointments(patient_id,doctor_id,d,t,reason) values($1,$2,$3,$4,'Booked via AI assistant') returning id`, [u.id, doc.id, a.d, a.t])).rows[0].id;
      act = 'BOOKED'; msg = `✅ Booked! ${doc.name} on ${fmtD(a.d)} at ${fmtT(a.t)}.`;
    } else if (a.type === 'reschedule') {
      await c.query('update appointments set d=$2,t=$3 where id=$1', [id, a.d, a.t]);
      act = 'RESCHEDULED'; msg = `✅ Rescheduled! Your appointment with ${doc.name} is now on ${fmtD(a.d)} at ${fmtT(a.t)}.`;
    } else {
      await c.query(`update appointments set status='CANCELLED' where id=$1`, [id]);
      act = 'CANCELLED'; msg = `✅ Your appointment with ${doc.name} on ${fmtD(old.d)} at ${fmtT(old.t)} has been cancelled.`;
    }
    await c.query('insert into change_logs(appointment_id,action,old_d,old_t,new_d,new_t,by_name) values($1,$2,$3,$4,$5,$6,$7)',
      [id, act, old?.d || null, old?.t || null, a.type === 'cancel' ? null : a.d, a.type === 'cancel' ? null : a.t, `${u.name} (patient)`]);
    await c.query('commit');
    return msg;
  } catch (e: any) {
    await c.query('rollback');
    throw e.code === '23505' ? new Err('That slot was just taken by another patient.') : e;
  } finally { c.release(); }
}
