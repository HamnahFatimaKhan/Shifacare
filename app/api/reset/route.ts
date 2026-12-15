import { me } from '@/lib/auth';
import { resetDemo } from '@/lib/seed';
export async function POST() {
  const u = await me(); if (!u || u.role !== 'reception') return Response.json({ error: 'Forbidden' }, { status: 403 });
  try { await resetDemo(); return Response.json({ ok: true }); } catch (e) { console.error('[reset]', e); return Response.json({ error: 'Reset failed' }, { status: 500 }); }
}
