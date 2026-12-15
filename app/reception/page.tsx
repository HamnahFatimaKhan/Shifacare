'use client';
import { useEffect, useState } from 'react';
import { fmtD, fmtT } from '@/lib/clinic';
export default function Reception() {
  const [data, setData] = useState<any>(null), [doc, setDoc] = useState(''), [date, setDate] = useState(''), [st, setSt] = useState(''), [msg, setMsg] = useState('');
  const load = async () => {
    const r = await fetch('/api/data'); if (r.status === 401) { location.href = '/'; return; }
    if (!r.ok) return; const j = await r.json(); if (j.user.role !== 'reception') { location.href = '/patient'; return; } setData(j);
  };
  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, []); // auto-reflects patient changes
  const reset = async () => {
    if (!confirm('Reset all appointments, chats and history to the original demo data?')) return;
    const r = await fetch('/api/reset', { method: 'POST' }); setMsg(r.ok ? '✅ Demo data restored.' : '⚠️ Reset failed.'); load(); setTimeout(() => setMsg(''), 4000);
  };
  const logout = async () => { await fetch('/api/logout', { method: 'POST' }); location.href = '/'; };
  if (!data) return <p style={{ padding: 24 }}>Loading…</p>;
  const all = data.appts, booked = all.filter((a: any) => a.status === 'BOOKED');
  const rows = all.filter((a: any) => (!doc || a.doctor === doc) && (!date || a.d === date) && (!st || a.status === st));
  const docs = [...new Set(all.map((a: any) => a.doctor))] as string[];
  const names = ['Dr. Nadia Rehman', 'Dr. Kashif Mir', 'Dr. Amna Farooq'];
  const lg = (l: any) => `${l.action === 'RESCHEDULED' ? 'Rescheduled' : l.action === 'BOOKED' ? 'Booked' : 'Cancelled'}`;
  return <>
    <div className="top"><span className="logo">✚ ShifaCare</span><span className="pill">Reception · Clinic date: {fmtD(data.today)}</span><span className="sp" />
      {msg && <span>{msg}</span>}<button className="r" onClick={reset}>Reset Demo Data</button><button className="g" onClick={logout}>Logout</button></div>
    <div className="rw">
      <div className="stats">
        <div className="card"><span className="mu">Total appointments</span><b>{all.length}</b></div>
        <div className="card"><span className="mu">Booked</span><b>{booked.length}</b></div>
        <div className="card"><span className="mu">Cancelled</span><b>{all.length - booked.length}</b></div>
        {names.map(n => <div className="card" key={n}><span className="mu">{n} (booked)</span><b>{booked.filter((a: any) => a.doctor === n).length}</b></div>)}
      </div>
      <div className="card"><h2>All appointments</h2>
        <div className="fl"><select value={doc} onChange={e => setDoc(e.target.value)}><option value="">All doctors</option>{names.map(n => <option key={n}>{n}</option>)}</select>
          <input type="date" value={date} onChange={e => setDate(e.target.value)} />
          <select value={st} onChange={e => setSt(e.target.value)}><option value="">Any status</option><option>BOOKED</option><option>CANCELLED</option></select>
          <button className="g" onClick={() => { setDoc(''); setDate(''); setSt(''); }}>Clear</button></div>
        <div className="tw"><table><thead><tr><th>Patient</th><th>Doctor</th><th>Speciality</th><th>Date</th><th>Time</th><th>Status</th></tr></thead><tbody>
          {rows.map((a: any) => <tr key={a.id}><td>{a.patient}{a.reason === 'For her child' ? ' (for child)' : ''}</td><td>{a.doctor}</td><td>{a.speciality}</td><td>{fmtD(a.d)}</td><td>{fmtT(a.t)}</td><td><span className={'st ' + a.status}>{a.status}</span></td></tr>)}
          {!rows.length && <tr><td colSpan={6} className="mu">No appointments match.</td></tr>}</tbody></table></div></div>
      <div className="card"><h2>Change history</h2><div className="tw"><table><thead><tr><th>Appt</th><th>Action</th><th>Patient / Doctor</th><th>From</th><th>To</th><th>By</th><th>When</th></tr></thead><tbody>
        {data.logs.map((l: any) => <tr key={l.id}><td>#{l.appointment_id}</td><td><span className={'st ' + l.action}>{lg(l)}</span></td><td>{l.patient}<br /><span className="mu">{l.doctor}</span></td>
          <td>{l.old_d ? `${fmtD(l.old_d)} ${fmtT(l.old_t)}` : '—'}</td><td>{l.new_d ? `${fmtD(l.new_d)} ${fmtT(l.new_t)}` : '—'}</td><td>{l.by_name}</td>
          <td>{new Date(l.at).toLocaleString('en-GB', { timeZone: 'Asia/Karachi' })}</td></tr>)}
        {!data.logs.length && <tr><td colSpan={7} className="mu">No changes yet.</td></tr>}</tbody></table></div></div>
    </div></>;
}
