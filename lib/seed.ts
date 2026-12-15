import { q } from './db';
// Restores EXACTLY the 3 seed appointments; wipes appointments, chats and change history. Accounts stay.
export async function resetDemo() {
  await q('truncate change_logs, chat_messages, appointments restart identity');
  await q(`insert into appointments(patient_id,doctor_id,d,t,reason)
    select u.id,dr.id,v.d,v.t,v.r from (values
      ('bilal@shifacare.example','Nadia','2026-12-17','11:00','Consultation'),
      ('usama@shifacare.example','Kashif','2026-12-16','16:00','Dental check-up'),
      ('rabia@shifacare.example','Amna','2026-12-17','11:00','For her child')) v(e,n,d,t,r)
    join users u on u.email=v.e join doctors dr on dr.name like '%'||v.n||'%'`);
}
