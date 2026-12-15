import { q } from '@/lib/db';
import { me } from '@/lib/auth';
import { TODAY } from '@/lib/clinic';
export const dynamic = 'force-dynamic';
const SEL = `select a.id,a.d,a.t,a.status,a.reason,a.doctor_id,u.name patient,dr.name doctor,dr.speciality from appointments a join users u on u.id=a.patient_id join doctors dr on dr.id=a.doctor_id`;
export async function GET() {
  try { return await run(); } catch (e) { console.error('[data]', e); return Response.json({ error: 'Server error' }, { status: 500 }); }
}
async function run() {
  const user = await me(); if (!user) return Response.json({}, { status: 401 });
  if (user.role === 'reception') {
    const appts = (await q(SEL + ' order by a.d,a.t')).rows;
    const logs = (await q(`select l.*,u.name patient,dr.name doctor from change_logs l left join appointments a on a.id=l.appointment_id left join users u on u.id=a.patient_id left join doctors dr on dr.id=a.doctor_id order by l.id desc limit 100`)).rows;
    return Response.json({ user, today: TODAY, appts, logs });
  }
  // Patients: ONLY their own rows, keyed by the session user id.
  const appts = (await q(SEL + ' where a.patient_id=$1 order by a.d,a.t', [user.id])).rows;
  const chat = (await q('select id,role,content,meta,created_at from chat_messages where user_id=$1 order by id', [user.id])).rows;
  return Response.json({ user, today: TODAY, appts, chat });
}
