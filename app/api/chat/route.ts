import { me } from '@/lib/auth';
import { handle } from '@/lib/assistant';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;
export async function POST(req: Request) {
  let u: any; try { u = await me(); } catch { return Response.json({ error: 'Server error' }, { status: 500 }); }
  if (!u || u.role !== 'patient') return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const { message, pick } = await req.json().catch(() => ({} as any));
  if (!message || typeof message !== 'string') return Response.json({ error: 'Empty message' }, { status: 400 });
  const enc = new TextEncoder();
  return new Response(new ReadableStream({
    async start(ctl) {
      const send = (o: any) => ctl.enqueue(enc.encode(JSON.stringify(o) + '\n')); // NDJSON: progress lines, then the reply
      try { await handle(u, message, pick, send); } catch (e) { console.error(e); send({ error: 'Something went wrong on the server. Nothing was changed.' }); }
      ctl.close();
    } }), { headers: { 'Content-Type': 'application/x-ndjson' } });
}
