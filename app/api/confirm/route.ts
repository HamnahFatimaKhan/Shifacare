import { q } from '@/lib/db';
import { me } from '@/lib/auth';
import { decide } from '@/lib/assistant';
export async function POST(req: Request) {
  try { return await run(req); } catch (e) { console.error('[confirm]', e); return Response.json({ error: 'Something went wrong. Nothing was changed.' }, { status: 500 }); }
}
async function run(req: Request) {
  const u = await me(); if (!u || u.role !== 'patient') return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const { id, accept } = await req.json();
  const m = (await q(`select id,meta from chat_messages where id=$1 and user_id=$2 and meta->>'state'='open'`, [id, u.id])).rows[0];
  if (!m) return Response.json({ error: 'No pending request' }, { status: 400 });
  await q(`insert into chat_messages(user_id,role,content) values($1,'user',$2)`, [u.id, accept ? 'Confirm' : 'Cancel']);
  return Response.json({ reply: await decide(u, m, !!accept) });
}
