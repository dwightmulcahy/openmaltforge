// Browser scenarios for the brew log, the real-time brew run and the Tools screen (upstream 6.16).
// Kept apart from e2e.js so upstream changes to that file merge cleanly.

async function toolsScreen(page, check) {
  for (const imperial of [false, true]) {
    const r = await page.evaluate(async imperial => {
      const E = S.kv.equip,
        keep = JSON.stringify(E.units || {}),
        out = { bad: [], empty: [], tools: 0 };
      if (imperial) E.units = { ...(E.units || {}), temp: '°F', poids: 'Livre (lb)', carbo: 'g/L', dens: 'Plato (°P)' };
      const sample = { d: 1.05, t: 20, v: 20, k: 5, co: 2.4, n: 3 };
      const special = {
        'abv.fg': 1.01, 'dens.t': 1.06, 'refr.bi': 12, 'refr.bf': 6, 'starter.spk': 1, 'starter.sg': 1.036, 'tun.t0': 75, 'tun.t5': 70, 'infus.t0': 55, 'infus.t1': 67, 'infus.tb': 98, 'strike.tc': 67
      };
      const set = (el, v) => {
        if (el.type === 'checkbox') el.checked = v;
        else el.value = v;
        el.dispatchEvent(new Event(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', { bubbles: true }));
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      show('calcs');
      for (const [cat, , , ids] of C2CATS) {
        document.querySelector(`[data-ocat="${cat}"]`).click();
        for (const id of ids) {
          const T = C2TOOLS[id];
          if (!T) continue;
          out.tools++;
          if (T.conv) {
            T.conv.forEach((u, i) => {
              const el = document.querySelector(`[data-cv="${id}:${i}"]`);
              if (!el) return;
              set(el, '10');
              const others = [...document.querySelectorAll(`[data-cv^="${id}:"]`)].map(x => x.value);
              if (others.some(v => v === '' || !isFinite(+v))) out.bad.push(id + ':' + i + '=' + others);
              set(el, '');
            });
            continue;
          }
          for (const f of T.f || []) {
            const el = document.querySelector(`[data-c2="${id}.${f[0]}"]`);
            if (!el) continue;
            if (f[2] === 's') for (const [o] of f[4]) set(el, o);
            else if (f[2] === 'hop') set(el, '0');
            else if (f[2] === 'c') (set(el, true), set(el, false));
            else if (f[2] === 'date') set(el, '2026-01-01');
            else set(el, String(c2Shown(f, special[id + '.' + f[0]] ?? sample[f[2]] ?? 3)));
          }
          /* second pass: first option of each list, box ticked, target gravity below the current one */
          const seen = new Set(),
            read = () => {
              for (const [k] of T.r || []) {
                const t = document.getElementById(`c2-${id}-${k}`).textContent;
                if (/NaN|undefined|Infinity/.test(t)) out.bad.push(id + '.' + k + '=' + t);
                if (t !== '-' && t !== '') seen.add(k);
              }
            };
          read();
          for (const f of T.f || []) {
            const el = document.querySelector(`[data-c2="${id}.${f[0]}"]`);
            if (el && f[2] === 's') set(el, f[4][0][0]);
            else if (el && f[2] === 'c') set(el, true);
            else if (el && id === 'dens' && f[0] === 't') set(el, String(c2Shown(f, 1.04)));
          }
          read();
          for (const [k] of T.r || []) if (!seen.has(k)) out.empty.push(id + '.' + k);
        }
        document.querySelector('#oback').click();
      }
      out.back = !!document.querySelector('.ocats');
      E.units = JSON.parse(keep);
      Object.keys(C2).forEach(k => delete C2[k]);
      return out;
    }, imperial);
    check(
      `Tools (${imperial ? 'imperial, Plato' : 'metric'}): every tool accepts input and produces every result`,
      r.tools === 17 && r.back && !r.bad.length && !r.empty.length,
      JSON.stringify(r)
    );
  }
  const known = await page.evaluate(() => {
    const set = (sel, v) => {
      const el = document.querySelector(sel);
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    show('calcs');
    document.querySelector('[data-ocat="gen"]').click();
    set('[data-c2="abv.og"]', '1.050');
    set('[data-c2="abv.fg"]', '1.010');
    const abv = document.getElementById('c2-abv-abv').textContent;
    const starter = [starterVol(100, 200, 100), starterVol(1e9, 1, 1), starterVol(200, 100, 100)];
    Object.keys(C2).forEach(k => delete C2[k]);
    return { abv, starter, hydro: hydroK(15.6), psi: carbPsi(38, 2.5) };
  });
  check(
    'Tools: reference values (ABV of 1.050 to 1.010, hydrometer at 60 °F, carbonation pressure, starter limits)',
    /^5[.,][23]/.test(known.abv) &&
      Math.abs(known.hydro - 1) < 0.002 &&
      Math.abs(known.psi - 11.3) < 0.8 &&
      known.starter[0] === 0 &&
      Number.isNaN(known.starter[1]) &&
      known.starter[2] > 0,
    JSON.stringify(known)
  );
}

async function brewSheet(page, check, wait) {
  const r = await page.evaluate(async () => {
    const o = {},
      w = ms => new Promise(r => setTimeout(r, ms)),
      q = s => document.querySelector(s),
      click = s => q(s).click(),
      set = (s, v, ev = 'input') => {
        const el = q(s);
        el.value = v;
        el.dispatchEvent(new Event(ev, { bubbles: true }));
      };
    window.__brews = brList().length;
    const R = S.kv.recipe,
      malt = S.malts[0].name,
      hop = S.hops[0].name;
    R.malts = [{ n: malt, g: 5000 }];
    R.hops = [
      { n: hop, g: 20, t: 60, use: 'Ébullition' },
      { n: hop, g: 10, t: 0, use: 'Whirlpool' },
      { n: hop, g: 10, t: 0, use: 'First Wort' },
      { n: hop, g: 15, t: 90, use: 'Dry hop' }
    ];
    R.yeasts = [{ n: S.yeasts[0].name, g: 11 }];
    show('conception');
    click('#brew');
    await w(100);
    const B = BRSW.b,
      rec = () => S.kv.recipe;
    o.created = CURSCR === 'brassin' && brList().length === window.__brews + 1;
    /* identity, seeding, conditioning */
    set('[data-bk="ver"]', '0');
    o.badVersion = B.ver !== 0;
    set('[data-bk="ver"]', '7');
    set('[data-bk="statut"]', B.statut);
    set('[data-by="lot"]', 'L1');
    set('[data-by="t"]', '19');
    set('[data-bc="vol"]', '18');
    set('[data-bn="next"]', 'more hops');
    for (const k of ['sg', 'co2', 'bout', 'futs']) if (q(`[data-bc="${k}"]`)) (set(`[data-bc="${k}"]`, '3'), set(`[data-bc="${k}"]`, ''), set(`[data-bc="${k}"]`, '2'));
    o.identity = B.ver === 7 && rec().lev.lot === 'L1' && rec().lev.t === 19 && rec().cond.vol === 18 && rec().next === 'more hops';
    /* used quantities and lots */
    set('[data-bq="malts:0"]', '4.5', 'change');
    set('[data-bl="malts:0:lot"]', 'M42');
    set('[data-bl="hops:0:a"]', '12.5');
    o.used = rec().malts[0].g === 4500 && rec().malts[0].p === 5000 && rec().malts[0].lot === 'M42' && rec().hops[0].a === 12.5;
    /* extra ingredient, added then removed */
    for (const k of ['hops:' + hop, 'malts:' + malt]) {
      const t = k.split(':')[0],
        n = rec()[t].length;
      click('#bradd');
      set('#bradsel', k, 'change');
      const added = rec()[t].length === n + 1;
      click(`[data-bidel="${t}:${n}"]`);
      o['extra ' + t] = added && rec()[t].length === n;
    }
    /* fermentation measurements and additions */
    for (const [i, d, g, t] of [[0, '2026-01-02', '1.050', '20'], [1, '2026-01-05', '1.020', '21'], [2, '2026-01-09', '1.010', '19']]) {
      click('#bmadd');
      set(`[data-bm="${i}:d"]`, d);
      set(`[data-bm="${i}:g"]`, g);
      set(`[data-bm="${i}:t"]`, t);
      set(`[data-bm="${i}:n"]`, 'note ' + i);
    }
    o.curve = document.querySelectorAll('#brcurve circle.pg').length === 3 && document.querySelectorAll('#brcurve circle.pt').length === 3;
    click('[data-bmdel="2"]');
    o.measureDeleted = rec().mes.length === 2 && rec().mes[1].n === 'note 1';
    click('#baadd');
    set('[data-ba="0:n"]', hop);
    set('[data-ba="0:q"]', '30');
    o.addition = rec().add2[0].n === hop && rec().add2[0].q === 30;
    click('[data-badel="0"]');
    o.additionDeleted = !rec().add2.length;
    /* timeline rows: preparation before the start, and one with a duration */
    for (const [i, k, m, d] of [[0, 'Prep', '-10', '5'], [1, 'Stir', '20', '10'], [2, 'Extra', '30', '']]) {
      click('#bcadd');
      for (const [f, v] of [['k', k], ['m', m], ['d', d]]) set(`#brchr [data-ci="${i}"][data-cf="${f}"]`, v);
    }
    brFiche();
    const order = () => rec().chrono.map(x => x.k).join();
    const cm = [...document.querySelectorAll('#brchr [data-cm]')].find(b => b.dataset.cm === '2:-1');
    if (cm) cm.click();
    o.moved = !cm || order() === 'Prep,Extra,Stir';
    const ix = rec().chrono.findIndex(x => x.k === 'Extra');
    click(`#brchr [data-cdel="${ix}"]`);
    o.timeline = order() === 'Prep,Stir' && rec().chrono[1].d === 10;
    /* gravity samples */
    click('#bpadd');
    set('#brprl [data-ci="0"][data-cf="m"]', '15');
    window.__bcManual = true;
    click('#bpmany');
    await w(50);
    click('.bcdlg .ok');
    o.sampleValidation = !!q('.bcdlg') && !q('.bcdlg .nbmsg').hidden;
    for (const [k, v] of [['m', 20], ['n', 2], ['i', 10]]) q(`.bcdlg [data-k="${k}"]`).value = v;
    click('.bcdlg .ok');
    await w(100);
    window.__bcManual = false;
    o.samples = rec().prel.map(x => x.m).join() === '15,20,30';
    return o;
  });
  check('Brew sheet: identity, quantities, measurements, additions, timeline and samples are recorded', Object.values(r).every(Boolean), JSON.stringify(r));
  const list = await page.evaluate(async () => {
    const o = {},
      w = ms => new Promise(r => setTimeout(r, ms)),
      q = s => document.querySelector(s);
    q('#brnewv').click();
    await w(100);
    o.version = brList().length === window.__brews + 2 && brList().at(-1).ver > 7;
    q('#brback').click();
    o.list = CURSCR === 'brassins';
    for (const s of [...document.querySelectorAll('[data-brs]')].map(e => e.dataset.brs)) {
      q(`[data-brs="${s}"]`).click();
      const a = SORT.brassins.d;
      q(`[data-brs="${s}"]`).click();
      if (SORT.brassins.c !== s || SORT.brassins.d === a) o['sort ' + s] = false;
    }
    const f = q('[data-brf]');
    if (f) {
      const key = f.dataset.brf;
      f.value = 'zzz-none';
      f.dispatchEvent(new Event('input', { bubbles: true }));
      o.filtered = !document.querySelector('tr[data-bro]');
      if (q('#brfclr')) q('#brfclr').click();
      else {
        q(`[data-brf="${key}"]`).value = '';
        q(`[data-brf="${key}"]`).dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    const view = S.kv.equip.brview;
    q('#brview').click();
    o.cards = !!q('.brcard, .bcard, [data-bro]');
    if (q('#brsortdir')) {
      const d = SORT.brassins.d;
      q('#brsortdir').click();
      o.direction = SORT.brassins.d !== d;
    }
    if (q('#brsortsel')) {
      const sel = q('#brsortsel');
      sel.value = sel.options[0].value;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      o.sortSelect = SORT.brassins.c === sel.options[0].value;
    }
    q('#brview').click();
    S.kv.equip.brview = view;
    brassinsScreen();
    q(`[data-brsh="${window.__brews}"]`).click();
    o.sheet = CURSCR === 'sheet' && BRSW.b === brList()[window.__brews];
    show('brassins');
    q(`[data-bro="${window.__brews}"]`).click();
    q('#brlbl').click();
    o.labels = CURSCR === 'labels';
    show('brassins');
    await brDelete(window.__brews + 1);
    o.deleted = brList().length === window.__brews + 1;
    brOpen(brList()[window.__brews]);
    return o;
  });
  check('Brew list: versions, sorting, filter, cards, sheet, labels and deletion', Object.values(list).every(Boolean), JSON.stringify(list));
  await wait(100);
}

async function brewRun(page, check, wait) {
  const opened = await page.evaluate(async () => {
    window.__beeps = 0;
    const node = () => ({
      connect(x) { return x; },
      frequency: {},
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      start() { window.__beeps++; },
      stop() {}
    });
    window.__audio = window.AudioContext;
    window.AudioContext = function () {
      return { currentTime: 0, state: 'suspended', destination: node(), createOscillator: node, createGain: node, resume() { this.state = 'running'; }, close() {} };
    };
    document.querySelector('#brrun').click();
    await new Promise(r => setTimeout(r, 300));
    return { open: !!BRRUN, paused: !BRRUN.run, start: BRRUN.s, svg: !!document.querySelector('#brrsvg') };
  });
  check('Brew run: opens paused at the first preparation step', opened.open && opened.paused && opened.start === -600 && opened.svg, JSON.stringify(opened));

  const box = await page.locator('.brrcurve').boundingBox();
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const span = () => page.evaluate(() => [BRRUN.za, BRRUN.zb]);
  const s0 = await span();
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -300);
  await wait(150);
  const s1 = await span();
  await page.mouse.down();
  await page.mouse.move(x - 80, y, { steps: 4 });
  await page.mouse.up();
  await wait(150);
  const s2 = await span();
  await page.mouse.dblclick(x, y);
  await wait(150);
  const s3 = await span();
  const full = await page.evaluate(() => [BRRUN.pl.T0, BRRUN.pl.T]);
  check(
    'Brew run: wheel zooms, dragging pans, double-click restores the full view',
    s1[1] - s1[0] < s0[1] - s0[0] && s2[0] > s1[0] && Math.abs(s2[1] - s2[0] - (s1[1] - s1[0])) < 0.01 && s3.join() === full.join(),
    JSON.stringify([s0, s1, s2, s3, full])
  );
  const pinch = await page.evaluate(async () => {
    const c = document.querySelector('.brrcurve'),
      b = c.getBoundingClientRect(),
      capture = c.setPointerCapture,
      ev = (t, id, px) => c.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: b.left + px, clientY: b.top + 20, button: 0, bubbles: true }));
    c.setPointerCapture = () => {};
    const a = BRRUN.zb - BRRUN.za;
    ev('pointerdown', 11, 300);
    ev('pointerdown', 12, 400);
    ev('pointermove', 12, 600);
    ev('pointerup', 12, 600);
    ev('pointermove', 11, 310);
    ev('pointercancel', 11, 310);
    c.setPointerCapture = capture;
    await new Promise(r => setTimeout(r, 100));
    const z = BRRUN.zb - BRRUN.za;
    brRunZoom(BRRUN.pl.T0, BRRUN.pl.T);
    return z < a && !c.classList.contains('drag');
  });
  check('Brew run: pinching zooms in', pinch);

  const run = await page.evaluate(async () => {
    const o = {},
      w = ms => new Promise(r => setTimeout(r, ms)),
      q = s => document.querySelector('#brrunv ' + s),
      click = s => q(s).click(),
      rec = () => BRRUN.b.recipe;
    /* clicking the first reminder starts the clock */
    await w(250);
    q('.brrrem').click();
    o.started = BRRUN.run && !!BRRUN.w0;
    click('#brrpause');
    o.paused = !BRRUN.run;
    click('#brrplay');
    await w(450);
    o.advances = BRRUN.s > -600;
    /* walk through every point, confirming temperatures and checking the 30 s countdown */
    let countdown = 0,
      hops = 0,
      reached = 0,
      guard = 0;
    while (BRRUN.s < BRRUN.pl.T * 60 - 1 && guard++ < 80) {
      const before = BRRUN.s;
      click('#brrfwd');
      brRunTick();
      if (!q('.brrcd').hidden) countdown++;
      if (!q('.brrhop:not(.brring)').hidden) hops++;
      if (!q('.brrok').hidden && guard % 2) {
        click('#brrok');
        reached++;
      }
      if (BRRUN.s <= before + 0.5) BRRUN.s = Math.min(BRRUN.pl.T * 60, BRRUN.s + 30);
    }
    o.finished = guard < 80;
    o.countdown = countdown > 0 && hops > 0;
    o.beeped = window.__beeps > 0;
    o.dated = !!rec().fait.z0;
    /* back to the start: later steps are no longer done */
    guard = 0;
    while (BRRUN.s > BRRUN.pl.T0 * 60 + 1 && guard++ < 80) click('#brrprev');
    o.rewound = guard < 80 && !rec().fait.z0;
    brRunState(false);
    /* a temperature confirmed early jumps to that point */
    BRRUN.ok = {};
    const reach = brRunReach();
    BRRUN.s = reach.rs + 1;
    brRunTick();
    o.waitButton = !q('.brrok').hidden;
    click('#brrok');
    o.jump = BRRUN.s >= Math.min(reach.s, reach.s - 30);
    /* journal: note, sample gravity, tick box */
    const type = (s, v) => {
      const el = q(s);
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    type('[data-jn]', 'a note');
    o.note = Object.values(rec().jnotes).includes('a note');
    type('[data-jn]', '');
    o.noteCleared = !Object.keys(rec().jnotes).length;
    type('[data-jn]', 'kept');
    type('[data-rp]', '1.045');
    o.sample = rec().prel.some(p => Math.abs(p.g - 1.045) < 1e-6);
    const box = q('tr[data-c] [data-brk]');
    for (const v of [true, false, true]) {
      box.checked = v;
      box.dispatchEvent(new Event('change', { bubbles: true }));
    }
    o.ticked = !!rec().fait[box.dataset.brk];
    o.journal = brJournal(rec()).some(l => /kept/.test(l)) && brJournal({}).length === 0;
    /* leave it running in the background, edit the brew, come back */
    click('#brrback');
    o.hidden = BRRUN.el.hidden;
    S.kv.recipe.chrono.push({ id: 'late', k: 'Late step', m: 25, d: '' });
    await w(500);
    o.refreshed = BRRUN.pl.st.some(s => s.id === 'clate');
    document.querySelector('#brrun').click();
    await w(50);
    o.shown = !BRRUN.el.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
    dispatchEvent(new Event('pagehide'));
    /* closed while running, then resumed at the real elapsed time */
    brRunState(true);
    const pos = BRRUN.s,
      b = BRRUN.b;
    brRunClose(true);
    o.saved = !BRRUN && !!b.run;
    b.run.w0 -= 60000;
    b.run.s = null;
    delete b.recipe.fait.z0;
    show('brassins');
    document.querySelector(`[data-brrun="${brList().indexOf(b)}"]`).click();
    await w(100);
    o.resumed = !!BRRUN && BRRUN.b === b && BRRUN.s > BRRUN.pl.T0 * 60 && isFinite(pos);
    return o;
  });
  check('Brew run: play, pause, step forward and back, countdowns, journal, background and resume', Object.values(run).every(Boolean), JSON.stringify(run));

  const end = await page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)),
      o = {},
      b = BRRUN.b;
    document.querySelector('#brrstop').click();
    await w(400);
    o.stopped = !BRRUN;
    if (BRRUN) brRunDrop();
    brOpen(b);
    window.__bcAuto = 'no';
    document.querySelector('#brrun').click();
    await w(400);
    window.__bcAuto = '';
    o.restarted = !!BRRUN;
    document.querySelector('#brrfin').click();
    await w(400);
    o.finished = b.statut === 'fini' || !!b.clos;
    if (BRRUN) brRunDrop();
    brOpen(b);
    o.locked = !b.clos || [...document.querySelectorAll('.brf input')].every(i => i.disabled);
    window.AudioContext = window.__audio;
    await brDelete(brList().indexOf(b));
    o.clean = brList().length === window.__brews;
    return o;
  });
  check('Brew run: stop, start again and finish; a finished brew is locked', Object.values(end).every(Boolean), JSON.stringify(end));
}

/* network mode is announced by a response header: the email button disappears, the export button stays */
async function networkMode(page, check, wait) {
  await page.route('**/api/etat', async r => {
    const res = await r.fetch();
    await r.fulfill({ response: res, headers: { ...res.headers(), 'x-openmaltforge-network': '1' } });
  });
  await page.reload();
  await page.waitForFunction(() => typeof READY !== 'undefined' && READY);
  const count = () =>
    page.evaluate(() => {
      if (!S.biblio.length) upsertRecipe();
      /* both views (table and cards) render their own buttons */
      const n = [0, 0];
      for (let v = 0; v < 2; v++) {
        show('biblio');
        n[0] += document.querySelectorAll('[data-bexp]').length;
        n[1] += document.querySelectorAll('[data-bmail]').length;
        document.getElementById('bview').click();
      }
      return n;
    });
  const net = await count();
  await page.unroute('**/api/etat');
  await page.reload();
  await page.waitForFunction(() => typeof READY !== 'undefined' && READY);
  const desktop = await count();
  check(
    'Network mode: the email button is hidden and export kept; both are shown on the desktop',
    net[0] > 0 && net[1] === 0 && desktop[0] > 0 && desktop[1] === desktop[0],
    JSON.stringify({ net, desktop })
  );
}

module.exports = async (page, { check, wait }) => {
  await networkMode(page, check, wait);
  await toolsScreen(page, check);
  await brewSheet(page, check, wait);
  await brewRun(page, check, wait);
};
