import VaneLife from '../public/life.js';
// GET/POST /api/world — the shared city: builds, diary and everything Vane has learned, stored in Workers KV. No AI service involved.
const WANTS = ['tower', 'park', 'club', 'theatre', 'statue', 'airship', 'fireworks', 'searchlights'];
const CAP = { airship: 1, searchlights: 4 };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, n) : '');

const blank = () => ({ built: [], diary: [], prefs: {}, counts: {}, mind: null, visitors: {}, life: null });
async function load(env) {
  const raw = await env.VANE_KV.get('world');
  return raw ? Object.assign(blank(), JSON.parse(raw)) : blank();
}
const save = (env, w) => env.VANE_KV.put('world', JSON.stringify(w));
const pub = (w) => ({ built: w.built, diary: w.diary, prefs: w.prefs, counts: w.counts, mind: w.mind, life: w.life, now: Date.now() });
// Vane keeps living while nobody is watching: catch his life up to now (cron hourly, and lazily on any request).
async function live(env, w, force) {
  const now = Date.now();
  if (!w.life) { w.life = VaneLife.fresh(now); VaneLife.advance(w, now); await save(env, w); }
  if (force || now - w.life.lastTick > 10 * 60 * 1000) { VaneLife.advance(w, now); await save(env, w); }
  return w;
}
const n01 = (v, lo, hi) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0);
const TYPES = ['tower', 'park', 'club', 'theatre', 'statue'];
function cleanGene(g) {
  if (!g || typeof g !== 'object') return undefined;
  const o = {};
  Object.keys(g).slice(0, 8).forEach((k) => { if (/^[a-z]{1,8}$/.test(k)) o[k] = n01(g[k], 0, 1); });
  return o;
}
// What Vane has learned: design averages, per-mood values, name-word scores, picked-up vocabulary.
function cleanMind(m) {
  if (!m || typeof m !== 'object') return null;
  const out = { genes: {}, sig: {}, base: {}, q: {}, words: {}, lex: {}, exp: Math.min(99999, parseInt(m.exp, 10) || 0) };
  TYPES.forEach((t) => {
    if (m.genes && m.genes[t]) out.genes[t] = cleanGene(m.genes[t]);
    if (m.sig && typeof m.sig[t] === 'number') out.sig[t] = n01(m.sig[t], 0, 1);
    if (m.base && typeof m.base[t] === 'number') out.base[t] = n01(m.base[t], -3, 3);
  });
  for (let c = 0; c < 5; c++) {
    if (m.q && m.q[c]) { out.q[c] = {}; WANTS.forEach((w) => { if (typeof m.q[c][w] === 'number') out.q[c][w] = n01(m.q[c][w], -3, 3); }); }
  }
  Object.entries(m.words || {}).slice(0, 80).forEach(([k, v]) => { if (/^[A-Za-z]{2,14}$/.test(k) && typeof v === 'number') out.words[k] = n01(v, -2, 2); });
  Object.entries(m.lex || {}).slice(0, 80).forEach(([k, v]) => {
    if (/^[a-z]{4,14}$/.test(k) && v && typeof v === 'object') { const o = {}; WANTS.forEach((w) => { if (typeof v[w] === 'number') o[w] = n01(v[w], -2, 2); }); out.lex[k] = o; }
  });
  return out;
}
const cleanName = (n) => str(n, 18).replace(/[^\p{L}\p{N} .'-]/gu, '').trim() || 'visitor';

async function allow(env, ip) {
  const min = Math.floor(Date.now() / 60000);
  const k = `wl:${ip}:${min}`;
  const n = parseInt((await env.VANE_KV.get(k)) || '0', 10);
  if (n >= 60) return false;
  await env.VANE_KV.put(k, String(n + 1), { expirationTtl: 120 });
  return true;
}

async function onRequestGet({ env }) {
  if (!env.VANE_KV) return json({ ok: false, error: 'no-kv' }, 503);
  const w = await live(env, await load(env));
  return json({ ok: true, world: pub(w) });
}

async function onRequestPost({ request, env }) {
  if (!env.VANE_KV) return json({ ok: false, error: 'no-kv' }, 503);
  let b;
  try { b = await request.json(); } catch { return json({ ok: false }, 400); }
  if (!(await allow(env, request.headers.get('cf-connecting-ip') || 'unknown'))) return json({ ok: false, error: 'rate' }, 429);
  const w = await live(env, await load(env));

  if (b.action === 'claim') {
    const type = b.type, lot = parseInt(b.lot, 10);
    if (!WANTS.includes(type)) return json({ ok: false }, 400);
    let claimed = false;
    if (lot >= 0 && lot < 8) {
      if (!w.built.some((x) => x.lot === lot)) { w.built.push({ lot, type, gene: cleanGene(b.gene), name: str(b.name, 40) }); claimed = true; }
    } else if (CAP[type] && w.built.filter((x) => x.lot === -1 && x.type === type).length < CAP[type]) {
      w.built.push({ lot: -1, type }); claimed = true;
    }
    if (claimed) await save(env, w);
    return json({ ok: true, claimed, world: pub(w) });
  }

  if (b.action === 'sync') {
    const prefs = {}, counts = {};
    WANTS.forEach((k) => {
      if (b.prefs && typeof b.prefs[k] === 'number' && isFinite(b.prefs[k])) prefs[k] = Math.max(-3, Math.min(3, b.prefs[k]));
      if (b.counts && Number.isInteger(b.counts[k])) counts[k] = Math.max(0, Math.min(999, b.counts[k]));
    });
    w.prefs = prefs; w.counts = counts;
    if (w.life && typeof b.fix === 'number') w.life.fix = n01(b.fix, 0, 1);
    const mind = cleanMind(b.mind); if (mind) w.mind = mind;
    (Array.isArray(b.diary) ? b.diary : []).slice(0, 6).forEach((e) => {
      const id = str(e && e.id, 24);
      if (!id || w.diary.some((d) => d.id === id)) return;
      w.diary.push({ id, ts: Math.min(Date.now(), parseInt(e.ts, 10) || Date.now()), t: str(e.t, 12), text: str(e.text, 240), code: str(e.code, 120) });
    });
    w.diary.sort((a, c) => c.ts - a.ts); w.diary = w.diary.slice(0, 60);
    await save(env, w);
    return json({ ok: true });
  }

  if (b.action === 'visit') {
    const name = cleanName(b.name), key = name.toLowerCase();
    const v = w.visitors[key] || { name, visits: 0, notes: [] };
    v.visits += 1; v.last = Date.now(); w.visitors[key] = v;
    const keys = Object.keys(w.visitors);
    if (keys.length > 300) keys.sort((a, c) => w.visitors[a].last - w.visitors[c].last).slice(0, keys.length - 300).forEach((k) => delete w.visitors[k]);
    await save(env, w);
    return json({ ok: true, visitor: { visits: v.visits, notes: v.notes } });
  }

  if (b.action === 'remember') {
    const key = cleanName(b.name).toLowerCase(), note = str(b.note, 120);
    if (w.visitors[key] && note) { w.visitors[key].notes = w.visitors[key].notes.concat(note).slice(-5); await save(env, w); }
    return json({ ok: true });
  }

  return json({ ok: false, error: 'unknown-action' }, 400);
}


export default {
  async scheduled(event, env, ctx) {
    if (!env.VANE_KV) return;
    ctx.waitUntil((async () => { await live(env, await load(env), true); })());
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/world') {
      if (request.method === 'GET') return onRequestGet({ env });
      if (request.method === 'POST') return onRequestPost({ request, env });
      return new Response('Method not allowed', { status: 405 });
    }
    return env.ASSETS.fetch(request);
  },
};
