'use client';
import { useState } from 'react';
const DEMO = ['reception', 'bilal', 'usama', 'rabia', 'hira'];
export default function Login() {
  const [email, setE] = useState(''), [pw, setP] = useState(''), [err, setErr] = useState(''), [b, setB] = useState(false);
  const go = async (e: any) => {
    e.preventDefault(); setB(true); setErr('');
    const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pw }) });
    const j = await r.json(); if (!r.ok) { setErr(j.error || 'Login failed'); setB(false); return; }
    location.href = j.role === 'reception' ? '/reception' : '/patient';
  };
  return <div className="login"><div className="card">
    <div className="logo">✚ ShifaCare</div><p className="mu">AI Clinic Booking Assistant · ShifaCare Family Clinic, Islamabad</p>
    <form onSubmit={go}><input placeholder="Email" value={email} onChange={e => setE(e.target.value)} autoComplete="username" />
      <input type="password" placeholder="Password" value={pw} onChange={e => setP(e.target.value)} autoComplete="current-password" />
      {err && <div className="err">{err}</div>}<button style={{ width: '100%' }} disabled={b}>{b ? 'Signing in…' : 'Sign in'}</button></form>
    <p className="mu" style={{ marginTop: 16 }}>Demo accounts (password <b>Demo123!</b>) — tap to fill:</p>
    <div className="chips" style={{ padding: 0 }}>{DEMO.map(d => <button key={d} className="g" onClick={() => { setE(d + '@shifacare.example'); setP('Demo123!'); }}>{d}</button>)}</div>
  </div></div>;
}
