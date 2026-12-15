import fs from 'fs';
import { pool, q } from '../lib/db';
import { hash } from '../lib/pw';
import { resetDemo } from '../lib/seed';
(async () => {
  await q(fs.readFileSync('db/schema.sql', 'utf8'));
  const users = [['reception', 'Reception Desk', 'reception'], ['bilal', 'Bilal Hassan', 'patient'], ['usama', 'Usama Tariq', 'patient'], ['rabia', 'Rabia Anwar', 'patient'], ['hira', 'Hira Siddiqui', 'patient']];
  for (const [e, n, r] of users) await q('insert into users(email,name,role,pw) values($1,$2,$3,$4)', [e + '@shifacare.example', n, r, hash('Demo123!')]);
  await q(`insert into doctors(name,speciality,days,open_h,close_h) values
    ('Dr. Nadia Rehman','General Physician','{1,2,3,4,5}',10,13),
    ('Dr. Kashif Mir','Dentist','{1,3,5}',15,18),
    ('Dr. Amna Farooq','Paediatrician (children)','{2,4}',11,14)`);
  await resetDemo();
  console.log('Seeded.'); await pool.end();
})();
