/* 6.16.0 — Brassins : journal de brassin et de fermentation.
   Un brassin = copie figée de la recette en cours (bouton « Brasser » de la Conception, qui déduit le stock), avec son
   numéro (année#rang), son statut, ses dates, les quantités réellement utilisées (lots, alpha réel), les paliers, volumes
   et densités réels (mêmes clés que la feuille de brassage : R.real), l'ensemencement, les mesures et ajouts datés de la
   fermentation, le conditionnement, l'analyse organoleptique et « À changer la prochaine fois ».
   La fiche, la feuille et les étiquettes d'un brassin travaillent sur sa recette : elle remplace un temps la recette en
   cours (brUse / brUnuse ; dbState envoie toujours la vraie recette en cours).
   Chargé avant app.js : utilise ses globales à l'appel. */
const BRST = [
  ['plan', 'Planifié'],
  ['brasse', 'Brassé'],
  ['ferm', 'En fermentation'],
  ['cond', 'Conditionné'],
  ['fini', 'Terminé']
];
const BRSTL = Object.fromEntries(BRST);
let BRADD = false /* 6.16.1 : liste d'ajout d'un ingrédient ouverte dans la fiche */,
  BRSW = null /* brassin ouvert : { orig: recette en cours, vol0: volume, b: brassin } */,
  BRKEEP = false /* show() suivant : garder le brassin ouvert (feuille, étiquettes du brassin) */,
  BROPEN = null; /* identifiant du dernier brassin ouvert (retour depuis la feuille / les étiquettes) */
const brList = () => S.brassins || (S.brassins = []);
const brById = id => brList().find(b => b.id === id);
const brOf = rid => (rid ? brList().filter(b => b.rid === rid) : []);
const brToday = () => new Date().toISOString().slice(0, 10);
function brLast(rid) {
  return brOf(rid).reduce((a, b) => (!a || String(b.recipe.date || '') >= String(a.recipe.date || '') ? b : a), null);
}
/* numéro du brassin : année de la date de brassage # rang parmi les brassins de cette année (date, puis ordre de création) */
function brNo(b) {
  const dt = x => String((x.recipe && x.recipe.date) || brToday()),
    y = dt(b).slice(0, 4),
    same = brList()
      .map((x, i) => ({ x, i }))
      .filter(o => dt(o.x).slice(0, 4) === y)
      .sort((p, q) => (dt(p.x) < dt(q.x) ? -1 : dt(p.x) > dt(q.x) ? 1 : p.i - q.i)),
    n = same.findIndex(o => o.x === b) + 1;
  return { y, n, code: y + '#' + n };
}
/* dates (et analyse) à afficher pour une recette : celles du brassin (recette d'un brassin) ou du dernier brassin */
function recDt(R) {
  R = R || S.kv.recipe;
  if (!R) return {};
  if (R.bid) return R;
  const b = R.id && brLast(R.id);
  return b ? b.recipe : {};
}
/* coche « Réalisé » de la Bibliothèque : au moins un brassin de la recette */
function brOk(rid) {
  const b = brLast(rid);
  return b ? `<span class="okc" title="Brassé le ${fd(b.recipe.date)}">✔</span>` : '';
}
function brUse(b) {
  if (BRSW && BRSW.b === b) return;
  brUnuse();
  BRSW = { orig: S.kv.recipe, vol0: S.kv.equip.vol, b };
  S.kv.recipe = b.recipe;
  if (b.vol) S.kv.equip.vol = b.vol;
  BROPEN = b.id;
}
function brUnuse() {
  if (!BRSW) return;
  S.kv.recipe = BRSW.orig;
  S.kv.equip.vol = BRSW.vol0;
  BRSW = null;
}
/* champs de l'en-tête du brassin (colonnes de la base) recopiés de sa recette */
function brSync(b) {
  const R = b.recipe;
  b.name = R.name || '';
  b.style = R.style || '';
  b.date = R.date || '';
  b.embou = R.embou || '';
}
/* 6.16.1 : numéro de version d'un brassin = rang parmi les brassins de sa recette (1 = premier), modifiable */
const brVerNext = rid => brOf(rid).reduce((a, x) => Math.max(a, +x.ver || 0), 0) + 1;
function brVerFix() {
  const L = brList(),
    todo = L.map((b, i) => ({ b, i }))
      .filter(o => !(+o.b.ver > 0))
      .sort((p, q) => {
        const a = String(p.b.recipe.date || ''),
          c = String(q.b.recipe.date || '');
        return a < c ? -1 : a > c ? 1 : p.i - q.i;
      });
  todo.forEach(o => (o.b.ver = o.b.rid ? brVerNext(o.b.rid) : 1));
  return todo.length;
}
const brId = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
function brMake(R, o) {
  const rec = JSON.parse(JSON.stringify(R)),
    id = brId();
  ['courNo', 'imp', 'impd'].forEach(k => delete rec[k]);
  rec.id = id;
  rec.bid = id;
  ['malts', 'hops', 'yeasts', 'ings', 'conso'].forEach(k => (rec[k] || []).forEach(x => (x.p = x.g)));
  const b = {
    id,
    rid: R.id || '',
    name: '',
    style: '',
    statut: 'plan',
    date: '',
    embou: '',
    vol: S.kv.equip.vol,
    recipe: rec
  };
  Object.assign(b, o || {});
  return b;
}
/* « Brasser » (Conception) : nouveau brassin « Planifié », date du jour, stock déduit, fiche ouverte */
function brNew() {
  const R = S.kv.recipe;
  if (!R) return;
  R.id = R.id || 'r' + Date.now().toString(36);
  const b = brMake(R, { ver: brVerNext(R.id) });
  ['stk', 'embou', 'org', 'real', 'fait', 'jnotes'].forEach(k => delete b.recipe[k]);
  /* 6.16.39 : Chronologie et prélèvements repris du dernier brassin créé (toutes recettes) ; densités et heures vides */
  const pv = brList()[brList().length - 1];
  ['chrono', 'prel'].forEach(k => {
    const L = (pv && pv.recipe && pv.recipe[k]) || [];
    if (L.length) b.recipe[k] = L.map((x, i) => ({ ...x, id: brId() + i, ...(k === 'prel' ? { g: '' } : {}) }));
  });
  b.recipe.date = brToday();
  const n = stockOut(b.recipe);
  brSync(b);
  brList().push(b);
  notify('stock', '✔ Brassin ' + brNo(b).code + ' créé : ' + n + ' composant(s) déduit(s) du stock', 'ok');
  saveNow();
  brUse(b);
  show('brassin');
}
/* 6.16.1 : « Nouvelle version » : nouveau brassin repris du brassin affiché (ingrédients, quantités utilisées, lots,
   alpha, ensemencement), version suivante, statut Planifié, date du jour, sans mesures ni dates ni analyse ; stock déduit */
function brNewVer() {
  const src = BRSW && BRSW.b;
  if (!src) return;
  const R = src.recipe,
    b = brMake(R, {
      rid: src.rid,
      ver: brVerNext(src.rid),
      vol: src.vol || S.kv.equip.vol
    }),
    L = ['malts', 'hops', 'yeasts', 'ings', 'conso'];
  L.forEach(k => (b.recipe[k] || []).forEach((x, i) => (x.p = ((R[k] || [])[i] || {}).p)));
  ['stk', 'embou', 'org', 'real', 'mes', 'add2', 'cond', 'next', 'notes', 'fait', 'jnotes'].forEach(k => delete b.recipe[k]);
  (b.recipe.prel || []).forEach(x => (x.g = '')); /* 6.16.35 : temps des prélèvements gardés, densités à mesurer */
  b.recipe.date = brToday();
  const n = stockOut(b.recipe);
  brSync(b);
  brList().push(b);
  notify(
    'stock',
    '✔ Brassin ' + brNo(b).code + ' — version ' + b.ver + ' créée : ' + n + ' composant(s) déduit(s) du stock',
    'ok'
  );
  saveNow();
  brUse(b);
  show('brassin');
}
/* migration 6.16.0 (une fois) : chaque recette déjà brassée (date de brassage) devient un brassin « Terminé » ;
   dates, analyse, valeurs réelles et déduction du stock passent au brassin */
function brMigrate() {
  const conv = (R, vol) => {
    const b = brMake(R, { statut: 'fini', vol: vol || S.kv.equip.vol });
    ['malts', 'hops', 'yeasts', 'ings', 'conso'].forEach(k => (b.recipe[k] || []).forEach(x => delete x.p));
    const O = b.recipe.org || {},
      rl = (b.recipe.real = b.recipe.real || {}),
      dt = v => String(+dV(parseFloat(v)).toFixed(dDec()));
    if (O.di && !isNaN(parseFloat(O.di)) && !rl.d_ferm) rl.d_ferm = dt(O.di);
    if (O.df && !isNaN(parseFloat(O.df)) && !rl.d_df) rl.d_df = dt(O.df);
    brSync(b);
    brList().push(b);
  };
  const strip = R => ['date', 'embou', 'org', 'stk', 'real'].forEach(k => delete R[k]);
  (S.biblio || []).forEach(e => {
    const R = e.recipe;
    if (!R || e.imp || R.imp || !R.date) return;
    conv(R, e.vol);
    strip(R);
  });
  /* recette en cours : brassin seulement si elle a vraiment été brassée (stock déduit ou date d'embouteillage) */
  const R = S.kv.recipe;
  if (R && R.date && !R.imp && !brOf(R.id).length && ((R.stk && R.stk.length) || R.embou)) conv(R);
  if (R && !R.imp) strip(R);
}
/* ---------- calculs du brassin (sa recette doit être la recette en cours : brUse) ---------- */
const brNum = v => {
  const x = parseFloat(String(v ?? '').replace(',', '.'));
  return isNaN(x) ? null : x;
};
/* densités saisies (unité affichée) → SG ; mesure de fermentation : SG en base */
const brSg = v => (brNum(v) == null ? null : +dIn(brNum(v)));
function brMes(R) {
  return (R.mes || []).filter(m => m.d || m.g !== '' || m.t !== '').slice();
}
function brDiDf(R) {
  const rl = R.real || {},
    O = R.org || {},
    last = brMes(R)
      .filter(m => m.g !== '' && m.g != null && !isNaN(m.g))
      .sort((a, b) => String(a.d || '').localeCompare(String(b.d || '')))
      .pop();
  const di = brSg(rl.d_ferm) ?? (O.di ? parseFloat(O.di) : null),
    df = brSg(rl.d_df) ?? (last ? +last.g : null) ?? (O.df ? parseFloat(O.df) : null);
  return { di, df };
}
/* valeurs prévues : quantités de la recette au moment de « Brasser » (x.p), pas les quantités réellement utilisées */
function brPlan(fn) {
  const R = S.kv.recipe,
    L = ['malts', 'hops', 'yeasts', 'ings', 'conso'],
    keep = L.map(k => (R[k] || []).map(x => x.g));
  L.forEach(k => (R[k] || []).forEach(x => x.p !== undefined && (x.g = x.p)));
  try {
    return fn();
  } finally {
    L.forEach((k, j) => (R[k] || []).forEach((x, i) => (x.g = keep[j][i])));
  }
}
function brCalc() {
  const R = S.kv.recipe,
    rl = R.real || {},
    { c, X } = brPlan(() => ({ c: compute(), X: sheetData() })),
    vol = k => (brNum(rl[k]) == null ? null : +vIn(brNum(rl[k]))),
    mpot = (R.malts || []).reduce((a, m) => {
      const d = find('malts', m.n);
      return a + (d ? ((+m.g || 0) / 1000) * (+d.potentiel || 0) : 0);
    }, 0),
    sg = recSugars(R),
    sMash = sg.filter(x => x.u === 'Empâtage').reduce((a, x) => a + x.L, 0),
    sOg = sg.filter(x => SUG_OG.includes(x.u)).reduce((a, x) => a + x.L, 0),
    { di, df } = brDiDf(R),
    dpre = brSg(rl.d_debeb),
    vpre = vol('v_debeb'),
    vferm = vol('v_ferm'),
    eff = (d, v, s) => (d && v && mpot > 0 ? (((d - 1) * 1000 * v - s) / mpot) * 100 : null);
  return {
    c,
    X,
    di,
    df,
    effM: eff(dpre, vpre, sMash),
    effG: eff(di, vferm, sOg),
    vferm,
    vfermP: X.V.ferm,
    att: di && df && di > 1 ? ((di - df) / (di - 1)) * 100 : null,
    abv: di && df ? (di - df) * 131.25 : null
  };
}
/* valeurs du brassin pour la liste et les cartes (sa recette prend un instant la place de la recette en cours) */
function brRow(b, i) {
  let k = {
    c: { og: 0, fg: 0, ebc: 0, abv: 0 },
    di: null,
    df: null,
    abv: null,
    effG: null
  };
  const sw = BRSW && BRSW.b === b;
  try {
    k = sw ? brCalc() : withRec({ recipe: b.recipe, vol: b.vol || S.kv.equip.vol }, brCalc);
  } catch (e) {}
  return {
    i,
    b,
    k,
    no: brNo(b),
    ver: +b.ver || 1,
    name: b.recipe.name || b.name || '',
    style: b.recipe.style || b.style || '',
    statut: tx(BRSTL[b.statut] || BRSTL.plan),
    date: b.recipe.date || '',
    ogp: k.c.og,
    og: k.di,
    fg: k.df,
    abv: k.abv,
    eff: k.effG
  };
}
/* ---------- écran « Brassin » : liste ou cartes (fond ambré) ---------- */
const BRC = ['name', 'ver', 'no', 'style', 'statut', 'date', 'ogp', 'og', 'fg', 'abv', 'eff'],
  BRNUM = { ver: 1, ogp: 1, og: 1, fg: 1, abv: 1, eff: 1 };
function brassinsScreen() {
  const E = S.kv.equip,
    cv = E.brview === 'cards',
    F = FLT.brassins || (FLT.brassins = {}),
    so = SORT.brassins || (SORT.brassins = { c: 'date', d: -1 }),
    BRL = {
      name: 'Nom',
      ver: 'Version',
      no: 'N°',
      style: 'Style',
      statut: 'Statut',
      date: 'Date de brassage',
      ogp: uPlato() ? 'DI prévue (°P)' : 'DI prévue',
      og: uPlato() ? 'DI réalisée (°P)' : 'DI réalisée',
      fg: uPlato() ? 'DF réalisée (°P)' : 'DF réalisée',
      abv: 'ABV réalisé %',
      eff: 'Rendement réalisé %'
    },
    txt = x => ({
      name: x.name,
      ver: String(x.ver),
      no: x.no.code,
      style: x.style,
      statut: x.statut,
      date: fd(x.date),
      ogp: x.ogp ? dN(x.ogp) : '',
      og: x.og ? dN(x.og) : '',
      fg: x.fg ? dN(x.fg) : '',
      abv: x.abv == null ? '' : nf(x.abv, 1),
      eff: x.eff == null ? '' : nf(x.eff, 0)
    }),
    numV = (c, v) =>
      c === 'ogp' || c === 'og' || c === 'fg'
        ? +(+dV(v)).toFixed(dDec())
        : c === 'abv'
          ? +(+v).toFixed(1)
          : c === 'ver'
            ? +v
            : Math.round(v);
  let L = brList().map(brRow);
  const fa = Object.entries(F).filter(([, v]) => v !== '');
  if (fa.length)
    L = L.filter(x =>
      fa.every(([c, v]) => {
        if (BRNUM[c]) {
          const f = numFilter(v);
          if (f) return x[c] != null && isFinite(+x[c]) && f(numV(c, +x[c]));
        }
        return nrm(txt(x)[c]).includes(nrm(v));
      })
    );
  L.sort((a, b) => {
    const c = so.c;
    if (c === 'no') return so.d * (a.no.y === b.no.y ? a.no.n - b.no.n : a.no.y < b.no.y ? -1 : 1);
    if (BRNUM[c]) return so.d * ((+a[c] || 0) - (+b[c] || 0));
    return (
      so.d *
      String(a[c]).localeCompare(String(b[c]), 'fr', {
        numeric: true,
        sensitivity: 'base'
      })
    );
  });
  const fi = c =>
      `<input class="fi" data-brf="${c}" value="${esc(F[c] || '')}" placeholder="${cv ? BRL[c] : 'filtrer…'}" title="${BRNUM[c] ? esc(FNUMTIP) : 'Filtrer : ' + BRL[c]}" autocomplete="off">`,
    fx = `<button class="fx" id="brfclr" title="Effacer tous les filtres">${ic('eraser')}</button>`,
    th = c =>
      `<th class="srt" data-brs="${c}">${BRL[c]}${SORT.brassins.c === c ? `<span class="sar ${so.d === 1 ? 'up' : 'dn'}"></span>` : ''}</th>`,
    acts = i =>
      `<button class="pen" data-bro="${i}" title="Ouvrir la fiche du brassin">✎</button><button class="pen" data-brsh="${i}" title="Feuille de brassage du brassin">${ic('nsheet')}</button>${(brList()[i] || {}).statut === 'fini' ? `<button class="pen" disabled style="visibility:hidden" aria-hidden="true">${ic('rotccw')}</button>` : `<button class="pen" data-brrun="${i}" title="Reprendre le déroulé du brassin">${ic('rotccw')}</button>`}<button class="x" data-brdel="${i}" title="Supprimer le brassin">✕</button>`,
    none = `<div class="brnone">${fa.length ? 'Aucun brassin ne correspond aux filtres.' : 'Aucun brassin. Dans la Conception, l’icône « Brasser » (à côté de Calculer) crée un brassin de la recette en cours.'}</div>`;
  let body;
  if (cv) {
    const card = x => {
      const t = txt(x);
      return `<div class="bcard${bxLand() ? ' land' : ''}" data-bro="${x.i}" title="Ouvrir la fiche du brassin"><div class="bact"><button data-bro="${x.i}" title="Modifier le brassin">✎</button><button data-brsh="${x.i}" title="Feuille de brassage du brassin">${ic('nsheet')}</button>${(brList()[x.i] || {}).statut === 'fini' ? '' : `<button data-brrun="${x.i}" title="Reprendre le déroulé du brassin">${ic('rotccw')}</button>`}<button class="x" data-brdel="${x.i}" title="Supprimer le brassin">✕</button></div>
<div class="bglass">${bxMug(bxColor(x.k.c.ebc))}</div><div class="bbody"><h4>${hh(x.name || 'Sans nom')}</h4><div class="bs"><b>${hh(t.no)}</b> · Version ${x.ver} · ${hh(x.statut)}</div><div class="bs">${hh(String(x.style).replace(/^\d+[A-Za-z]?\s+/, '')) || '&nbsp;'}</div><div class="bs">📅 ${hh(t.date || '-')}</div>
<div class="bnum"><div><b>${x.og ? dF(x.og) : '-'}</b><span>DI</span></div><div><b>${x.fg ? dF(x.fg) : '-'}</b><span>DF</span></div><div><b>${x.abv == null ? '-' : nf(x.abv, 1) + ' %'}</b><span>Alcool</span></div><div><b>${x.eff == null ? '-' : nf(x.eff, 0) + ' %'}</b><span>Rendement</span></div></div></div></div>`;
    };
    body = `<div class="bcards${bxLand() ? ' land' : ''}"><div class="bsort noprint">Trier par <select id="brsortsel">${BRC.map(c => `<option value="${c}"${so.c === c ? ' selected' : ''}>${BRL[c]}</option>`).join('')}</select><button id="brsortdir" title="Inverser l’ordre">${so.d === -1 ? '↓' : '↑'}</button></div><div class="bflt noprint">${BRC.map(fi).join('')}${fx}</div><div class="bgrid">${L.map(card).join('') || none}</div></div>`;
  } else {
    const rows = L.map(x => {
      const t = txt(x);
      return `<tr tabindex="-1"><td class="nm">${hh(x.name)}</td><td>${x.ver}</td><td>${hh(t.no)}</td><td>${hh(x.style)}</td><td>${hh(x.statut)}</td><td>${hh(t.date)}</td><td>${t.ogp}</td><td>${t.og}</td><td>${t.fg}</td><td>${t.abv}</td><td>${t.eff}</td><td class="act"><span class="acts">${acts(x.i)}</span></td></tr>`;
    }).join('');
    body = `<div class="scr"><table class="db lib brl"><tr class="flt">${BRC.map(c => `<th>${fi(c)}</th>`).join('')}<th>${fx}</th></tr><tr class="hd">${BRC.map(th).join('')}<th></th></tr>${rows || `<tr><td colspan="11">${none}</td></tr>`}</table></div>`;
  }
  main.innerHTML = `<div class="panel" style="margin:10px 12px"><h3>Brassins (${fa.length ? L.length + ' / ' : ''}${brList().length})<span class="vwc"><button id="brview" title="Basculer entre la vue liste et la vue cartes">${cv ? '☰ Vue liste' : '▦ Vue cartes'}</button>${cv && bxLandOk() ? `<button id="bland" class="thsw blsw${E.bland ? ' dark' : ''}" role="switch" aria-checked="${E.bland ? 'true' : 'false'}" title="${E.bland ? 'Passer les cartes en portrait' : 'Passer les cartes en paysage'}"><span class="thk"></span>${ic('paysage').replace('<svg class="', '<svg class="thmo ')}${ic('portrait').replace('<svg class="', '<svg class="thsu ')}</button>` : ''}</span></h3>${body}</div>`;
}
/* ---------- fiche du brassin ---------- */
/* 6.16.33 (une fois) : les lignes à temps négatif (préparation) des paliers d'empâtage passent dans la Chronologie de la
   recette ou du brassin ; mesures (pt / pm) et étapes cochées, repérées par le rang du palier, renumérotées */
function brChronoMig() {
  const one = (R, run) => {
    const L = (R && R.mash) || [],
      neg = x => x.role === 'prep' || (x.m !== '' && +x.m < 0);
    if (!L.some(neg)) return;
    const map = {},
      keep = [];
    L.forEach((x, i) => {
      if (neg(x)) {
        const c = { id: brId() + i, k: x.k || 'Étape', m: x.m };
        (R.chrono = R.chrono || []).push(c);
        map['p' + i] = 'c' + c.id;
      } else {
        map['p' + i] = 'p' + keep.length;
        keep.push(x);
      }
    });
    R.mash = keep;
    const ren = (o, f) => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [f(k), v]));
    if (R.real)
      R.real = ren(R.real, k => {
        const m = /^p([tm])(\d+)$/.exec(k),
          n = m && map['p' + m[2]];
        return n && n[0] === 'p' ? 'p' + m[1] + n.slice(1) : k;
      });
    if (run) ['chk', 'ach'].forEach(f => run[f] && (run[f] = ren(run[f], k => map[k] || k)));
  };
  one(S.kv.recipe);
  (S.biblio || []).forEach(e => one(e.recipe));
  brList().forEach(b => one(b.recipe, b.run));
}
const brIn = (a, v, o) =>
  `<input ${a} value="${esc(v ?? '')}"${o && o.type ? ` type="${o.type}"` : ''}${o && o.w ? ` style="width:${o.w}"` : ''} autocomplete="off">`;
/* 6.16.38 : date et heure du clic sur le bouton d'une action (ou « Température atteinte » pour un palier) : R.fait[id] */
const brFaitT = v =>
  v ? new Date(v).toLocaleString(LANG === 'en' ? 'en-GB' : LANG, { dateStyle: 'short', timeStyle: 'short' }) : '';
const brFait = (R, id) =>
  R.fait && R.fait[id] ? `<small class="bfait" title="${tx('Fait le')}">✔ ${brFaitT(R.fait[id])}</small>` : '';
/* 6.16.38 : ＋＋ : plusieurs prélèvements d'un coup, ajoutés à la suite des lignes existantes */
async function brPrelMany() {
  const R = S.kv.recipe,
    r = await bcForm('Les prélèvements sont ajoutés à la suite de ceux du tableau.', {
      title: 'Ajouter plusieurs prélèvements',
      ico: '＋',
      body: `<div class="nbf bpm"><label>À partir de (min)<input type="number" step="1" data-k="m" autocomplete="off"></label><label>Nombre de prélèvements<input type="number" min="1" max="100" step="1" data-k="n" autocomplete="off"></label><label>Intervalle (min)<input type="number" min="1" step="1" data-k="i" autocomplete="off"></label><p class="nbmsg" hidden></p></div>`,
      collect: d => {
        const v = k => brNum(d.querySelector(`[data-k="${k}"]`).value),
          o = { m: v('m'), n: v('n'), i: v('i') },
          bad = o.m == null ? 'm' : !(o.n >= 1 && o.n <= 100) ? 'n' : o.n > 1 && !(o.i > 0) ? 'i' : '';
        if (!bad) return o;
        const p = d.querySelector('.nbmsg');
        p.textContent = tx('Remplissez les trois champs (1 à 100 prélèvements, intervalle supérieur à 0).');
        p.hidden = false;
        d.querySelector(`[data-k="${bad}"]`).focus();
      }
    });
  if (!r || !BRSW || S.kv.recipe !== R) return;
  R.prel = R.prel || [];
  for (let j = 0; j < Math.floor(r.n); j++)
    R.prel.push({ id: brId() + j, m: +(r.m + j * (r.i || 0)).toFixed(2), g: '' });
  save();
  brFiche();
}
function brFiche() {
  const b = BRSW && BRSW.b;
  if (!b) return show('brassins');
  const R = S.kv.recipe,
    k = brCalc(),
    { c, X } = k,
    no = brNo(b),
    lev = R.lev || {},
    cond = R.cond || {},
    pc = v => (v == null || !isFinite(v) ? '–' : nf(v, 1) + ' %'),
    tile = (l, v, sub) => `<div class="brt"><small>${l}</small><b>${v}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
  /* 1. identité */
  /* 6.16.38 : déroulé en cours (non arrêté, brassin non terminé) : le bouton y ramène */
  const enr = (BRRUN && BRRUN.b === b) || (b.statut !== 'fini' && b.run && b.run.w0 && !b.run.stop);
  const id = `<div class="panel brid"><h3>${ic('fourquet')} Brassin ${hh(no.code)} — ${hh(R.name || 'Sans nom')}<span class="rt">${enr ? `<button id="brrun" data-enr="1" title="Revenir à la chronologie du brassin : le déroulé continue">${ic('timer')} Chronologie</button>` : `<button id="brrun" title="Lancer le brassin : déroulé de la courbe de température en temps réel">${ic('play')} Lancer le brassin</button>`}<button id="brnewv" title="Nouvelle version : nouveau brassin repris de celui-ci (stock déduit)">Nouvelle version</button><button id="brback" title="Revenir à la liste des brassins">☰ Brassins</button><button id="brsheet" title="Feuille de brassage du brassin">${ic('nsheet')} Feuille</button><button id="brlbl" title="Étiquettes du brassin">${ic('ntag')} Étiquettes</button></span></h3>
<div class="eq brid1"><label>N° de brassin<span class="pc">${hh(no.code)}</span></label><label>Version<input data-bk="ver" type="number" min="1" step="1" value="${+b.ver || 1}" autocomplete="off"></label><label>Recette d’origine<span class="pc">${hh(R.name || '-')}${R.style ? ' — ' + hh(R.style) : ''}</span></label><label>Statut<select data-bk="statut">${BRST.map(([v, l]) => `<option value="${v}"${b.statut === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label>Date de brassage${brIn('data-bk="date"', R.date, { type: 'date' })}</label><label>Brasseur${brIn('data-bk="brasseur"', R.brasseur)}</label></div></div>`;
  /* 2. jour de brassage : ingrédients réellement utilisés */
  const KL = {
      malts: ['Malt', kU()],
      hops: ['Houblon', gU()],
      yeasts: ['Levure', 'g'],
      ings: ['Ingrédient', gU()],
      conso: ['Consommable', '']
    },
    qf = (t, g) =>
      g === '' || g == null || isNaN(g)
        ? ''
        : t === 'malts'
          ? +(+rgFld('malts', g)).toFixed(3)
          : t === 'hops' || t === 'ings'
            ? rgFld(t, g)
            : g,
    ingRows = Object.keys(KL)
      .flatMap(t =>
        (R[t] || []).map((x, i) => {
          const d = find(t, x.n),
            al = t === 'hops' && d ? nf((d.alpha_min + d.alpha_max) / 2, 1) : '';
          return `<tr><td>${KL[t][0]}</td><td class="nm">${hh(x.n || '-')}</td><td>${x.p === undefined || x.add ? '-' : nf(qf(t, x.p), 3).replace(/,?0+$/, '')}</td><td>${brIn(`data-bq="${t}:${i}" type="number" min="0" step="any"`, qf(t, x.g))}</td><td>${KL[t][1]}</td><td>${brIn(`data-bl="${t}:${i}:lot"`, x.lot)}</td><td>${t === 'hops' ? brIn(`data-bl="${t}:${i}:a" type="number" min="0" step="0.1" placeholder="${al}"`, x.a) : ''}</td><td class="act"><button class="x" data-bidel="${t}:${i}" title="Retirer l’ingrédient (quantité rendue au stock)">✕</button></td></tr>`;
        })
      )
      .join('');
  const opts = [
      ['malts', 'Malts'],
      ['hops', 'Houblons'],
      ['yeasts', 'Levures']
    ]
      .map(
        ([t, l]) =>
          `<optgroup label="${l}">${(S[t] || []).map(d => `<option value="${t}:${esc(d.name)}">${hh(d.name)}</option>`).join('')}</optgroup>`
      )
      .join(''),
    addRow = BRADD
      ? `<tr><td colspan="8"><select id="bradsel"><option value="">Choisir un ingrédient…</option>${opts}</select></td></tr>`
      : '';
  const ings = `<div class="panel"><h3>Ingrédients utilisés<button class="padd" id="bradd" title="Ajouter un ingrédient">＋</button></h3><table class="brt1"><tr class="hd"><th>Type</th><th>Nom</th><th>Prévu</th><th>Utilisé</th><th>Unité</th><th>Lot</th><th>Alpha réalisé %</th><th></th></tr>${ingRows || (BRADD ? '' : '<tr><td colspan="8">-</td></tr>')}${addRow}</table></div>`;
  const mash = `<div class="panel"><h3>Paliers réalisés</h3><table class="brt1"><tr class="hd"><th>Palier</th><th>${tU()} prévu</th><th>Tps (mn) prévu</th><th>${tU()} réalisé</th><th>Tps (mn) réalisé</th></tr>${(
    R.mash || []
  )
    .map(
      (r, i) =>
        `<tr><td class="nm">${hh(tx(r.k || '-'))}${brFait(R, 'p' + i)}</td><td>${r.t === '' ? '-' : tN(r.t)}</td><td>${r.m === '' ? '-' : r.m}</td><td>${shIn('pt' + i)}</td><td>${shIn('pm' + i)}</td></tr>`
    )
    .join('')}</table></div>`;
  const wat = `<div class="panel"><h3>Volumes et densités réalisés</h3><table class="brt1"><tr class="hd"><th>Étape</th><th>${tLab('Volume (L)')} prévu</th><th>Densité prévue</th><th>${tLab('Volume (L)')} réalisé</th><th>Densité réalisée</th></tr>${SW_ROWS.filter(
    ([k2]) => k2 !== 'df'
  )
    .map(
      ([k2, l, hasD]) =>
        `<tr><td class="nm">${l}</td><td>${X.V[k2] == null ? '-' : vN(X.V[k2], 2)}</td><td>${hasD ? dF(X.D[k2]) : '-'}</td><td>${X.V[k2] == null ? '' : shIn('v_' + k2)}</td><td>${hasD ? shIn('d_' + k2) : ''}</td></tr>`
    )
    .join('')}</table>`;
  const eV = k.vferm != null ? k.vferm - k.vfermP : null,
    eD = k.di ? (k.di - c.og) * 1000 : null,
    calc = `<div class="brts" id="brcalc">${tile('Rendement d’empâtage réalisé', pc(k.effM), 'prévu ' + nf(+S.kv.equip.eff || 0, 0) + ' %')}${tile('Rendement global réalisé', pc(k.effG))}${tile('Écart de volume (fermenteur)', eV == null ? '–' : (eV > 0 ? '+' : '') + vF(eV, 2), 'prévu ' + vF(k.vfermP, 1))}${tile('Écart de DI', eD == null ? '–' : (eD > 0 ? '+' : '') + nf(eD, 0) + ' pts', 'prévue ' + dF(c.og))}</div>`;
  /* 6.16.33 : Chronologie du brassin : lignes nom + minutes (0 = début de la chauffe de l'eau d'empâtage, négatif = avant),
     mêmes gestes que les paliers d'empâtage de la Conception */
  const chr = `<div class="panel" id="brchr"><h3>Chronologie<button class="padd" id="bcadd" title="Ajouter une ligne">＋</button></h3><table class="mtab"><tr><th>Étape</th><th title="Minutes depuis le début de la chauffe de l’eau d’empâtage (négatif = avant)">Tps (mn)</th><th title="Durée (min)">Durée</th><th></th></tr>${(R.chrono || []).map((r, i) => `<tr tabindex="-1"><td><input class="nm" readonly data-ci="${i}" data-cf="k" value="${esc(tx(r.k))}">${brFait(R, 'c' + r.id)}</td><td><input type="number" readonly step="1" data-ci="${i}" data-cf="m" value="${r.m}" title="Minutes depuis le début de la chauffe de l’eau d’empâtage (négatif = avant)"></td><td><input type="number" readonly min="0" step="1" data-ci="${i}" data-cf="d" value="${r.d ?? ''}" title="Durée (min)"></td><td class="pact"><button class="x" data-cm="${i}:-1" title="Monter">▲</button><button class="x" data-cm="${i}:1" title="Descendre">▼</button><button class="x" data-ced="${i}" title="Modifier">✎</button><button class="x" data-cdel="${i}" title="Supprimer">✕</button></td></tr>`).join('')}</table></div>`;
  /* 6.16.35 : Prélèvements : numéro (rang de la ligne, donc renuméroté à la suppression), minutes depuis le début du premier
     palier d'empâtage, densité ; mêmes gestes que la Chronologie (data-cl = liste) */
  const ptip = 'Minutes depuis le début du premier palier d’empâtage (négatif = avant)',
    prl = `<div class="panel" id="brprl"><h3>Prélèvements<button class="padd" id="bpadd" title="Ajouter une ligne">＋</button><button class="padd" id="bpmany" title="Ajouter plusieurs prélèvements">＋＋</button></h3><table class="mtab"><tr><th>N°</th><th title="${ptip}">Tps (mn)</th><th>Densité${uPlato() ? ' (°P)' : ''}</th><th></th></tr>${(R.prel || []).map((r, i) => `<tr tabindex="-1"><td>${i + 1}</td><td><input type="number" readonly step="1" data-cl="prel" data-ci="${i}" data-cf="m" value="${r.m}" title="${ptip}">${brFait(R, 'c' + r.id)}</td><td><input type="number" readonly min="0" step="${uPlato() ? '0.1' : '0.001'}" data-cl="prel" data-ci="${i}" data-cf="g" value="${r.g === '' || r.g == null ? '' : (+dV(r.g)).toFixed(dDec())}"></td><td class="pact"><button class="x" data-cl="prel" data-cm="${i}:-1" title="Monter">▲</button><button class="x" data-cl="prel" data-cm="${i}:1" title="Descendre">▼</button><button class="x" data-cl="prel" data-ced="${i}" title="Modifier">✎</button><button class="x" data-cl="prel" data-cdel="${i}" title="Supprimer">✕</button></td></tr>`).join('')}</table></div>`;
  /* 6.16.43 : deux colonnes indépendantes : pas d'espace vide sous les ingrédients quand la colonne de droite est plus haute */
  const day = `<div class="brgrid"><div class="brcol">${ings}${wat}${calc}</div></div><div class="brcol">${mash}${chr}${prl}</div></div>`;
  /* 3. ensemencement */
  const yn =
      (R.yeasts || [])
        .map(y => y.n)
        .filter(Boolean)
        .join(', ') || '-',
    seed = `<div class="panel"><h3>Ensemencement</h3><div class="eq"><label>Levure<span class="pc">${hh(yn)}</span></label><label>Lot${brIn('data-by="lot"', lev.lot)}</label><label>Date de péremption${brIn('data-by="per"', lev.per, { type: 'date' })}</label><label>Quantité / starter${brIn('data-by="qte"', lev.qte)}</label><label>${tLab('T° d’ensemencement (°C)')}${brIn('data-by="t" type="number" step="0.5"', lev.t === '' || lev.t == null ? '' : tFld(lev.t))}</label></div></div>`;
  /* 4. fermentation */
  const mes = (R.mes || [])
      .map(
        (m, i) =>
          `<tr><td>${brIn(`data-bm="${i}:d"`, m.d, { type: 'date' })}</td><td>${brIn(`data-bm="${i}:g" type="number" step="${uPlato() ? '0.1' : '0.001'}"`, m.g === '' || m.g == null ? '' : +dV(m.g).toFixed(dDec()))}</td><td>${brIn(`data-bm="${i}:t" type="number" step="0.5"`, m.t === '' || m.t == null ? '' : tFld(m.t))}</td><td>${brIn(`data-bm="${i}:n"`, m.n, { w: '100%' })}</td><td class="act"><button class="x" data-bmdel="${i}" title="Supprimer la mesure">✕</button></td></tr>`
      )
      .join(''),
    adds = (R.add2 || [])
      .map(
        (a, i) =>
          `<tr><td>${brIn(`data-ba="${i}:d"`, a.d, { type: 'date' })}</td><td>${brIn(`data-ba="${i}:n" list="dl-bra"`, a.n)}</td><td>${brIn(`data-ba="${i}:q" type="number" min="0" step="any"`, a.q === '' || a.q == null ? '' : gFld(a.q))}</td><td>${brIn(`data-ba="${i}:x"`, a.x, { w: '100%' })}</td><td class="act"><button class="x" data-badel="${i}" title="Supprimer l’ajout">✕</button></td></tr>`
      )
      .join(''),
    dl = `<datalist id="dl-bra">${[...S.hops, ...S.ings].map(x => `<option value="${esc(x.name)}"></option>`).join('')}</datalist>`,
    ferm = `<div class="panel"><h3>Fermentation</h3><h4>Mesures<button class="padd" id="bmadd" title="Ajouter une mesure">＋</button></h4><table class="brt1 brm"><tr class="hd"><th>Date</th><th>Densité${uPlato() ? ' (°P)' : ''}</th><th>${tU()}</th><th>Note</th><th></th></tr>${mes || '<tr><td colspan="5">-</td></tr>'}</table><div class="curve brcv" id="brcurve">${brCurve(R)}</div>
<h4>Ajouts<button class="padd" id="baadd" title="Ajouter un ajout (dry hop, fruits, clarifiant…)">＋</button></h4><table class="brt1 brm"><tr class="hd"><th>Date</th><th>Ajout</th><th>${tLab('Quantité (g)')}</th><th>Note</th><th></th></tr>${adds || '<tr><td colspan="5">-</td></tr>'}</table>${dl}
<div class="brts" id="brferm">${tile('Atténuation apparente réalisée', pc(k.att))}${tile('ABV réalisé', pc(k.abv))}${tile('DI / DF réalisées', (k.di ? dF(k.di) : '–') + ' / ' + (k.df ? dF(k.df) : '–'))}</div></div>`;
  /* 5. conditionnement */
  const cnd = `<div class="panel"><h3>Conditionnement</h3><div class="eq brcond"><label>Date d’embouteillage${brIn('data-bk="embou"', R.embou, { type: 'date' }).replace('<input', `<input min="${esc(R.date || '')}"`)}</label><label>DF${uPlato() ? ' (°P)' : ''}${shIn('d_df')}</label><label>${tLab('Volume conditionné (L)')}${brIn('data-bc="vol" type="number" min="0" step="any"', cond.vol === '' || cond.vol == null ? '' : vFld(cond.vol))}</label><label>Bouteilles${brIn('data-bc="bout" type="number" min="0" step="1"', cond.bout)}</label><label>Fûts${brIn('data-bc="futs" type="number" min="0" step="1"', cond.futs)}</label><label>Sucre de resucrage${brIn('data-bc="sucre"', cond.sucre)}</label><label>${tLab('Quantité de sucre (g)')}${brIn('data-bc="sg" type="number" min="0" step="any"', cond.sg === '' || cond.sg == null ? '' : gFld(cond.sg))}</label><label>CO₂ visé (${coU()})${brIn('data-bc="co2" type="number" min="0" step="0.1"', cond.co2 === '' || cond.co2 == null ? '' : +(uGl() ? cond.co2 * 1.977 : +cond.co2).toFixed(2))}</label></div></div>`;
  /* 6. dégustation */
  const nxt = `<div class="panel"><h3>À améliorer</h3><textarea data-bn="next" rows="4" placeholder="Ce qu’il faudra améliorer au prochain brassin de cette recette">${hh(R.next || '')}</textarea></div>`;
  main.innerHTML = `<div class="brf">${id}${day}${seed}${ferm}${cnd}${orgPanel(1)}${nxt}</div>`;
  updOrg();
  brLock();
}
/* 6.16.41 : brassin déclaré terminé (bouton « Brassin terminé ») : champs de l'écran désactivés, boutons de modification retirés */
function brLock() {
  if (!BRSW || !BRSW.b.clos) return;
  main.querySelectorAll('.brf :is(input, select, textarea), #shwrap :is(input, textarea)').forEach(x => (x.disabled = true));
  main.querySelectorAll('.brf :is(.padd, .x, #brrun)').forEach(x => x.remove());
}
/* courbe de fermentation : densité (trait jaune, axe de gauche) et température (trait bleu, axe de droite) selon la date */
function brCurve(R) {
  const M = brMes(R)
    .filter(m => m.d)
    .sort((a, b) => String(a.d).localeCompare(String(b.d)));
  const G = M.filter(m => m.g !== '' && m.g != null && !isNaN(m.g)),
    T = M.filter(m => m.t !== '' && m.t != null && !isNaN(m.t));
  if (!G.length && !T.length)
    return '<div class="brnone">Saisissez des mesures datées pour tracer la courbe de fermentation.</div>';
  const W = 760,
    H = 260,
    l = 62,
    r = 62,
    t = 16,
    bt = 34,
    day = d => new Date(d + 'T00:00:00').getTime() / 864e5,
    x0 = day(M[0].d),
    x1 = Math.max(x0 + 1, day(M[M.length - 1].d)),
    X = d => l + ((day(d) - x0) / (x1 - x0)) * (W - l - r),
    gv = G.map(m => +dV(m.g)),
    tv = T.map(m => +tV(m.t)),
    rng = (a, p) => {
      let lo = Math.min(...a),
        hi = Math.max(...a);
      if (hi - lo < p) {
        lo -= p / 2;
        hi += p / 2;
      }
      return [lo, hi];
    },
    [g0, g1] = gv.length ? rng(gv, uPlato() ? 2 : 0.008) : [0, 1],
    [t0, t1] = tv.length ? rng(tv, 4) : [0, 1],
    Yg = v => t + (1 - (v - g0) / (g1 - g0)) * (H - t - bt),
    Yt = v => t + (1 - (v - t0) / (t1 - t0)) * (H - t - bt),
    path = (a, f) => a.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + f(p[1]).toFixed(1)).join(' '),
    grid = [0, 1, 2, 3, 4].map(i => t + (i / 4) * (H - t - bt)),
    gl = y => g1 - ((y - t) / (H - t - bt)) * (g1 - g0),
    tl = y => t1 - ((y - t) / (H - t - bt)) * (t1 - t0),
    days = [...new Set(M.map(m => m.d))];
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="brsvg">${grid.map(y => `<line x1="${l}" x2="${W - r}" y1="${y}" y2="${y}" class="gr"/>${gv.length ? `<text x="${l - 6}" y="${y + 4}" text-anchor="end" class="tg">${uPlato() ? nf(gl(y), 1) + ' °P' : nf(gl(y), 3)}</text>` : ''}${tv.length ? `<text x="${W - r + 6}" y="${y + 4}" class="tt">${nf(tl(y), 1)} ${tU()}</text>` : ''}`).join('')}${days.map(d => `<text x="${X(d)}" y="${H - bt + 18}" text-anchor="middle" class="td">${fd(d).slice(0, 5)}</text>`).join('')}${
    gv.length
      ? `<path d="${path(
          G.map((m, i) => [X(m.d), gv[i]]),
          Yg
        )}" class="lg"/>${G.map((m, i) => `<circle cx="${X(m.d)}" cy="${Yg(gv[i])}" r="3.5" class="pg"><title>${fd(m.d)} : ${dF(m.g)}</title></circle>`).join('')}`
      : ''
  }${
    tv.length
      ? `<path d="${path(
          T.map((m, i) => [X(m.d), tv[i]]),
          Yt
        )}" class="lt"/>${T.map((m, i) => `<circle cx="${X(m.d)}" cy="${Yt(tv[i])}" r="3.5" class="pt"><title>${fd(m.d)} : ${tN(m.t)} ${tU()}</title></circle>`).join('')}`
      : ''
  }</svg><div class="brleg"><span class="lg">Densité</span><span class="lt">Température</span></div>`;
}
/* recalcul des tuiles et de la courbe après une saisie, sans redessiner la fiche (le champ garde le focus) */
function brUpd() {
  if (CURSCR !== 'brassin' || !BRSW) return;
  const k = brCalc(),
    pc = v => (v == null || !isFinite(v) ? '–' : nf(v, 1) + ' %'),
    set = (id, vals) => {
      const el = document.getElementById(id);
      if (el) el.querySelectorAll('.brt b').forEach((x, i) => vals[i] !== undefined && (x.textContent = vals[i]));
    },
    eV = k.vferm != null ? k.vferm - k.vfermP : null,
    eD = k.di ? (k.di - k.c.og) * 1000 : null;
  set('brcalc', [
    pc(k.effM),
    pc(k.effG),
    eV == null ? '–' : (eV > 0 ? '+' : '') + vF(eV, 2),
    eD == null ? '–' : (eD > 0 ? '+' : '') + nf(eD, 0) + ' pts'
  ]);
  set('brferm', [pc(k.att), pc(k.abv), (k.di ? dF(k.di) : '–') + ' / ' + (k.df ? dF(k.df) : '–')]);
  const cv = document.getElementById('brcurve');
  if (cv) cv.innerHTML = brCurve(S.kv.recipe);
}
/* ---------- saisies ---------- */
function brEdit(t) {
  const b = BRSW && BRSW.b;
  if (!b) return false;
  const R = S.kv.recipe,
    d = t.dataset,
    v = t.value;
  if (d.bk) {
    if (d.bk === 'statut') b.statut = v;
    else if (d.bk === 'ver') {
      const n = Math.round(brNum(v));
      if (!(n >= 1)) return true;
      b.ver = n;
    } else if (d.bk === 'date' || d.bk === 'embou') {
      const em = d.bk === 'embou' ? v : R.embou,
        br = d.bk === 'date' ? v : R.date;
      if (em && br && em < br) {
        t.value = R[d.bk] || '';
        notify(
          'embou',
          d.bk === 'embou'
            ? '⚠ La date d’embouteillage ne peut pas être antérieure à la date de brassage.'
            : '⚠ La date de brassage ne peut pas être postérieure à la date d’embouteillage.',
          'err'
        );
        return true;
      }
      R[d.bk] = v;
    } else R[d.bk] = v;
    brSync(b);
  } else if (d.bq) {
    /* quantité réellement utilisée : le stock suit la différence (remis puis déduit de nouveau) */
    const [k, i] = d.bq.split(':'),
      x = (R[k] || [])[+i];
    if (!x) return true;
    const n = brNum(v);
    stockBack(R);
    x.g = n == null ? 0 : k === 'malts' || k === 'hops' || k === 'ings' ? rgIn(k, n) : n;
    stockOut(R);
  } else if (d.bl) {
    const [k, i, f] = d.bl.split(':'),
      x = (R[k] || [])[+i];
    if (x) x[f] = f === 'a' ? (brNum(v) == null ? '' : brNum(v)) : v;
  } else if (d.by) {
    const L = (R.lev = R.lev || {});
    L[d.by] = d.by === 't' ? (brNum(v) == null ? '' : tIn(brNum(v))) : v;
  } else if (d.bm) {
    const [i, f] = d.bm.split(':'),
      m = (R.mes || [])[+i];
    if (!m) return true;
    const n = brNum(v);
    m[f] = f === 'g' ? (n == null ? '' : dIn(n)) : f === 't' ? (n == null ? '' : tIn(n)) : v;
  } else if (d.ba) {
    const [i, f] = d.ba.split(':'),
      a = (R.add2 || [])[+i];
    if (!a) return true;
    a[f] = f === 'q' ? (brNum(v) == null ? '' : gIn(brNum(v))) : v;
  } else if (d.bc) {
    const C = (R.cond = R.cond || {}),
      n = brNum(v);
    C[d.bc] =
      d.bc === 'vol'
        ? n == null
          ? ''
          : vIn(n)
        : d.bc === 'sg'
          ? n == null
            ? ''
            : gIn(n)
          : d.bc === 'co2'
            ? n == null
              ? ''
              : uGl()
                ? +(n / 1.977).toFixed(3)
                : n
            : d.bc === 'bout' || d.bc === 'futs'
              ? n == null
                ? ''
                : n
              : v;
  } else if (d.ci !== undefined) {
    const x = (R[d.cl || 'chrono'] || [])[+d.ci];
    if (!x) return true;
    if (d.cf === 'g') x.g = brNum(v) == null ? '' : dIn(brNum(v));
    else x[d.cf] = d.cf === 'k' ? v : brNum(v) == null ? '' : d.cf === 'd' ? Math.max(0, brNum(v)) : brNum(v);
  } else if (d.bn) R.next = v;
  else return false;
  save();
  brUpd();
  return true;
}
document.addEventListener('input', e => {
  const t = e.target;
  if (!t || !t.dataset || CURSCR !== 'brassin') return;
  const d = t.dataset;
  if (d.bq || d.bk === 'date' || d.bk === 'embou') return; /* à l'événement change */
  if (d.bk || d.bl || d.by || d.bm || d.ba || d.bc || d.bn || d.ci !== undefined) brEdit(t);
  else if (d.re !== undefined) setTimeout(brUpd, 0); /* valeur réelle (feuille) : enregistrée par sheet.js */
});
document.addEventListener('change', e => {
  const t = e.target;
  if (!t || !t.dataset || CURSCR !== 'brassin') return;
  const d = t.dataset;
  if (d.bq || d.bk === 'date' || d.bk === 'embou') {
    brEdit(t);
    if (d.bk === 'date') brFiche(); /* le numéro du brassin peut changer */
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (!t || !t.dataset || t.dataset.brf === undefined) return;
  FLT.brassins = FLT.brassins || {};
  FLT.brassins[t.dataset.brf] = t.value;
  const c = t.dataset.brf,
    pos = t.selectionStart;
  brassinsScreen();
  const n = main.querySelector(`[data-brf="${c}"]`);
  if (n) {
    n.focus();
    try {
      n.setSelectionRange(pos, pos);
    } catch (_) {}
  }
});
/* 6.16.1 : ingrédient ajouté au brassin (malt, houblon, levure de la base) : quantité utilisée 0, prévu « - » */
document.addEventListener('change', e => {
  const t = e.target;
  if (!t || t.id !== 'bradsel' || !BRSW || !t.value) return;
  const i = t.value.indexOf(':'),
    k = t.value.slice(0, i),
    n = t.value.slice(i + 1),
    R = S.kv.recipe,
    x = { n, g: 0, p: 0, add: 1, lot: '' };
  if (k === 'hops') Object.assign(x, { use: 'Ébullition', t: 0 });
  (R[k] = R[k] || []).push(x);
  BRADD = false;
  save();
  brFiche();
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t && t.id === 'brsortsel') {
    SORT.brassins = { c: t.value, d: (SORT.brassins || {}).d || 1 };
    brassinsScreen();
  }
});
async function brDelete(i) {
  const b = brList()[i];
  if (!b) return;
  const ok = await bcAsk(
    'Supprimer le brassin ' +
      brNo(b).code +
      ' (' +
      (b.recipe.name || 'Sans nom') +
      ') ? Les quantités déduites sont rendues au stock.',
    { danger: true, ok: 'Supprimer' }
  );
  if (!ok) return;
  if (BRRUN && BRRUN.b === b) brRunDrop();
  if (BRSW && BRSW.b === b) brUnuse();
  stockBack(b.recipe);
  brList().splice(i, 1);
  await saveNow();
  notify('stock', '✔ Brassin supprimé : composants rendus au stock', 'ok');
  if (CURSCR === 'brassin') show('brassins');
  else brassinsScreen();
}
const brOpen = (b, scr) => {
  brUse(b);
  if (scr) BRKEEP = true;
  show(scr || 'brassin');
};
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('button, [data-bro], [data-brs]');
  if (!t) return;
  const d = t.dataset;
  if (d.brdel !== undefined) {
    e.stopPropagation();
    brDelete(+d.brdel);
  } else if (d.brrun !== undefined) {
    /* 6.16.21 : reprise du déroulé depuis la liste / les cartes des brassins (sans question : il continue) */
    e.stopPropagation();
    const b = brList()[+d.brrun];
    if (b) {
      brOpen(b);
      brRun(true);
    }
  } else if (d.brsh !== undefined) {
    e.stopPropagation();
    const b = brList()[+d.brsh];
    if (b) brOpen(b, 'sheet');
  } else if (d.bro !== undefined) {
    const b = brList()[+d.bro];
    if (b) brOpen(b);
  } else if (d.brs !== undefined) {
    SORT.brassins = {
      c: d.brs,
      d: SORT.brassins && SORT.brassins.c === d.brs && SORT.brassins.d === 1 ? -1 : 1
    };
    brassinsScreen();
  } else if (t.id === 'brview') {
    S.kv.equip.brview = S.kv.equip.brview === 'cards' ? 'list' : 'cards';
    save();
    brassinsScreen();
  } else if (t.id === 'brsortdir') {
    SORT.brassins = {
      ...(SORT.brassins || { c: 'date' }),
      d: (SORT.brassins || {}).d === -1 ? 1 : -1
    };
    brassinsScreen();
  } else if (t.id === 'brfclr') {
    FLT.brassins = {};
    brassinsScreen();
  } else if (t.id === 'brback') show('brassins');
  else if (t.id === 'brnewv' && BRSW) brNewVer();
  else if (t.id === 'brrun' && BRSW) brRun(!!d.enr);
  else if (t.id === 'bcadd' && BRSW) {
    /* 6.16.33 : Chronologie : ligne ajoutée ouverte en modification */
    const R = S.kv.recipe;
    (R.chrono = R.chrono || []).push({ id: brId(), k: 'Étape', m: '', d: '' });
    save();
    brFiche();
    mashEdit(main.querySelector(`[data-ced="${R.chrono.length - 1}"]`).closest('tr'), true);
  } else if (t.id === 'bpmany' && BRSW) brPrelMany();
  else if (t.id === 'bpadd' && BRSW) {
    /* 6.16.35 : prélèvement ajouté, ouvert en modification */
    const R = S.kv.recipe;
    (R.prel = R.prel || []).push({ id: brId(), m: '', g: '' });
    save();
    brFiche();
    mashEdit(main.querySelector(`[data-cl="prel"][data-ced="${R.prel.length - 1}"]`).closest('tr'), true);
  } else if (d.cdel !== undefined && BRSW) {
    S.kv.recipe[d.cl || 'chrono'].splice(+d.cdel, 1);
    save();
    brFiche();
  } else if (d.cm && BRSW) {
    const [i, m] = d.cm.split(':').map(Number),
      L = S.kv.recipe[d.cl || 'chrono'],
      j = i + m;
    if (j >= 0 && j < L.length) {
      [L[i], L[j]] = [L[j], L[i]];
      save();
      brFiche();
    }
  } else if (d.bidel !== undefined && BRSW) {
    /* 6.16.2 : ingrédient retiré du brassin : sa quantité utilisée est rendue au stock */
    const [k, i] = d.bidel.split(':'),
      R = S.kv.recipe;
    if (!(R[k] || [])[+i]) return;
    stockBack(R);
    R[k].splice(+i, 1);
    stockOut(R);
    save();
    brFiche();
  } else if (t.id === 'bradd' && BRSW) {
    BRADD = !BRADD;
    brFiche();
    const sel = document.getElementById('bradsel');
    if (sel) sel.focus();
  } else if (t.id === 'brsheet' && BRSW) brOpen(BRSW.b, 'sheet');
  else if (t.id === 'brlbl' && BRSW) brOpen(BRSW.b, 'labels');
  else if (t.id === 'bmadd' && BRSW) {
    const R = S.kv.recipe;
    (R.mes = R.mes || []).push({ d: brToday(), g: '', t: '', n: '' });
    save();
    brFiche();
  } else if (t.id === 'baadd' && BRSW) {
    const R = S.kv.recipe;
    (R.add2 = R.add2 || []).push({ d: brToday(), n: '', q: '', x: '' });
    save();
    brFiche();
  } else if (d.bmdel !== undefined && BRSW) {
    S.kv.recipe.mes.splice(+d.bmdel, 1);
    save();
    brFiche();
  } else if (d.badel !== undefined && BRSW) {
    S.kv.recipe.add2.splice(+d.badel, 1);
    save();
    brFiche();
  }
});

/* 6.16.4 : « Lancer le brassin » : déroulé en temps réel de la courbe de température (barre rouge partie de 0), son à
   chaque point (température atteinte, fin de palier) et à chaque ajout de houblon, écran grisé et compte à rebours géant
   les 30 dernières secondes avant chacun (houblon vert clignotant + houblons à ajouter), commandes lecture / pause,
   avance (point suivant) et arrêt (confirmation) en haut au centre ; écran maintenu allumé pendant la lecture. */
let BRRUN = null;
/* points de la courbe, étapes, rappels et ajouts, en secondes depuis le départ du brassin */
function brRunPlan(R = S.kv.recipe) {
  /* 6.16.33 : déroulé construit sur les paliers d'empâtage du brassin (R.mash) et sur sa section « Chronologie »
     (R.chrono) : départ (0) au début de la chauffe de l'eau d'empâtage ; lignes de la Chronologie au temps saisi, négatif
     (avant le départ) ou positif (étape + rappel + trait vertical sur la courbe) ; une étape par palier (champs de mesure selon son rôle) ; plus d'étapes, de rappels ni de whirlpool /
     refroidissement ajoutés automatiquement. Les ajouts de houblons et d'ingrédients restent aux moments de la recette. */
  const E = S.kv.equip,
    ch = +E.chauffe > 0 ? +E.chauffe : 1.5,
    t0 = E.t0 === '' || E.t0 == null || isNaN(+E.t0) ? 12 : +E.t0,
    L = R.mash || [],
    M = L.filter(x => x.t !== '' && x.m !== '' && +x.m > 0),
    okm = x => x.m !== '' && x.m != null && !isNaN(+x.m),
    /* 6.16.35 : début du premier palier (fin de la première montée) = point 0 des prélèvements */
    t1 = M.length ? +M[0].t : t0,
    F = Math.abs(t1 - t0) / ch,
    CH = [
      ...(R.chrono || []).filter(okm),
      ...(R.prel || [])
        .map((x, i) => ({ ...x, k: 'Prélèvement ' + (i + 1), pr: 1 }))
        .filter(okm)
        .map(x => ({ ...x, m: +x.m + F }))
    ],
    PR = CH.filter(x => +x.m < 0),
    T0 = Math.min(0, ...PR.map(x => +x.m)),
    /* 6.16.34 : durée (min) d'une ligne de la Chronologie */
    du = x => (+x.d > 0 ? +x.d : 0),
    zero = uF() ? -160 / 9 : 0 /* « 0 » dans l'unité affichée */,
    P =
      /* 6.16.28 : un point à chaque étape avant le départ (6.16.34 : et à la fin de sa durée) ; 6.16.34 : ces étapes
         n'ont pas de température : ligne à 0 jusqu'au départ, puis T° initiale de l'eau */
      PR.length
        ? [
            ...[...new Set([...PR.flatMap(x => [+x.m, +x.m + du(x)]).filter(m => m < 0), 0])]
              .sort((x, y) => x - y)
              .map(m => [m, zero]),
            [0, t0]
          ]
        : [[0, t0]],
    ev = [],
    st = [],
    rem = [],
    hl = [];
  let T = 0,
    prev = t0,
    b0 = null,
    b1 = null,
    first = true,
    lp = null /* palier précédent : terminé (e) quand le suivant commence */;
  /* 6.16.39 : point 0 dans le journal (pas sur la courbe) */
  if (M.length) st.push({ id: 'z0', s: 0, l: tx('Début de chauffe'), z: 1 });
  CH.forEach(x => {
    const nm = tx(x.k || 'Étape');
    const s = +x.m * 60,
      l = nm + (du(x) ? ' — ' + nf(du(x), 1).replace(/[.,]0$/, '') + ' min' : ''),
      e = du(x) ? s + du(x) * 60 : null;
    st.push({ id: 'c' + x.id, s, l, c: 1, e, d: e != null, p: x.pr ? x.id : null });
    rem.push({ s, l, id: 'c' + x.id, e });
  });
  const ramp = (t, l) => {
    const rs = T * 60;
    T += Math.abs(t - prev) / ch;
    P.push([T, t]);
    ev.push({ s: T * 60, rs, l, reach: 1 });
    prev = t;
  };
  M.forEach((x, j) => {
    const t = +x.t,
      m = +x.m,
      nm = tx(mshort(x)),
      i = L.indexOf(x),
      /* 6.16.39 : volume d'eau de chaque palier ; eau d'empâtage (premier palier) et de rinçage : mêmes valeurs que la fiche */
      f = [
        [
          x.role === 'rinse' ? 'v_rinc' : first && x.role !== 'boil' ? 'v_emp' : 've' + i,
          tLab('Volume d’eau (L)')
        ]
      ];
    /* 6.16.42 : refroidissement après l'ébullition : descente pendant la durée du palier */
    const cool = coolRow(M, j),
      p0 = prev;
    if (t !== prev && !cool) ramp(t, nm + ' — ' + tF(t));
    if (x.role === 'boil') {
      b0 = T;
      f.push(
        ['v_debeb', tLab('Volume (L)')],
        ['d_debeb', tx('Densité')],
        ['v_fineb', tx('Fin d’ébullition') + ' ' + tLab('(L)')],
        ['d_fineb', tx('Fin d’ébullition') + ' — ' + tx('Densité')]
      );
    } else if (x.role === 'rinse')
      f.push(['d_pre', tx('Densité avant rinçage')]);
    else {
      f.push(['pt' + i, tx('T° réalisée') + ' (' + tU() + ')'], ['pm' + i, tx('Tps (mn) réalisé')]);
      first = false;
    }
    if (j === M.length - 1) f.push(['v_ferm', tx('Fermenteur') + ' ' + tLab('(L)')], ['d_ferm', tx('DI')]);
    st.push({ id: 'p' + i, s: T * 60, l: nm + ' — ' + tF(t) + ', ' + m + ' min', f });
    if (lp) lp.e = T * 60;
    lp = st[st.length - 1];
    hl.push({ a: T, b: T + m, n: nm, t, y: cool ? (p0 + t) / 2 : null });
    T += m;
    P.push([T, t]);
    if (cool) {
      ev.push({ s: T * 60, rs: (T - m) * 60, l: nm + ' — ' + tF(t), reach: 1, id: 'p' + i });
      prev = t;
    } else ev.push({ s: T * 60, l: tx('Fin : {*}').replace('{*}', nm) });
    if (x.role === 'boil') b1 = T;
  });
  if (b0 != null)
    (R.hops || []).forEach(h => {
      /* 6.16.20 : Dry hop : Min compté depuis le début de l'ébullition ; Whirlpool / Hopstand : fin de l'ébullition */
      const at =
        h.use === 'Dry hop'
          ? b0 + (+h.t || 0)
          : h.use === 'Ébullition'
            ? Math.max(b0, b1 - (+h.t || 0))
            : h.use === 'First Wort'
              ? b0
              : b1;
      const s = Math.round(at * 60),
        e = ev.find(x => Math.abs(x.s - s) < 1) || (ev.push({ s, l: '' }), ev[ev.length - 1]);
      (e.hops = e.hops || []).push(h);
    });
  /* 6.16.5 : ingrédients (sucres…) prévus à l'Ébullition : ajoutés par défaut au début de l'ébullition */
  if (b0 != null)
    (R.ings || []).forEach(r => {
      if (!r.n || ingUse(r) !== 'Ébullition') return;
      const s = Math.round(b0 * 60),
        e = ev.find(x => Math.abs(x.s - s) < 1) || (ev.push({ s, l: '' }), ev[ev.length - 1]);
      (e.ings = e.ings || []).push(r);
    });
  if (lp) lp.e = T * 60;
  /* ligne de la Chronologie après le dernier palier : courbe prolongée à plat jusqu'à elle */
  /* 6.16.41 : et jusqu'au dernier ajout de houblon (Dry hop) */
  const Tc = Math.max(0, ...CH.map(x => +x.m + du(x)), ...ev.filter(e => e.hops).map(e => e.s / 60));
  if (M.length && Tc > T) {
    T = Tc;
    P.push([T, prev]);
  }
  ev.sort((a, b) => a.s - b.s);
  rem.sort((a, b) => a.s - b.s);
  /* 6.16.36 : ordre chronologique ; au même instant (à la seconde), le palier avant ses prélèvements */
  st.sort((a, b) => Math.round(a.s) - Math.round(b.s) || (a.p ? 1 : 0) - (b.p ? 1 : 0));
  /* étape de la Chronologie : passée quand l'étape suivante commence */
  st.forEach((x, i) => {
    if (x.e == null) x.e = (st.slice(i + 1).find(y => y.s > x.s + 1e-6) || { s: T * 60 }).s;
  });
  return { P, T, T0, ev: ev.filter(e => e.s > 0), st, rem, hl };
}
/* 6.16.18 : dessin à la taille réelle de la zone (pleine largeur, textes non étirés) ; fenêtre de temps [va, vb] en
   minutes (zoom sur l'axe du temps) */
function brRunSvg(pl, Wpx, Hpx, va, vb) {
  const P = pl.P.map(q => [q[0], tV(q[1])]),
    ts = P.map(q => q[1]),
    y0 = Math.max(0, Math.floor(Math.min(...ts) / 10) * 10 - 10),
    y1 = Math.ceil(Math.max(...ts) / 10) * 10 + 10,
    T = pl.T || 1,
    a0 = va != null ? va : pl.T0 || 0,
    b0 = vb != null ? vb : T,
    W = Math.max(300, Math.round(Wpx || 1000)),
    l = 60,
    r = 20,
    bt = 34,
    X = v => l + ((v - a0) / (b0 - a0)) * (W - l - r);
  /* 6.16.6 : ajouts (houblons, ingrédients) : un libellé par ajout (icône + liste), rangés sur des lignes au-dessus du
     cadre sans se chevaucher ; trait vert pointillé du libellé jusqu'au bas de la courbe */
  const cv = document.createElement('canvas').getContext('2d');
  cv.font = '13px sans-serif';
  const rows = [],
    marks = pl.ev
      .filter(e => (e.hops || e.ings) && e.s / 60 >= a0 - 1e-6 && e.s / 60 <= b0 + 1e-6)
      .map(e => {
        const x = X(e.s / 60),
          txt = [...(e.hops || []), ...(e.ings || [])].map(h => gF(h.g) + ' ' + h.n).join(', '),
          w = 18 + cv.measureText(txt).width,
          a = x + w > W - 4 ? Math.max(4, x - w) : x;
        let k = 0;
        while ((rows[k] || []).some(([b, c]) => a < c + 12 && a + w > b - 12)) k++;
        (rows[k] = rows[k] || []).push([a, a + w]);
        return { e, x, txt, a, k };
      }),
    tp = Math.max(40, 22 + rows.length * 20),
    H = Hpx ? Math.max(tp + bt + 120, Math.round(Hpx)) : 370 + tp,
    Y = v => H - bt - ((v - y0) / (y1 - y0)) * (H - tp - bt);
  let o = `<svg id="brrsvg" viewBox="0 0 ${W} ${H}" data-l="${l}" data-w="${W - l - r}" data-t0="${a0}" data-t="${b0 - a0}" data-vw="${W}"><defs><clipPath id="brrclip"><rect x="${l}" y="${tp - 8}" width="${W - l - r}" height="${H - tp - bt + 16}"/></clipPath></defs><rect x="${l}" y="${tp}" width="${W - l - r}" height="${H - tp - bt}" class="frm"/>`;
  for (let v = y0; v <= y1; v += y1 - y0 > 120 ? 20 : 10)
    o += `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" class="grd"/><text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end">${v} ${tU()}</text>`;
  /* graduations du temps selon la durée visible et la largeur (environ une tous les 80 px) */
  /* 6.16.22 : graduations en h:mm (h:mm:ss au pas de 30 s), pas adapté au zoom (~ une tous les 90 px) */
  const sp = b0 - a0,
    st = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 240, 360, 720, 1440, 2880, 7200, 14400].find(k => k >= sp / Math.max(2, (W - l - r) / 90)) || 28800 /* 6.16.23 : pas longs (fermentation de plusieurs jours) */,
    hm = v => {
      const n = Math.round(Math.abs(v) * 60),
        h = Math.floor(n / 3600),
        mm = String(Math.floor(n / 60) % 60).padStart(2, '0');
      return (v < -1e-9 ? '−' : '') + h + ':' + mm + (st < 1 ? ':' + String(n % 60).padStart(2, '0') : '');
    };
  for (let v = Math.ceil(a0 / st - 1e-9) * st; v <= b0 + 1e-9; v += st)
    o += `<line x1="${X(v)}" x2="${X(v)}" y1="${tp}" y2="${H - bt}" class="grd"/><text x="${X(v)}" y="${H - bt + 16}" text-anchor="middle">${hm(v)}</text>`;
  marks.forEach(({ e, x, txt, a, k }) => {
    const y = tp - 10 - k * 20;
    o += `<line x1="${x}" x2="${x}" y1="${y + 4}" y2="${H - bt}" class="hopl"/><g class="hopi" transform="translate(${a} ${y - 11}) scale(.58)">${e.hops ? ICONS.hop : ICONS.mortar}</g><text class="hopt" x="${a + 18}" y="${y}">${hh(txt)}</text>`;
  });
  o += `<g clip-path="url(#brrclip)"><polyline class="crv" points="${P.map(q => X(q[0]).toFixed(1) + ',' + Y(q[1]).toFixed(1)).join(' ')}"/>`;
  P.forEach(q => (o += `<circle class="pt" cx="${X(q[0]).toFixed(1)}" cy="${Y(q[1]).toFixed(1)}" r="5"/>`));
  o += '</g>';
  /* 6.16.21 : chaque étape sur la courbe : trait vertical fin, nom écrit verticalement en bas (étapes du même instant
     côte à côte) ; l'étape en cours en jaune (brRunTick) */
  const sg = {};
  (pl.st || []).filter(x => !x.z).forEach(x => (sg[Math.round(x.s)] = sg[Math.round(x.s)] || []).push(x.l));
  o += '<g clip-path="url(#brrclip)">';
  Object.entries(sg).forEach(([k, ls]) => {
    const x = X(+k / 60);
    if (x < l - 1 || x > W - r + 1) return;
    o += `<g class="stp" data-s="${k}"><line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${tp}" y2="${H - bt}"/>${ls
      .map((t, j) => {
        /* près du bord droit : noms à gauche du trait */
        const tx0 = (
            x + 14 + (ls.length - 1) * 16 > W - r - 4
              ? x - 6 - (ls.length - 1 - j) * 16
              : x + (x - l < 8 ? 20 : 14) /* 6.16.38 : espace entre l'axe des températures et l'action */ + j * 16
          ).toFixed(1),
          ty = (H - bt - 6).toFixed(1);
        return `<text x="${tx0}" y="${ty}" transform="rotate(-90 ${tx0} ${ty})">${hh(t)}</text>`;
      })
      .join('')}</g>`;
  });
  o += '</g>';
  /* 6.16.19 : étiquette de chaque palier (nom + température) au-dessus de son maintien, sous la ligne si elle
     chevaucherait l'étiquette précédente */
  cv.font = '600 14px sans-serif';
  let lastR = -1e9,
    lastY = null;
  (pl.hl || []).forEach(h => {
    const xa = Math.max(X(h.a), l),
      xb = Math.min(X(h.b), W - r);
    if (xb < xa) return;
    const txt = h.n + ' ' + tF(h.t),
      w = cv.measureText(txt).width;
    /* 6.16.42 : refroidissement : libellé à droite du milieu de la pente */
    if (h.y != null) {
      const xm = X((h.a + h.b) / 2);
      if (xm >= l && xm + 10 + w <= W - r)
        o += `<text class="phl" x="${(xm + 10).toFixed(1)}" y="${Y(tV(h.y)).toFixed(1)}">${hh(txt)}</text>`;
      return;
    }
    const
      cx = Math.max(l + w / 2 + 4, Math.min(W - r - w / 2 - 4, (xa + xb) / 2)),
      yl = Y(tV(h.t));
    let y = yl - 12;
    if (cx - w / 2 < lastR + 8 && Math.abs(y - lastY) < 18) y = yl + 24;
    lastR = cx + w / 2;
    lastY = y;
    o += `<text class="phl" x="${cx.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle">${hh(txt)}</text>`;
  });
  return (
    o +
    `<line id="brcur" x1="${l}" x2="${l}" y1="${tp}" y2="${H - bt}"/><g id="brcurt" data-y="${H - bt + 16}"><rect class="bel"/><text class="bel" text-anchor="end"></text><rect class="bre"/><text class="bre"></text></g></svg>`
  );
}
function brBeep(n) {
  try {
    const A = BRRUN.ac;
    if (!A) return;
    for (let i = 0; i < (n || 2); i++) {
      const o = A.createOscillator(),
        g = A.createGain(),
        t = A.currentTime + i * 0.35;
      o.type = 'sine';
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.connect(g).connect(A.destination);
      o.start(t);
      o.stop(t + 0.3);
    }
  } catch (e) {}
}
/* 6.16.33 : compte à rebours d'un ajout de houblons : un bip court toutes les 0,5 s jusqu'à l'ajout (at), programmés un
   peu en avance sur l'horloge audio pour rester réguliers */
function brTick05(at) {
  const R = BRRUN,
    A = R.ac;
  if (!A || !R.run) return;
  if (R.bq == null || Math.abs(R.bq - R.s) > 1) R.bq = R.s - 1e-3;
  try {
    for (let q = Math.floor(R.bq * 2 + 1 + 1e-6) / 2; q <= R.s + 0.5 && q < at - 0.01; q += 0.5) {
      R.bq = q;
      const o = A.createOscillator(),
        g = A.createGain(),
        t = A.currentTime + Math.max(0, q - R.s);
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g).connect(A.destination);
      o.start(t);
      o.stop(t + 0.14);
    }
  } catch (e) {}
}
async function brWake(on) {
  const R = BRRUN;
  if (!R) return;
  try {
    if (on && !R.wl && navigator.wakeLock && document.visibilityState === 'visible')
      R.wl = await navigator.wakeLock.request('screen');
    else if (!on && R.wl) {
      await R.wl.release();
      R.wl = null;
    }
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (BRRUN && BRRUN.run && document.visibilityState === 'visible') {
    BRRUN.wl = null;
    brWake(true);
  }
});
/* 6.16.17 : étapes à cocher (avec champs de mesure écrits dans la fiche du brassin, data-re) et rappels sous la courbe ;
   (minuteur libre retiré en 6.16.37) */
function brRunSteps(pl, R = S.kv.recipe) {
  const fl = f =>
      (f || [])
        .map(
          ([k, l]) =>
            `<label>${l}<input class="re" data-re="${k}" value="${esc((R.real || {})[k] || '')}" inputmode="decimal" autocomplete="off"></label>`
        )
        .join(''),
    /* 6.16.36 : densité d'un prélèvement : même valeur que la section Prélèvements de la fiche (R.prel) */
    fp = id => {
      const g = ((R.prel || []).find(x => x.id === id) || {}).g;
      return `<label>${tx('Densité') + (uPlato() ? ' (°P)' : '')}<input class="re" data-rp="${id}" value="${g === '' || g == null ? '' : nf(dV(g), dDec())}" inputmode="decimal" autocomplete="off"></label>`;
    },
    /* paliers et lignes de la Chronologie (celles-ci portent la cloche de leur rappel) */
    rows = pl.st.map(x => ({ ...x, k: 'st', pre: x.c }));
  return `<div class="brrsteps"><h3>${tx('Journal')}</h3><table><tr class="hd"><th></th><th>${tx('Prévu')}</th><th>${tx('Étape')}</th><th>${tx('Fait le')}</th><th>${tx('Mesures')}</th><th>${tx('Notes')}</th></tr>${rows
    .map(
      x =>
        `<tr data-st="${x.id}" data-s="${x.s}" data-e="${x.e}"${x.d ? ' data-d="1"' : ''}${x.c ? ' data-c="1"' : ''} class="${x.k}"><td><input type="checkbox" data-brk="${x.id}"></td><td class="tm">${brHms(x.s)}</td><td>${x.pre ? ic('bell') + ' ' : ''}${hh(x.l)}</td><td class="fa">${brFaitT((R.fait || {})[x.id])}</td><td class="ms"><div>${x.p ? fp(x.p) : fl(x.f)}</div></td><td class="jn"><textarea data-jn="${x.id}" rows="1" aria-label="${tx('Notes')}">${hh((R.jnotes || {})[x.id] || '')}</textarea></td></tr>`
    )
    .join(
      ''
    )}<tr class="fin"><td colspan="6"><button id="brrfin">✔ ${tx('Brassin terminé')}</button></td></tr></table></div>`;
}
const brHms = v => {
  /* 6.16.22 : temps négatif (préparation avant le départ) précédé de « − » */
  const ng = v < -0.5;
  v = Math.abs(Math.round(v));
  return (
    (ng ? '−' : '') +
    Math.floor(v / 3600) +
    ':' +
    String(Math.floor(v / 60) % 60).padStart(2, '0') +
    ':' +
    String(v % 60).padStart(2, '0')
  );
};
/* 6.16.17 : état du déroulé enregistré dans le brassin (b.run) : reprise après fermeture ou mise en veille */
function brRunSave(now) {
  const R = BRRUN;
  if (!R || !R.b) return;
  R.b.run = {
    s: R.s,
    run: R.run,
    wall: Date.now(),
    chk: R.chk,
    ach: R.ach /* 6.16.31 : étapes cochées automatiquement (passées) */,
    ok: R.ok,
    w0: R.w0 /* 6.16.26 : heure du premier démarrage et position à cet instant (reprise ↺ au temps réel) */,
    s0: R.s0
  };
  R.saved = Date.now();
  save();
  /* écrit tout de suite dans la base (la sauvegarde automatique peut être espacée de plusieurs minutes) */
  if (now !== false && typeof persist === 'function') persist();
}
async function brRun(resume) {
  /* 6.16.38 : déroulé de ce brassin déjà ouvert (en arrière-plan) : on y revient */
  if (BRRUN && BRSW && BRRUN.b === BRSW.b) return brRunShow();
  const pl = brRunPlan();
  if (!pl.T) {
    notify('brrun', '⚠ Aucun palier renseigné.', 'err');
    return;
  }
  const b = BRSW && BRSW.b;
  let st = b && b.run;
  if (
    st &&
    !resume &&
    !(await bcAsk('Reprendre le déroulé du brassin là où il s’était arrêté ?', {
      title: 'Lancer le brassin',
      ok: 'Reprendre',
      cancel: 'Recommencer'
    }))
  )
    st = null;
  if (BRRUN) brRunClose(true); /* un seul déroulé ouvert : l'autre est recalculé à son retour */
  if (b && b.run && !st) {
    /* Recommencer : heures des actions effacées ; un brassin terminé, relancé, garde les siennes */
    delete b.run;
    delete b.recipe.fait;
  }
  let ac = null;
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {}
  const d = document.createElement('div');
  d.id = 'brrunv';
  d.innerHTML = `<div class="brrbar"><button id="brrplay" title="Démarrage du brassin">${ic('play')}</button><button id="brrpause" title="Pause" hidden>${ic('pause')}</button><button id="brrprev" title="Revenir au point précédent">${ic('bwd')}</button><button id="brrfwd" title="Avancer jusqu’au point suivant">${ic('fwd')}</button><button id="brrstop" title="Arrêter le brassin">${ic('stop')}</button><button id="brrback" title="Revenir à l’écran du brassin : le déroulé continue">${ic('fourquet')} <span>${tx('Brassin')}</span></button></div><div class="brrtime"><span>${tx('Écoulé')} <b class="brrel">0:00:00</b></span><span>${tx('Restant')} <b class="brrre"></b></span></div><div class="brrnotes"><div class="brrok" hidden><span class="brrokl"></span><button id="brrok">✔ ${tx('Température atteinte')}</button></div></div><div class="brrcurve" title="Molette : zoom — glisser : déplacer — double-clic : vue entière"></div>${brRunSteps(pl)}<div class="brrcd" hidden><div class="brrn"></div><div class="brrhop" hidden>${ic('hop')}<div class="brrhl"></div></div><div class="brrhop brring" hidden>${ic('mortar')}<div class="brril"></div></div></div>`;
  document.body.appendChild(d);
  /* 6.16.6 : écran ouvert en pause, le déroulé démarre au clic sur Lecture */
  BRRUN = {
    b,
    key: b ? brRunKey(b.recipe) : '',
    pl,
    el: d,
    ac,
    s: (pl.T0 || 0) * 60,
    run: false,
    at: Date.now(),
    done: 0,
    rdone: 0,
    wl: null,
    chk: {},
    ach: {},
    ok: {},
    saved: Date.now()
  };
  if (st) {
    const R = BRRUN;
    R.s = st.s != null && st.s !== '' ? +st.s : (pl.T0 || 0) * 60;
    R.chk = st.chk || {};
    R.ach = st.ach || {};
    R.ok = st.ok || {};
    R.w0 = st.w0 || null;
    R.s0 = st.s0;
    /* le déroulé tournait : le temps passé pendant la fermeture compte (jusqu'à la prochaine température à atteindre) */
    if (R.w0) {
      /* 6.16.26 : reprise : barre au temps réel écoulé depuis le premier démarrage (pauses et attentes comprises) ;
         6.16.32 : sauf si la position enregistrée (arrêt, avance) est plus loin : on la garde ; aussi par « Reprendre » ;
         les températures à atteindre déjà dépassées sont considérées comme atteintes */
      R.s = Math.min(pl.T * 60, Math.max(R.s, (+R.s0 || 0) + Math.max(0, (Date.now() - R.w0) / 1000)));
      pl.ev.forEach(e => {
        if (e.reach && e.s <= R.s + 1e-6) R.ok[Math.round(e.s)] = 1;
      });
      /* point 0 passé pendant la fermeture : heure calculée depuis le premier démarrage */
      if (R.s >= 0 && !(b.recipe.fait || {}).z0) {
        brRunDone('z0');
        b.recipe.fait.z0 = Math.min(Date.now(), +R.w0 - (+R.s0 || 0) * 1000);
        d.querySelector('tr[data-st="z0"] td.fa').textContent = brFaitT(b.recipe.fait.z0);
      }
      st.run = R.s < pl.T * 60;
    } else if (st.run) R.s += Math.max(0, (Date.now() - (+st.wall || Date.now())) / 1000);
    R.s = brRunClamp(R.s);
    R.done = pl.ev.filter(e => e.s <= R.s + 1e-6).length;
    R.rdone = pl.rem.filter(e => e.s <= R.s + 1e-6).length;
    /* 6.16.40 : paliers datés par une version précédente sans avoir été cochés */
    pl.st.forEach(x => {
      if (!x.c && !R.ach[x.id] && b && (b.recipe.fait || {})[x.id]) R.chk[x.id] = R.ach[x.id] = 1;
    });
    d.querySelectorAll('[data-brk]').forEach(c => (c.checked = !!R.chk[c.dataset.brk]));
    if (st.run) brRunState(true);
  }
  BRRUN.za = pl.T0 || 0;
  BRRUN.zb = Math.min(pl.T, BRRUN.za + 360) /* 6.16.24 : vue de départ = 6 premières heures (double-clic = tout) */;
  const cz = d.querySelector('.brrcurve');
  brRunZoomEvents(cz);
  BRRUN.ro = new ResizeObserver(() => brRunDraw());
  BRRUN.ro.observe(cz);
  brRunDraw();
  BRRUN.iv = setInterval(brRunTick, 200);
}
/* 6.16.39 : lignes du journal d'un brassin pour les notes du rendu HTML (toujours en français) : temps prévu, étape, date et
   heure, mesures ; rien tant qu'aucune action ni mesure n'est enregistrée */
function brJournal(R) {
  if (!R || !R.bid) return [];
  const real = R.real || {},
    sg = x => x.g !== '' && x.g != null;
  if (!Object.keys(R.fait || {}).length && !Object.values(real).some(v => v) && !(R.prel || []).some(sg) && !Object.keys(R.jnotes || {}).length)
    return [];
  const L0 = LANG;
  LANG = 'fr';
  try {
    return brRunPlan(R).st.map(x => {
      const p = x.p && (R.prel || []).find(y => y.id === x.p),
        ms = p
          ? sg(p)
            ? ['Densité : ' + dF(p.g)]
            : []
          : (x.f || []).filter(([k]) => real[k]).map(([k, l]) => l + ' : ' + real[k]),
        t = (R.fait || {})[x.id],
        nt = String((R.jnotes || {})[x.id] || '')
          .replace(/\s+/g, ' ')
          .trim();
      return [brHms(x.s) + ' — ' + x.l, t ? 'fait le ' + brFaitT(t) : '', ms.join(', '), nt].filter(Boolean).join(' — ');
    });
  } finally {
    LANG = L0;
  }
}
/* HTML enregistré de la recette d'un brassin, refait quand le déroulé se termine ou s'arrête */
function brHtmlUpd(b) {
  const e = (S.biblio || []).find(x => x.id === b.rid),
    j = (S.html || []).findIndex(x => x.id === b.rid);
  if (!e || j < 0 || !htmlOn()) return;
  try {
    S.html[j] = { ...S.html[j], code: withRec(e, () => htmlCode()) };
    save();
  } catch (x) {}
}
/* 6.16.38 : retour à l'écran du brassin sans arrêter le déroulé (il continue en arrière-plan, sons compris), et retour */
function brRunHide() {
  BRRUN.el.hidden = true;
  brRunSave();
  if (CURSCR === 'brassin' && BRSW) brFiche();
}
function brRunShow() {
  const R = BRRUN;
  if (R.b && (CURSCR !== 'brassin' || !BRSW || BRSW.b !== R.b)) brOpen(R.b);
  R.el.hidden = false;
  brRunRefresh();
}
/* 6.16.38 : ce qui, dans le brassin, change le déroulé */
const brRunKey = r => {
  const E = S.kv.equip;
  return JSON.stringify([
    r.mash,
    r.chrono,
    (r.prel || []).map(x => [x.id, x.m]),
    r.hops,
    r.ings,
    E.chauffe,
    E.t0
  ]);
};
/* 6.16.38 : brassin modifié après le départ (Chronologie, prélèvements…) : courbe, étapes et rappels refaits, position gardée */
function brRunRefresh() {
  const R = BRRUN;
  if (!R || !R.b) return;
  R.key = brRunKey(R.b.recipe);
  const pl = brRunPlan(R.b.recipe);
  if (pl.T) {
    const z0 = R.za === (R.pl.T0 || 0);
    R.pl = pl;
    /* pas encore démarré : départ à la première action */
    if (!R.w0 && R.s <= Math.max(0, pl.T0 * 60)) R.s = pl.T0 * 60;
    if (z0 || R.za < pl.T0) R.za = pl.T0 || 0;
    R.zb = Math.max(R.za + 1, Math.min(pl.T, R.zb));
    pl.ev.forEach(e => {
      if (e.reach && e.s < R.s - 0.01) R.ok[Math.round(e.s)] = 1;
    });
    /* action ajoutée dans le passé : son bouton apparaît, sans les bips de fin de durée */
    pl.st.forEach(x => {
      if (x.c && x.e <= R.s) R.ach[x.id] = 1;
    });
    R.done = pl.ev.filter(e => e.s <= R.s + 1e-6).length;
    R.rdone = pl.rem.filter(e => e.s <= R.s + 1e-6).length;
    R.el.querySelector('.brrsteps').outerHTML = brRunSteps(pl, R.b.recipe);
    R.el.querySelectorAll('[data-brk]').forEach(c => (c.checked = !!R.chk[c.dataset.brk]));
    R.remk = null;
  }
  brRunDraw();
}
/* date et heure d'une action (on = false : effacées), écrites dans le tableau */
function brRunFait(id, on) {
  const r = BRRUN.b && BRRUN.b.recipe;
  if (!r) return;
  r.fait = r.fait || {};
  if (on) r.fait[id] = Date.now();
  else delete r.fait[id];
  const c = BRRUN.el.querySelector(`tr[data-st="${id}"] td.fa`);
  if (c) c.textContent = brFaitT(r.fait[id]);
}
/* 6.16.40 : étape commencée et datée (« Température atteinte », point 0) : case cochée ; décochée à la main, elle le reste */
function brRunDone(id) {
  const R = BRRUN;
  brRunFait(id, true);
  R.chk[id] = R.ach[id] = 1;
  const c = R.el.querySelector(`[data-brk="${id}"]`);
  if (c) c.checked = true;
}
/* 6.16.27 : instants où s'arrêtent Précédent / Avancer : points de la courbe (montées, ajouts), étapes, départ (0) */
function brRunPts() {
  const pl = BRRUN.pl,
    /* 6.16.34 : et fin des lignes de la Chronologie qui ont une durée */
    a = [...pl.ev.map(e => e.s), ...pl.st.map(e => e.s), ...pl.st.filter(e => e.d).map(e => e.e)];
  if ((pl.T0 || 0) < 0) a.push(0);
  return [...new Set(a.map(v => Math.round(v * 1000) / 1000))].filter(v => v <= pl.T * 60).sort((x, y) => x - y);
}
/* prochaine montée en température non confirmée */
const brRunReach = () => BRRUN.pl.ev.find(e => e.reach && !BRRUN.ok[Math.round(e.s)]);
/* position bornée à la prochaine température à atteindre (la barre l'attend) */
function brRunClamp(v) {
  const e = brRunReach();
  return Math.min(v, e ? e.s : Infinity, BRRUN.pl.T * 60);
}
function brRunState(run) {
  const R = BRRUN;
  if (!R) return;
  if (run && R.s >= R.pl.T * 60) return;
  R.run = run;
  R.at = Date.now();
  if (run && !R.w0) {
    R.w0 = R.at;
    R.s0 = R.s;
  }
  R.el.querySelector('#brrplay').hidden = run;
  R.el.querySelector('#brrpause').hidden = !run;
  if (run && R.ac && R.ac.state === 'suspended') R.ac.resume();
  brWake(run);
  brRunSave();
}
/* 6.16.18 : redessin de la courbe à la taille de sa zone et dans la fenêtre de temps du zoom */
function brRunDraw() {
  const R = BRRUN;
  if (!R) return;
  R.raf = 0;
  if (R.el.hidden) return;
  const c = R.el.querySelector('.brrcurve');
  c.innerHTML = brRunSvg(R.pl, c.clientWidth, c.clientHeight, R.za, R.zb);
  brRunTick();
}
/* fenêtre de temps du zoom (minutes), bornée à [préparation, durée], 1 min au moins (6.16.22) */
function brRunZoom(a, b) {
  const R = BRRUN,
    T0 = R.pl.T0 || 0,
    D = R.pl.T - T0,
    sp = Math.min(D, Math.max(Math.min(1, D), b - a));
  a = Math.max(T0, Math.min(R.pl.T - sp, a));
  R.za = a;
  R.zb = a + sp;
  if (!R.raf) R.raf = requestAnimationFrame(brRunDraw);
}
/* minute sous le pointeur (abscisse écran) */
function brRunMin(cx) {
  const R = BRRUN,
    svg = R.el.querySelector('#brrsvg'),
    bx = svg.getBoundingClientRect(),
    px = ((cx - bx.left) / bx.width) * +svg.dataset.vw;
  return R.za + ((px - +svg.dataset.l) / +svg.dataset.w) * (R.zb - R.za);
}
/* molette = zoom centré sous le pointeur ; glisser = déplacer ; pincer = zoom ; double-clic = vue entière */
function brRunZoomEvents(c) {
  const pts = new Map();
  let drag = null;
  const scale = (f, cx) => {
    const R = BRRUN,
      tm = Math.max(R.za, Math.min(R.zb, brRunMin(cx))),
      D = R.pl.T - (R.pl.T0 || 0),
      ns = Math.min(D, Math.max(Math.min(1, D), (R.zb - R.za) * f));
    brRunZoom(tm - ((tm - R.za) * ns) / (R.zb - R.za), tm - ((tm - R.za) * ns) / (R.zb - R.za) + ns);
  };
  c.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      scale(Math.exp(Math.max(-300, Math.min(300, e.deltaY)) * 0.002), e.clientX);
    },
    { passive: false }
  );
  c.addEventListener('pointerdown', e => {
    if (e.button) return;
    c.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, e.clientX);
    const R = BRRUN,
      svg = R.el.querySelector('#brrsvg'),
      k = ((R.zb - R.za) / +svg.dataset.w) * (+svg.dataset.vw / svg.getBoundingClientRect().width);
    drag = { k, x: e.clientX, a: R.za, b: R.zb, d: 0 };
    if (pts.size === 2) {
      const [p, q] = [...pts.values()];
      drag.d = Math.abs(p - q);
    }
    c.classList.add('drag');
  });
  c.addEventListener('pointermove', e => {
    if (!drag || !pts.has(e.pointerId)) return;
    pts.set(e.pointerId, e.clientX);
    if (pts.size === 2 && drag.d > 10) {
      const [p, q] = [...pts.values()],
        d = Math.abs(p - q);
      if (d > 10) {
        scale(drag.d / d, (p + q) / 2);
        drag.d = d;
      }
      return;
    }
    const dt = (e.clientX - drag.x) * drag.k;
    brRunZoom(drag.a - dt, drag.b - dt);
  });
  const up = e => {
    pts.delete(e.pointerId);
    if (!pts.size) {
      drag = null;
      c.classList.remove('drag');
    } else if (drag) {
      const R = BRRUN;
      drag.x = [...pts.values()][0];
      drag.a = R.za;
      drag.b = R.zb;
      drag.d = 0;
    }
  };
  c.addEventListener('pointerup', up);
  c.addEventListener('pointercancel', up);
  c.addEventListener('dblclick', () => brRunZoom(BRRUN.pl.T0 || 0, BRRUN.pl.T));
}
/* 6.16.36 : boutons des actions à réaliser : une action commencée garde son bouton jusqu'au clic (ou à la coche dans le
   tableau) ; les suivantes s'ajoutent à sa droite. Redessinés seulement si la liste change */
function brRunRems() {
  const R = BRRUN,
    L = R.pl.rem.filter(e => e.s <= R.s + 1e-6 && !R.chk[e.id]).map(e => [e.id, e.l]);
  const k = JSON.stringify(L);
  if (k === R.remk) return;
  R.remk = k;
  const z = R.el.querySelector('.brrnotes');
  z.querySelectorAll('.brrrem').forEach(m => m.remove());
  z.insertAdjacentHTML(
    'beforeend',
    L.map(
      ([id, l]) =>
        `<div class="brrrem" data-id="${esc(id)}" title="${tx('Cliquer quand c’est fait')}">${ic('bell')}<span>${hh(l)}</span></div>`
    ).join('')
  );
}
function brRunTick() {
  const R = BRRUN;
  if (!R) return;
  if (R.el.hidden && R.b && brRunKey(R.b.recipe) !== R.key) return brRunRefresh();
  /* Date.now() : compte aussi le temps de mise en veille */
  const now = Date.now();
  if (R.run) R.s += (now - R.at) / 1000;
  R.at = now;
  R.s = brRunClamp(R.s);
  const end = R.pl.T * 60;
  /* 6.16.39 : début de chauffe daté au passage du point 0 */
  if (R.run && R.b && R.s >= 0 && !(R.b.recipe.fait || {}).z0) brRunDone('z0');
  /* points dépassés : un son chacun (au plus un son par passage) */
  let hit = false;
  while (R.done < R.pl.ev.length && R.pl.ev[R.done].s <= R.s + 1e-6) {
    R.done++;
    hit = true;
  }
  if (hit) brBeep(2);
  /* rappels */
  while (R.rdone < R.pl.rem.length && R.pl.rem[R.rdone].s <= R.s + 1e-6) {
    R.rdone++;
    brBeep(3);
  }
  brRunRems();
  /* température à atteindre : bouton dès le début de la montée, attente à la fin */
  const rc = brRunReach(),
    ok = R.el.querySelector('.brrok');
  if (rc && R.s >= rc.rs - 1e-6) {
    ok.hidden = false;
    ok.classList.toggle('wait', R.s >= rc.s - 1e-6);
    ok.querySelector('.brrokl').textContent = (R.s >= rc.s - 1e-6 ? tx('En attente') + ' : ' : '') + rc.l;
  } else ok.hidden = true;
  /* 6.16.31 : étape passée (data-e : le palier suivant, ou l'étape suivante pour la Chronologie, a commencé) = cochée une fois,
     automatiquement ; décochée à la main, elle le reste */
  {
    const trs = [...R.el.querySelectorAll('.brrsteps tr[data-st]')];
    let ch = false;
    trs.forEach(tr => {
      const id = tr.dataset.st,
        fin = +tr.dataset.e;
      if (R.s >= fin - 1e-6 && !R.ach[id]) {
        R.ach[id] = 1;
        /* 6.16.36 : action (Chronologie, prélèvement) : cochée seulement au clic, son bouton reste affiché */
        if (!tr.dataset.c) {
          R.chk[id] = 1;
          const c = tr.querySelector('[data-brk]');
          if (c) c.checked = true;
        }
        ch = true;
        if (tr.dataset.d) brBeep(2); /* 6.16.34 : fin de la durée d'une ligne de la Chronologie */
      }
    });
    if (ch) brRunSave();
  }
  /* étape en cours */
  /* 6.16.34 : la dernière commencée et pas encore finie (à défaut, la dernière commencée) */
  let cur = null,
    last = null;
  R.el.querySelectorAll('.brrsteps tr[data-st]').forEach(tr => {
    tr.classList.remove('cur');
    if (+tr.dataset.s > R.s + 1e-6) return;
    last = tr;
    if (+tr.dataset.e > R.s + 1e-6) cur = tr;
  });
  cur = cur || (last && !last.dataset.d ? last : null);
  if (cur) cur.classList.add('cur');
  R.el
    .querySelectorAll('#brrsvg g.stp')
    .forEach(g => g.classList.toggle('cur', !!cur && g.dataset.s === String(Math.round(+cur.dataset.s))));
  const svg = R.el.querySelector('#brrsvg');
  if (!svg) return;
  const x = +svg.dataset.l + ((R.s / 60 - +svg.dataset.t0) / +svg.dataset.t) * +svg.dataset.w,
    cl = svg.querySelector('#brcur'),
    vw = +svg.dataset.vw,
    /* 6.16.18 : barre hors de la fenêtre du zoom = masquée */
    out = x < +svg.dataset.l - 0.5 || x > +svg.dataset.l + +svg.dataset.w + 0.5;
  /* 6.16.7 : temps écoulé et restant */
  R.el.querySelector('.brrel').textContent = brHms(R.s);
  R.el.querySelector('.brrre').textContent = brHms(end - R.s);
  /* 6.16.8 : au pied de la barre rouge, temps écoulé à gauche et restant à droite (par-dessus les temps de l'axe) */
  const g = svg.querySelector('#brcurt'),
    gy = +g.dataset.y,
    tl = g.querySelector('text.bel'),
    tr = g.querySelector('text.bre');
  tl.textContent = brHms(R.s);
  tr.textContent = brHms(end - R.s);
  tl.setAttribute('y', gy);
  tr.setAttribute('y', gy);
  const wl = tl.getBBox().width,
    wr = tr.getBBox().width,
    /* jamais hors du graphique : au début et à la fin, les deux temps glissent ensemble */
    dx = x - 6 - wl < 4 ? 4 - (x - 6 - wl) : x + 6 + wr > vw - 4 ? vw - 4 - (x + 6 + wr) : 0;
  tl.setAttribute('x', (x - 6 + dx).toFixed(1));
  tr.setAttribute('x', (x + 6 + dx).toFixed(1));
  [
    [tl, 'bel'],
    [tr, 'bre']
  ].forEach(([t, k]) => {
    const b = t.getBBox(),
      r = g.querySelector('rect.' + k);
    r.setAttribute('x', b.x - 4);
    r.setAttribute('y', b.y - 2);
    r.setAttribute('width', b.width + 8);
    r.setAttribute('height', b.height + 4);
  });
  cl.setAttribute('x1', x.toFixed(1));
  cl.setAttribute('x2', x.toFixed(1));
  cl.style.display = g.style.display = out ? 'none' : '';
  const nx = R.pl.ev[R.done],
    left = nx ? nx.s - R.s : Infinity,
    cd = R.el.querySelector('.brrcd');
  if (left > 0 && left <= 30) {
    cd.hidden = false;
    R.el.querySelector('.brrn').textContent = Math.ceil(left);
    const hp = R.el.querySelector('.brrhop:not(.brring)'),
      ig = R.el.querySelector('.brring');
    hp.hidden = !nx.hops;
    if (nx.hops) brTick05(nx.s);
    if (nx.hops) R.el.querySelector('.brrhl').textContent = nx.hops.map(h => gF(h.g) + ' ' + h.n).join('\n');
    ig.hidden = !nx.ings;
    if (nx.ings) R.el.querySelector('.brril').textContent = nx.ings.map(h => gF(h.g) + ' ' + h.n).join('\n');
  } else cd.hidden = true;
  if (R.s >= end && R.run) brRunState(false);
  /* enregistrement régulier pendant la lecture (reprise) */
  if (R.run && now - R.saved > 60000) brRunSave();
}
function brRunClose(keep) {
  const R = BRRUN;
  if (!R) return;
  if (keep) brRunSave();
  else if (R.b) {
    delete R.b.run;
    save();
  }
  brRunDrop();
  /* mesures saisies pendant le déroulé : la fiche du brassin les affiche */
  if (CURSCR === 'brassin' && BRSW) brFiche();
}
/* 6.16.38 : fin de l'affichage du déroulé (fermeture, brassin supprimé, autre base ouverte) */
function brRunDrop() {
  const R = BRRUN;
  if (!R) return;
  clearInterval(R.iv);
  if (R.ro) R.ro.disconnect();
  brWake(false);
  try {
    R.ac && R.ac.close();
  } catch (e) {}
  R.el.remove();
  BRRUN = null;
}
/* fermeture de la fenêtre : état gardé pour la reprise */
addEventListener('pagehide', () => BRRUN && brRunSave(false));
document.addEventListener('visibilitychange', () => document.hidden && BRRUN && brRunSave(false));
document.addEventListener('change', e => {
  const c = e.target;
  if (!BRRUN || !c || !c.dataset || c.dataset.brk === undefined) return;
  if (c.checked) BRRUN.chk[c.dataset.brk] = 1;
  else delete BRRUN.chk[c.dataset.brk];
  if (c.closest('tr').dataset.c) brRunFait(c.dataset.brk, c.checked);
  brRunRems();
  brRunSave();
});
/* 6.16.36 : densité d'un prélèvement saisie dans le déroulé → section Prélèvements de la fiche */
document.addEventListener('input', e => {
  const c = e.target;
  if (!BRRUN || !c || !c.dataset) return;
  /* 6.16.40 : note d'une ligne du journal (R.jnotes) */
  if (c.dataset.jn !== undefined && BRRUN.b) {
    const r = BRRUN.b.recipe;
    r.jnotes = r.jnotes || {};
    if (c.value.trim()) r.jnotes[c.dataset.jn] = c.value;
    else delete r.jnotes[c.dataset.jn];
    save();
    return;
  }
  if (c.dataset.rp === undefined) return;
  const x = (S.kv.recipe.prel || []).find(y => y.id === c.dataset.rp);
  if (!x) return;
  x.g = brSg(c.value) ?? '';
  save();
});
document.addEventListener('change', e => {
  const d = BRRUN && e.target.dataset;
  if (d && (d.rp !== undefined || d.jn !== undefined)) brRunSave();
});
/* 6.16.30 : clic sur un rappel = fait (rappel masqué, étape cochée) */
document.addEventListener('click', e => {
  const m = e.target.closest && e.target.closest('#brrunv .brrrem');
  if (!m || !BRRUN) return;
  const id = m.dataset.id;
  if (id) {
    BRRUN.chk[id] = 1;
    brRunFait(id, true);
    const c = BRRUN.el.querySelector(`[data-brk="${id}"]`);
    if (c) c.checked = true;
    /* 6.16.37 : déroulé pas encore démarré : le clic sur la première action lance le chrono (comme Lecture) */
    if (!BRRUN.w0) brRunState(true);
    else brRunSave();
  }
  brRunRems();
});
document.addEventListener('click', async e => {
  const t = e.target.closest && e.target.closest('#brrunv button');
  if (!t || !BRRUN) return;
  const R = BRRUN;
  if (t.id === 'brrback') brRunHide();
  else if (t.id === 'brrplay') brRunState(true);
  else if (t.id === 'brrpause') brRunState(false);
  else if (t.id === 'brrok') {
    /* 6.16.17 : température atteinte (en avance : saut au point ; en attente : la suite repart d'ici) */
    const rc = brRunReach();
    if (rc) {
      R.ok[Math.round(rc.s)] = 1;
      const pa = R.pl.st.find(x => !x.c && !x.z && Math.abs(x.s - rc.s) < 1);
      if (pa) brRunDone(pa.id);
      /* 6.16.42 : palier de refroidissement : terminé quand sa température est atteinte */
      if (rc.id) brRunDone(rc.id);
      /* 6.16.29 : point avec un ajout (houblons, ingrédients) : barre à 30 s avant, lecture lancée, compte à rebours
         (comme Avancer) ; sinon saut au point */
      if (((rc.hops && rc.hops.length) || (rc.ings && rc.ings.length)) && R.s < rc.s - 30) {
        R.s = rc.s - 30;
        if (!R.run) brRunState(true);
      } else R.s = Math.max(R.s, rc.s);
      R.at = Date.now();
      brRunTick();
      brRunSave();
    }
  } else if (t.id === 'brrprev') {
    /* 6.16.26 : point précédent (2 s de marge : un nouveau clic recule encore) ; les températures à atteindre situées
       après la nouvelle position redeviennent à confirmer ; sans point avant : début du déroulé */
    const pv = brRunPts().filter(v => v < R.s - 2).pop();
    R.s = pv != null ? pv : (R.pl.T0 || 0) * 60;
    R.pl.ev.forEach(e => {
      if (!e.reach || e.s <= R.s + 1e-6) return;
      delete R.ok[Math.round(e.s)];
      const pa = R.pl.st.find(x => !x.c && !x.z && Math.abs(x.s - e.s) < 1);
      if (pa) brRunFait(pa.id, false);
    });
    if (R.s < -1e-6) brRunFait('z0', false);
    R.done = R.pl.ev.filter(e => e.s <= R.s + 1e-6).length;
    R.rdone = R.pl.rem.filter(e => e.s <= R.s + 1e-6).length;
    /* 6.16.31 : étapes cochées automatiquement qui ne sont plus passées : décochées */
    {
      const trs = [...R.el.querySelectorAll('.brrsteps tr[data-st]')];
      trs.forEach(tr => {
        const id = tr.dataset.st,
          /* 6.16.40 : palier commencé (daté) : décoché seulement si on revient avant son début */
          fin = +(!tr.dataset.c && R.b && (R.b.recipe.fait || {})[id] ? tr.dataset.s : tr.dataset.e);
        if (R.ach[id] && R.s < fin - 1e-6) {
          delete R.ach[id];
          if (tr.dataset.c) return; /* 6.16.36 : cochée à la main : gardée */
          delete R.chk[id];
          const c = tr.querySelector('[data-brk]');
          if (c) c.checked = false;
        }
      });
    }
    R.at = Date.now();
    brRunTick();
    brRunSave();
  } else if (t.id === 'brrfwd') {
    /* 6.16.27 : point suivant = montée, ajout ou étape de la Chronologie (préparations, départ à 0) */
    const v = brRunPts().find(x => x > R.s + 1e-6),
      nx = v == null ? null : R.pl.ev.find(e => Math.abs(e.s - v) < 1e-6) || { s: v };
    if (nx) {
      /* une température à atteindre sur le chemin est considérée comme atteinte */
      R.pl.ev.forEach(e => {
        if (e.reach && e.s <= nx.s + 1e-6) R.ok[Math.round(e.s)] = 1;
      });
      /* 6.16.11 : point suivant avec un ajout (houblons, ingrédients) → barre arrêtée 30 s avant, lecture lancée :
         le compte à rebours se déroule ; déjà dans les 30 s → saut sur le point, comme avant */
      const add = (nx.hops && nx.hops.length) || (nx.ings && nx.ings.length);
      if (add && R.s < nx.s - 30) {
        R.s = nx.s - 30;
        if (!R.run) brRunState(true);
      } else R.s = nx.s;
      brRunTick();
      brRunSave();
    }
  } else if (t.id === 'brrfin') {
    /* 6.16.21 : brassin terminé = statut « Terminé », déroulé arrêté et effacé, retour à la fiche */
    if (
      await bcAsk('Déclarer le brassin terminé ? Le déroulé s’arrête et plus aucune information de ce brassin ne sera modifiable.', {
        title: 'Brassin terminé',
        ok: 'Oui',
        cancel: 'Non'
      })
    ) {
      const b = R.b;
      /* 6.16.41 : b.clos = brassin verrouillé (fiche et feuille en lecture seule) */
      if (b) {
        b.statut = 'fini';
        b.clos = 1;
      }
      brRunClose();
      if (b) brHtmlUpd(b);
    }
  } else if (t.id === 'brrstop') {
    /* 6.16.32 : Arrêter = retour à la fiche, état gardé pour la reprise (↺, « Lancer le brassin › Reprendre ») */
    if (
      await bcAsk('Arrêter le déroulé du brassin et revenir à la fiche du brassin ?', {
        title: 'Arrêter le brassin',
        ok: 'Oui',
        cancel: 'Non'
      })
    ) {
      brRunSave();
      if (R.b) R.b.run.stop = 1; /* 6.16.38 : arrêté : la fiche propose de nouveau « Lancer le brassin » */
      const b = R.b;
      brRunDrop();
      if (b) brHtmlUpd(b);
      save();
      if (typeof persist === 'function') persist();
      if (CURSCR === 'brassin' && BRSW) brFiche();
    }
  }
});
