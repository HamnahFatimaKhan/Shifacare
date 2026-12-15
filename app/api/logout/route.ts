export async function POST() { const r = Response.json({ ok: true }); r.headers.append('Set-Cookie', 'sid=; HttpOnly; Path=/; Max-Age=0'); return r; }
