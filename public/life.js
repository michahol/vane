/* Vane's offline life. Pure local logic, no AI service. The same file runs in the Worker (so he lives while nobody is watching)
   and in the browser (fallback catch-up when the site has no shared storage). */
(function (root) {
  const LOTTYPES = ['tower', 'park', 'club', 'theatre', 'statue'];
  const MOODS = ['restless', 'proud', 'wistful', 'scheming', 'manic', 'weary', 'hopeful'];
  const AVE = ['on Fifth Avenue', 'on Broadway', 'on Park Avenue', 'on Lexington', 'on Madison', 'in the Bowery', 'on Canal Street', 'on Wall Street', 'on Seventh Avenue', 'down by the Battery', 'on Hudson Street', 'on Mercer Street'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const NAMES = {
    tower: [['Vane', 'Meridian', 'Aurum', 'Sovereign', 'Continental', 'Apex'], ['Tower', 'Building', 'Plaza', 'Spire']],
    park: [['Little', 'Quiet', 'Vane', 'Hollow', 'Lantern', 'Fountain'], ['Park', 'Gardens', 'Green', 'Square']],
    club: [['Blue', 'Midnight', 'Velvet', 'Golden', 'Copper', 'Vane'], ['Room', 'Club', 'Lounge', 'Cellar']],
    theatre: [['Grand', 'Royal', 'Vane', 'Starlight', 'Majestic', 'Paramount'], ['Theatre', 'Playhouse', 'Palace', 'Opera House']],
    statue: [['The Unknown', 'The Man in Blue', 'The Great', 'Monument to', 'The Magnate'], ['Magnate', 'Gentleman', 'Founder', 'Benefactor']]
  };
  const genName = (t) => { const N = NAMES[t]; return N ? pick(N[0]) + ' ' + pick(N[1]) : ''; };
  const WHY = {
    tower: ['The skyline looked unfinished. He found that personally insulting.', 'A tower. Because ambition should have a postcode.'],
    park: ['Even a tycoon needs somewhere to sit and lose an argument with a pigeon.', 'The city wanted a little green. So did he.'],
    club: ['He heard a trumpet in his head and decided the street owed it a room.', 'A jazz club. The night was too quiet to be trusted.'],
    theatre: ['He wanted somewhere his name would look right in lights.', 'A stage, for a man who suspects he once had an audience.'],
    statue: ['He wanted to be remembered in metal, since he cannot be remembered in his own mind.', 'A statue of somebody important. He is fairly sure it is him.'],
    airship: ['The sky was empty, and that bothered him.', 'He wanted to see the city the way a man of his stature should.'],
    searchlights: ['He wanted the night to look for something. Preferably him.', 'Searchlights, so the sky could help with the investigation.']
  };
  const AMBS = [
    { id: 'skyline', text: 'Raise three towers and own the skyline', need: { tower: 3 } },
    { id: 'culture', text: 'Build a theatre and a jazz club worthy of his name', need: { theatre: 1, club: 1 } },
    { id: 'monument', text: 'Put up a statue so the city remembers him', need: { statue: 1 } },
    { id: 'green', text: 'Give the city a park to forgive it for the towers', need: { park: 1 } },
    { id: 'sky', text: 'Fill the night sky with an airship and searchlights', need: { airship: 1, searchlights: 2 } },
    { id: 'self', text: 'Remember who he was. Just once.', need: null }
  ];
  const ACTS = [
    ['read the evening paper at a newsstand', 'a headline that could be about him'],
    ['ate a hot dog on the corner', 'mustard on the lapel, which he took as a sign'],
    ['sat on a bench arguing with a pigeon', 'the pigeon appeared to win'],
    ['rang a stranger from a phone booth', 'they hung up'],
    ['paced the block trying to remember', 'lap after lap, nothing'],
    ['got his shoes shined', 'the shoeshine boy did not recognise him either'],
    ['stood in the road shouting that he was important', 'a cab honked back'],
    ['practised his signature on a napkin', 'it was bigger the last time, he is sure'],
    ['danced alone under a streetlamp', 'it went rather well'],
    ['shadowboxed in an alley', 'he still has it, whatever it was'],
    ['conducted an imaginary orchestra from a fire escape', 'the strings were flat'],
    ['bought flowers for nobody', 'for somebody, then, he decided'],
    ['stared at his reflection in a shop window', 'a handsome face and no name to go with it'],
    ['kicked a can the length of a block', 'a goal, by his count'],
    ['counted lit windows', 'lost count at three hundred']
  ];
  const FLASH = ['a long table and a room that stood when he entered', 'a gold pen and a contract that had his name on it, unreadable', 'a black car and a driver who knew where to go', 'cameras, hundreds of them, all pointed at him', 'a ringing phone he used to ignore', 'a view from the very top of something'];
  const THOUGHTS = {
    restless: ['I am overdue for something enormous.', 'The city is quiet. Suspiciously quiet.', 'Somebody should be doing something. It might as well be me.'],
    proud: ['Look at this skyline. Mine, I think.', 'A man builds what he cannot remember, and calls it legacy.', 'Not bad for a man with no name.'],
    wistful: ['I keep almost remembering her name. Or his. Or the company.', 'I used to matter more than this. I am nearly certain.', 'Rain on the avenue and somebody missing from it.'],
    scheming: ['If I buy the right corner, the rest follows.', 'There is a deal in this city with my name on it. I just need the name.', 'Build first. Explain later.'],
    manic: ['Everything, now. All of it, tonight.', 'I know who I am. No. Wait. It went.', 'More towers. More lights. More everything.'],
    weary: ['Even tycoons are allowed a bench.', 'I walked the whole city and found nothing but myself.', 'Perhaps tomorrow.'],
    hopeful: ['Something is coming back to me. I can feel it.', 'Today feels like a day for remembering.', 'The next building will do it. It always feels like the next one.']
  };
  const have = (built) => { const c = {}; (built || []).forEach((b) => { c[b.type] = (c[b.type] || 0) + 1; }); return c; };
  const done = (amb, c) => !amb.need || Object.keys(amb.need).every((k) => (c[k] || 0) >= amb.need[k]);
  function fresh(now) { return { mood: 'restless', fix: .3, ambition: null, thought: 'Where was I?', lastTick: now, log: [], stats: { acts: 0, flashes: 0, builds: 0, goals: 0 }, wantTs: 0 }; }
  function log(L, ts, k, t) { L.log.unshift({ ts, k, t }); if (L.log.length > 160) L.log.length = 160; }
  function chooseAmbition(L, built, now) {
    const c = have(built);
    const open = AMBS.filter((a) => a.need && !done(a, c));
    if (!open.length || Math.random() < .12) { L.ambition = { id: 'self', text: AMBS[5].text, since: now, progress: 0 }; return; }
    const a = pick(open); L.ambition = { id: a.id, text: a.text, since: now, progress: 0 };
  }
  function progress(L, built) {
    const a = AMBS.find((x) => x.id === L.ambition.id);
    if (!a || !a.need) return clamp(L.ambition.progress || 0, 0, .97);
    const c = have(built); const ks = Object.keys(a.need);
    return ks.reduce((s, k) => s + Math.min(1, (c[k] || 0) / a.need[k]), 0) / ks.length;
  }
  function pickBuild(S, L) {
    const c = have(S.built), a = AMBS.find((x) => x.id === L.ambition.id);
    let wants = a && a.need ? Object.keys(a.need).filter((k) => (c[k] || 0) < a.need[k]) : [];
    if (!wants.length) wants = LOTTYPES.concat(['airship', 'searchlights']);
    const prefs = S.prefs || {};
    wants = wants.map((t) => ({ t, w: Math.max(.2, 1 + (prefs[t] || 0) * .4) }));
    let r = Math.random() * wants.reduce((s, x) => s + x.w, 0), t = wants[0].t;
    for (const x of wants) { r -= x.w; if (r <= 0) { t = x.t; break; } }
    if (LOTTYPES.indexOf(t) >= 0) {
      const free = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => !S.built.some((b) => b.lot === i));
      const gene = S.mind && S.mind.genes && S.mind.genes[t] ? Object.assign({}, S.mind.genes[t]) : undefined;
      if (!free.length) {
        const old = S.built.filter((b) => b.lot >= 0);
        if (!old.length || Math.random() > .5) return null;
        const tgt = pick(old), nt = pick(LOTTYPES.filter((x) => x !== tgt.type));
        return { lot: tgt.lot, type: nt, name: genName(nt), gene: S.mind && S.mind.genes && S.mind.genes[nt] ? Object.assign({}, S.mind.genes[nt]) : undefined, replace: tgt.type };
      }
      return { lot: pick(free), type: t, name: genName(t), gene };
    }
    if (t === 'airship') return c.airship ? null : { lot: -1, type: 'airship' };
    if (t === 'searchlights') return (c.searchlights || 0) >= 4 ? null : { lot: -1, type: 'searchlights' };
    return null;
  }
  /* Advance his life from L.lastTick to now. Mutates S.life, S.built. Returns the new log entries. */
  function advance(S, now) {
    if (!S.life) S.life = fresh(now);
    const L = S.life; if (!S.built) S.built = [];
    const gap = 6 * 60 * 1000, max = 40;
    let span = clamp(now - L.lastTick, 0, 36 * 3600 * 1000);
    let n = Math.min(max, Math.floor(span / gap));
    const out = [];
    refresh(S, now);
    for (let i = 1; i <= n; i++) {
      const ts = L.lastTick + i * (span / n);
      if (Math.random() < .25) L.mood = pick(MOODS);
      const r = Math.random();
      if (r < .1) {
        const b = pickBuild(S, L);
        if (b) {
          if (b.replace) { S.built = S.built.filter((x) => x.lot !== b.lot); }
          const rep = b.replace; delete b.replace; S.built.push(b); L.stats.builds++;
          const nice = { tower: 'a tower', park: 'a park', club: 'a jazz club', theatre: 'a theatre', statue: 'a statue', airship: 'an airship', searchlights: 'a searchlight' }[b.type];
          out.push({ ts, k: 'build', t: (rep ? 'Tore down the ' + rep + ' and built ' : 'Built ') + nice + (b.name ? ', "' + b.name + '"' : '') + '. ' + pick(WHY[b.type]) });
          L.thought = pick(THOUGHTS[L.mood]);
          L.ambition.progress = progress(L, S.built);
          const a = AMBS.find((x) => x.id === L.ambition.id);
          if (a && a.need && done(a, have(S.built))) { L.stats.goals++; out.push({ ts: ts + 1, k: 'goal', t: 'Achieved his ambition: ' + a.text.toLowerCase() + '. It did not tell him who he was.' }); L.fix = clamp(L.fix + .08, 0, 1); chooseAmbition(L, S.built, ts); }
        }
      } else if (r < .2) {
        L.stats.flashes++; L.fix = clamp(L.fix + .05, 0, 1);
        out.push({ ts, k: 'flash', t: 'Had a flash of memory: ' + pick(FLASH) + '. It dissolved before he could read it.' });
      } else if (r < .3) {
        L.thought = pick(THOUGHTS[L.mood]);
        out.push({ ts, k: 'thought', t: 'Mood: ' + L.mood + '. "' + L.thought + '"' });
      } else {
        const a = pick(ACTS); L.stats.acts++;
        L.fix = clamp(L.fix + (Math.random() - .5) * .04, .05, .95);
        out.push({ ts, k: 'act', t: cap(a[0]) + ' ' + pick(AVE) + ': ' + a[1] + '.' });
      }
    }
    L.lastTick = now;
    out.forEach((e) => { L.log.unshift(e); });
    if (L.log.length > 160) L.log.length = 160;
    if (L.ambition && L.ambition.id !== 'self') L.ambition.progress = progress(L, S.built);
    else if (L.ambition) L.ambition.progress = clamp((L.ambition.progress || 0) + n * .004, 0, .97);
    return out;
  }
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  /* Notice finished ambitions (including ones finished by a visitor's live session) and pick the next one. */
  function refresh(S, now) {
    if (!S.life) return [];
    const L = S.life, out = []; now = now || Date.now();
    if (!L.ambition) chooseAmbition(L, S.built || [], now);
    const a = AMBS.find((x) => x.id === L.ambition.id);
    if (a && a.need && done(a, have(S.built))) {
      L.stats.goals++; L.fix = clamp(L.fix + .08, 0, 1);
      const e = { ts: now, k: 'goal', t: 'Achieved his ambition: ' + a.text.toLowerCase() + '. It did not tell him who he was.' };
      L.log.unshift(e); out.push(e); chooseAmbition(L, S.built, now);
    }
    L.ambition.progress = progress(L, S.built || []);
    return out;
  }
  const needs = (id) => { const a = AMBS.find((x) => x.id === id); return a && a.need ? a.need : null; };
  const api = { advance, fresh, refresh, needs, MOODS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VaneLife = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
