'use client';
import { useEffect, useRef, useState } from 'react';
import { fmtD, fmtT } from '@/lib/clinic';
const hm = (s: string) => new Date(s).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Karachi' });
const J = { 'Content-Type': 'application/json' };
export default function Patient() {
  const [data, setData] = useState<any>(null), [chat, setChat] = useState<any[]>([]), [input, setInput] = useState(''), [busy, setBusy] = useState('');
  const end = useRef<any>(null), inp = useRef<any>(null);
  const load = async () => {
    const r = await fetch('/api/data'); if (r.status === 401) { location.href = '/'; return; }
    if (!r.ok) return; const j = await r.json(); if (j.user.role !== 'patient') { location.href = '/reception'; return; } setData(j); return j;
  };
  const refresh = async () => { const j = await load(); if (j) setChat(j.chat); };
  useEffect(() => { refresh(); const t = setInterval(load, 8000); return () => clearInterval(t); }, []);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [chat, busy]);
  const send = async (message: string, pick?: any) => {
    if (!message.trim() || busy) return; setInput('');
    setChat(c => [...c, { id: 'u' + Date.now(), role: 'user', content: message, created_at: new Date().toISOString() }]); setBusy('Understanding your request…');
    try {
      const r = await fetch('/api/chat', { method: 'POST', headers: J, body: JSON.stringify({ message, pick }) });
      if (!r.ok || !r.body) throw 0;
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        buf += dec.decode(value, { stream: true }); const lines = buf.split('\n'); buf = lines.pop()!;
        for (const l of lines) { if (!l) continue; const o = JSON.parse(l);
          if (o.progress) setBusy(o.progress);
          if (o.reply) setChat(c => [...c, o.reply]);
          if (o.error) setChat(c => [...c, { id: 'e' + Date.now(), role: 'assistant', content: '⚠️ ' + o.error, created_at: new Date().toISOString() }]); }
      }
    } catch { setChat(c => [...c, { id: 'e' + Date.now(), role: 'assistant', content: '⚠️ Could not reach the server. Nothing was changed.', created_at: new Date().toISOString() }]); }
    setBusy(''); refresh();
  };
  const act = async (id: number, accept: boolean) => {
    setBusy(accept ? 'Saving your change…' : 'Cancelling…');
    try { const r = await fetch('/api/confirm', { method: 'POST', headers: J, body: JSON.stringify({ id, accept }) });
      if (!r.ok) { const em = (await r.json().catch(() => ({} as any))).error || 'Something went wrong.'; setChat(c => [...c, { id: 'e' + Date.now(), role: 'assistant', content: '⚠️ ' + em + ' Nothing was changed.', created_at: new Date().toISOString() }]); }
    } catch { setChat(c => [...c, { id: 'e' + Date.now(), role: 'assistant', content: '⚠️ Could not reach the server. Nothing was changed.', created_at: new Date().toISOString() }]); }
    setBusy(''); refresh();
  };
  const logout = async () => { await fetch('/api/logout', { method: 'POST' }); location.href = '/'; };
  if (!data) return <p style={{ padding: 24 }}>Loading…</p>;
  const lastId = chat.length ? chat[chat.length - 1].id : 0;
  const first = data.user.name.split(' ')[0];
  return <>
    <div className="top"><span className="logo">✚ ShifaCare</span><span className="pill">Clinic date: {fmtD(data.today)}, 9:00 AM</span><span className="sp" />
      <span>👤 {data.user.name}</span><button className="g" onClick={logout}>Logout</button></div>
    <div className="wrap">
      <div className="card chat">
        <div className="msgs">
          {!chat.length && <div className="m assistant">Hi {first}! I’m your ShifaCare assistant. Ask me to book, move or cancel an appointment — in English or Roman Urdu.</div>}
          {chat.map(m => <div key={m.id} className={'m ' + m.role}>{m.content}
            {m.role === 'assistant' && m.id === lastId && !busy && <>
              {m.meta?.state === 'open' && <div className="acts"><button onClick={() => act(m.id, true)}>✓ Confirm</button><button className="g" onClick={() => act(m.id, false)}>Cancel</button></div>}
              {m.meta?.alts?.length > 0 && <div className="acts">{m.meta.alts.map((a: any, i: number) => <button key={i} className="g" onClick={() => send(`${a.label}`, a)}>{a.label}</button>)}</div>}
            </>}
            <small>{hm(m.created_at)}</small></div>)}
          {busy && <div className="load">⏳ {busy}</div>}<div ref={end} />
        </div>
        <div className="chips">{['Book Dr. Nadia tomorrow at 10', 'Show available dentist slots', 'Parson busy hoon, Friday kar do'].map(s => <button key={s} onClick={() => send(s)}>{s}</button>)}</div>
        <div className="inp"><input ref={inp} value={input} placeholder="Type your request…" onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && send(input)} />
          <button disabled={!!busy} onClick={() => send(input)}>Send</button></div>
      </div>
      <div>
        <div className="card"><h2>My appointments</h2>
          {!data.appts.length && <p className="mu">No appointments yet. Ask the assistant to book one.</p>}
          {data.appts.map((a: any) => <div className="ap" key={a.id}>
            <b>{a.doctor}</b><span className="mu">{a.speciality}</span>
            <div>📅 {fmtD(a.d)} · {fmtT(a.t)}</div>
            <div style={{ margin: '6px 0' }}><span className={'st ' + a.status}>{a.status}</span>{a.reason && <span className="mu"> · {a.reason}</span>}</div>
            {a.status === 'BOOKED' && <div className="acts" style={{ marginTop: 6 }}>
              <button className="g" onClick={() => { setInput(`Move my appointment with ${a.doctor.split(' ').slice(0, 2).join(' ')} to `); inp.current?.focus(); }}>Reschedule</button>
              <button className="r" onClick={() => send(`Cancel my appointment with ${a.doctor.split(' ').slice(0, 2).join(' ')}`)}>Cancel</button></div>}
          </div>)}
        </div>
        <div className="card" style={{ marginTop: 16 }}><h2>Clinic hours</h2><p className="mu" style={{ margin: 0 }}>Closed Sat &amp; Sun · 30-min slots<br />Dr. Nadia Rehman — General, Mon–Fri 10:00–13:00<br />Dr. Kashif Mir — Dentist, Mon/Wed/Fri 15:00–18:00<br />Dr. Amna Farooq — Paediatrics, Tue/Thu 11:00–14:00</p></div>
      </div>
    </div></>;
}
