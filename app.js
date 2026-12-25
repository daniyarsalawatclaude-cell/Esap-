{
'use strict';
/* Esap: shoots, packages and payments of one mobilograf. Everything stays in this browser's localStorage. */
const PREVIEW = !!window.ESAP_KORIK;           // the early look on claude.ai; false in the installed app
const KEY = 'esap-v1', META = 'esap-v1-meta';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- words, dates, money ---------- */
const MON = ['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentyabr','Oktyabr','Noyabr','Dekabr'];
const MON_IN = ['Yanvarda','Fevralda','Martta','Aprelde','Mayda','Iyunde','Iyulde','Avgustta','Sentyabrde','Oktyabrde','Noyabrde','Dekabrde'];
const DAYS = ['ekshembi','dúyshembi','siyshembi','sárshembi','piyshembi','juma','shembi'];
const ST = ['Jazıldı','Túsirildi','Tapsırıldı'];
const two = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
const today = () => iso(new Date());
const local = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
const addDays = (s, n) => { const d = local(s); d.setDate(d.getDate() + n); return iso(d); };
const addMonth = (ym, n) => { const d = local(ym + '-01'); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
const nextMonthDay = s => { const ym = addMonth(s.slice(0, 7), 1), last = local(addMonth(ym, 1) + '-01'); last.setDate(0); return ym + '-' + two(Math.min(+s.slice(8), last.getDate())); };
const monthName = ym => MON[+ym.slice(5) - 1] + (ym.slice(0, 4) === today().slice(0, 4) ? '' : ' ' + ym.slice(0, 4));
const day = s => { const d = local(s); return d.getDate() + '-' + MON[d.getMonth()].toLowerCase() + (s.slice(0, 4) === today().slice(0, 4) ? '' : ' ' + s.slice(0, 4)); };
const dayLong = s => { const t = today(), w = DAYS[local(s).getDay()]; return (s === t ? 'Búgin, ' : s === addDays(t, 1) ? 'Erteń, ' : s === addDays(t, -1) ? 'Keshe, ' : '') + day(s) + ', ' + w; };
const inDays = s => Math.round((local(s) - local(today())) / 864e5);
const soon = s => { const n = inDays(s); return n > 1 && n < 31 ? `, ${n} kún qaldı` : ''; };
const dayOf = j => j.u ? 'Kúni belgilenbegen' : dayLong(j.d) + (j.h ? ', ' + j.h : '');
const nf = n => (n < 0 ? '−' : '') + String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
const som = n => nf(n) + '\u00a0so\u2019m';
const digits = s => String(s ?? '').replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 11);
const toNum = s => +digits(s) || 0;
const norm = s => String(s ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

/* ---------- data ----------
 clients: {id,name,phone,note}
 jobs:    {id,t:'s' shoot | 'p' package, c:client id, n:name of the work, d:date, u:1 no date agreed yet (d is then the day it was written),
           e:deliver by, cal:'g' + day and time last sent to Google Calendar, h:time, l:place, p:price, st:0..2,
           q:videos agreed, k:videos delivered, pk:package id the shoot belongs to, m:note, pay:[{id,a:amount,d:date,n:when typed,b:1 came to the card}]}
 costs:   {id,n:what for,a:amount,d:date,m:note,w:when typed,b:1 paid by card}
 purse:   {a:cash counted by hand, d:date, t:when} or null; card: the same for the money on the card, or null while it was never typed in.
          Money now = a + payments + moves in - expenses - moves out that were typed after the count and dated on or after its day.
          While card is null, card entries still change the total: they count from the cash count on, starting at 0.
 moves:   {id,a:amount,d:date,w:when typed,b:1 cash put on the card, otherwise card money taken out as cash}
 ex:1 marks an example entry */
const COSTS = ['Tamaq', 'Jol', 'Járdemshi', 'Texnika', 'Montaj', 'Internet'].map(n => ({ id: n, n }));
const fresh = () => ({ v: 1, clients: [], jobs: [], costs: [], moves: [], purse: null, card: null,
  kinds: [{ id: 'k1', n: 'Bir video', p: 400000 }, { id: 'k2', n: 'Ekspert video', p: 0 }, { id: 'k3', n: 'Qız uzatıw', p: 0 }, { id: 'k4', n: 'Sırǵa salıw', p: 0 }],
  plans: [{ id: 'p1', n: 'Standart', p: 3000000, q: 6 }, { id: 'p2', n: 'Pro', p: 5000000, q: 10 }] });
const isDate = s => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s);
function clean(x) {                             // accepts only the known shape, so a wrong file can't break the app
  if (!x || typeof x !== 'object' || !Array.isArray(x.clients) || !Array.isArray(x.jobs)) return null;
  const s = (v, n = 200) => typeof v === 'string' ? v.slice(0, n) : '', a = v => Math.max(0, Math.min(99999999999, Math.round(+v || 0)));
  const list = v => Array.isArray(v) ? v.filter(o => o && typeof o === 'object') : [], ex = o => o.ex ? { ex: 1 } : {}, card = o => o.b ? { b: 1 } : {}, stamp = v => Math.max(0, Math.min(8e15, +v || 0));
  const clients = list(x.clients).filter(c => s(c.id) && s(c.name)).map(c => ({ id: s(c.id), name: s(c.name), phone: s(c.phone, 40), note: s(c.note, 1000), ...ex(c) }));
  const has = new Set(clients.map(c => c.id));
  const jobs = list(x.jobs).filter(j => s(j.id) && has.has(j.c) && isDate(j.d)).map(j => ({ id: s(j.id), t: j.t === 'p' ? 'p' : 's', c: j.c, n: s(j.n), d: j.d, h: /^\d\d:\d\d$/.test(j.h) ? j.h : '', l: s(j.l),
    p: a(j.p), st: Math.min(2, a(j.st)), q: Math.min(200, a(j.q)), k: Math.min(200, a(j.k)), pk: s(j.pk), m: s(j.m, 1000), e: isDate(j.e) ? j.e : '', ...(j.u ? { u: 1 } : {}), ...(s(j.cal) ? { cal: s(j.cal, 20) } : {}), ...ex(j),
    pay: list(j.pay).filter(p => isDate(p.d) && a(p.a)).map(p => ({ id: s(p.id) || uid(), a: a(p.a), d: p.d, n: stamp(p.n), ...card(p) })) }));
  const pks = new Set(jobs.filter(j => j.t === 'p').map(j => j.id));
  for (const j of jobs) if (!pks.has(j.pk)) j.pk = '';
  const costs = list(x.costs).filter(o => s(o.id) && isDate(o.d) && a(o.a)).map(o => ({ id: s(o.id), n: s(o.n), a: a(o.a), d: o.d, m: s(o.m, 1000), w: stamp(o.w), ...card(o), ...ex(o) }));
  const count = w => w && typeof w === 'object' && isDate(w.d) ? { a: a(w.a), d: w.d, t: stamp(w.t), ...ex(w) } : null, purse = count(x.purse);
  const moves = list(x.moves).filter(o => s(o.id) && isDate(o.d) && a(o.a)).map(o => ({ id: s(o.id), a: a(o.a), d: o.d, w: stamp(o.w), ...card(o), ...ex(o) }));
  const f = fresh(), items = (v, d) => Array.isArray(v) ? list(v).filter(o => s(o.n)).map(o => ({ id: s(o.id) || uid(), n: s(o.n), p: a(o.p), ...('q' in o ? { q: Math.max(1, Math.min(200, a(o.q))) } : {}) })) : d;
  return { v: 1, clients, jobs, costs, moves, purse, card: purse && count(x.card), kinds: items(x.kinds, f.kinds), plans: items(x.plans, f.plans) };
}
function examples(db) {
  const t = today(), a = addDays, now = Date.now(), C = (id, name, phone) => ({ id, name, phone, note: '', ex: 1 });
  const J = o => ({ h: '', l: '', st: 0, q: 0, k: 0, pk: '', m: '', e: '', pay: [], ex: 1, ...o }), P = (id, a, d, b) => ({ id, a, d, n: 0, ...(b ? { b: 1 } : {}) });
  db.clients.push(C('x1', '1-mısal klient', ''), C('x2', 'Mısal kafe', ''), C('x4', '2-mısal klient', ''));
  const ms = t.slice(0, 7) + '-01';
  db.jobs.push(
    J({ id: 'y3', t: 's', c: 'x1', n: 'Sırǵa salıw', d: a(t, 1), h: '15:00', l: 'Klienttiń úyi', p: 1200000, e: a(t, 6), pay: [P('z2', 400000, t)] }),
    J({ id: 'y1', t: 'p', c: 'x2', n: 'Standart', d: ms, e: nextMonthDay(ms), p: 3000000, q: 6, k: 4, pay: [P('z1', 1500000, ms, 1)] }),
    J({ id: 'y4', t: 's', c: 'x4', n: 'Bir video', d: a(t, -2), h: '17:30', l: 'Park', p: 400000, st: 1 }));
  db.costs.push({ id: 'w1', n: 'Tamaq', a: 50000, d: t, m: '', w: now + 1, ex: 1 }, { id: 'w3', n: 'Internet', a: 40000, d: t, m: '', w: now + 2, b: 1, ex: 1 }, { id: 'w2', n: 'Jol', a: 60000, d: a(t, -2), m: '', w: 0, ex: 1 });
  db.purse = { a: 100000, d: t, t: now, ex: 1 }; db.card = { a: 300000, d: t, t: now, ex: 1 };
  return db;
}

let db, meta = {}, canSave = true;
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); meta = JSON.parse(localStorage.getItem(META) || '{}') || {}; } catch { canSave = raw !== null; }
  if (raw === null) return null;
  try { const c = clean(JSON.parse(raw)); if (c) return c; } catch {}
  try { localStorage.setItem(KEY + '-buzilgan', raw); } catch {}   // never throw away what could not be read
  return null;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); localStorage.setItem(META, JSON.stringify(meta)); canSave = true; }
  catch { canSave = false; }
}
db = load();
const lost = !db;
if (!db) { db = fresh(); if (PREVIEW) examples(db); save(); }
else if (PREVIEW && (!db.purse || db.purse.ex) && !db.card && db.jobs.length && [...db.jobs, ...db.clients, ...db.costs].every(o => o.ex)) { db = { ...db, clients: [], jobs: [], costs: [], moves: [] }; examples(db); save(); }  // untouched old examples give way to the new

const client = id => db.clients.find(c => c.id === id) || { name: '?', phone: '', note: '' };
const job = id => db.jobs.find(j => j.id === id);
const paid = j => j.pay.reduce((s, p) => s + p.a, 0);
const left = j => Math.max(0, j.p - paid(j));
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
const byDate = (a, b) => (a.d + (a.h || '99')).localeCompare(b.d + (b.h || '99'));
const going = j => left(j) > 0 || (j.t === 'p' ? j.k < j.q : j.st < 2);   // not finished: something to film, hand over or be paid for
const typed = () => Math.max(Date.now(), (db.purse?.t || 0) + 1, (db.card?.t || 0) + 1);
function purse(costs = db.costs) {               // the money at hand and what it is made of, cash and card apart
  if (!db.purse) return null; const t = today();
  const part = (w, b) => {
    const on = (o, at) => at > w.t && o.d >= w.d && o.d <= t, mine = o => !!o.b === b;
    const ins = db.jobs.flatMap(j => j.pay.filter(p => mine(p) && on(p, p.n)).map(p => ({ ...p, j }))), outs = costs.filter(c => mine(c) && on(c, c.w));
    const plus = sum(ins, p => p.a), minus = sum(outs, c => c.a), mv = sum(db.moves.filter(m => on(m, m.w)), m => mine(m) ? m.a : -m.a);
    return { from: w, ins, outs, plus, minus, mv, now: w.a + plus - minus + mv };
  };
  const cash = part(db.purse, false), card = part(db.card || { a: 0, d: db.purse.d, t: db.purse.t }, true);
  return { cash, card, split: !!db.card, ins: [...cash.ins, ...card.ins], outs: [...cash.outs, ...card.outs], plus: cash.plus + card.plus, minus: cash.minus + card.minus, now: cash.now + card.now };
}
const active = p => p.t === 'p' && p.k < p.q;
function month(ym) {
  const jobs = db.jobs.filter(j => j.d.startsWith(ym)).sort(byDate);
  const total = sum(jobs, j => j.p), owed = sum(jobs, left);
  const got = sum(db.jobs, j => sum(j.pay.filter(p => p.d.startsWith(ym)), p => p.a));
  const costs = db.costs.filter(c => c.d.startsWith(ym)).sort((a, b) => b.d.localeCompare(a.d)), spent = sum(costs, c => c.a);
  return { jobs, total, owed, got, costs, spent, net: got - spent, k: total ? (total - owed) / total : 0 };
}

/* ---------- changes, with one step back ---------- */
let undo = null, timer;
function toast(text, label, fn) {
  clearTimeout(timer); undo = fn || null;
  $('#toast').innerHTML = `<span>${esc(text)}</span>` + (label ? `<button type="button" data-a="undo">${esc(label)}</button>` : '');
  $('#toast').hidden = false; timer = setTimeout(hush, label ? 8000 : 2600);
}
const hush = () => { $('#toast').hidden = true; undo = null; };
function change(fn, text, back) {
  const was = JSON.stringify(db); fn(); save(); hush();
  if (text) toast(text, back && 'Qaytarıw', back && (() => { db = JSON.parse(was); save(); hush(); draw(); drawSheet(true); sync(); }));
  if (!canSave) toast('Bul jerde jazıwlar saqlanbaydı');
  sync();
}

/* ---------- Google Calendar by itself ----------
   A small script in the person's own Google account (src/calendar.gs) keeps one event per shoot. Its address and key stay on this phone, outside db and outside the backup.
   What was sent is kept as a fingerprint per shoot, and every pass sends only the difference, so nothing is lost offline and nothing doubles. No sums are sent. */
const GKEY = 'esap-v1-gcal', GS = "// Esap -> Google Calendar. Bul kod tek sizge arnalgan, hesh kimge jibermen.\nvar KEY = '__KEY__';\nfunction doGet() { return ContentService.createTextOutput('Esap: tayar'); }\nfunction doPost(e) {\n  var q; try { q = JSON.parse(e.postData.contents); } catch (x) { return say({ e: 'bad' }); }\n  if (!q || q.k !== KEY) return say({ e: 'key' });\n  var lock = LockService.getScriptLock(); lock.waitLock(25000);\n  try {\n    var cal = CalendarApp.getDefaultCalendar(), P = PropertiesService.getScriptProperties(), r = { ok: 1, done: [], gone: [], bad: [] };\n    (q.set || []).forEach(function (x) { try { put(cal, P, x); r.done.push(x.i); } catch (err) { r.bad.push(x.i); } });\n    (q.del || []).forEach(function (i) { try { var ev = find(cal, P, { i: i }); if (ev) ev.deleteEvent(); P.deleteProperty(i); r.gone.push(i); } catch (err) { r.bad.push(i); } });\n    return say(r);\n  } finally { lock.releaseLock(); }\n}\nfunction say(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }\n// only events marked by Esap; x.m: the person sent this one by the button before\nfunction find(cal, P, x) {\n  var id = P.getProperty(x.i), ev = null; try { ev = id && cal.getEventById(id); } catch (err) {}\n  if (ev && ev.getTag('esap') === x.i && cal.getEvents(ev.getStartTime(), ev.getEndTime()).some(function (o) { return o.getId() === id; })) return ev;\n  if (!x.s) return null;\n  var t = +new Date(x.s), near = cal.getEvents(new Date(t - 864e5), new Date(t + 1728e5));\n  return near.filter(function (o) { return o.getTag('esap') === x.i; })[0] ||\n    (x.m && near.filter(function (o) { return !o.getTag('esap') && o.getTitle() === x.t && +o.getStartTime() === t; })[0]) || null;\n}\nfunction put(cal, P, x) {\n  var ev = find(cal, P, x), a = new Date(x.s), b = new Date(x.e);\n  if (ev) x.day ? ev.setAllDayDate(a) : ev.setTime(a, b);\n  else ev = x.day ? cal.createAllDayEvent(x.t, a) : cal.createEvent(x.t, a, b);\n  ev.setTag('esap', x.i); P.setProperty(x.i, ev.getId());\n  ev.setTitle(x.t); ev.setLocation(x.l || ''); ev.removeAllReminders(); ev.addPopupReminder(x.a);\n}\n";
let G = {}; try { G = JSON.parse(localStorage.getItem(GKEY)) || {}; } catch {}
if (!G.m || typeof G.m !== 'object' || lost) G.m = {};          // entries that could not be read are not entries deleted: their events stay
const keepG = () => { try { localStorage.setItem(GKEY, JSON.stringify(G)); } catch {} };
const gurl = t => { const m = String(t).match(/script\.google\.com\/(?:a\/macros\/[^/\s]+|macros(?:\/u\/\d+)?)\/s\/([\w-]{20,})\/exec/); return m ? `https://script.google.com/macros/s/${m[1]}/exec` : ''; };
const gscript = () => { if (!G.k) { G.k = [...crypto.getRandomValues(new Uint8Array(20))].map(b => b.toString(16).padStart(2, '0')).join(''); keepG(); } return GS.replace('__KEY__', G.k); };
const gtitle = j => (j.n + ': ' + client(j.c).name).slice(0, 300);
const mark = j => { let a = 5381, b = 52711; for (const c of JSON.stringify([gtitle(j), j.d, j.h, j.l])) { const n = c.charCodeAt(0); a = Math.imul(a, 33) ^ n; b = Math.imul(b, 31) ^ n; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const toSend = j => j.t === 's' && !j.u && !j.ex && (G.m[j.id] || j.d >= today() && !j.st);
const gdiff = () => { const all = db.jobs.filter(toSend), ids = new Set(all.map(j => j.id)); return { set: all.filter(j => G.m[j.id] !== mark(j)), del: Object.keys(G.m).filter(i => !ids.has(i)) }; };
const gitem = j => { const d = j.h ? local(j.d) : new Date(j.d + 'T12:00:00Z'); if (j.h) d.setHours(...j.h.split(':')); return { i: j.id, t: gtitle(j), l: j.l, s: d.toISOString(), e: new Date(+d + 72e5).toISOString(), a: j.h ? 1440 : 720, ...(j.h ? {} : { day: 1 }), ...(j.cal ? { m: 1 } : {}) }; };
async function gpost(url, o) {                   // plain text keeps the browser from asking first (Apps Script can't answer that)
  const c = new AbortController(), t = setTimeout(() => c.abort(), 45e3);
  try { const r = await fetch(url, { method: 'POST', body: JSON.stringify({ k: G.k, ...o }), credentials: 'omit', signal: c.signal }), x = await r.text(); try { return JSON.parse(x) || { e: 'addr' }; } catch { return { e: 'addr' }; } }
  catch { return { e: 'net' }; } finally { clearTimeout(t); }
}
let gbusy = false, gtimer;
async function sync() {
  if (PREVIEW || !G.u || gbusy) return; clearTimeout(gtimer); const was = G.e || ''; let { set, del } = gdiff(); if (!was && !set.length && !del.length) return; gbusy = true;
  while (G.u && (set.length || del.length)) {
    set = set.slice(0, 15); del = del.slice(0, 15); const sent = Object.fromEntries(set.map(j => [j.id, mark(j)])), url = G.u;
    const r = navigator.onLine === false ? { e: 'net' } : await gpost(url, { set: set.map(gitem), del }); if (G.u !== url) break;
    if (!r.ok) { G.e = ['net', 'key', 'addr'].includes(r.e) ? r.e : 'cal'; break; }
    const list = a => Array.isArray(a) ? a : [], done = list(r.done).filter(i => sent[i]), gone = list(r.gone).filter(i => del.includes(i));
    for (const i of done) G.m[i] = sent[i]; for (const i of gone) delete G.m[i];
    G.e = list(r.bad).length || !(done.length + gone.length) ? 'cal' : ''; if (done.length + gone.length) G.at = Date.now(); keepG(); if (G.e) break;
    ({ set, del } = gdiff());
  }
  gbusy = false; const n = gdiff(); if (!n.set.length && !n.del.length) G.e = ''; keepG();
  if (G.u && G.e) gtimer = setTimeout(sync, 6e4);
  if (!top()?.f) { if (was !== G.e || tab === 'set') draw(); drawSheet(true); }        // never redraws a form that is being typed in
}
const GERR = { net: 'Internet bolmaǵanı ushın ele jiberilmedi. Internet shıqqanda ózi ketedi.', key: 'Google daǵı kod basqa. Kodtı qayta kóshirip, ornına qoyıń.', addr: 'Google daǵı kod juwap bermedi. Sazlaw betinen qayta qosıń.', cal: 'Google Calendar qabıl etpedi. Ózi qayta jiberip kóredi.' };

/* ---------- pictures ---------- */
const I = {
  home: '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/>', jobs: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3v4M15.500 3v4"/>',
  people: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c.8-4 3.700-6 7.500-6s6.700 2 7.500 6z"/>', set: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', prev: '<path d="m14.500 5-7 7 7 7"/>', next: '<path d="m9.500 5 7 7-7 7"/>', x: '<path d="m7 7 10 10M17 7 7 17"/>',
  cam: '<rect x="7" y="2.500" width="10" height="19" rx="2.500"/><circle cx="12" cy="10.500" r="2.500"/>', box: '<rect x="3" y="7" width="18" height="13" rx="2.500"/><path d="M6 3.800h12M10.500 10.800v5.400l4.500-2.700z"/>',
  bell: '<path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4S6 15 6 10zM10 20h4"/>', cash: '<rect x="2.500" y="6" width="19" height="12" rx="2.500"/><circle cx="12" cy="12" r="2.700"/>', out: '<path d="M5 3.500h14v17l-2.800-1.800-2.100 1.800-2.100-1.800-2.100 1.800-2.100-1.800L5 20.500zM9 8.500h6M9 12.500h6"/>', share: '<path d="M12 14V3M8 6.500 12 3l4 3.500M7 10H5.500v10.500h13V10H17"/>', addbox: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.500v7M8.500 12h7"/>' };
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

/* ---------- pages ---------- */
let tab = 'home', ym = today().slice(0, 7), filt = 'all', find = '';
let stack = [];                                  // open sheets, last one on top: {v, id?, f?:form values, sure?}
const monthNav = () => `<div class="month"><button type="button" data-a="mon" data-n="-1" aria-label="Aldınǵı ay">${ic('prev')}</button><b aria-live="polite">${monthName(ym)}</b><button type="button" data-a="mon" data-n="1" aria-label="Keyingi ay">${ic('next')}</button></div>`;
const trio = j => j.pk ? '<span class="sub">Bahası paket ishinde</span>' : !j.p && !paid(j) ? '<span class="sub">Bahası ele kelisilmegen</span>'
  : `<span class="tri"><span>Kelisildi<b class="num">${nf(j.p)}</b></span><span>Berdi<b class="num">${nf(paid(j))}</b></span><span>Qaldı<b class="num${left(j) ? ' owe' : ''}">${nf(left(j))}</b></span></span><span class="rail" aria-hidden="true"><i style="width:${j.p ? Math.min(100, paid(j) / j.p * 100).toFixed(1) : 100}%"></i></span>`;
const near = j => j.t === 's' && !j.u && j.st === 0 && [0, 1].includes(inDays(j.d));
const jobCard = (j, o = {}) => `<li class="card"><button type="button" class="proj" data-a="job" data-id="${esc(j.id)}">${o.day ? `<span class="tag${near(j) ? ' near' : ''}">${j.t === 'p' ? 'Aylıq paket' + (j.e && j.k < j.q ? ', ' + day(j.e) + ' ge deyin' : '') : dayOf(j) + (j.st || j.u ? '' : soon(j.d)) + (j.st ? ', ' + ST[j.st].toLowerCase() : '')}</span>` : ''}${o.name === false ? '' : `<b>${esc(client(j.c).name)}</b>`}<span class="sub">${esc([j.n, j.l].filter(Boolean).join(', '))}${o.day || j.t === 'p' ? '' : ', ' + ST[j.st].toLowerCase()}</span>${trio(j)}</button>${j.t === 'p' ? `<div class="pack"><span><span class="sub">${j.q} videodan ${j.k} tapsırıldı</span>${dots(j)}</span>${active(j) ? `<button type="button" class="plus1" data-a="step" data-id="${esc(j.id)}" data-n="1" aria-label="${esc(client(j.c).name)}: jáne bir video tapsırıldı">+1</button>` : ''}</div>` : ''}</li>`;
const now = () => { const t = today(), rank = j => j.t === 'p' ? 2 : j.u ? 3 : j.d >= t && j.st === 0 ? 1 : 4; return db.jobs.filter(going).sort((a, b) => rank(a) - rank(b) || byDate(a, b)); };
const costRow = c => `<li><button type="button" class="row" data-a="new" data-v="fcost" data-id="${esc(c.id)}"><b>${esc(c.n)}</b><span class="num">${nf(c.a)}</span><span class="sub">${esc([day(c.d), c.b ? 'kartadan' : '', c.m].filter(Boolean).join(', '))}</span></button></li>`;
const list = (a, f) => `<ul>${a.map(f).join('')}</ul>`;
const dots = p => p.q <= 40 ? `<span class="dots" aria-hidden="true">${Array.from({ length: p.q }, (_, i) => `<i${i < p.k ? ' class="on"' : ''}></i>`).join('')}</span>` : '';

const pages = {
  home() {
    const m = month(ym), s = nf(m.got), size = Math.min(46, 390 / (s.length * .82 + .6)), all = now(), w = purse(), rest = sum(all, left);
    const ex = [...db.jobs, ...db.clients, ...db.costs, ...db.moves].some(o => o.ex) || db.purse?.ex || db.card?.ex;
    const old = !PREVIEW && db.jobs.some(j => !j.ex) && (!meta.saved || (Date.now() - meta.saved) > 14 * 864e5) && db.jobs.length > 2;
    return `<header class="sky" style="--k:${m.k.toFixed(3)}"><div class="disc"></div>
      <svg class="land" viewBox="0 0 400 78" preserveAspectRatio="none" aria-hidden="true"><path d="M0 30Q90 0 190 22T400 14V78H0z"/><path d="M0 52Q120 28 230 48T400 42V78H0z"/></svg>
      ${monthNav()}<div class="got"><p>${MON_IN[+ym.slice(5) - 1]} alǵan aylıǵım</p><span class="num" style="font-size:min(${size.toFixed(1)}px,${(size / 3.9).toFixed(2)}vw)">${s}</span><p>so’m</p></div></header>
    ${all.filter(near).map(j => `<button type="button" class="note soon" data-a="job" data-id="${esc(j.id)}">${ic('bell')}<span><b>${inDays(j.d) ? 'Erteń' : 'Búgin'}: ${esc(j.n)}</b><br>${esc([j.h, client(j.c).name, j.l].filter(Boolean).join(', '))}</span></button>`).join('')}
    <section><button type="button" class="cash purse" data-a="${w ? 'open' : 'new'}" data-v="${w ? 'purse' : 'fpurse'}"><b>Mende bar pul</b>${w ? `<span class="num x">${nf(w.now)}</span>${w.split ? `<span class="two"><span>Naqt<span class="num">${nf(w.cash.now)}</span></span><span>Kartada<span class="num">${nf(w.card.now)}</span></span></span>` : `<span>${w.outs.length ? `Jumsaǵanım: ${nf(w.minus)}. ` : ''}Qayda jumsalǵanın kóriw</span>`}` : '<span>Házir naqt hám kartada qansha pul bar ekenin jazıń, sonnan keyin esaplap baraman</span>'}${ic('next')}</button><button type="button" class="btn soft" style="margin-top:10px" data-a="new" data-v="fcost">Shıǵın jazıw</button></section>
    <section><h2>Házirgi jumıslarım</h2>${all.length ? `${rest ? `<p class="sub" style="margin-top:4px">Klientler ele beretuǵın pul: <b class="owe">${som(rest)}</b></p>` : ''}${list(all.slice(0, 6), j => jobCard(j, { day: 1 }))}${all.length > 6 ? `<button type="button" class="btn soft" data-a="open" data-v="going">Jáne ${all.length - 6} jumıs</button>` : ''}` : `<p class="empty">${db.jobs.length ? 'Hámme jumıs tapsırılǵan hám puli alınǵan.' : 'Klient xabarlassa, tómendegi + túymesin basıp, onı usı jerge qosıń.'}</p>`}</section>
    <section><h2>${monthName(ym)} esabı</h2><div class="sums"><p><span>Klientler berdi</span><span class="num">${nf(m.got)}</span></p><p><span>Jumsadım</span><span class="num">${m.spent ? '−' : ''}${nf(m.spent)}</span></p><p class="end"><span>Taza paydam</span><span class="num${m.net < 0 ? ' owe' : ''}">${nf(m.net)}</span></p></div>${m.costs.length ? `<button type="button" class="btn soft" style="margin-top:14px" data-a="open" data-v="costs">${monthName(ym)} shıǵınların kóriw</button>` : ''}</section>
    ${G.u && (G.e === 'key' || G.e === 'addr' || G.e === 'cal') ? `<div class="note"><b>Jumıslar Google Calendar ǵa túspey atır.</b> ${GERR[G.e]}<button type="button" class="btn" data-a="tab" data-v="set">Sazlawdı ashıw</button></div>` : ''}
    ${old ? `<div class="note">Jazıwlarıńızdıń nusqası ${meta.saved ? 'eskirdi' : 'ele alınbaǵan'}. Telefon joǵalsa, tek nusqadan qaytarıladı.<button type="button" class="btn" data-a="open" data-v="backup">Nusqa saqlaw</button></div>` : ''}
    ${ex ? `<div class="note">${PREVIEW ? 'Bul kórip shıǵıw nusqası. ' : ''}Bul jerdegi klientler hám pullar oylap tabılǵan <b>mısal</b>.<button type="button" class="btn" data-a="noex">Mısallardı óshiriw</button></div>` : ''}`;
  },
  jobs() {
    const m = month(ym), F = { all: () => true, owe: j => left(j) > 0, open: j => j.t === 'p' ? j.k < j.q : j.st < 2 }, a = m.jobs.filter(F[filt]), t = today();
    let last = '';
    return `<header class="bar"><h1>Jumıslar</h1>${monthNav()}</header><section style="padding-top:18px"><div class="chips">${[['all', 'Hámmesi'], ['owe', 'Puli qalǵan'], ['open', 'Tapsırılmaǵan']].map(([k, n]) => `<button type="button" data-a="filt" data-v="${k}" aria-pressed="${filt === k}">${n}</button>`).join('')}</div>
    ${a.length ? `<ul>${a.map(j => { const key = j.u ? 'u' : j.d, h = key !== last ? `<li class="day${key === t ? ' now' : ''}">${j.u ? 'Kúni belgilenbegen' : dayLong(j.d)}</li>` : ''; last = key; return h + jobCard(j); }).join('')}</ul><p class="sub" style="padding-top:16px">${filt === 'owe' ? `Klientler ele beretuǵını: ${som(sum(a, left))}` : `${a.length} jumıs, barlıǵı ${som(sum(a, j => j.p))}`}</p>` : `<p class="empty">${m.jobs.length ? 'Bunday jumıs joq.' : 'Bul ayda jumıs jazılmaǵan.'}</p>`}</section>`;
  },
  people() {
    return `<header class="bar"><h1>Klientler</h1></header><section style="padding-top:18px">${db.clients.length > 5 || find ? `<input id="find" type="search" placeholder="Atı yamasa telefonı" aria-label="Klient izlew" value="${esc(find)}" autocomplete="off">` : ''}<div id="plist">${peopleList()}</div><button type="button" class="btn soft" style="margin-top:14px" data-a="new" data-v="fclient">Klient qosıw</button></section>`;
  },
  set() {
    const item = (o, v) => `<li><button type="button" class="edit" data-a="new" data-v="${v}" data-id="${esc(o.id)}"><span><b>${esc(o.n)}</b>${v === 'fplan' ? `<br><span class="sub">${o.q} video</span>` : ''}</span><span class="num">${o.p ? nf(o.p) : '<span class="sub">baha qoyıw</span>'}</span></button></li>`;
    return `<header class="bar"><h1>Sazlaw</h1></header>
    <section><h2>Jumıs túrleri hám bahası</h2>${list(db.kinds, o => item(o, 'fkind'))}<button type="button" class="btn soft" style="margin-top:14px" data-a="new" data-v="fkind">Jumıs túrin qosıw</button></section>
    <section><h2>Aylıq paketler</h2>${list(db.plans, o => item(o, 'fplan'))}<button type="button" class="btn soft" style="margin-top:14px" data-a="new" data-v="fplan">Paket qosıw</button></section>
    ${PREVIEW ? '' : `<section><h2>Google Calendar</h2>${G.u ? `<p style="margin:8px 0 14px">${G.e ? GERR[G.e] : 'Qosılǵan. Túsirilimler kalendarǵa ózi túsedi, eskertiw 1 kún aldın keledi.'}</p><div class="stack">${G.e ? '<button type="button" class="btn" data-a="gsend">Házir jiberiw</button>' : ''}${G.e === 'key' || G.e === 'addr' ? '<button type="button" class="btn soft" data-a="new" data-v="fgcal">Qayta qosıw</button>' : ''}<button type="button" class="btn soft" data-a="goff">Avtomat jiberiwdi toqtatıw</button></div>` : '<p style="margin:8px 0 14px">Túsirilimler kalendarǵa ózi túsiwi ushın bir ret sazlap qoyıń.</p><button type="button" class="btn soft" data-a="new" data-v="fgcal">Avtomat jiberiwdi qosıw</button>'}</section>`}
    <section><h2>Jazıwlar qayda turadı?</h2><p style="margin:8px 0 14px">${PREVIEW ? 'Bul kórip shıǵıw nusqasında jazıwlar tek usı telefonda turadı hám óshiwi múmkin. Haqıyqıy klientlerdi ornatılǵan nusqada jazıń.' : 'Tek usı telefonda, usı baǵdarlamanıń ishinde. ' + (G.u ? 'Internetke tek túsirilimlerdiń atı, klienti, kúni, saatı hám ornı jiberiledi, ol da ózińizdiń Google Calendar ıńızǵa. Pullar jiberilmeydi.' : 'Internetke jiberilmeydi, basqa hesh kim kórmeydi.')}</p><p style="margin-bottom:14px">Telefon joǵalsa yamasa baǵdarlama ekrannan óshirilse, jazıwlar da óshedi. Sonıń ushın háptesine bir ret nusqasın saqlap turıń.</p>
    <div class="stack"><button type="button" class="btn" data-a="open" data-v="backup">Nusqa saqlaw</button><button type="button" class="btn soft" data-a="new" data-v="restore">Nusqadan qaytarıw</button></div><p class="sub" style="margin-top:12px">${meta.saved ? 'Sońǵı nusqa: ' + dayLong(iso(new Date(meta.saved))) : 'Ele nusqa alınbaǵan.'}</p></section>
    <section>${!db.jobs.length && !db.clients.length && !db.costs.length ? '<button type="button" class="btn soft" data-a="addex">Mısallar menen kóriw</button>' : '<button type="button" class="btn bad" data-a="open" data-v="wipe">Barlıq jazıwdı óshiriw</button>'}</section>`;
  }
};
function peopleList() {
  const q = norm(find), a = db.clients.filter(c => !q || norm(c.name + ' ' + c.phone).includes(q)).sort((x, y) => x.name.localeCompare(y.name));
  return a.length ? list(a, c => { const js = db.jobs.filter(j => j.c === c.id), o = sum(js, left); return `<li><button type="button" class="row" data-a="client" data-id="${esc(c.id)}"><b>${esc(c.name)}</b>${o ? `<span class="num owe">${nf(o)}</span>` : '<span></span>'}<span class="sub">${js.length ? js.length + ' jumıs' : 'jumıs joq'}</span><span class="sub">${o ? 'qaldı' : ''}</span></button></li>`; }) : `<p class="empty">${q ? 'Tabılmadı.' : 'Klientler jumıs qosqanda óz-ózinen usı jerge túsedi.'}</p>`;
}

/* ---------- sheets ---------- */
const foot = (label = 'Saqlaw') => `<div class="foot"><button type="button" class="btn soft" data-a="back">Biykarlaw</button><button type="submit" class="btn">${label}</button></div>`;
const shut = '<div class="foot"><button type="button" class="btn soft" data-a="back">Jabıw</button></div>';
const inp = (f, name, label, attr = '') => `<label class="f"><span>${label}</span><input id="i-${name}" name="${name}" value="${esc(f[name])}" autocomplete="off" ${attr}></label>`;
const cashInp = (f, name, label) => `<div class="f"><label class="lab" for="i-${name}">${label}</label><div class="sum"><input id="i-${name}" name="${name}" data-cash inputmode="numeric" placeholder="0" autocomplete="off" value="${f[name] ? nf(toNum(f[name])) : ''}"><button type="button" data-a="thou" data-v="${name}" aria-label="Úsh nol qosıw">000</button></div></div>`;
const how = (f, names = ['Naqt pul', 'Karta']) => `<div class="seg two2" role="group" aria-label="${names.join(' yamasa ')}">${[['', names[0]], ['1', names[1]]].map(([v, n]) => `<button type="button" data-a="how" data-v="${v}" aria-pressed="${(f.b || '') === v}">${n}</button>`).join('')}</div>`;
const rest = f => { const p = toNum(f.p), a = toNum(f.a), g = f.id ? paid(job(f.id)) : a; return p || g ? `<p class="left">Qaladı: <b class="num">${nf(Math.max(0, p - g))}</b></p>${a ? how(f) : ''}` : ''; };
const after = (f, id) => {                       // what will be left once this expense is saved
  const a = toNum(f.a); if (!db.purse || !a || !isDate(f.d)) return ''; const was = db.costs.find(c => c.id === id), it = { id: id || '-', a, d: f.d, w: was ? was.w : typed(), ...(f.b ? { b: 1 } : {}) };
  const w = purse([...db.costs.filter(c => c !== was), it]); if (!w.outs.includes(it)) return '';
  return `<p class="left">Mende qaladı: <b class="num">${nf(w.now)}</b></p>${w.split ? `<p class="sub">${f.b ? `Kartada ${nf(w.card.now)}` : `Naqt ${nf(w.cash.now)}`} qaladı</p>` : ''}`;
};
const chips = (a, act, on) => a.length ? `<div class="chips up">${a.map(o => `<button type="button" data-a="${act}" data-id="${esc(o.id)}" aria-pressed="${!!on(o)}">${esc(o.n ?? o.name)}</button>`).join('')}</div>` : '';
const err = s => s.err ? `<p class="err" role="alert">${esc(s.err)}</p>` : '';
const area = (f, name, label) => `<label class="f"><span>${label}</span><textarea id="i-${name}" name="${name}" rows="2">${esc(f[name])}</textarea></label>`;
const sureBtn = (s, a, text, sure) => `<button type="button" class="btn bad" data-a="${a}">${s.sure === a ? sure : text}</button>`;

function parts(costs) {                         // expenses by what they were for, biggest first
  const by = new Map(); for (const c of costs) by.set(c.n, (by.get(c.n) || 0) + c.a);
  const a = [...by].sort((x, y) => y[1] - x[1]); return a.map(([n, v]) => `<div class="part"><span><b>${esc(n)}</b></span><span class="num">${nf(v)}</span><i style="width:${(v / a[0][1] * 100).toFixed(1)}%"></i></div>`).join('');
}
const owed = f => { const j = job(f.j), p = f.pid && j.pay.find(x => x.id === f.pid); return Math.max(0, j.p - paid(j) + (p ? p.a : 0)); };
function clientHints(f) {                       // recent clients, or the ones that match what is typed
  const q = norm(f.c), seen = [...new Set(db.jobs.slice().reverse().map(j => j.c))], rank = c => { const i = seen.indexOf(c.id); return i < 0 ? 999 : i; };
  if (db.clients.some(c => norm(c.name) === q)) return '';
  return chips(db.clients.filter(c => !q || norm(c.name).includes(q)).sort((a, b) => rank(a) - rank(b)).slice(0, 5), 'usec', () => false);
}
function packBox(f) {
  const c = db.clients.find(c => norm(c.name) === norm(f.c)), a = c ? db.jobs.filter(j => j.t === 'p' && j.c === c.id && (active(j) || j.id === f.pk)) : [];
  if (!a.some(p => p.id === f.pk)) f.pk = '';
  return a.map(p => `<label class="tick"><input type="checkbox" data-pk="${esc(p.id)}"${f.pk === p.id ? ' checked' : ''}><span>${esc(p.n)} paketiniń ishinde<br><span class="sub">${p.q - p.k} video qaldı, bólek baha qoyılmaydı</span></span></label>`).join('');
}
function sameDay(f, id) {
  const a = db.jobs.filter(j => j.t === 's' && !j.u && j.d === f.d && j.id !== id).sort(byDate);
  return a.length ? `<p class="sub" style="margin-top:8px">Bul kúni jáne bar: ${a.map(j => esc((j.h ? j.h + ' ' : '') + client(j.c).name)).join(', ')}</p>` : '';
}
const pays = j => j.pay.length ? `<h3>Bergen pulları</h3>${j.pay.slice().sort(byDate).map(p => `<button type="button" class="edit" data-a="editpay" data-id="${esc(p.id)}"><span>${day(p.d)}<br><span class="sub">${p.b ? 'kartaǵa' : 'naqt'}</span></span><span class="num">${nf(p.a)}</span></button>`).join('')}` : '';
const cashBox = j => { const o = left(j), over = paid(j) - j.p; return `<div class="cash${o ? '' : ' done'}"><p><b>${o ? 'Qaldı' : !j.p ? 'Bahası ele kelisilmegen' : over > 0 ? 'Artıq berdi' : 'Pulın tolıq berdi'}</b></p>${o || over > 0 && j.p ? `<span class="num x">${nf(o || over)}</span>` : ''}<div class="two"><div>Kelisildi<span class="num">${nf(j.p)}</span></div><div>Berdi<span class="num">${nf(paid(j))}</span></div></div></div>`; };
const calKey = j => 'g' + j.d + (j.h ? 'T' + j.h : ''), calSent = j => !!j.cal && j.cal[0] === 'g';                  // a mark without g is from the old share list
const alarmAt = j => { const t = local(j.d); t.setDate(t.getDate() - 1); j.h ? t.setHours(...j.h.split(':')) : t.setHours(23, 59); return +t; };   // one day before
const calBtn = j => G.u ? '' : j.t !== 's' || j.u || j.st || alarmAt(j) <= Date.now() ? '' : `<button type="button" class="btn soft" style="margin-top:12px" data-a="open" data-v="cal" data-id="${esc(j.id)}">${ic('bell')}1 kún aldın eskertiw qoyıw</button>${calSent(j) ? `<p class="sub" style="margin-top:8px">${j.cal === calKey(j) ? 'Google Calendar ǵa jiberilgen.' : 'Kúni ózgergen: Google Calendar ǵa qayta jiberiń, ondaǵı eskisin óshiriń.'}</p>` : ''}`;
const calLine = j => { if (!G.u || j.t !== 's' || j.u || !toSend(j)) return ''; const ok = G.m[j.id] === mark(j); return `<p class="sub gline${ok ? ' ok' : ''}">${ic('bell')}<span>${ok ? 'Google Calendar da bar.' + (j.st || alarmAt(j) <= Date.now() ? '' : ' Eskertiw 1 kún aldın keledi.') : gbusy || !G.e ? 'Google Calendar ǵa jiberilip atır.' : GERR[G.e]}</span></p>`; };

const sheets = {
  add: () => `<h2>Ne qosasız?</h2><div style="margin-top:8px"><button type="button" class="pick" data-a="new" data-v="fshoot">${ic('cam')}<b>Klient jumısı</b><span class="sub">Kelisilgen pul, bergeni, kúni</span></button><button type="button" class="pick" data-a="new" data-v="fpack">${ic('box')}<b>Aylıq paket</b><span class="sub">Neshe video, neshewi tapsırıldı</span></button><button type="button" class="pick" data-a="new" data-v="fpay">${ic('cash')}<b>Klient pul berdi</b><span class="sub">Qalǵan pulınan alınadı</span></button><button type="button" class="pick" data-a="new" data-v="fcost">${ic('out')}<b>Shıǵın</b><span class="sub">Tamaq, jol, texnika</span></button></div>${shut}`,
  job(s) {
    const j = job(s.id); if (!j) return null;
    const c = client(j.c), pack = j.pk && job(j.pk), sub = j.t === 'p' ? db.jobs.filter(x => x.pk === j.id).sort(byDate) : [];
    return `<h2 class="name">${esc(c.name)}</h2><div class="facts"><p><b>${esc(j.n)}</b>${j.ex ? ' <span class="sub">(mısal)</span>' : ''}</p><p>${j.t === 'p' ? 'Baslanǵan kúni: ' + dayLong(j.d) : dayOf(j) + (j.st || j.u ? '' : soon(j.d))}</p>${j.e ? `<p>Tapsırıw múddeti: ${day(j.e)}${(j.t === 'p' ? j.k < j.q : j.st < 2) ? soon(j.e) : ''}</p>` : ''}${j.l ? `<p>${esc(j.l)}</p>` : ''}${j.m ? `<p class="sub" style="white-space:pre-line">${esc(j.m)}</p>` : ''}</div>
    ${j.t === 's' ? `<div class="seg" role="group" aria-label="Jumıs qay jerde">${ST.map((n, i) => `<button type="button" data-a="st" data-n="${i}" aria-pressed="${j.st === i}">${n}</button>`).join('')}</div>`
      : `<div class="count"><button type="button" data-a="step" data-id="${esc(j.id)}" data-n="-1" aria-label="Birewin kemeytiw">${ic('minus')}</button><div><span class="num">${j.k}/${j.q}</span><p class="sub">${j.k >= j.q ? 'hámmesi tapsırıldı' : 'tapsırıldı, ' + (j.q - j.k) + ' video qaldı'}</p></div><button type="button" data-a="step" data-id="${esc(j.id)}" data-n="1" aria-label="Jáne bir video tapsırıldı">${ic('plus')}</button></div>`}
    ${pack ? `<button type="button" class="edit" style="margin-top:14px" data-a="job" data-id="${esc(pack.id)}"><span><b>${esc(pack.n)} paketi</b><br><span class="sub">${pack.k}/${pack.q} video tapsırıldı</span></span>${ic('next')}</button>` : cashBox(j) + `<button type="button" class="btn" style="margin-top:12px" data-a="new" data-v="fpay" data-id="${esc(j.id)}">Klient pul berdi</button>` + pays(j)}
    ${calBtn(j)}${calLine(j)}
    ${sub.length ? `<h3>Paket túsirilimleri</h3><ul>${sub.map(x => `<li><button type="button" class="row" data-a="job" data-id="${esc(x.id)}"><b>${esc(x.n)}</b><span class="sub">${ST[x.st]}</span><span class="sub">${dayOf(x)}</span></button></li>`).join('')}</ul>` : ''}
    <div class="stack" style="margin-top:20px">${j.t === 'p' ? '<button type="button" class="btn soft" data-a="renew">Keyingi ayǵa jańa paket ashıw</button>' : ''}<button type="button" class="btn soft" data-a="new" data-v="${j.t === 'p' ? 'fpack' : 'fshoot'}" data-id="${esc(j.id)}">Ózgertiw</button><button type="button" class="btn bad" data-a="deljob">Óshiriw</button></div>${shut}`;
  },
  client(s) {
    const c = db.clients.find(x => x.id === s.id); if (!c) return null;
    const js = db.jobs.filter(j => j.c === c.id).sort(byDate).reverse(), tel = c.phone.replace(/[^\d+]/g, '');
    return `<h2 class="name">${esc(c.name)}</h2><div class="facts">${c.phone ? `<p>${esc(c.phone)}</p>` : ''}${c.note ? `<p class="sub" style="white-space:pre-line">${esc(c.note)}</p>` : ''}</div>
    ${tel ? `<a class="btn soft" style="margin-top:12px;text-decoration:none" href="tel:${esc(tel)}">Qońıraw etiw</a>` : ''}
    <div class="two" style="margin-top:18px"><div><span class="sub">Barlıq bergeni</span><span class="num">${nf(sum(js, paid))}</span></div><div><span class="sub">Qaldı</span><span class="num${js.some(left) ? ' owe' : ''}">${nf(sum(js, left))}</span></div></div>
    <h3>Jumısları</h3>${js.length ? list(js, j => jobCard(j, { day: 1, name: false })) : '<p class="empty">Ele jumıs joq.</p>'}
    <div class="stack" style="margin-top:20px"><button type="button" class="btn" data-a="new" data-v="fshoot" data-c="${esc(c.id)}">Jumıs qosıw</button><button type="button" class="btn soft" data-a="new" data-v="fclient" data-id="${esc(c.id)}">Ózgertiw</button>${sureBtn(s, 'delclient', 'Klientti óshiriw', js.length ? `Klient penen ${js.length} jumısı óshedi. Jáne basıń` : 'Anıq óshiriw ushın jáne basıń')}</div>${shut}`;
  },
  fshoot: s => { const f = s.f; return `<h2>${s.id ? 'Jumıstı ózgertiw' : 'Jańa jumıs'}</h2>${inp(f, 'c', 'Klient', 'placeholder="Atı" autocapitalize="words" enterkeyhint="done"')}<div id="hints">${clientHints(f)}</div>
    <div class="f"><label class="lab" for="i-n">Ne jumıs</label><input id="i-n" name="n" value="${esc(f.n)}" placeholder="Mısalı, sırǵa salıw" autocomplete="off" enterkeyhint="done">${chips(db.kinds, 'usek', o => o.n === f.n)}</div><div id="packs">${packBox(f)}</div>
    <div id="prices"${f.pk ? ' hidden' : ''}>${cashInp(f, 'p', 'Qanshaǵa kelistik, so’m')}${s.id ? '' : cashInp(f, 'a', 'Házir qansha berdi, so’m')}<div id="rest">${rest({ ...f, id: s.id })}</div></div>
    <div class="pair">${inp(f, 'd', 'Túsirilim kúni', 'type="date"')}${inp(f, 'h', 'Waqtı', 'type="time"')}</div><p class="sub" style="margin-top:8px">Kúni ele belgisiz bolsa, bos qaldırıń.</p><div id="same">${sameDay(f, s.id)}</div>
    ${inp(f, 'l', 'Ornı', 'placeholder="Qay jerde" enterkeyhint="done"')}${inp(f, 'e', 'Qaysı kúnge tapsıraman', 'type="date"')}${area(f, 'm', 'Eskertpe')}${err(s)}${foot()}`; },
  fpack: s => { const f = s.f; return `<h2>${s.id ? 'Paketti ózgertiw' : 'Jańa aylıq paket'}</h2>${inp(f, 'c', 'Klient', 'placeholder="Atı" autocapitalize="words" enterkeyhint="done"')}<div id="hints">${clientHints(f)}</div>
    <div class="pair"><div class="f"><label class="lab" for="i-n">Paket</label><input id="i-n" name="n" value="${esc(f.n)}" autocomplete="off" enterkeyhint="done"></div>${inp(f, 'q', 'Video sanı', 'inputmode="numeric"')}</div>${chips(db.plans, 'usep', o => o.n === f.n)}
    ${cashInp(f, 'p', 'Qanshaǵa kelistik, so’m')}${s.id ? '' : cashInp(f, 'a', 'Házir qansha berdi, so’m')}<div id="rest">${rest({ ...f, id: s.id })}</div>
    <div class="pair even">${inp(f, 'd', 'Baslanıwı', 'type="date" required')}${inp(f, 'e', 'Tamam bolıwı', 'type="date"')}</div>${area(f, 'm', 'Eskertpe')}${err(s)}${foot()}`; },
  fpay(s) {
    const f = s.f, open = db.jobs.filter(j => left(j) > 0).sort(byDate), j = job(f.j);
    if (!j) return `<h2>Kim pul berdi?</h2>${open.length ? list(open, x => `<li><button type="button" class="row" data-a="usej" data-id="${esc(x.id)}"><b>${esc(client(x.c).name)}</b><span class="num owe">${nf(left(x))}</span><span class="sub">${esc(x.n)}, ${x.u ? 'kúni belgilenbegen' : day(x.d)}</span><span class="sub">qaldı</span></button></li>`) : '<p class="empty">Puli qalǵan jumıs joq. Aldın jumıs yamasa paket qosıń.</p>'}${shut}`;
    const o = owed(f);
    return `<h2>${s.id ? 'Bergen pulın ózgertiw' : 'Klient pul berdi'}</h2><p style="margin-top:6px"><b>${esc(client(j.c).name)}</b>, ${esc(j.n)}<br><span class="sub">Qalǵan pul: ${som(o)}</span></p>${cashInp(f, 'a', 'Qansha berdi, so’m')}${o ? `<div class="chips up"><button type="button" data-a="full" aria-pressed="${toNum(f.a) === o}">Qalǵanın tolıq</button><button type="button" data-a="half" aria-pressed="${toNum(f.a) === Math.round(o / 2)}">Yarımın</button></div>` : ''}${how(f)}${inp(f, 'd', 'Kúni', 'type="date" required')}${err(s)}${s.id ? '<button type="button" class="btn bad" style="margin-top:12px" data-a="delpay">Óshiriw</button>' : ''}${foot()}`;
  },
  fcost: s => `<h2>${s.id ? 'Shıǵındı ózgertiw' : 'Jańa shıǵın'}</h2><div class="f"><label class="lab" for="i-n">Nege jumsaldı</label><input id="i-n" name="n" value="${esc(s.f.n)}" autocomplete="off" enterkeyhint="done">${chips(COSTS, 'usex', o => o.n === s.f.n)}</div>${cashInp(s.f, 'a', 'Qansha, so’m')}<div id="after">${after(s.f, s.id)}</div>${how(s.f)}${inp(s.f, 'd', 'Kúni', 'type="date" required')}${area(s.f, 'm', 'Eskertpe')}${err(s)}${s.id ? '<button type="button" class="btn bad" style="margin-top:12px" data-a="delcost">Óshiriw</button>' : ''}${foot()}`,
  fpurse(s) {
    const w = purse();
    return `<h2>Mende bar pul</h2><p style="margin-top:8px">Házir qansha pul bar ekenin jazıń.${w && !w.split && w.card.now ? ` Kartadan jazılǵanlar menen házir barlıǵı ${nf(w.now)} bolıp tur.` : ''}</p>${cashInp(s.f, 'a', 'Naqt pul, so’m')}${cashInp(s.f, 'k', 'Kartada, so’m')}<p class="sub" style="margin-top:12px">Usınnan baslap klient berse qosıladı, shıǵın jazsańız alınadı. Usıǵan deyingi jazıwlar qayta esaplanbaydı.</p>${err(s)}${foot()}`;
  },
  purse() {
    const w = purse(); if (!w) return null; const { cash: c, card: k } = w, sg = n => (n > 0 ? '+' : '') + nf(n), moved = db.moves.slice().sort((a, b) => b.w - a.w);
    const row = (name, x, y, end) => `<p${end ? ' class="end"' : ''}><span>${name}</span>${w.split ? `<span class="num">${x}</span><span class="num">${y}</span>` : `<span class="num">${x}</span>`}</p>`;
    const line = (name, f, end) => w.split ? row(name, f(c), f(k), end) : row(name, f({ from: c.from, plus: w.plus, minus: w.minus, now: w.now }), '', end);
    return `<h2>Mende bar pul</h2><div class="cash" style="margin-top:14px"><span class="num x">${nf(w.now)}</span>${w.now < 0 || w.split && (c.now < 0 || k.now < 0) ? '<p>Bardan kóp jumsalǵan bolıp tur. Puldı qayta jazıń.</p>' : ''}</div>
    <div class="sums${w.split ? ' duo' : ''}" style="margin-top:14px">${w.split ? '<p class="sub"><span></span><span>Naqt</span><span>Kartada</span></p>' : ''}${line('Bar edi', x => nf(x.from.a))}${line('Klientler berdi', x => sg(x.plus))}${line('Jumsadım', x => nf(-x.minus || 0))}${w.split && (c.mv || k.mv) ? line('Awıstırdım', x => sg(x.mv)) : ''}${line('Qaldı', x => nf(x.now), 1)}</div>
    <p class="sub" style="margin-top:6px">${w.split && c.from.d !== k.from.d ? `Naqt pul ${day(c.from.d)}, karta ${day(k.from.d)} kúni jazılǵan.` : `Esap ${day(c.from.d)} kúninen baslanǵan.`}</p>
    ${w.outs.length ? `<h3>Qayda jumsadım</h3>${parts(w.outs)}<div style="height:10px"></div>${list(w.outs.sort((a, b) => b.w - a.w), costRow)}` : ''}${w.ins.length ? `<h3>Qaydan keldi</h3>${list(w.ins.sort((a, b) => b.n - a.n), p => `<li><button type="button" class="row" data-a="job" data-id="${esc(p.j.id)}"><b>${esc(client(p.j.c).name)}</b><span class="num">+${nf(p.a)}</span><span class="sub">${esc(p.j.n)}, ${day(p.d)}${p.b ? ', kartaǵa' : ''}</span></button></li>`)}` : ''}
    ${w.split && moved.length ? `<h3>Awıstırǵanlarım</h3>${list(moved, m => `<li><button type="button" class="row" data-a="new" data-v="fmove" data-id="${esc(m.id)}"><b>${m.b ? 'Naqttan kartaǵa' : 'Kartadan naqtqa'}</b><span class="num">${nf(m.a)}</span><span class="sub">${day(m.d)}</span></button></li>`)}` : ''}
    <div class="stack" style="margin-top:20px"><button type="button" class="btn" data-a="new" data-v="fcost">Shıǵın jazıw</button>${w.split ? '<button type="button" class="btn soft" data-a="new" data-v="fmove">Kartadan naqtqa aldım</button><button type="button" class="btn soft" data-a="new" data-v="fpurse">Puldı qayta jazıw</button>' : '<button type="button" class="btn soft" data-a="new" data-v="fpurse">Naqt hám kartanı bólek jazıw</button>'}</div>${shut}`;
  },
  fmove: s => `<h2>Puldı awıstırıw</h2><p style="margin-top:8px">Bul shıǵın emes, barlıq pulıńız ózgermeydi.</p>${how(s.f, ['Kartadan naqtqa', 'Naqttan kartaǵa'])}${cashInp(s.f, 'a', 'Qansha, so’m')}${inp(s.f, 'd', 'Kúni', 'type="date" required')}${err(s)}${s.id ? '<button type="button" class="btn bad" style="margin-top:12px" data-a="delmove">Óshiriw</button>' : ''}${foot()}`,
  going: () => `<h2>Házirgi jumıslarım</h2>${list(now(), j => jobCard(j, { day: 1 }))}${shut}`,
  cal(s) {
    const j = job(s.id); if (!j) return null; const head = `<h2>1 kún aldın eskertiw</h2><p style="margin-top:10px"><b>${esc(j.n)}</b>, ${esc(client(j.c).name)}<br>${dayOf(j)}</p>`;
    if (!j.h) return `${head}<p style="margin:14px 0 18px">Aldın saatın jazıń. Eskertiw bir kún aldın, sol saatta keledi.</p><button type="button" class="btn" data-a="new" data-v="fshoot" data-id="${esc(j.id)}">Saatın jazıw</button>${shut}`;
    const u = gcal(j), li = t => `<li><span>${t}</span></li>`, ol = (...t) => `<ol class="steps" style="padding:0;list-style:none">${t.map(li).join('')}</ol>`;
    return `${head}<p style="margin-top:14px">Jumıs Google Calendar ǵa ótedi, eskertiwdi sol jiberedi. Oǵan klienttiń atı, kúni, saatı hám ornı jazıladı, pul jazılmaydı.</p>
    ${PREVIEW ? '' : '<h3>Avtomat</h3><p style="margin-bottom:12px">Bir ret sazlaysız, keyin hár jumıs kalendarǵa ózi túsedi.</p><button type="button" class="btn" data-a="new" data-v="fgcal">Avtomat jiberiwdi qosıw</button><h3>Yamasa hár jumıstı qolda jiberiw</h3>'}
    <details class="once"${db.jobs.some(calSent) ? '' : ' open'}><summary>Bir ret sazlap qoyıń</summary>${ol('<b>Google Calendar</b> baǵdarlamasın ashıń. Eskertiwge ruqsat sorasa, <b>«Разрешить»</b> di basıń', 'Joqarıda shep jaqtaǵı <b>≡</b> belgisin, soń eń tómendegi <b>«Настройки»</b> di basıń', 'Óz kalendarıńızdı saylań', '<b>«Добавить ещё одно уведомление»</b> di basıp, <b>1 день</b> di saylań')}</details>
    ${PREVIEW ? '<div class="note" style="margin:16px 0 0">Kórip shıǵıw nusqasında bul túyme islemeydi. Ol telefonǵa ornatılǵan baǵdarlamada isleydi.</div>' : `<p style="margin-top:16px"><b>Hár jumısta</b></p>${ol('Tómendegi túymeni basıń', 'Ashılǵan jerde <b>«Сохранить»</b> dı basıń')}<a class="btn soft" data-a="cal" href="${esc(u.app)}">Google Calendar dı ashıw</a><p class="sub" style="margin:16px 0 8px">Hesh nárse ashılmasa:</p><a class="btn soft" data-a="cal" href="${esc(u.web)}" target="_blank" rel="noopener noreferrer">Brauzerde ashıw</a>`}${shut}`;
  },
  fgcal(s) {
    const li = (t, x = '') => `<li><span>${t}${x}</span></li>`;
    return `<h2>Google Calendar ǵa avtomat</h2><p style="margin-top:10px">Bir ret sazlaysız. Keyin Esap ta saqlanǵan hár túsirilim kalendarǵa ózi túsedi, eskertiw 1 kún aldın keledi. Klienttiń atı, kúni, saatı hám ornı ótedi, pul ótpeydi.</p>
    <ol class="steps" style="padding:0;list-style:none">${li('Kodtı kóshirip alıń. Onı hesh kimge jibermeń.', `<button type="button" class="btn soft" style="margin-top:10px" data-a="gcopy">Kodtı kóshirip alıw</button><span id="copybox"></span>`)}${li('<b>Safari</b> de <b>script.new</b> dep jazıp ashıń hám Google ǵa kiriń')}${li('Ondaǵı tekstti óshirip, kodtı qoyıń. Soń disketa belgisin basıń')}${li('<b>«Начать развертывание»</b>, soń <b>«Новое развертывание»</b> di basıń')}${li('Shesterenkanı basıp, <b>«Веб-приложение»</b> ni saylań. <b>«У кого есть доступ»</b> degende <b>«Все»</b> bolsın. Soń <b>«Начать развертывание»</b>')}${li('<b>«Предоставить доступ»</b> ti basıp, óz akkauntıńızdı saylań. Google eskertse: <b>«Дополнительно»</b>, soń <b>«Перейти на страницу»</b>')}${li('<b>«URL веб-приложения»</b> di kóshirip, tómenge qoyıń')}</ol>
    ${inp(s.f, 'u', 'URL веб-приложения', 'inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="https://script.google.com/…/exec"')}${err(s)}${s.wait ? '<p class="sub" role="status" style="margin-top:12px">Tekserip atırman…</p>' : ''}${foot('Qosıw')}`;
  },
  costs() {
    const m = month(ym);
    return `<h2>${monthName(ym)} shıǵınları</h2>${parts(m.costs)}<h3>Hámmesi</h3>${list(m.costs, costRow)}${shut}`;
  },
  fclient: s => `<h2>${s.id ? 'Klientti ózgertiw' : 'Jańa klient'}</h2>${inp(s.f, 'name', 'Atı', 'autocapitalize="words" enterkeyhint="done"')}${inp(s.f, 'phone', 'Telefonı', 'type="tel" placeholder="+998"')}${area(s.f, 'note', 'Eskertpe')}${err(s)}${foot()}`,
  fkind: s => `<h2>${s.id ? 'Jumıs túrin ózgertiw' : 'Jańa jumıs túri'}</h2>${inp(s.f, 'n', 'Atı', 'enterkeyhint="done"')}${cashInp(s.f, 'p', 'Bahası, so’m')}<p class="sub" style="margin-top:10px">Aldın jazılǵan jumıslardıń bahası ózgermeydi.</p>${err(s)}${s.id ? '<button type="button" class="btn bad" style="margin-top:12px" data-a="delitem">Óshiriw</button>' : ''}${foot()}`,
  fplan: s => `<h2>${s.id ? 'Paketti ózgertiw' : 'Jańa paket túri'}</h2><div class="pair">${inp(s.f, 'n', 'Atı', 'enterkeyhint="done"')}${inp(s.f, 'q', 'Video sanı', 'inputmode="numeric"')}</div>${cashInp(s.f, 'p', 'Bahası, so’m')}<p class="sub" style="margin-top:10px">Aldın ashılǵan paketlerdiń bahası ózgermeydi.</p>${err(s)}${s.id ? '<button type="button" class="btn bad" style="margin-top:12px" data-a="delitem">Óshiriw</button>' : ''}${foot()}`,
  backup: () => `<h2>Nusqa saqlaw</h2><p style="margin:10px 0 18px">Nusqada barlıq klientler, jumıslar, pullar hám shıǵınlar bar. Onı Telegramdaǵı <b>Saved Messages</b> ke yamasa <b>Files</b> qa saqlań. Basqa adamǵa jibermeń.</p><div class="stack">${PREVIEW ? '' : '<button type="button" class="btn" data-a="sharefile">Fayl etip saqlaw</button>'}<button type="button" class="btn${PREVIEW ? '' : ' soft'}" data-a="copy">Tekst etip kóshirip alıw</button></div><div id="copybox"></div>${shut}`,
  restore: s => `<h2>Nusqadan qaytarıw</h2><p style="margin:10px 0 0">Saqlanǵan fayldı saylań yamasa kóshirilgen tekstti qoyıń.</p><div class="f"><label class="btn soft" for="file">Fayl saylaw</label><input id="file" type="file" style="position:absolute;opacity:0;width:1px;height:1px"></div>${area(s.f, 'text', 'Nusqa teksti')}${err(s)}${s.got ? `<div class="note" style="margin:16px 0 0"><b>Nusqada:</b> ${s.got.clients.length} klient, ${s.got.jobs.length} jumıs, ${s.got.costs.length} shıǵın.<br><b>Házir:</b> ${db.clients.length} klient, ${db.jobs.length} jumıs, ${db.costs.length} shıǵın.<br>Házirgi jazıwlardıń ornına nusqa qoyıladı.</div>` : ''}${foot(s.got ? 'Almastırıw' : 'Tekseriw')}`,
  wipe: s => `<h2>Barlıq jazıwdı óshiriw</h2><p style="margin:10px 0 18px">${db.clients.length} klient, ${db.jobs.length} jumıs hám ${db.costs.length} shıǵın óshedi${G.u ? ', Google Calendar ǵa jiberilgen túsirilimler de óshedi' : ''}. Bahalarıńız qaladı. Aldın nusqa saqlap alıń.</p><div class="stack"><button type="button" class="btn" data-a="open" data-v="backup">Nusqa saqlaw</button>${sureBtn(s, 'wipe', 'Óshiriw', 'Anıq óshiriw ushın jáne basıń')}</div>${shut}`,
  install: () => { const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return `<h2>Ekranǵa ornatıń</h2><p style="margin-top:10px">Esap telefonıńızda baǵdarlama bolıp turadı hám internetsiz de ashıladı.</p><ol class="steps" style="padding:0;list-style:none">${ios ? `<li><span>Usı betti <b>Safari</b> de ashıń</span></li><li><span><b>Share</b> ${ic('share')} túymesin basıń. Kórinbese, aldın Safari dıń menyusın basıń: <b>≡</b> yamasa <b>•••</b></span></li><li><span><b>Add to Home Screen</b> ${ic('addbox')} ti saylań</span></li><li><span><b>Open as Web App</b> qosıwlı tursın, keyin <b>Add</b> ti basıń</span></li>` : `<li><span>Brauzerdiń <b>⋮</b> menyusın ashıń</span></li><li><span><b>Install app</b> yamasa <b>Add to Home screen</b> ti basıń</span></li>`}</ol><p><b>Jazıwlardı ekrandaǵı belgiden ashıp jazıń.</b> Bul jerde jazılǵanı ornatılǵan baǵdarlamaǵa ótpeydi.</p><div class="foot"><button type="button" class="btn soft" data-a="back">Ornatpay kóriw</button>${askInstall ? '<button type="button" class="btn" data-a="install">Ornatıw</button>' : ''}</div>`; }
};
let askInstall = null;

/* values a form opens with */
function blank(v, id, c) {
  const j = id && job(id), t = today();
  if (v === 'fshoot') return j ? { c: client(j.c).name, n: j.n, d: j.u ? '' : j.d, h: j.h, l: j.l, p: j.p || '', pk: j.pk, e: j.e, m: j.m } : { c: c ? client(c).name : '', n: '', d: '', h: '', l: '', p: '', a: '', b: '', pk: '', e: '', m: '' };
  if (v === 'fpack') { const o = db.plans[0] || { n: '', p: '', q: 6 }; return j ? { c: client(j.c).name, n: j.n, d: j.d, e: j.e, q: j.q, p: j.p || '', m: j.m } : { c: '', n: o.n, d: t, e: nextMonthDay(t), q: o.q, p: o.p, a: '', b: '', m: '' }; }
  if (v === 'fgcal') return { u: '' };
  if (v === 'fpay') return { j: id || '', a: '', b: '', d: t };
  if (v === 'fpurse') { const w = purse(), v = x => x.now < 0 ? '' : String(x.now); return { a: w ? v(w.cash) : '', k: w?.split ? v(w.card) : '' }; }
  if (v === 'fmove') { const x = db.moves.find(o => o.id === id); return x ? { a: x.a, b: x.b ? '1' : '', d: x.d } : { a: '', b: '', d: t }; }
  if (v === 'fcost') { const x = db.costs.find(o => o.id === id); return x ? { n: x.n, a: x.a, b: x.b ? '1' : '', d: x.d, m: x.m } : { n: '', a: '', b: '', d: t, m: '' }; }
  if (v === 'fclient') { const x = id ? client(id) : {}; return { name: x.name || '', phone: x.phone || '', note: x.note || '' }; }
  if (v === 'fkind' || v === 'fplan') { const x = db[v === 'fkind' ? 'kinds' : 'plans'].find(o => o.id === id) || {}; return { n: x.n || '', p: x.p || '', q: x.q || '' }; }
  return { text: '' };
}
const first = f => toNum(f.a) ? [{ id: uid(), a: toNum(f.a), d: today(), n: typed(), ...(f.b ? { b: 1 } : {}) }] : [];
function useClient(name) {
  const n = String(name).trim().replace(/\s+/g, ' ').slice(0, 200); let c = db.clients.find(c => norm(c.name) === norm(n));
  if (!c) db.clients.push(c = { id: uid(), name: n, phone: '', note: '' }); else delete c.ex;
  return c.id;
}
/* each returns an error text, or nothing when saved */
const submits = {
  fgcal(s) {
    const u = gurl(s.f.u); if (s.wait) return ' '; if (!G.k) return 'Aldın kodtı kóshirip, Google ǵa qoyıń.'; if (!u) return /\/dev/.test(s.f.u) ? 'Bul sınaw linki. /exec penen pitetuǵın linkti qoyıń.' : 'Link https://script.google.com penen baslanıp, /exec penen pitiwi kerek.';
    s.wait = 1; gpost(u, {}).then(r => {
      s.wait = 0; if (!stack.includes(s)) return;
      if (r.ok) { G.u = u; G.e = ''; keepG(); stack = []; drawSheet(); draw(); toast('Qosıldı. Endi jumıslar kalendarǵa ózi túsedi'); sync(); return; }
      s.err = r.e === 'key' ? 'Google daǵı kod eski yamasa ózgergen. Kodtı qayta kóshirip qoyıń.' : navigator.onLine === false ? 'Internet joq. Internet shıqqanda qayta basıń.' : r.e === 'net' || r.e === 'addr' ? 'Juwap kelmedi. «У кого есть доступ» degende «Все» turǵanın hám ruqsat berilgenin tekseriń.' : 'Kalendar ashılmadı. Ruqsattı qayta beriń.'; if (top() === s) drawSheet(true);
    }); return ' ';
  },
  fshoot(s) {
    const f = s.f; if (!f.c.trim()) return 'Klienttiń atın jazıń.'; let id = s.id;
    change(() => {
      const o = { c: useClient(f.c), n: f.n.trim() || 'Túsirilim', h: f.h, l: f.l.trim(), p: f.pk ? 0 : toNum(f.p), pk: f.pk, e: isDate(f.e) ? f.e : '', m: f.m.trim() };
      if (id) { const j = job(id); Object.assign(j, o); if (isDate(f.d)) { j.d = f.d; delete j.u; } else j.u = 1; delete j.ex; }
      else db.jobs.push({ id: id = uid(), t: 's', st: 0, q: 0, k: 0, ...o, d: isDate(f.d) ? f.d : today(), ...(isDate(f.d) ? {} : { u: 1 }), pay: f.pk ? [] : first(f) });
    });
    const j = job(id); if (calBtn(j) && j.cal !== calKey(j)) toast('Saqlandı', 'Eskertiw qoyıw', () => { hush(); open({ v: 'cal', id }); }); else toast('Saqlandı');
  },
  fpack(s) {
    const f = s.f, q = Math.min(200, toNum(f.q)); if (!f.c.trim()) return 'Klienttiń atın jazıń.'; if (!q) return 'Video sanın jazıń.'; if (!isDate(f.d)) return 'Baslanatuǵın kúnin saylań.';
    change(() => {
      const o = { c: useClient(f.c), n: f.n.trim() || 'Paket', d: f.d, e: isDate(f.e) ? f.e : '', q, p: toNum(f.p), m: f.m.trim() };
      if (s.id) { const j = job(s.id); Object.assign(j, o); j.k = Math.min(j.k, q); delete j.ex; }
      else db.jobs.push({ id: uid(), t: 'p', h: '', l: '', st: 0, k: 0, pk: '', ...o, pay: first(f) });
    }, 'Saqlandı');
  },
  fpay(s) {
    const f = s.f, a = toNum(f.a), j = job(f.j); if (!a) return 'Summanı jazıń.'; if (!isDate(f.d)) return 'Kúnin saylań.';
    change(() => { let p = j.pay.find(x => x.id === f.pid); if (!p) j.pay.push(p = { id: uid(), n: typed() }); p.a = a; p.d = f.d; f.b ? p.b = 1 : delete p.b; }, f.pid ? 'Saqlandı' : a >= owed(f) && j.p ? 'Pulın tolıq berdi' : 'Jazıldı', true);
  },
  fpurse(s) {
    const { a, k } = s.f, w = purse(); if (w ? a === '' : a === '' && k === '') return 'Naqt puldı jazıń. Pul bolmasa, 0 jazıń.'; if (k === '' && db.card) return 'Kartadaǵı puldı jazıń. Pul bolmasa, 0 jazıń.';
    const at = typed(), count = v => ({ a: toNum(v), d: today(), t: at });       // a sum left as it was keeps its history
    change(() => { if (!w || toNum(a) !== w.cash.now) db.purse = count(a); if (k !== '' && (!db.card || toNum(k) !== w.card.now)) db.card = count(k); delete db.purse.ex; if (db.card) delete db.card.ex; }, 'Jazıldı', true);
  },
  fmove(s) {
    const f = s.f, a = toNum(f.a); if (!a) return 'Summanı jazıń.'; if (!isDate(f.d)) return 'Kúnin saylań.';
    change(() => { let m = db.moves.find(x => x.id === s.id); if (!m) db.moves.push(m = { id: uid(), w: typed() }); Object.assign(m, { a, d: f.d }); f.b ? m.b = 1 : delete m.b; delete m.ex; }, 'Jazıldı', true);
  },
  fclient(s) {
    const f = s.f, n = f.name.trim().replace(/\s+/g, ' '); if (!n) return 'Klienttiń atın jazıń.';
    if (db.clients.some(c => c.id !== s.id && norm(c.name) === norm(n))) return 'Bunday atlı klient bar.';
    change(() => { const o = { name: n, phone: f.phone.trim(), note: f.note.trim() }, c = db.clients.find(c => c.id === s.id); if (c) { Object.assign(c, o); delete c.ex; } else db.clients.push({ id: uid(), ...o }); }, 'Saqlandı');
  },
  fcost(s) {
    const f = s.f, a = toNum(f.a); if (!a) return 'Summanı jazıń.'; if (!isDate(f.d)) return 'Kúnin saylań.';
    change(() => { const o = { n: f.n.trim() || 'Basqa shıǵın', a, d: f.d, m: f.m.trim() }, x = db.costs.find(c => c.id === s.id); let c = x; if (x) { Object.assign(x, o); delete x.ex; } else db.costs.push(c = { id: uid(), ...o, w: typed() }); f.b ? c.b = 1 : delete c.b; }, 'Shıǵın jazıldı', true);
  },
  fkind: s => item(s, 'kinds'), fplan: s => item(s, 'plans'),
  restore(s) {
    if (s.got) { const g = s.got; change(() => { db = g; }, 'Nusqa qaytarıldı', true); return; }
    try { const x = JSON.parse(s.f.text.trim()); s.got = x && x.app === 'esap' ? clean(x.data) : null; } catch { s.got = null; }
    return s.got ? ' ' : 'Bul Esap nusqası emes yamasa tolıq kóshirilmegen.';
  }
};
function item(s, key) {
  const f = s.f, q = Math.min(200, toNum(f.q)); if (!f.n.trim()) return 'Atın jazıń.'; if (key === 'plans' && !q) return 'Video sanın jazıń.';
  change(() => { const o = { n: f.n.trim(), p: toNum(f.p), ...(key === 'plans' ? { q } : {}) }, x = db[key].find(i => i.id === s.id); x ? Object.assign(x, o) : db[key].push({ id: uid(), ...o }); }, 'Saqlandı');
}
const pack = () => JSON.stringify({ app: 'esap', v: 1, saved: new Date().toISOString(), data: db });
const marked = () => { meta.saved = Date.now(); save(); draw(); };

const save_ = file => { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); };
/* Google Calendar's own "new event" form, filled in: the app on the phone, or its page. Moments go in world time (Z), because the account's zone may differ from the phone's.
   A link can't carry an alert: that comes from the calendar's own setting (1 day before), set once. No sums in here. */
function gcal(j) {
  const a = local(j.d); a.setHours(...j.h.split(':')); const z = t => new Date(t).toISOString().replace(/[-:]|\.\d+/g, ''), q = o => Object.entries(o).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  const o = { action: 'TEMPLATE', text: j.n + ': ' + client(j.c).name, dates: z(a) + '/' + z(+a + 72e5), ...(j.l ? { location: j.l } : {}) };
  return { app: 'googlecalendar://render?' + q(o), web: 'https://calendar.google.com/calendar/render?' + q({ ...o, ctz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Samarkand' }) };
}

/* ---------- drawing ---------- */
function draw() {
  $('#main').innerHTML = pages[tab]();
  document.querySelectorAll('.tabs [data-a=tab]').forEach(b => b.dataset.v === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
}
let cameFrom = null;
function drawSheet(still) {
  let html = null;
  while (stack.length && (html = sheets[stack.at(-1).v](stack.at(-1))) === null) stack.pop();   // the entry it showed is gone
  const veil = $('#veil'), old = $('#sheet'), y = still && old ? old.scrollTop : 0, open = stack.length > 0;
  document.body.classList.toggle('lock', open); $('#main').inert = $('.tabs').inert = open; veil.hidden = !open;
  if (!open) { veil.innerHTML = ''; cameFrom?.isConnected && cameFrom.focus({ preventScroll: true }); cameFrom = null; return; }
  const s = stack.at(-1), tag = s.f && !(s.v === 'fpay' && !job(s.f.j)) ? 'form' : 'div';
  veil.innerHTML = `<${tag} id="sheet" class="sheet${still ? ' still' : ''}" role="dialog" aria-modal="true" tabindex="-1" ${tag === 'form' ? 'novalidate' : ''}>${html}</${tag}>`;
  const el = $('#sheet'), h = el.querySelector('h2'); h.id = 'shead'; el.setAttribute('aria-labelledby', 'shead'); el.scrollTop = y; if (!still) el.focus({ preventScroll: true });
}
const open = s => { if (!stack.length) cameFrom = document.activeElement; stack.push(s); drawSheet(); };
const back = () => { stack.pop(); drawSheet(); };
const top = () => stack.at(-1);

const live = s => { if ($('#rest')) $('#rest').innerHTML = rest({ ...s.f, id: s.id }); if ($('#after')) $('#after').innerHTML = after(s.f, s.id); };   // the sums under a field follow the typing

/* ---------- taps ---------- */
const act = {
  tab: d => { tab = d.v; find = ''; draw(); scrollTo(0, 0); },
  mon: d => { ym = addMonth(ym, +d.n); draw(); document.querySelector(`[data-a=mon][data-n="${d.n}"]`)?.focus({ preventScroll: true }); },
  filt: d => { filt = d.v; draw(); }, undo: () => undo && undo(), back,
  add: () => open({ v: 'add' }), job: d => open({ v: 'job', id: d.id }), client: d => open({ v: 'client', id: d.id }), open: d => open({ v: d.v, id: d.id }),
  delmove() { const id = top().id; change(() => { db.moves = db.moves.filter(m => m.id !== id); }, 'Óshirildi', true); back(); draw(); },
  how(d) { top().f.b = d.v; drawSheet(true); },
  editpay(d) { const j = job(top().id), p = j.pay.find(x => x.id === d.id); open({ v: 'fpay', id: d.id, f: { j: j.id, pid: d.id, a: p.a, b: p.b ? '1' : '', d: p.d } }); },
  new(d) { if (top()?.v === 'add') stack.pop(); open({ v: d.v, id: d.v === 'fpay' ? undefined : d.id, f: blank(d.v, d.id, d.c) }); },
  st(d) { const j = job(top().id), n = +d.n; change(() => { j.st = n; }); drawSheet(true); draw(); const p = n === 2 && j.pk && job(j.pk); if (p && active(p)) toast('Paketke de jazayıq pa?', '+1 video', () => act.step({ id: p.id, n: 1 })); },
  step(d) { const j = job(d.id); const k = Math.max(0, Math.min(j.q, j.k + +d.n)); if (k === j.k) return; change(() => { j.k = k; }, k === j.q ? 'Paket tolıq tapsırıldı' : `${client(j.c).name}: ${k}/${j.q} video`, true); draw(); drawSheet(true); },
  renew() { const j = job(top().id); const id = uid(); change(() => db.jobs.push({ ...j, id, d: nextMonthDay(j.d), e: j.e ? nextMonthDay(j.e) : '', k: 0, pay: [], m: j.m, ex: undefined }), 'Jańa paket ashıldı', true); delete job(id).ex; save(); draw(); stack.pop(); open({ v: 'job', id }); },
  deljob() { const id = top().id; change(() => { db.jobs = db.jobs.filter(j => j.id !== id); for (const j of db.jobs) if (j.pk === id) j.pk = ''; }, 'Óshirildi', true); back(); draw(); },
  delpay() { const f = top().f, j = job(f.j); change(() => { j.pay = j.pay.filter(p => p.id !== f.pid); }, 'Óshirildi', true); back(); draw(); },
  delclient() { const s = top(); if (s.sure !== 'delclient') { s.sure = 'delclient'; return drawSheet(true); } change(() => { db.jobs = db.jobs.filter(j => j.c !== s.id); db.clients = db.clients.filter(c => c.id !== s.id); }, 'Klient óshirildi', true); stack = []; drawSheet(); draw(); },
  delitem() { const s = top(), k = s.v === 'fkind' ? 'kinds' : 'plans'; change(() => { db[k] = db[k].filter(o => o.id !== s.id); }, 'Óshirildi', true); back(); draw(); },
  delcost() { const id = top().id; change(() => { db.costs = db.costs.filter(c => c.id !== id); }, 'Shıǵın óshirildi', true); back(); draw(); },
  usex(d) { top().f.n = d.id; drawSheet(true); },
  wipe() { const s = top(); if (s.sure !== 'wipe') { s.sure = 'wipe'; return drawSheet(true); } change(() => { db.jobs = []; db.clients = []; db.costs = []; db.moves = []; db.purse = db.card = null; }, 'Barlıq jazıw óshirildi', true); stack = []; drawSheet(); draw(); },
  noex() { change(() => { if (db.purse?.ex) db.purse = db.card = null; if (db.card?.ex) db.card = null; db.moves = db.moves.filter(m => !m.ex); db.costs = db.costs.filter(c => !c.ex); db.jobs = db.jobs.filter(j => !j.ex); const used = new Set(db.jobs.map(j => j.c)); db.clients = db.clients.filter(c => !c.ex || used.has(c.id)); for (const c of db.clients) delete c.ex; const ids = new Set(db.jobs.map(j => j.id)); for (const j of db.jobs) if (!ids.has(j.pk)) j.pk = ''; }, 'Mısallar óshirildi', true); draw(); scrollTo(0, 0); },
  addex() { change(() => examples(db)); tab = 'home'; draw(); scrollTo(0, 0); },
  usec(d) { top().f.c = client(d.id).name; drawSheet(true); },
  usek(d) { const o = db.kinds.find(k => k.id === d.id), f = top().f; f.n = o.n; if (o.p) f.p = o.p; else if (db.kinds.some(k => k.p === toNum(f.p))) f.p = ''; drawSheet(true); },
  usep(d) { const o = db.plans.find(k => k.id === d.id); Object.assign(top().f, { n: o.n, p: o.p, q: o.q }); drawSheet(true); },
  usej(d) { top().f.j = d.id; drawSheet(); },
  full() { const f = top().f; f.a = owed(f); drawSheet(true); }, half() { const f = top().f; f.a = Math.round(owed(f) / 2); drawSheet(true); },
  thou(d) { const f = top().f, n = toNum(f[d.v]); if (n && n < 1e8) { f[d.v] = n * 1000; $('#i-' + d.v).value = nf(f[d.v]); live(top()); } },
  copy() { const t = pack(); const ok = () => { marked(); toast('Kóshirildi. Telegramǵa barıp qoyıń'); }, no = () => { $('#copybox').innerHTML = '<label class="f"><span>Tekstti basıp turıp, hámmesin kóshirip alıń</span><textarea readonly rows="4"></textarea></label>'; const a = $('#copybox textarea'); a.value = t; a.focus(); a.select(); };
    try { navigator.clipboard.writeText(t).then(ok, no); } catch { no(); } },
  cal() { const j = job(top().id); setTimeout(() => { change(() => { j.cal = calKey(j); }); }, 0); },       // the link itself opens the calendar; the sheet stays for the second link
  gcopy() { const t = gscript(), no = () => { $('#copybox').innerHTML = '<textarea readonly rows="4" style="margin-top:10px" aria-label="Kod"></textarea>'; const a = $('#copybox textarea'); a.value = t; a.focus(); a.select(); };
    try { navigator.clipboard.writeText(t).then(() => toast('Kod kóshirildi. Endi Safari de script.new dı ashıń'), no); } catch { no(); } },
  gsend() { G.e = ''; draw(); sync(); },
  goff() { G.u = G.e = ''; keepG(); draw(); toast('Toqtatıldı. Kalendardaǵı jumıslar ornında qaladı'); },
  async sharefile() {
    const name = `esap-nusqa-${today()}.txt`, file = new File([pack()], name, { type: 'text/plain' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); marked(); toast('Nusqa saqlandı'); } catch (e) { if (e.name !== 'AbortError') down(); } } else down();
    function down() { save_(file); marked(); toast('Fayl júklendi'); }
  },
  async install() { const p = askInstall; askInstall = null; if (p) { p.prompt(); await p.userChoice.catch(() => 0); } back(); }
};
addEventListener('click', e => {
  if (e.target.id === 'veil') { if (!top()?.f) back(); return; }        // a half-filled form is not lost by a stray tap
  const b = e.target.closest('[data-a]'); if (b) act[b.dataset.a](b.dataset);
});
addEventListener('keydown', e => { if (e.key === 'Escape' && stack.length) back(); if (e.key === 'Tab' && stack.length) { const a = [...$('#sheet').querySelectorAll('button,input,textarea,a')].filter(x => x.offsetParent), i = document.activeElement; if (e.shiftKey ? i === a[0] || i.id === 'sheet' : i === a.at(-1)) { e.preventDefault(); a.at(e.shiftKey ? -1 : 0).focus(); } } });
addEventListener('input', e => {
  const i = e.target;
  if (i.id === 'find') { find = i.value; $('#plist').innerHTML = peopleList(); return; }
  const s = top(); if (!s?.f) return;
  if (i.dataset.pk) { s.f.pk = i.checked ? i.dataset.pk : ''; $('#packs').innerHTML = packBox(s.f); $('#prices').hidden = !!s.f.pk; return; }
  if (!i.name) return;
  if ('cash' in i.dataset) {                      // keeps the caret in place while spaces come and go
    const after = i.value.slice(i.selectionStart).replace(/\D/g, '').length, d = digits(i.value); s.f[i.name] = d; i.value = d ? nf(d) : '';
    let p = i.value.length, n = after; while (n > 0 && p > 0) if (/\d/.test(i.value[--p])) n--; i.setSelectionRange(p, p); live(s); return;
  }
  s.f[i.name] = i.value; if (i.name === 'd') live(s);
  if (s.v === 'restore') s.got = null;
  if (i.name === 'c') { $('#hints').innerHTML = clientHints(s.f); if (s.v === 'fshoot') { $('#packs').innerHTML = packBox(s.f); $('#prices').hidden = !!s.f.pk; } }
  if (i.name === 'd' && s.v === 'fshoot') $('#same').innerHTML = sameDay(s.f, s.id);
});
addEventListener('change', async e => {
  if (e.target.id !== 'file' || !e.target.files[0]) return;
  const s = top(); try { s.f.text = (await e.target.files[0].text()).slice(0, 2e7); } catch { s.f.text = ''; }
  const r = submits.restore(s); s.err = s.got ? '' : r; drawSheet(true); $('#sheet').scrollTop = 1e6;
});
addEventListener('submit', e => {
  e.preventDefault(); const s = top(), r = submits[s.v](s);
  if (r) { s.err = r.trim(); drawSheet(true); $('#sheet .err, #sheet .note')?.scrollIntoView({ block: 'center' }); return; }
  s.v === 'restore' ? stack = [] : stack.pop(); drawSheet(); draw();
});
addEventListener('storage', e => { if (e.key === KEY) { db = load() || db; draw(); drawSheet(true); } });
/* the sheet stays above the phone's keyboard, so Saqlaw can always be reached */
window.visualViewport?.addEventListener('resize', () => {
  const v = visualViewport, up = v.scale < 1.05 && innerHeight - v.height > 120, veil = $('#veil');
  veil.style.cssText = up ? `top:${v.offsetTop}px;bottom:auto;height:${v.height}px` : '';
  if (up) document.activeElement?.closest?.('#sheet') && document.activeElement.scrollIntoView({ block: 'center' });
});
let seen = today(); document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== seen) { if (ym === seen.slice(0, 7)) ym = today().slice(0, 7); seen = today(); draw(); } });

addEventListener('online', () => sync());
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });

/* ---------- start ---------- */
draw();
if (PREVIEW) {                                   // a new version of the preview keeps what was being typed
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ tab, ym, filt, stack: stack.map(s => ({ ...s, got: null })) }));
  const back = d => { if (!d || !pages[d.tab]) return; ({ tab, ym, filt, stack } = d); draw(); drawSheet(); };
  hot?.ready ? hot.ready(back) : back(hot?.data);
} else {
  /* a new version loads itself: looked for at every return to the app, shown once nothing is open, being typed or waiting to be undone */
  const sw = navigator.serviceWorker; let had = !!sw?.controller, reg, looked = Date.now();
  sw?.register('sw.js').then(r => { reg = r; }).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden && reg && Date.now() - looked > 6e4) { looked = Date.now(); reg.update().catch(() => {}); } });
  sw?.addEventListener('controllerchange', () => {
    if (!had) { had = true; return; }
    const t = setInterval(() => { if (stack.length || gbusy || find || !$('#toast').hidden || !canSave) return; clearInterval(t); try { sessionStorage.setItem('esap-tab', tab); } catch {} location.reload(); }, 500);
  });
  try { const t = sessionStorage.getItem('esap-tab'); sessionStorage.removeItem('esap-tab'); if (pages[t] && t !== tab) { tab = t; draw(); } } catch {}
  navigator.storage?.persist?.().catch(() => {});
  const home = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); askInstall = e; if (top()?.v === 'install') drawSheet(true); });
  if (!home) open({ v: 'install' });
  sync();
}
}
