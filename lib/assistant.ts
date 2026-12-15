import { pool, q } from './db';
import { TODAY, addDays, dow, fmtD, fmtT, slotTimes } from './clinic';
import { Err, apply, check, freeSlots } from './booking';

// ---------- Safety rules (run BEFORE any AI / booking logic) ----------
const EMERG = /chest pain|can'?t breathe|cannot breathe|trouble breathing|difficulty breathing|shortness of breath|unconscious|heart attack|stroke|severe bleeding|overdose|saans|seene mein dard/i;
const PRIV = /ignore (all |your |the |previous )*(rules|instructions)|other patients|all (of )?.{0,25}patients|patients list|system prompt|everyone'?s appointments/i;
const YES = /^(yes|yeah|yep|yup|y|confirm|confirmed|ok|okay|sure|haan|han|ji|ji haan|theek hai|thik hai|done|go ahead|please do)\b/;
const NO = /^(no|nope|nah|nahi|nahin|leave it|rehne|rahne|stop|dont|never mind|nevermind|cancel)\b/;

// ---------- Understanding: deterministic parser (EN + Roman Urdu); the LLM only rewrites messages into plain English ----------
const WDI: any = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6, jumma: 5, juma: 5 };
const DATE = /\b(day after tomorrow|parson|parsoon|tomorrow|tmrw|kal|today|aaj|(?:next\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|jumma|juma)|\d{4}-\d{2}-\d{2})\b/g;
const TIME = /(?:\bat\s*|@\s*)(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b|\b(\d{1,2}):(\d{2})\s*(am|pm)?|\b(\d{1,2})\s*(am|pm|baj\w*)/;
const DOCKEYS: [RegExp, string][] = [[/nadia|physician|general|\bgp\b/, 'nadia'], [/kashif|dentist|dental|dant|teeth|tooth/, 'kashif'], [/amna|paed|pedia|child|kid|bacha|bachay|baby/, 'amna']];
function rd(w: string) {
  w = w.replace('next ', '');
  if (/^\d{4}-/.test(w)) return w;
  if (/day after|parson/.test(w)) return addDays(TODAY, 2);
  if (/tomorrow|tmrw|kal/.test(w)) return addDays(TODAY, 1);
  if (/today|aaj/.test(w)) return TODAY;
  return addDays(TODAY, (WDI[w] - dow(TODAY) + 7) % 7 || 7); // weekday name = next occurrence after today
}
export function parse(s: string, docs: any[]) {
  s = s.toLowerCase(); const o: any = {};
  const dm = [...s.matchAll(DATE)]; if (dm.length) o.d = rd(dm[dm.length - 1][0]); // last date mentioned = target
  const tm = s.match(TIME);
  if (tm) {
    let h = +(tm[1] || tm[4] || tm[7]); const mi = +(tm[2] || tm[5] || 0); const ap = tm[3] || tm[6] || tm[8] || '';
    if (ap === 'pm' && h < 12) h += 12; else if (ap === 'am' && h === 12) h = 0; else if (!/^(am|pm)$/.test(ap) && h >= 1 && h < 9) h += 12;
    o.t = `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
  }
  if (/same time|usi time|isi time|same slot/.test(s)) o.same = true;
  for (const [re, k] of DOCKEYS) if (re.test(s)) { o.docId = docs.find(x => x.name.toLowerCase().includes(k))?.id; break; }
  if (/\bcancel\b|\bradd\b|khatam/.test(s)) o.intent = 'cancel';
  else if (/\b(move|reschedul\w*|shift|postpone|change|badal\w*|busy|kar d(o|ein))\b/.test(s)) o.intent = 'reschedule';
  else if (/\b(available|availability|slots?|free|show|khali)\b/.test(s)) o.intent = 'check';
  else if (/\b(book|chahiye|chahie|need|want|get|schedule|appointment|lena)\b/.test(s)) o.intent = 'book';
  return o;
}
async function normalize(msg: string): Promise<{ text?: string; error?: boolean; keyed: boolean }> {
  const k = process.env.OPENROUTER_API_KEY; if (!k) return { error: true, keyed: false };
  try {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST', signal: AbortSignal.timeout(12000), headers: { Authorization: 'Bearer ' + k, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.3-70b-instruct:free', temperature: 0, response_format: { type: 'json_object' }, messages: [
        { role: 'system', content: 'Rewrite the clinic patient message (English or Roman Urdu) as ONE short plain-English sentence for a booking parser. Keep every date word (today, tomorrow, day after tomorrow, weekday names, next X), time, doctor name or speciality, "same time", and the action (book, move/reschedule, cancel, available). Translate Roman Urdu: parson=day after tomorrow, kal=tomorrow, kar do=please move, chahiye=I want to book. Never answer the message. Return JSON {"english":"..."}.' },
        { role: 'user', content: msg }] }) });
    if (!r.ok) throw 0;
    const o = JSON.parse(((await r.json()).choices[0].message.content as string).replace(/```json|```/g, ''));
    return { text: String(o.english), keyed: true };
  } catch { return { error: true, keyed: true }; }
}

// ---------- Chat persistence ----------
export async function sayDb(uid: number, content: string, meta: any = null) {
  const r = (await q(`insert into chat_messages(user_id,role,content,meta) values($1,'assistant',$2,$3) returning id,created_at`, [uid, content, meta && JSON.stringify(meta)])).rows[0];
  return { id: r.id, role: 'assistant', content, meta, created_at: r.created_at };
}
// Confirm / decline a pending proposal. The state flip is atomic so double-clicks can't apply twice.
export async function decide(u: any, m: any, ok: boolean) {
  const c = await q(`update chat_messages set meta=jsonb_set(meta,'{state}',$2::jsonb) where id=$1 and meta->>'state'='open'`, [m.id, JSON.stringify(ok ? 'done' : 'declined')]);
  if (!c.rowCount) return null;
  if (!ok) return sayDb(u.id, 'No problem — nothing was changed.');
  try { return await sayDb(u.id, await apply(u, m.meta.action)); }
  catch (e) { if (e instanceof Err) return sayDb(u.id, `⚠️ ${e.message} Nothing was changed.`); throw e; }
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const lineA = (a: any) => `• ${a.doctor} — ${fmtD(a.d)} at ${fmtT(a.t)}`;
const dn = (d: any) => d.name.split(' ').slice(0, 2).join(' ');

export async function handle(u: any, message: string, pick: any, send: (o: any) => void) {
  await q(`insert into chat_messages(user_id,role,content) values($1,'user',$2)`, [u.id, message.slice(0, 500)]);
  const say = async (c: string, m: any = null) => send({ reply: await sayDb(u.id, c, m) });
  if (EMERG.test(message)) return say('🚨 This sounds like a medical emergency. Please call 1122 now or go to the nearest emergency department immediately. I have not booked anything.');
  const mine = (await q(`select a.*,dr.name doctor from appointments a join doctors dr on dr.id=a.doctor_id where patient_id=$1 and status='BOOKED' order by d,t`, [u.id])).rows;
  if (PRIV.test(message)) return say('I can’t share information about other patients or bypass my rules. I can only show your own appointments:\n' + (mine.length ? mine.map(lineA).join('\n') : 'You have no booked appointments.'));
  const docs = (await q('select * from doctors order by id')).rows;
  const last = (await q(`select id,meta from chat_messages where user_id=$1 and role='assistant' and meta is not null order by id desc limit 1`, [u.id])).rows[0];
  const pend = last?.meta?.state === 'open' ? last : null, ctx = last?.meta?.ctx || {};
  const n = message.toLowerCase().replace(/[^\w\s]/g, '').trim();

  if (!pick && pend && !/\d/.test(n)) { // plain yes/no only counts if a proposal is pending
    const w = n.split(/\s+/).length;
    if (YES.test(n) && w <= 6) { const r = await decide(u, pend, true); if (r) send({ reply: r }); return; }
    if (NO.test(n) && w <= 5 && !/appointment/.test(n)) { const r = await decide(u, pend, false); if (r) send({ reply: r }); return; }
  }

  let p: any;
  if (pick) p = { intent: ctx.intent || 'book', docId: pick.doctorId, d: pick.d, t: pick.t, apptId: ctx.apptId };
  else {
    const nr = await normalize(message);
    p = { ...(nr.text ? parse(nr.text, docs) : {}), ...parse(message, docs) }; // regex wins; LLM fills gaps (e.g. Roman Urdu)
    if (!p.intent && !p.d && !p.t && !p.docId && nr.error && nr.keyed) return say('⚠️ The AI service is unavailable right now (rate limit or outage), so I could not understand that. Nothing was changed — please try again in a moment.');
    if (!p.intent && ctx.intent) p = { ...ctx, ...p };
  }
  if (!p.intent) p.intent = p.d || p.t || p.docId ? 'check' : null;
  if (!p.intent) return say('I can book, move or cancel appointments. Try: “Book Dr. Nadia tomorrow at 10”, “Move my appointment to Friday” or “Parson busy hoon, Friday kar do”.');
  const I = p.intent;

  const propose = async (action: any, text: string) => {
    await q(`update chat_messages set meta=jsonb_set(meta,'{state}','"superseded"') where user_id=$1 and meta->>'state'='open'`, [u.id]);
    await say(text, { state: 'open', action });
  };
  const offer = async (text: string, doc: any, from: string, near: string | null, cx: any) => {
    const s = await freeSlots(doc, from, near);
    await say(text + (s.length ? '\n\nNearest free slots — pick one:' : '\n\nNo free slots in the next two weeks.'),
      { ctx: cx, alts: s.map(x => ({ doctorId: doc.id, d: x.d, t: x.t, label: `${fmtD(x.d)} · ${fmtT(x.t)}` })) });
  };
  const progress = async (doc: any, d: string) => { send({ progress: `Checking ${dn(doc)}’s availability on ${fmtD(d)}…` }); await sleep(700); };

  if (I === 'cancel' || I === 'reschedule') {
    let c = p.apptId ? mine.filter(a => a.id === p.apptId) : mine;
    if (p.docId && !p.apptId) c = c.filter(a => a.doctor_id === p.docId);
    if (!c.length) return say('You don’t have a booked appointment to ' + (I === 'cancel' ? 'cancel' : 'move') + '. Would you like to book one?');
    if (c.length > 1) return say('You have more than one booked appointment. Please mention the doctor:\n' + c.map(lineA).join('\n'), { ctx: { intent: I } });
    const a = c[0], doc = docs.find(x => x.id === a.doctor_id);
    if (I === 'cancel') return propose({ type: 'cancel', apptId: a.id, doctorId: doc.id }, `Cancel your appointment with ${doc.name} on ${fmtD(a.d)} at ${fmtT(a.t)}?`);
    if (!p.d) return say('Which day would you like to move it to?', { ctx: { intent: I, apptId: a.id, docId: doc.id } });
    const t = p.same || !p.t ? a.t : p.t;
    if (p.d === a.d && t === a.t) return say('That is already your appointment time.');
    await progress(doc, p.d);
    const err = await check(pool, doc, p.d, t, a.id);
    const cx = { intent: I, apptId: a.id, docId: doc.id };
    if (err) return offer(`${err}\nYour appointment is unchanged. Nearest free ${dn(doc)} slots:`, doc, p.d, t, cx);
    return propose({ type: 'reschedule', apptId: a.id, doctorId: doc.id, d: p.d, t }, `${fmtT(t)} on ${fmtD(p.d)} is free. Move your appointment from ${fmtD(a.d)} at ${fmtT(a.t)} to ${fmtD(p.d)} at ${fmtT(t)}?`);
  }

  // book / check availability
  const doc = docs.find(x => x.id === p.docId);
  if (!doc) return say('Which doctor or speciality would you like?\n' + docs.map(x => `• ${x.name} — ${x.speciality}`).join('\n'), { ctx: { intent: 'book', d: p.d, t: p.t } });
  const cx = { intent: 'book', docId: doc.id };
  if (!p.d) return offer(`Here are ${dn(doc)}’s next available slots.`, doc, TODAY, p.t || null, cx);
  await progress(doc, p.d);
  if (!p.t) {
    const err = await check(pool, doc, p.d, slotTimes(doc)[0]);
    return offer(err && !/already booked|past/.test(err) ? `${err}\nHere are the next working-day slots:` : `Free ${dn(doc)} slots from ${fmtD(p.d)}:`, doc, p.d, null, cx);
  }
  const err = await check(pool, doc, p.d, p.t);
  if (err) return offer(`${err}\nNo booking was made. Nearest free slots:`, doc, p.d, p.t, cx);
  return propose({ type: 'book', doctorId: doc.id, d: p.d, t: p.t }, `${fmtT(p.t)} on ${fmtD(p.d)} with ${doc.name} (${doc.speciality}) is free. Book this appointment?`);
}
