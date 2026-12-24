/* Import Beer.xml (BeerXML 1.0) → recettes de la bibliothèque. Les recettes importées sont en LECTURE SEULE : il faut les copier pour les modifier.
   Chargé AVANT app.js : ne dépend des globales de app.js (S, COLS, TXT, find, fill, defaults, labM, MASH, withRec, htmlCode, upsertRecipe, ensureMash,
   save, show, biblio, main, hh, fd) qu'à l'appel. */
const bxKids = (el, tag) => (el ? [...el.children].filter(c => c.tagName === tag) : []),
  bxOne = (el, tag) => bxKids(el, tag)[0],
  bxTx = (el, tag) => {
    const n = bxOne(el, tag);
    return n ? n.textContent.trim() : '';
  },
  bxNum = (el, tag) => {
    const v = parseFloat(bxTx(el, tag).replace(',', '.'));
    return isFinite(v) ? v : null;
  };
const bxNorm = s =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\bbestmalz\b/g, 'best')
    .replace(/\b(malt|malts|de|du|des|the)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
/* ingrédient de la bibliothèque : nom identique, sinon tous les mots du nom de la bibliothèque figurent dans celui du fichier (le plus précis gagne) ;
   pour les houblons, l'inverse est accepté aussi (« Saaz » ↔ « Saaz (CZ) »). Jamais de correspondance partielle de mot (« Spalt » ≠ « Strisslespalt »). */
function bxMatch(t, name) {
  const q = bxNorm(name);
  if (!q) return null;
  const qt = q.split(' ');
  let best = null,
    bl = 0;
  for (const x of S[t]) {
    const n = bxNorm(x.name);
    if (!n) continue;
    if (n === q) return x;
    const nt = n.split(' '),
      sub = (a, b) => a.every(w => b.includes(w));
    if ((sub(nt, qt) || (t === 'hops' && sub(qt, nt))) && n.length > bl && Math.min(n.length, q.length) >= 4) {
      best = x;
      bl = n.length;
    }
  }
  return best;
}
/* ingrédient absent de la bibliothèque : ajouté avec les données du fichier (pour que la recette se calcule) */
/* options de l'import en cours : noCreate = ingrédient inconnu conservé en texte (import PDF), src = libellé de la source, unk = noms inconnus */
let BXO = { noCreate: false, src: '', unk: [], rec: [], cur: '' };
const bxInfo = (t, m) =>
  t === 'malts'
    ? [
        m.ebc ? 'couleur ' + cF(m.ebc) : '',
        m.potentiel ? 'rendement ≈ ' + Math.round(m.potentiel / 3.846) + ' %' : '',
        m.maltier || ''
      ]
        .filter(Boolean)
        .join(', ')
    : t === 'hops'
      ? m.alpha_min
        ? 'alpha ' + m.alpha_min + ' %'
        : ''
      : t === 'yeasts'
        ? [m.labo || '', m.att_min ? 'atténuation ' + m.att_min + ' %' : ''].filter(Boolean).join(', ')
        : '';
/* ingrédients inconnus (import PDF) mémorisés dans Paramètres › « À rechercher » */
function bxToFind(recs) {
  const E = S.kv.equip;
  E.arech = E.arech || [];
  for (const r of recs) {
    const q = bxNorm(r.n),
      x = E.arech.find(y => y.t === r.t && bxNorm(y.n) === q);
    if (x) {
      if (r.r && !x.r.includes(r.r)) x.r.push(r.r);
      if (!x.i && r.i) x.i = r.i;
    } else E.arech.push({ t: r.t, n: r.n, i: r.i || '', r: r.r ? [r.r] : [] });
  }
  E.arech = E.arech.filter(y => !bxMatch(y.t, y.n) && !find(y.t, y.n));
}
function bxIng(t, name, mk, added) {
  let d = bxMatch(t, name);
  if (!d && BXO.noCreate) {
    if (!BXO.unk.includes(name)) BXO.unk.push(name);
    BXO.rec.push({ t, n: name, i: bxInfo(t, mk), r: BXO.cur });
    return null;
  }
  if (!d) {
    d = { name, ...mk };
    S[t].push(d);
    fill(t);
    added[t] = (added[t] || 0) + 1;
  }
  return d;
}
function bxStyle(n) {
  if (!n) return '';
  const al = s =>
      bxNorm(s)
        .replace(/\b(amerikansk|americaine|americain|americana|amerikanisch)\b/g, 'american')
        .replace(/\b(belge|belga|belgisch)\b/g, 'belgian'),
    q = al(n),
    qt = q.split(' ');
  const nm = s => al(String(s.name).replace(/^\d+[A-Za-z]?\s+/, ''));
  return (
    (
      S.styles.find(s => nm(s) === q) ||
      S.styles.find(s => {
        const x = nm(s);
        return x && (x.includes(q) || q.includes(x));
      }) ||
      S.styles
        .filter(s => {
          const x = nm(s).split(' ');
          return x.length >= 2 && x.every(w => qt.includes(w));
        })
        .sort((a, b) => nm(b).length - nm(a).length)[0] ||
      {}
    ).name || n
  );
}
function bxRecipe(r, file, added) {
  BXO.cur = bxTx(r, 'NAME') || 'Recette importée';
  const name = BXO.cur,
    st = bxOne(r, 'STYLE'),
    est = {
      og: bxNum(r, 'EST_OG'),
      fg: bxNum(r, 'EST_FG'),
      ibu: bxNum(r, 'IBU'),
      ebc: bxNum(r, 'EST_COLOR'),
      abv: bxNum(r, 'EST_ABV')
    };
  const malts = bxKids(bxOne(r, 'FERMENTABLES'), 'FERMENTABLE')
    .map(f => {
      const nm = bxTx(f, 'NAME'),
        y = bxNum(f, 'YIELD') || 0,
        d = bxIng(
          'malts',
          nm,
          { maltier: bxTx(f, 'SUPPLIER'), ebc: bxNum(f, 'COLOR') || 0, potentiel: Math.round(y * 3.846) },
          added
        );
      return { n: d ? labM(d) : nm, g: Math.round((bxNum(f, 'AMOUNT') || 0) * 1000) };
    })
    .filter(x => x.g > 0);
  const hops = bxKids(bxOne(r, 'HOPS'), 'HOP')
    .map(h => {
      const nm = bxTx(h, 'NAME'),
        a = bxNum(h, 'ALPHA') || 0,
        U = bxTx(h, 'USE').toLowerCase(),
        nt = bxTx(h, 'NOTES').toLowerCase(),
        use = /dry/.test(U)
          ? 'Dry hop'
          : /first|mash/.test(U)
            ? 'First Wort'
            : /hop ?stand/.test(nt)
              ? 'Hopstand'
              : /aroma|whirl/.test(U) || /whirl/.test(nt)
                ? 'Whirlpool'
                : 'Ébullition',
        d = bxIng('hops', nm, { alpha_min: a, alpha_max: a }, added);
      return {
        n: d ? d.name : nm,
        g: Math.round((bxNum(h, 'AMOUNT') || 0) * 10000) / 10,
        use,
        t:
          use === 'Dry hop' && (bxNum(h, 'TIME') || 0) >= 1440
            ? Math.round((bxNum(h, 'TIME') || 0) / 1440)
            : Math.round(bxNum(h, 'TIME') || 0)
      };
    })
    .filter(x => x.g > 0);
  const yeasts = bxKids(bxOne(r, 'YEASTS'), 'YEAST').map(y => {
    const nm = bxTx(y, 'NAME'),
      at = bxNum(y, 'ATTENUATION') || 75,
      d = bxIng('yeasts', nm, { labo: bxTx(y, 'LABORATORY'), att_min: at, att_max: at }, added);
    const w = /true/i.test(bxTx(y, 'AMOUNT_IS_WEIGHT')),
      gr = (bxNum(y, 'AMOUNT') || 0) * 1000;
    return { n: d ? d.name : nm, g: w ? Math.max(1, Math.round(gr / 11)) : 1 };
  });
  const ings = bxKids(bxOne(r, 'MISCS'), 'MISC')
    .map(m => {
      const g = bxNum(m, 'AMOUNT') || 0,
        w = /true/i.test(bxTx(m, 'AMOUNT_IS_WEIGHT'));
      return { n: bxTx(m, 'NAME'), g: w ? Math.round(g * 10000) / 10 : Math.round(g * 10000) / 10 };
    })
    .filter(x => x.n);
  if (BXO.noCreate)
    ings.forEach(m => {
      const b = m.n.replace(/\s*\([^)]*\)\s*$/, '').trim();
      if (b && !bxMatch('ings', b) && !find('ings', b)) {
        if (!BXO.unk.includes(b)) BXO.unk.push(b);
        BXO.rec.push({ t: 'ings', n: b, i: '', r: BXO.cur });
      }
    });
  const ms = bxOne(r, 'MASH'),
    steps = bxKids(bxOne(ms, 'MASH_STEPS'), 'MASH_STEP'),
    boil = bxNum(r, 'BOIL_TIME');
  const mash = [
    ...steps.map(s => ({
      k: bxTx(s, 'NAME') || 'Palier',
      t: bxNum(s, 'STEP_TEMP') ?? '',
      m: bxNum(s, 'STEP_TIME') ?? '',
      role: ''
    })),
    { k: MASH[4], t: bxNum(ms, 'SPARGE_TEMP') ?? '', m: '', role: 'rinse' },
    { k: MASH[6], t: 100, m: boil ?? 60, role: 'boil' }
  ];
  const ferm = [
      ['PRIMARY', 'Fermentation primaire'],
      ['SECONDARY', 'Fermentation secondaire'],
      ['TERTIARY', 'Fermentation tertiaire']
    ]
      .map(([k, l]) => {
        const a = bxNum(r, k + '_AGE'),
          t = bxNum(r, k + '_TEMP');
        return a ? l + ' : ' + a + ' j' + (t != null ? ' à ' + t + ' °C' : '') : '';
      })
      .filter(Boolean),
    carb = bxNum(r, 'CARBONATION'),
    notes = [
      bxTx(r, 'NOTES'),
      ms ? bxTx(ms, 'NOTES') : '',
      ferm.join('\n') + (carb ? (ferm.length ? '\n' : '') + 'Carbonatation : ' + carb + ' vol. CO₂' : '')
    ]
      .filter(Boolean)
      .join('\n\n');
  const D = defaults().recipe,
    id = 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    vol = bxNum(r, 'BATCH_SIZE') || 20;
  const R = {
    ...D,
    id,
    name,
    style: bxStyleImp(st ? bxTx(st, 'NAME') : ''),
    brasseur: bxTx(r, 'BREWER') || bxTx(r, 'ASST_BREWER') || '-',
    date: '',
    ogT: est.og || D.ogT,
    ibuT: est.ibu ? Math.round(est.ibu) : D.ibuT,
    malts,
    hops,
    yeasts,
    ings,
    mash,
    notes,
    imp: 1,
    impd: {
      src: BXO.src || (/^https?:/.test(file) ? 'Brewfather' : 'Beer.xml'),
      file,
      est,
      eff: bxNum(r, 'EFFICIENCY'),
      batch: vol,
      boil: bxNum(r, 'BOIL_SIZE'),
      type: bxTx(r, 'TYPE')
    }
  };
  if (bxNum(r, 'CARBONATION_TEMP') != null) R.tcarbo = bxNum(r, 'CARBONATION_TEMP');
  return { id, name, style: R.style, date: R.date, vol, brasseur: R.brasseur, imp: 1, est, recipe: R };
}
/* décodage selon le prologue XML (ISO-8859-1 pour la plupart des exports) */
async function bxRead(f) {
  const buf = await f.arrayBuffer(),
    head = new TextDecoder('latin1').decode(buf.slice(0, 200)),
    m = /encoding=["']([\w-]+)["']/i.exec(head);
  let enc = ((m && m[1]) || 'utf-8').toLowerCase();
  let s;
  try {
    s = new TextDecoder(enc).decode(buf);
  } catch (e) {
    s = new TextDecoder('utf-8').decode(buf);
  }
  return s.replace(/^﻿/, '');
}
function bxImportTexts(items) {
  const added = {},
    ok = [],
    errs = [],
    unk = [],
    rec = [],
    idx = [];
  for (const it of items) {
    BXO = { noCreate: !!it.noCreate, src: it.src || '', unk: [], rec: [], cur: '' };
    try {
      const doc = new DOMParser().parseFromString(it.text, 'text/xml');
      if (doc.querySelector('parsererror')) throw new Error('XML invalide');
      const rs = [...doc.getElementsByTagName('RECIPE')];
      if (!rs.length) throw new Error('aucune recette (<RECIPE>) trouvée');
      rs.forEach(r => {
        const e = bxRecipe(r, it.name, added),
          i = S.biblio.findIndex(
            x => x.imp && x.name === e.name && (x.brasseur || '') === (e.brasseur || '') && bxSig(x) === bxSig(e)
          );
        if (i >= 0) {
          e.id = S.biblio[i].id;
          e.recipe.id = e.id;
          e.recipe.brasseur = S.biblio[i].brasseur || e.recipe.brasseur;
          e.brasseur = e.recipe.brasseur;
          S.biblio[i] = e;
          idx.push(i);
        } else {
          S.biblio.push(e);
          idx.push(S.biblio.length - 1);
        }
        if (htmlOn())
          try {
            const h = { id: e.id, name: e.name, date: e.date, code: withRec(e, () => htmlCode()) },
              j = S.html.findIndex(x => x.id === e.id);
            j >= 0 ? (S.html[j] = h) : S.html.push(h);
          } catch (x) {}
        ok.push(e.name);
      });
    } catch (e) {
      errs.push(it.name + ' : ' + e.message);
    }
    unk.push(...BXO.unk);
    rec.push(...BXO.rec);
  }
  BXO = { noCreate: false, src: '', unk: [], rec: [], cur: '' };
  if (rec.length) bxToFind(rec);
  if (ok.length || rec.length) save();
  return { ok, errs, added, unk: [...new Set(unk)], idx };
}
/* brasseur absent du fichier : une boîte de dialogue le demande (vide / Annuler = laissé vide) et l'insère dans la recette */
/* signature chiffrée d'une recette (volume + toutes les quantités) : une ré-importation identique REMPLACE la recette, une recette différente de même nom est AJOUTÉE (plusieurs recettes peuvent porter le même nom) */
const bxSig = b => {
  const R = b.recipe || {},
    a = [...(R.malts || []), ...(R.ings || []), ...(R.hops || []), ...(R.yeasts || [])]
      .map(x => Math.round((+x.g || 0) * 10) / 10)
      .sort((p, q) => p - q);
  return JSON.stringify([Math.round((+b.vol || 0) * 10) / 10, a]);
};
/* noms de brasseurs déjà présents dans la bibliothèque (+ saisis pendant cet import) pour l'autocomplétion */
const bxBrewerNames = extra => {
  const m = new Map();
  [...S.biblio.map(b => b.brasseur), ...(extra || [])].forEach(n => {
    n = String(n || '').trim();
    if (n && !m.has(n.toLowerCase())) m.set(n.toLowerCase(), n);
  });
  return [...m.values()].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
};
async function bxAskBrewers(items) {
  const known = [];
  for (const it of items) {
    try {
      const doc = new DOMParser().parseFromString(it.text, 'text/xml');
      if (doc.querySelector('parsererror')) continue;
      let ch = 0;
      for (const r of [...doc.getElementsByTagName('RECIPE')]) {
        const kid = n => [...r.children].find(e => e.tagName === n),
          b = kid('BREWER'),
          ab = kid('ASST_BREWER');
        if (((b && b.textContent) || (ab && ab.textContent) || '').trim()) continue;
        const nm = ((kid('NAME') && kid('NAME').textContent) || '').trim() || it.name,
          v = await bcPrompt(
            'Le nom du brasseur n’est pas indiqué dans le fichier pour la recette « ' +
              nm +
              ' ».\nQui l’a brassée ? (laisser vide si inconnu : « - »)',
            {
              title: 'Nom du brasseur',
              ok: 'Valider',
              cancel: 'Passer',
              placeholder: 'Nom du brasseur',
              list: bxBrewerNames(known)
            }
          );
        const nv = (v && v.trim()) || '-';
        {
          let e = b;
          if (!e) {
            e = doc.createElement('BREWER');
            r.insertBefore(e, r.firstChild);
          }
          e.textContent = nv;
          if (nv !== '-') known.push(nv);
          ch = 1;
        }
      }
      if (ch) it.text = new XMLSerializer().serializeToString(doc);
    } catch (e) {}
  }
  return items;
}
/* import (6.15.28) : style absent du référentiel BJCP (après recherche d'un nom proche) → 34C Experimental Beer */
function bxStyleImp(n) {
  if (!n) return '';
  const v = bxStyle(n);
  if (find('styles', v)) return v;
  const x = (S.styles || []).find(s => /^34C\b/.test(s.name));
  return x ? x.name : '34C Experimental Beer';
}
async function bxImport(files) {
  const items = [],
    errs0 = [];
  for (const f of files) {
    try {
      items.push({ name: f.name, text: await bxRead(f), noCreate: true });
    } catch (e) {
      errs0.push(f.name + ' : ' + e.message);
    }
  }
  await bxAskBrewers(items);
  const r = bxImportTexts(items);
  r.errs.push(...errs0);
  r.relinked = await bxRelinkAsk(r.idx, 'Import terminé');
  return r;
}
function bxCopy(b) {
  const R = JSON.parse(JSON.stringify(b.recipe));
  R.id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  R.name = (b.name || 'Sans nom') + ' (copie)';
  delete R.imp;
  delete R.stk;
  R.origine = b.imp
    ? ((R.impd && R.impd.src) || 'Beer.xml') +
      (R.impd && R.impd.file ? ' — ' + R.impd.file : '') +
      (R.brasseur ? ' (' + R.brasseur + ')' : '')
    : 'copie';
  if (b.imp) R.brasseur = 'Moi';
  const had = courList().length;
  S.kv.recipe = R;
  S.kv.equip.vol = b.vol;
  ensureMash();
  upsertRecipe();
  save();
  show('conception');
  courAskReset(had);
}
/* ---------- lecture seule dans l'écran Conception ---------- */
let BXOBS = null;
function bxUnlock() {
  if (BXOBS) {
    BXOBS.disconnect();
    BXOBS = null;
  }
}
function bxLock() {
  bxUnlock();
  const R = S.kv && S.kv.recipe;
  if (!R || !R.imp || typeof main === 'undefined') return;
  const apply = () => {
    if (!main.querySelector('.bxban'))
      main.insertAdjacentHTML(
        'afterbegin',
        `<div class="bxban noprint">🔒 Recette importée de ${(R.impd && R.impd.src) || 'Beer.xml'}${R.brasseur ? ' (' + hh(R.brasseur) + ')' : ''} : <b>lecture seule</b>. Pour la modifier, copiez-la d’abord. <button data-bcopycur="1">📄 Copier pour modifier</button></div>`
      );
    main.querySelectorAll('input,select,textarea,button').forEach(e => {
      if (!e.closest('.bxban') && e.id !== 'newrec') e.disabled = true;
    });
  };
  apply();
  BXOBS = new MutationObserver(apply);
  BXOBS.observe(main, { childList: true, subtree: true });
}
function conception() {
  conception0();
  bxLock();
}
/* ---------- vue « cartes » de la bibliothèque ---------- */
const BXSRM = [
  'FFE699',
  'FFD878',
  'FFCA5A',
  'FFBF42',
  'FBB123',
  'F8A600',
  'F39C00',
  'EA8F00',
  'E58500',
  'DE7C00',
  'D77200',
  'CF6900',
  'CB6200',
  'C35900',
  'BB5100',
  'B54C00',
  'B04500',
  'A63E00',
  'A13700',
  '9B3200',
  '952D00',
  '8E2900',
  '882300',
  '821E00',
  '7B1A00',
  '771900',
  '701400',
  '6A0E00',
  '660D00',
  '5E0B00',
  '5A0A02',
  '600903',
  '520907',
  '4C0505',
  '470606',
  '440607',
  '3F0708',
  '3B0607',
  '3A070B',
  '36080A'
];
const bxColor = ebc => '#' + BXSRM[Math.max(0, Math.min(39, Math.round((+ebc || 0) / 1.97) - 1))];
const bxGlass = c =>
  `<svg viewBox="0 0 46 56" width="46" height="56" aria-hidden="true"><path d="M3 2h40l-4.5 48a4 4 0 0 1-4 3.6H11.5a4 4 0 0 1-4-3.6z" fill="${c}"/><path d="M5.2 8h35.6l-.7 7.5H5.9z" fill="#fff" opacity=".92"/><path d="M12 19l2.4 26" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".55"/><rect x="25" y="6" width="9" height="8" rx="1" fill="${c}" opacity=".0"/></svg>`;
/* 6.14.8 : chope d'OpenMaltForge (emoji 🍺 de Noto Emoji, Google — licence Apache 2.0, voir lib/NOTO-EMOJI-LICENSE.txt),
   bière recolorée selon la couleur de la recette : dégradé (foncé → clair) et bulles. Dessin d'origine 128 × 128. */
const BX_MUG =
  '<path style="opacity:0.5;fill:#FFFFFF;" d="M108.69,45.31c-5.59-3.45-12.96-2.82-16.36-2.24v-3.96c0,0,2.36-0.87,2.11-3.72 c-0.25-2.85-6.82-3.1-6.82-3.1l-59.75-0.12c0,0-3.1,0.5-3.1,3.35S27,38.86,27,38.86s-0.74,58.51-0.99,60.12 c-0.25,1.61-1.98,8.06-2.48,10.16c-0.5,2.11,0,3.47,1.61,4.83c1.61,1.36,11.78,9.67,33.72,10.29c21.44,0.61,31.36-7.56,33.34-9.3 c1.22-1.06,1.98-3.1,1.61-4.59s-1.36-9.05-1.36-9.05l-0.1-4.32c1.64-0.13,3.69-0.41,5.55-1.01c6.2-1.98,13.55-7.5,15.99-14.01 C117.25,73.08,119.61,52.06,108.69,45.31z M101.13,81.63c-3,3.06-6.59,3.6-8.8,3.7V54.54c2.26-0.43,6.58-1.02,9.17,0.07 c2.36,0.99,3.72,2.6,4.46,6.2C106.4,62.88,107.21,75.43,101.13,81.63z"/><path style="opacity:0.7;fill:#E0E0E0;" d="M108.69,45.31c-5.59-3.45-12.96-2.82-16.36-2.24v-3.96c0,0,2.36-0.87,2.11-3.72 c-0.25-2.85-6.82-3.1-6.82-3.1l-59.75-0.12c0,0-3.1,0.5-3.1,3.35S27,38.86,27,38.86s-0.74,58.51-0.99,60.12 c-0.25,1.61-1.98,8.06-2.48,10.16c-0.5,2.11,0,3.47,1.61,4.83c1.61,1.36,11.78,9.67,33.72,10.29c21.44,0.61,31.36-7.56,33.34-9.3 c1.22-1.06,1.98-3.1,1.61-4.59s-1.36-9.05-1.36-9.05l-0.1-4.32c1.64-0.13,3.69-0.41,5.55-1.01c6.2-1.98,13.55-7.5,15.99-14.01 C117.25,73.08,119.61,52.06,108.69,45.31z M101.13,81.63c-3,3.06-6.59,3.6-8.8,3.7V54.54c2.26-0.43,6.58-1.02,9.17,0.07 c2.36,0.99,3.72,2.6,4.46,6.2C106.4,62.88,107.21,75.43,101.13,81.63z"/><polygon style="fill:#FFFFFF;" points="28.84,94.82 28.38,107.77 34.74,114.13 36.79,115.49 36.87,103.98 32.62,100.35 "/><path style="fill:#D5D5D5;" d="M26.49,109.36c0.08,0.53,5.15,5.91,15.15,9.24s22.27,3.48,33.7,0.83s15.75-9.47,15.75-9.47 s0.23-1.44-1.06-2.04s-4.39-0.68-6.44,1.44c-2.01,2.08-2.2,5.38-2.2,5.38s-2.2-4.24-7.5-3.18c-5.51,1.1-7.27,6.67-7.27,6.67 s-2.27-4.77-7.73-4.85c-5.45-0.08-8.48,5.6-8.48,5.6s0.91-6.51-5.83-8.33c-6.38-1.72-8.94,3.56-8.94,3.56s-0.27-5.2-3.26-6.97 C28.31,104.81,26.49,109.36,26.49,109.36z"/><polygon style="fill:#EBC990;" points="29.63,34.02 29.53,43.88 29.5,47.65 66.27,69.9 88.88,45.04 88.9,34.43 "/><path style="fill:#9D9D9C;" d="M29.95,92.34c0,0-1.93,0.11-1.48,2.63c0.27,1.46,5.84,16.94,31.02,16.71 c24.26-0.22,29.69-15.34,29.87-16.71c0.34-2.63-2.98-1.72-2.98-1.72L29.95,92.34z"/><radialGradient id="__G__" cx="60.3293" cy="13.4613" r="96.2252" gradientTransform="matrix(-0.0172 0.9999 -0.7492 -0.0129 71.452 -46.6856)" gradientUnits="userSpaceOnUse"><stop offset="0.5939" style="stop-color:__D__"/><stop offset="0.8962" style="stop-color:__L__"/></radialGradient><path style="fill:url(#__G__);" d="M58.92,50.57c-18.2,0.57-29.41-6.18-29.41-6.18s-0.31,43.57-0.23,46.24 c0.11,3.89,4.92,19.46,29.76,19.23c24.84-0.23,29.99-15.68,29.99-19.69c0-2.18-0.11-45.78-0.11-45.78S81,49.87,58.92,50.57z"/><path style="fill:#FFFFFF;" d="M91.73,47.06c0.24,2.87,4.54,0.98,8.79,1.07c4.65,0.1,7.45,2.04,7.69-0.64 c0.24-2.72-4.55-3.41-8.39-3.61C97.18,43.74,91.5,44.29,91.73,47.06z"/><path style="fill:#9E9E9E;" d="M92.1,52.42c-0.62,0.67-0.11,4.21,0.21,4.45c0.59,0.46,4.22-1.69,8.04-0.42 c6.22,2.06,5.46,6.18,5.83,6.1c0.39-0.08,1.37-6.94-3.85-9.77C98.4,50.66,92.72,51.75,92.1,52.42z"/><path style="fill:#FFFFFF;" d="M92.66,87.07c-0.73,0.64-0.41,2.99,2,2.95c2.72-0.05,6.53-0.91,9.66-4.62 c2.23-2.64,2.72-7.44,1.86-7.44s-2.45,4.9-6.85,7.21C95.29,87.29,93.43,86.39,92.66,87.07z"/><path style="fill:#9E9E9E;" d="M92.17,93.56l0.2,4.66c0,0,7.47,0.42,14.98-5.62c9.2-7.39,9.07-21.6,9.03-21.62 c-0.1-0.05-2.95,12.44-10.98,18.22C98.92,93.87,92.17,93.56,92.17,93.56z"/><path style="fill:__B__;" d="M62.69,61.89c-1.03,1.64-0.59,3.25,0.23,3.72c1.01,0.58,2.55-0.09,3.29-1.62 c0.65-1.34,0.65-2.81-0.57-3.38C64.68,60.16,63.59,60.45,62.69,61.89z"/><path style="fill:__B__;" d="M54.35,71.93c-1.07,0.85-0.65,2.16,0.06,3.09c0.76,1,2.21,1.42,3.01,0.71 c0.77-0.69,0.71-2.13-0.11-3.18C56.62,71.68,55.32,71.16,54.35,71.93z"/><path style="fill:__B__;" d="M53.11,81.31c-1.99,0.06-2.21,2.01-2.07,2.84c0.1,0.57,0.62,1.81,2.5,1.76s2.1-2.04,1.99-2.75 C55.4,82.45,54.87,81.26,53.11,81.31z"/><path style="fill:__B__;" d="M59.4,82.79c-0.97,0.03-1.88,0.92-1.62,2.35c0.26,1.39,1.19,1.73,1.99,1.62 c0.76-0.11,1.56-0.85,1.45-2.13C61.1,83.36,60.25,82.76,59.4,82.79z"/><path style="fill:__B__;" d="M63.5,89.76c-1.18,0-1.95,1.26-1.91,2.68c0.04,1.42,0.92,3.16,2.64,2.96 c1.22-0.14,1.87-2.15,1.58-3.33C65.53,90.89,64.72,89.76,63.5,89.76z"/><path style="fill:__B__;" d="M56.59,96.33c-1.34,0.4-0.91,2.7-0.73,3.25c0.24,0.73,0.89,2.11,2.36,1.79s1.18-2.27,0.65-3.49 C58.45,96.91,57.81,95.97,56.59,96.33z"/><path style="fill:#FADFB1;" d="M29.79,22.76c-0.32,0.32-6.26,1.11-6.1,6.5c0.16,5.39,5.95,7.21,8.24,8.01 c2.3,0.79,7.37,1.66,8.88,6.66c1.51,4.99,1.75,7.35,4.12,8.01c2.85,0.79,4.77-3.32,6.18-5.63c1.51-2.46,2.93-4.6,5.31-4.91 s16.09,0,24.02-1.98c7.93-1.98,14.37-6.49,14.03-13.08C94,17.21,81.4,18.16,81.4,18.16S76.44,5.73,63.16,4.13 c-16.41-1.98-20.13,8.32-20.13,8.32s-6.06-1.62-10.54,2.46C28.82,18.25,29.79,22.76,29.79,22.76z"/><path style="fill:#FFFFFF;" d="M44.69,17.13c-0.77,0.5-5.49-2.81-9.08,0.92c-3.03,3.16-0.75,6.13-1.7,7.32 c-1.3,1.62-5.93,0.99-5.61,4.39c0.32,3.41,4.97,3.76,7.38,4.47c2.27,0.66,4.55,1.65,6.73,3.56c2.27,1.99,1.49,7.16,3.82,7.64 c2.3,0.48,2.76-4.64,5.7-6.86c2.93-2.22,4.98-2.01,12.43-2.42c7.44-0.41,25.98-0.8,25.29-9.2c-0.55-6.74-8.48-4.2-10.86-5.39 c-2.38-1.19-5.2-11.64-16.73-13.24C50.08,6.67,45.97,16.31,44.69,17.13z"/><path style="fill:#FFFFFF;" d="M32.5,42.64c-0.34,1.91-0.54,46.26-0.54,46.26s-0.2,3.46,2.79,3.87c2.79,0.39,3.8-2.25,3.87-4.03 c0.08-1.78,0.46-41.53,0.39-43.31s-1.78-3.8-3.49-4.34S32.73,41.33,32.5,42.64z"/>';
let BX_MUGN = 0;
const bxMix = (h, t, k) => {
  const a = parseInt(h.slice(1), 16),
    b = parseInt(t.slice(1), 16),
    m = s => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
  return '#' + ((1 << 24) | (m(16) << 16) | (m(8) << 8) | m(0)).toString(16).slice(1);
};
const bxMug = c =>
  `<svg class="bmug" viewBox="0 0 128 128" aria-hidden="true">${BX_MUG.replace(/__G__/g, 'bxm' + ++BX_MUGN)
    .replace('__D__', bxMix(c, '#000000', 0.35))
    .replace('__L__', c)
    .replace(/__B__/g, bxMix(c, '#ffffff', 0.55))}</svg>`;
const bxType = s =>
  ({ 'all grain': 'Tout grain', extract: 'Extrait', 'partial mash': 'Brassage partiel' })[
    String(s || '').toLowerCase()
  ] || 'Tout grain';
/* infobulle : liste des malts (kg, %) ou des houblons (g, usage, temps) de la recette */
function bxTip(R, k) {
  const a = (R[k] || []).filter(x => x.n);
  if (!a.length) return k === 'malts' ? 'Aucun malt' : 'Aucun houblon';
  const tot = a.reduce((s, x) => s + (+x.g || 0), 0);
  const l =
    k === 'malts'
      ? a.map(
          x => x.n + ' — ' + kF((+x.g || 0) / 1000, 3) + (tot ? ' (' + nf(((+x.g || 0) / tot) * 100, 0) + ' %)' : '')
        )
      : a.map(x => x.n + ' — ' + gF(+x.g || 0, 1) + ' · ' + tx(x.use || '') + (x.t ? ' ' + x.t + ' min' : ''));
  /* infobulle sur plusieurs lignes : traduite ici, morceau par morceau (le traducteur de la page compare le texte entier) */
  return hh(
    tx(k === 'malts' ? 'Malts (' + kF(tot / 1000, 3) + ')' : 'Houblons (' + gF(tot, 1) + ')') + '\n' + l.join('\n')
  ).replace(/\n/g, '&#10;');
}
function bxCards(L, flt) {
  const so = SORT.biblio || { c: 'name', d: 1 },
    opt = [
      ['name', 'Nom'],
      ['brasseur', 'Brasseur'],
      ['embou', 'Réalisé'],
      ['style', 'Style'],
      ['og', 'DI'],
      ['fg', 'DF'],
      ['ibu', 'IBU'],
      ['ebc', UN('col')],
      ['abv', 'ABV %'],
      ['malts', 'Malts'],
      ['hops', 'Houblons']
    ];
  const bar = `<div class="bsort noprint">Trier par <select id="bsortsel">${opt.map(([k, l]) => `<option value="${k}"${so.c === k ? ' selected' : ''}>${l}</option>`).join('')}</select><button id="bsortdir" title="Inverser l’ordre">${so.d === -1 ? '↓' : '↑'}</button></div>`;
  const card = ({ i, r, c }) => {
    const R = r.recipe || {},
      nm = (R.malts || []).length,
      nh = (R.hops || []).length;
    /* 6.14.7 : clic sur la carte = fiche de la recette (lecture seule) ; crayon ✎ = ouvrir dans la conception ; plus d'œil */
    return `<div class="bcard${r.imp ? ' imp' : ''}${bxLand() ? ' land' : ''}" data-bi="${i}" title="Consulter la recette (lecture seule)"><div class="bact">${r.imp ? '' : `<button data-bedit="${i}" title="Modifier : ouvrir dans la conception">✎</button>`}${bxNeedRel(r) ? bxRelBtn(i) : ''}${bxOutBtns(i)}<button data-bcopy="${i}" title="Copier la recette (pour la modifier)">📄</button><button class="x" data-bdel="${i}" title="Supprimer">✕</button></div>
 <div class="bglass">${bxMug(bxColor(c.ebc))}</div><div class="bbody"><h4>${hh(r.name)}</h4><div class="bs">${hh((r.style || '').replace(/^\d+[A-Za-z]?\s+/, '')) || '&nbsp;'}</div><div class="bs">${bxType(R.impd && R.impd.type)}</div>
 <div class="bs bbr"><input class="bxb" data-bbr="${i}" size="${Math.max(8, String(r.brasseur || '-').length + 1)}" value="${esc(r.brasseur || '-')}" readonly tabindex="-1" title="Brasseur">${brOk(r.id)}</div>
 <div class="bmeta"><span title="${bxTip(R, 'malts')}">🌾 ${nm}</span><span title="${bxTip(R, 'hops')}">🌿 ${nh}</span><span title="Volume">💧 ${vF(r.vol, 1)}</span></div>
 <div class="bnum"><div><b>${dF(c.og)}</b><span>DI</span></div><div><b>${dF(c.fg)}</b><span>DF</span></div><div><b>${nf(c.ibu, 0)}</b><span>IBU</span></div><div><b>${nf(c.abv, 1)} %</b><span>Alcool</span></div></div></div></div>`;
  };
  BXC = { L, n: Math.min(L.length, BXN), card };
  const cards = L.slice(0, BXC.n).map(card).join('');
  return `<div class="bcards${bxLand() ? ' land' : ''}">${bar}${flt || ''}<div class="bgrid">${cards || '<div style="padding:18px;color:var(--m)">' + (Object.values(FLT.biblio || {}).some(v => v !== '') ? 'Aucune recette ne correspond aux filtres.' : 'Aucune recette enregistrée.') + '</div>'}</div>${L.length > BXC.n ? '<div id="bsent" class="bsent"></div>' : ''}</div>`;
}
/* vue cartes : les cartes sont ajoutées par lots de BXN au fil du défilement vers le bas */
const BXN = 30;
let BXC = null,
  BXIO = null;
function bxScrollInit() {
  if (BXIO) {
    BXIO.disconnect();
    BXIO = null;
  }
  const s = document.getElementById('bsent');
  if (!s || !BXC || typeof IntersectionObserver === 'undefined') return;
  BXIO = new IntersectionObserver(es => es.some(e => e.isIntersecting) && bxMore(), { rootMargin: '600px' });
  BXIO.observe(s);
}
function bxMore() {
  const g = document.querySelector('.bgrid'),
    s = document.getElementById('bsent');
  if (!g || !s || !BXC) return;
  const e = Math.min(BXC.L.length, BXC.n + BXN);
  g.insertAdjacentHTML('beforeend', BXC.L.slice(BXC.n, e).map(BXC.card).join(''));
  BXC.n = e;
  if (e >= BXC.L.length) {
    s.remove();
    if (BXIO) BXIO.disconnect();
  } else if (BXIO) {
    BXIO.unobserve(s);
    BXIO.observe(s);
  }
}
function bxOpen(b) {
  const had = courList().length; /* avant le chargement (la Conception resynchronise la liste) */
  S.kv.recipe = JSON.parse(JSON.stringify(b.recipe));
  S.kv.recipe.id = b.id;
  S.kv.equip.vol = b.vol;
  ensureMash();
  save();
  show('conception');
  courAskReset(had); /* 6.12.0 : vider et recalculer la liste de courses ? */
}
document.addEventListener('click', e => {
  const c = e.target.closest && e.target.closest('.bcard');
  if (!c || e.target.closest('button,select')) return;
  if (S.biblio[+c.dataset.bi]) rvOpen(+c.dataset.bi);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t && t.id === 'bsortsel') {
    SORT.biblio = { c: t.value, d: (SORT.biblio && SORT.biblio.d) || 1 };
    biblio();
  }
});
document.addEventListener('click', e => {
  if (e.target && e.target.id === 'bsortdir') {
    const s = SORT.biblio || { c: 'name', d: 1 };
    SORT.biblio = { c: s.c, d: -s.d };
    biblio();
  }
});
document.addEventListener('change', e => {
  const t = e.target,
    d = t && t.dataset;
  if (d && d.bbr !== undefined && S.biblio) {
    const b = S.biblio[+d.bbr];
    if (!b) return;
    b.brasseur = t.value.trim();
    if (b.recipe) b.recipe.brasseur = b.brasseur;
    if (S.kv.recipe && S.kv.recipe.id === b.id) S.kv.recipe.brasseur = b.brasseur;
    save();
  }
});

/* v3.79.0 – filtre de la bibliothèque (vue liste et vue cartes, même état) */
document.addEventListener('input', e => {
  const el = e.target,
    c = el && el.dataset && el.dataset.bf;
  if (!c || el.classList.contains('sin')) return; /* style : liste déroulante (6.14.7), filtre appliqué au choix */
  FLT.biblio = FLT.biblio || {};
  FLT.biblio[c] = el.value;
  const p = el.selectionStart;
  biblio();
  const n = document.querySelector('[data-bf="' + c + '"]');
  if (n) {
    n.focus();
    try {
      n.setSelectionRange(p, p);
    } catch (_) {}
  }
});
document.addEventListener('click', e => {
  if (e.target.closest && e.target.closest('#bfclr')) {
    FLT.biblio = {};
    SORT.biblio = { c: 'name', d: 1 };
    biblio();
  }
});

/* v3.85.0 – relier à la base les ingrédients restés en texte (après import d'un CSV d'ingrédients) */
const bxIngBase = n =>
  String(n)
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim();
function bxUnres(R) {
  const o = [];
  [
    ['malts', R.malts],
    ['hops', R.hops],
    ['yeasts', R.yeasts]
  ].forEach(([t, a]) =>
    (a || []).forEach(x => {
      if (x.n && !find(t, x.n)) o.push({ t, n: x.n });
    })
  );
  (R.ings || []).forEach(x => {
    const b = bxIngBase(x.n);
    if (b && !bxMatch('ings', b) && !find('ings', b) && !find('conso', b)) o.push({ t: 'ings', n: b });
  });
  return o;
}
/* 6.11.0 : recette importée sans nom de brasseur (vide ou « - ») : le bouton ↻ demande aussi le brasseur */
const bxNoBrewer = b =>
    !!(
      b &&
      b.imp &&
      !String(b.brasseur || '')
        .replace(/^\s*-\s*$/, '')
        .trim()
    ),
  bxNeedRel = b => !!b && (bxNoBrewer(b) || bxUnres(b.recipe).length > 0);
const bxRelBtn = i => {
  const b = S.biblio[i],
    u = b && bxUnres(b.recipe).length,
    t = bxNoBrewer(b)
      ? u
        ? 'Saisir le nom du brasseur, puis faire la correspondance des ingrédients absents de la base'
        : 'Nom du brasseur absent : le saisir'
      : 'Des ingrédients de cette recette ne sont pas dans la base : faire la correspondance avec les ingrédients de la base';
  return `<button class="pen brel" data-brel="${i}" title="${t}">${ic('rotate')}</button>`;
};
/* demande le nom du brasseur d'une recette importée (même boîte qu'à l'import) ; true si un nom a été saisi */
async function bxAskBrewer(i) {
  const b = S.biblio[i];
  const v = await bcPrompt(
    'Le nom du brasseur n’est pas indiqué pour la recette « ' +
      b.name +
      ' ».\nQui l’a brassée ? (laisser vide si inconnu : « - »)',
    { title: 'Nom du brasseur', ok: 'Valider', cancel: 'Passer', placeholder: 'Nom du brasseur', list: bxBrewerNames() }
  );
  const nv = (v && v.trim()) || '';
  if (!nv || nv === '-') return false;
  b.brasseur = nv;
  if (b.recipe) b.recipe.brasseur = nv;
  if (S.kv.recipe && S.kv.recipe.id === b.id) S.kv.recipe.brasseur = nv;
  if (htmlOn())
    try {
      const h = { id: b.id, name: b.name, date: b.date, code: withRec(b, () => htmlCode()) },
        j = S.html.findIndex(z => z.id === b.id);
      j >= 0 ? (S.html[j] = h) : S.html.push(h);
    } catch (e) {}
  save();
  return true;
}
/* rapprochement tolérant (noms légèrement différents : ordre des mots, accents, « Malt », « Labs », codes S-04 / S04, Hallertauer / Hallertau…) : un jeu de mots contenu dans l'autre, meilleur score unique */
const BXAL = {
  hallertauer: 'hallertau',
  hallertaur: 'hallertau',
  tettnanger: 'tettnang',
  spalter: 'spalt',
  saazer: 'saaz',
  goldings: 'golding',
  cascades: 'cascade',
  fuggles: 'fuggle',
  flaked: 'flake',
  oats: 'oat'
};
const bxToks = s => {
  let q = String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/(ae|oe|ue)/g, m => m[0])
    .replace(
      /\b(malt|malts|malz|labs?|laboratories|yeast|hops?|pellets?|the|de|du|des|la|le|of|and|et|dried|dry)\b/g,
      ' '
    )
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/([a-z])\s+(\d)/g, '$1$2')
    .trim();
  return [
    ...new Set(
      q
        .split(' ')
        .filter(Boolean)
        .map(w => BXAL[w] || w)
    )
  ];
};
function bxFuzzy(t, name) {
  const A = bxToks(name);
  if (!A.length) return null;
  let best = null,
    bs = 0,
    tie = false;
  for (const x of S[t] || []) {
    const B = bxToks(x.name);
    if (!B.length) continue;
    const it = A.filter(w => B.includes(w)).length;
    if (!it || !(it === A.length || it === B.length)) continue;
    const sc = it / (A.length + B.length - it);
    if (sc < 0.33) continue;
    if (sc > bs) {
      best = x;
      bs = sc;
      tie = false;
    } else if (sc === bs) tie = true;
  }
  return tie ? null : best;
}
const bxFind = (t, n) => bxMatch(t, n) || bxFuzzy(t, n);
/* le nom appartient à la table Consommables (et pas à la table Ingrédients) */
const bxIsCons = v => !find('ings', v) && !!find('conso', v);
function bxRelink(i, map) {
  const b = S.biblio[i];
  if (!b) return 0;
  const R = b.recipe;
  let n = 0;
  const gone = [];
  /* composant choisi dans une autre catégorie : la ligne change de liste (malt, houblon, levure, ingrédient, consommable) */
  if (map) {
    const put = (kind, d, x) => {
      if (kind === 'malts') (R.malts = R.malts || []).push({ n: labM(d), g: x.g });
      else if (kind === 'hops')
        (R.hops = R.hops || []).push({ n: d.name, g: x.g, use: x.use || 'Ébullition', t: x.t != null ? x.t : 60 });
      else if (kind === 'yeasts') (R.yeasts = R.yeasts || []).push({ n: d.name, g: 1 });
      else if (kind === 'conso') (R.conso = R.conso || []).push({ n: d.name, g: 1 });
      else (R.ings = R.ings || []).push({ n: d.name, g: x.g });
    };
    ['malts', 'hops', 'yeasts', 'ings'].forEach(t => {
      const a = R[t] || [];
      for (let k = a.length - 1; k >= 0; k--) {
        const x = a[k],
          nm = t === 'ings' ? bxIngBase(x.n) : x.n,
          v = map['@mv|' + t + '|' + nm];
        if (!v) continue;
        const [kind, name] = [v.slice(0, v.indexOf('|')), v.slice(v.indexOf('|') + 1)],
          d = (S[kind] || []).find(z => z.name === name) || (kind === 'ings' ? { name } : null);
        if (!d) continue;
        a.splice(k, 1);
        put(kind, d, x);
        gone.push([t, nm]);
        if (kind === 'ings' || kind === 'conso') gone.push(['ings', name]);
        else gone.push([kind, name]);
        n++;
      }
    });
  }
  const pick = (t, nm) => {
    if (map) {
      const v = map[t + '|' + nm];
      return v
        ? (S[t] || []).find(x => x.name === v) || (t === 'ings' && (S.conso || []).find(x => x.name === v)) || null
        : null;
    }
    return bxFind(t, nm);
  };
  [
    ['malts', d => labM(d)],
    ['hops', d => d.name],
    ['yeasts', d => d.name]
  ].forEach(([t, f]) =>
    (R[t] || []).forEach(x => {
      if (x.n && !find(t, x.n)) {
        const d = pick(t, x.n);
        if (d) {
          gone.push([t, x.n]);
          x.n = f(d);
          n++;
        }
      }
    })
  );
  /* ingrédient relié : à la table Ingrédients (g) ou à la table Consommables (la ligne passe alors dans les consommables, quantité 1) */
  for (let k = (R.ings || []).length - 1; k >= 0; k--) {
    const x = R.ings[k],
      bs = bxIngBase(x.n);
    if (bs && !find('ings', bs) && !find('conso', bs)) {
      const d = pick('ings', bs);
      if (d) {
        gone.push(['ings', bs]);
        x.n = d.name + x.n.slice(bs.length);
        if (bxIsCons(d.name)) {
          R.ings.splice(k, 1);
          (R.conso = R.conso || []).push({ n: x.n, g: 1 });
        }
        n++;
      }
    }
  }
  if (map) {
    const rest = bxUnres(R).map(u => ({ t: u.t, n: u.n, i: '', r: b.name }));
    if (rest.length) bxToFind(rest);
  }
  if (n) {
    if (htmlOn())
      try {
        const h = { id: b.id, name: b.name, date: b.date, code: withRec(b, () => htmlCode()) },
          j = S.html.findIndex(z => z.id === b.id);
        j >= 0 ? (S.html[j] = h) : S.html.push(h);
      } catch (e) {}
    if (S.kv.recipe && S.kv.recipe.id === b.id) S.kv.recipe = JSON.parse(JSON.stringify(R));
    const E = S.kv.equip;
    if (E.arech) E.arech = E.arech.filter(y => !gone.some(g => g[0] === y.t && bxNorm(g[1]) === bxNorm(y.n)));
    save();
  } else if (map) save();
  return n;
}
/* boîte de correspondance des ingrédients absents de la base pour une ou plusieurs recettes (indices de S.biblio) ; renvoie le nombre d'ingrédients reliés, ou null si annulé */
async function bxRelinkAsk(idxs, title) {
  const L = [...new Set(idxs || [])].filter(i => S.biblio[i]),
    seen = new Map(),
    unk = [];
  L.forEach(i => {
    const b = S.biblio[i];
    bxUnres(b.recipe).forEach(u => {
      const k = u.t + '|' + u.n;
      let row = seen.get(k);
      if (!row) {
        row = { t: u.t, n: u.n, rec: [], sug: (bxFind(u.t, u.n) || {}).name || '' };
        if (u.t === 'malts') {
          row.ing = pdNotMalt(u.n);
          if (row.ing) row.sug = (bxFind('ings', u.n) || {}).name || '';
        }
        seen.set(k, row);
        unk.push(row);
      }
      if (!row.rec.includes(b.name)) row.rec.push(b.name);
    });
  });
  if (!unk.length) return 0;
  const one = L.length === 1 ? '« ' + S.biblio[L[0]].name + ' »' : L.length + ' recettes';
  const map = await pdMapDlg(unk, {
    title: title === 'Import terminé' ? 'Correspondance des ingrédients' : 'Recharger la recette',
    ok: 'Valider',
    cancel: 'Plus tard',
    cancelNull: 1,
    msg:
      unk.length +
      ' ingrédient' +
      (unk.length > 1 ? 's' : '') +
      ' de ' +
      one +
      ' ne figure' +
      (unk.length > 1 ? 'nt' : '') +
      ' pas dans la base sous ce nom.\nPour chacun, choisissez l’ingrédient correspondant dans la liste (saisissez quelques lettres pour filtrer), ou n’importe quel autre composant de la base (malt, houblon, levure, ingrédient, consommable). Laissez le champ vide si l’ingrédient n’existe pas : il restera en texte et sera ajouté à la liste « À rechercher » (Paramètres) ; l’icône ↻ de la recette permettra de refaire la correspondance plus tard.'
  });
  if (!map) return null;
  let n = 0;
  L.forEach(i => {
    n += bxRelink(i, map);
  });
  return n;
}
document.addEventListener(
  'click',
  async e => {
    const t = e.target.closest && e.target.closest('[data-brel]');
    if (!t) return;
    e.stopPropagation();
    const i = +t.dataset.brel,
      b = S.biblio[i];
    if (!b) return;
    const br = bxNoBrewer(b) ? await bxAskBrewer(i) : false;
    if (!bxUnres(b.recipe).length) {
      biblio();
      if (br) notify('bbr', '✔ Brasseur de « ' + b.name + ' » : ' + b.brasseur, 'ok');
      return;
    }
    const n = await bxRelinkAsk([i]);
    if (n === null) {
      if (br) {
        biblio(); /* brasseur saisi, correspondance remise à plus tard : la ligne affiche le nouveau nom */
        notify('bbr', '✔ Brasseur de « ' + b.name + ' » : ' + b.brasseur, 'ok');
      }
      return;
    }
    const rest = bxUnres(b.recipe);
    biblio();
    const m = document.getElementById('hmsg');
    if (m) {
      m.className = n ? 'ok' : 'err';
      m.textContent = n
        ? '✔ « ' +
          b.name +
          ' » rechargée : ' +
          n +
          ' ingrédient(s) relié(s) à la base' +
          (rest.length ? ' — encore absent(s) : ' + [...new Set(rest.map(x => x.n))].join(', ') : '')
        : 'Aucune correspondance saisie : ' +
          [...new Set(rest.map(x => x.n))].join(', ') +
          ' reste(nt) à rechercher (Paramètres › À rechercher).';
    }
  },
  true
);
/* 6.16.3 : boutons Export et mail d'une recette (liste et cartes ; remplacent les boutons PDF et beer.xml de la 6.12.0) */
const bxOutBtns = i =>
  `<button class="pen" data-bexp="${i}" title="Exporter la recette (PDF, beer.xml, BeerJSON)">${ic('fexport')}</button>${DB && DB.net ? '' : `<button class="pen" data-bmail="${i}" title="Envoyer la recette par mail (PDF, beer.xml, BeerJSON)">${ic('mail')}</button>`}`;
/* 6.16.3 : export d'une recette au format BeerJSON 1.0 (fichier <nom>.json) */
function bxJson(b) {
  const R = b.recipe || {},
    E = S.kv.equip,
    n = (v, d) => {
      const f = +v;
      return isFinite(f) ? +f.toFixed(d ?? 4) : 0;
    },
    q = (unit, value, d) => ({ unit, value: n(value, d) }),
    c = (() => {
      let r = { og: 1, fg: 1, ibu: 0, ebc: 0, abv: 0 };
      try {
        withRec(b, () => (r = compute()));
      } catch (e) {}
      return r;
    })(),
    mash = R.mash || [],
    boil = mash.find(m => m.role === 'boil'),
    boilT = n(boil ? boil.m : 60, 0);
  const ferm = (R.malts || []).map(m => {
    const d = find('malts', m.n) || {},
      o = {
        name: d.name || m.n,
        type: 'grain',
        color: q('EBC', d.ebc || 0, 1),
        amount: q('kg', (+m.g || 0) / 1000)
      };
    if (+d.potentiel) o.yield = { fine_grind: q('%', (+d.potentiel || 0) / 3.846, 1) };
    if (d.maltier) o.producer = d.maltier;
    return o;
  });
  const hops = (R.hops || []).map(h => {
    const d = find('hops', h.n) || {},
      a = d.alpha_min != null ? ((+d.alpha_min || 0) + (+d.alpha_max || 0)) / 2 : 0,
      dry = h.use === 'Dry hop',
      t = h.use === 'First Wort' ? boilT : +h.t || 0;
    return {
      name: d.name || h.n,
      alpha_acid: q('%', a, 2),
      amount: q('g', +h.g || 0, 2),
      timing: dry
        ? { use: 'add_to_fermentation', duration: q('day', t, 1) }
        : { use: 'add_to_boil', duration: q('min', t, 1) }
    };
  });
  const yeasts = (R.yeasts || []).map(y => {
    const d = find('yeasts', y.n) || {},
      at = d.att_min != null ? ((+d.att_min || 0) + (+d.att_max || 0)) / 2 : null,
      o = { name: d.name || y.n, type: 'ale', form: 'dry', amount: q('g', (+y.g || 1) * 11, 1) };
    if (d.labo) o.producer = d.labo;
    if (at != null) o.attenuation = q('%', at, 1);
    return o;
  });
  const miscs = (R.ings || []).map(m => ({
    name: m.n,
    type: 'other',
    amount: q('g', +m.g || 0, 2),
    timing: { use: 'add_to_boil' }
  }));
  const steps = mash
    .filter(m => !m.role && !m.cold && (m.t !== '' || m.m !== ''))
    .map(m => ({
      name: m.k || 'Palier',
      type: 'infusion',
      step_temperature: q('C', m.t, 1),
      step_time: q('min', m.m, 0)
    }));
  const rec = {
    name: b.name || R.name || 'Recette',
    type: 'all grain',
    author: b.brasseur || R.brasseur || '-',
    batch_size: q('l', b.vol || E.vol, 2),
    efficiency: { brewhouse: q('%', E.eff, 1) },
    style: {
      name: b.style || R.style || '',
      category: b.style || R.style || '',
      style_guide: 'BJCP 2021',
      type: 'beer'
    },
    ingredients: { fermentable_additions: ferm, hop_additions: hops, culture_additions: yeasts },
    mash: { name: 'Empâtage', grain_temperature: q('C', 20, 1), mash_steps: steps },
    boil: { boil_time: q('min', boilT, 0) },
    original_gravity: q('sg', c.og, 3),
    final_gravity: q('sg', c.fg, 3),
    alcohol_by_volume: q('%', c.abv, 1),
    ibu_estimate: { method: ibuF() },
    color_estimate: q('EBC', c.ebc, 0)
  };
  if (miscs.length) rec.ingredients.miscellaneous_additions = miscs;
  if (R.notes) rec.notes = R.notes;
  return JSON.stringify({ beerjson: { version: 1, recipes: [rec] } }, null, 2) + '\n';
}
/* 6.16.3 : fichiers d'une recette dans les formats choisis ('pdf', 'xml', 'json') → [{ name, blob }] */
async function bxFiles(b, fmts) {
  const out = [];
  for (const k of fmts) {
    if (k === 'pdf') {
      const r = await api('api/pdf', {
        method: 'POST',
        headers: { 'X-OpenMaltForge': '1', 'Content-Type': 'text/html; charset=utf-8' },
        body: bxPdfDoc(b)
      });
      out.push({ name: bxFileName(b, '.pdf'), blob: await r.blob() });
    } else if (k === 'xml')
      out.push({ name: bxFileName(b, '.xml'), blob: new Blob([bxXml(b)], { type: 'application/xml' }) });
    else if (k === 'json')
      out.push({ name: bxFileName(b, '.json'), blob: new Blob([bxJson(b)], { type: 'application/json' }) });
  }
  return out;
}
const bxB64 = blob =>
  new Promise((res, rej) => {
    const f = new FileReader();
    f.onload = () => res(String(f.result).replace(/^data:[^,]*,/, ''));
    f.onerror = () => rej(f.error);
    f.readAsDataURL(blob);
  });
/* 6.16.3 : bouton Export (mail = false) ou mail (mail = true) : fenêtre des formats (plusieurs choix), puis
   téléchargement des fichiers ou fenêtre de rédaction du logiciel de mail avec les fichiers joints */
async function bxShare(i, mail, btn) {
  const b = S.biblio[i];
  if (!b) return;
  const fmts = await bcForm(mail ? 'Formats des fichiers à joindre au mail :' : 'Formats des fichiers à exporter :', {
    title: mail ? 'Envoyer la recette par mail' : 'Exporter la recette',
    ok: mail ? 'Envoyer' : 'Exporter',
    ico: ic(mail ? 'mail' : 'fexport'),
    body: `<div class="bxfmt">${[
      ['pdf', 'PDF'],
      ['xml', 'beer.xml'],
      ['json', 'BeerJSON']
    ]
      .map(([k, l]) => `<label><input type="checkbox" value="${k}"> ${l}</label>`)
      .join('')}</div>`,
    collect: d => {
      const v = [...d.querySelectorAll('.bxfmt input:checked')].map(x => x.value);
      if (!v.length) {
        notify('bxshare', '⚠ Choisissez au moins un format.', 'err');
        return undefined;
      }
      return v;
    }
  });
  if (!fmts) return;
  if (btn) btn.disabled = true;
  try {
    const files = await bxFiles(b, fmts);
    if (!mail) {
      for (const f of files) {
        bxDownload(f.blob, f.name);
        await new Promise(r => setTimeout(r, 300));
      }
      notify('bxshare', '✔ Fichier(s) exporté(s) : ' + files.map(f => f.name).join(', '), 'ok');
      return;
    }
    const body = { sujet: tx('Recette : {*}').replace('{*}', b.name || ''), fichiers: [] };
    for (const f of files) body.fichiers.push({ nom: f.name, b64: await bxB64(f.blob) });
    await api('api/mail', {
      method: 'POST',
      headers: { 'X-OpenMaltForge': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    notify('bxshare', '✔ Mail préparé dans votre logiciel de messagerie : ' + files.map(f => f.name).join(', '), 'ok');
  } catch (e) {
    notify('bxshare', '⚠ ' + (mail ? 'Envoi' : 'Export') + ' impossible : ' + ((e && e.message) || e), 'err');
  } finally {
    if (btn) btn.disabled = false;
  }
}
/* 6.12.0 : export d'une recette de la bibliothèque au format BeerXML 1.0 (fichier <nom>.xml, relisible par l'import) */
function bxXml(b) {
  const R = b.recipe || {},
    E = S.kv.equip,
    x = v =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;'),
    n = (v, d) => {
      const f = +v;
      return isFinite(f) ? +f.toFixed(d ?? 4) : 0;
    },
    tag = (k, v) => `<${k}>${x(v)}</${k}>`,
    c = (() => {
      let r = { og: 1, fg: 1, ibu: 0, ebc: 0, abv: 0 };
      try {
        withRec(b, () => (r = compute()));
      } catch (e) {}
      return r;
    })(),
    mash = R.mash || [],
    boil = mash.find(m => m.role === 'boil'),
    rinse = mash.find(m => m.role === 'rinse'),
    srm = e => n((+e || 0) / 1.97, 1),
    HU = { 'Dry hop': 'Dry Hop', 'First Wort': 'First Wort', Whirlpool: 'Aroma', Hopstand: 'Aroma' };
  const ferm = (R.malts || [])
    .map(m => {
      const d = find('malts', m.n) || {};
      return `<FERMENTABLE>${tag('NAME', d.name || m.n)}<VERSION>1</VERSION><TYPE>Grain</TYPE>${tag('AMOUNT', n((+m.g || 0) / 1000))}${tag('YIELD', n((+d.potentiel || 0) / 3.846, 1))}${tag('COLOR', srm(d.ebc))}${d.maltier ? tag('SUPPLIER', d.maltier) : ''}</FERMENTABLE>`;
    })
    .join('');
  const hops = (R.hops || [])
    .map(h => {
      const d = find('hops', h.n) || {},
        a = d.alpha_min != null ? ((+d.alpha_min || 0) + (+d.alpha_max || 0)) / 2 : 0,
        use = HU[h.use] || 'Boil',
        t = use === 'Dry Hop' ? (+h.t || 0) * 1440 : +h.t || 0;
      return `<HOP>${tag('NAME', d.name || h.n)}<VERSION>1</VERSION>${tag('ALPHA', n(a, 2))}${tag('AMOUNT', n((+h.g || 0) / 1000, 5))}${tag('USE', use)}${tag('TIME', n(t, 1))}${h.use === 'Hopstand' ? tag('NOTES', 'Hop stand') : h.use === 'Whirlpool' ? tag('NOTES', 'Whirlpool') : ''}</HOP>`;
    })
    .join('');
  const yeasts = (R.yeasts || [])
    .map(y => {
      const d = find('yeasts', y.n) || {},
        at = d.att_min != null ? ((+d.att_min || 0) + (+d.att_max || 0)) / 2 : '';
      return `<YEAST>${tag('NAME', d.name || y.n)}<VERSION>1</VERSION><TYPE>Ale</TYPE><FORM>Dry</FORM>${tag('AMOUNT', n((+y.g || 1) * 0.011, 3))}<AMOUNT_IS_WEIGHT>TRUE</AMOUNT_IS_WEIGHT>${d.labo ? tag('LABORATORY', d.labo) : ''}${at !== '' ? tag('ATTENUATION', n(at, 1)) : ''}</YEAST>`;
    })
    .join('');
  const miscs = (R.ings || [])
    .map(
      m =>
        `<MISC>${tag('NAME', m.n)}<VERSION>1</VERSION><TYPE>Other</TYPE><USE>Boil</USE><TIME>0</TIME>${tag('AMOUNT', n((+m.g || 0) / 1000, 5))}<AMOUNT_IS_WEIGHT>TRUE</AMOUNT_IS_WEIGHT></MISC>`
    )
    .join('');
  const steps = mash
    .filter(m => !m.role && !m.cold && (m.t !== '' || m.m !== ''))
    .map(
      m =>
        `<MASH_STEP>${tag('NAME', m.k || 'Palier')}<VERSION>1</VERSION><TYPE>Infusion</TYPE>${tag('STEP_TEMP', n(m.t, 1))}${tag('STEP_TIME', n(m.m, 0))}</MASH_STEP>`
    )
    .join('');
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<RECIPES><RECIPE>' +
    tag('NAME', b.name || R.name || 'Recette') +
    '<VERSION>1</VERSION><TYPE>All Grain</TYPE>' +
    tag('BREWER', b.brasseur || R.brasseur || '-') +
    `<STYLE>${tag('NAME', b.style || R.style || '')}<VERSION>1</VERSION><STYLE_GUIDE>BJCP 2021</STYLE_GUIDE><TYPE>Ale</TYPE></STYLE>` +
    tag('BATCH_SIZE', n(b.vol || E.vol, 2)) +
    tag('BOIL_TIME', n(boil ? boil.m : 60, 0)) +
    tag('EFFICIENCY', n(E.eff, 1)) +
    `<HOPS>${hops}</HOPS><FERMENTABLES>${ferm}</FERMENTABLES><MISCS>${miscs}</MISCS><YEASTS>${yeasts}</YEASTS><WATERS></WATERS>` +
    `<MASH><NAME>Empâtage</NAME><VERSION>1</VERSION><GRAIN_TEMP>20</GRAIN_TEMP>${rinse && rinse.t !== '' ? tag('SPARGE_TEMP', n(rinse.t, 1)) : ''}<MASH_STEPS>${steps}</MASH_STEPS></MASH>` +
    tag('EST_OG', n(c.og, 3)) +
    tag('EST_FG', n(c.fg, 3)) +
    tag('EST_COLOR', srm(c.ebc)) +
    tag('IBU', n(c.ibu, 1)) +
    tag('EST_ABV', n(c.abv, 1)) +
    tag('DISPLAY_COLOR', n(c.ebc, 0) + ' EBC') +
    (R.notes ? tag('NOTES', R.notes) : '') +
    '</RECIPE></RECIPES>\n'
  );
}
/* nom de fichier sûr pour une recette (sans / \ : * ? " < > |) */
const bxFileName = (b, ext) =>
  (String(b.name || 'recette')
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_')
    .trim() || 'recette') + ext;
function bxDownload(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
/* 6.12.0 : recette en PDF = feuille de brassage au visuel « Classique » (couleurs par défaut), page autonome :
   feuille de style de l'application, polices de la feuille (Inter, Anton, Oswald, Bangers) intégrées depuis la base, icônes
   déjà dessinées ; PDF produit par le serveur avec le moteur du navigateur */
const BX_PDF_FAMS = ['Inter', 'LF Anton', 'LF Oswald', 'LF Bangers'];
function bxPdfFonts() {
  const E = S.kv.equip,
    seen = new Set(),
    out = [];
  (E.fonts || []).forEach(u =>
    lblFontFams(u.n).forEach(fam => {
      const src =
        fontSrc(u); /* 6.14.30 : fichier lu par /api/police (adresse absolue : page servie par /api/pdfsrc/…) */
      if (!BX_PDF_FAMS.includes(fam) || seen.has(fam) || !src) return;
      seen.add(fam);
      out.push(`@font-face{font-family:'${fam}';src:url(${src});font-weight:100 900;font-style:normal}`);
    })
  );
  return out.join('\n');
}
/* répartition en pages, exécutée dans la page du PDF (mode impression) par le serveur juste avant l'impression :
   sections empilées, jamais coupées ; le bloc à deux colonnes se répartit carte par carte (chaque colonne se remplit
   jusqu'à la place restante, la suite continue en deux colonnes sur la page suivante) */
function omfPaginate() {
  var src = document.getElementById('omfsrc'),
    T = JSON.parse(document.getElementById('omftpl').textContent),
    cs = getComputedStyle(src),
    inner = (297 * 96) / 25.4 - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 2,
    hOf = function (el) {
      var s = getComputedStyle(el);
      return el.getBoundingClientRect().height + parseFloat(s.marginTop) + parseFloat(s.marginBottom);
    },
    kids = [].slice.call(src.children),
    head = kids[0],
    run = kids[kids.length - 1],
    rH = hOf(run),
    pages = [[head.outerHTML]],
    used = hOf(head),
    newPage = function () {
      pages.push([null]);
      used = rH;
    },
    cur = function () {
      return pages[pages.length - 1];
    };
  kids.slice(1, -1).forEach(function (el) {
    var h = hOf(el);
    if (!el.classList.contains('cols') || used + h <= inner) {
      if (used + h > inner && cur().length > 1) newPage();
      cur().push(el.outerHTML);
      used += h;
      return;
    }
    /* deux colonnes : cartes réparties colonne par colonne */
    var cols = [].slice.call(el.children),
      cards = cols.map(function (c) {
        return [].slice.call(c.children).map(function (k) {
          return { html: k.outerHTML, h: hOf(k) };
        });
      }),
      extra = hOf(el) - Math.max.apply(null, cols.map(hOf)),
      guard = 0;
    while ((cards[0].length || cards[1].length) && guard++ < 50) {
      var rem = inner - used - extra,
        take = cards.map(function (L) {
          var t = [],
            u = 0;
          while (L.length && (u + L[0].h <= rem || (!t.length && used <= rH + 1))) {
            u += L[0].h;
            t.push(L.shift());
          }
          return { t: t, u: u };
        });
      if (!take[0].t.length && !take[1].t.length) {
        newPage();
        continue;
      }
      cur().push(
        '<div class="cols">' +
          take
            .map(function (c) {
              return (
                '<div>' +
                c.t
                  .map(function (x) {
                    return x.html;
                  })
                  .join('') +
                '</div>'
              );
            })
            .join('') +
          '</div>'
      );
      used += Math.max(take[0].u, take[1].u) + extra;
      if (cards[0].length || cards[1].length) newPage();
    }
  });
  var N = pages.length,
    num = function (t, n) {
      return t.split('§n§').join(n).split('§N§').join(N);
    };
  document.getElementById('omfwrap').innerHTML = pages
    .map(function (p, i) {
      return (
        '<div class="shpage sd-classique">' +
        p
          .map(function (x) {
            return x === null ? num(T.run, i + 1) : x;
          })
          .join('') +
        num(T.foot, i + 1) +
        '</div>'
      );
    })
    .join('');
  return N;
}
function bxPdfDoc(b) {
  const h = s =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;'),
    P = withRec(b, () => sheetPdfParts(sheetData())),
    box = document.createElement('div');
  box.innerHTML = P.head + P.blocks.join('') + P.run.split('§n§/§N§').join('2/2');
  if (typeof icoTree === 'function') icoTree(box); /* caractères ✔ 🍺… → icônes, comme à l'écran */
  const ico = t => {
      const d = document.createElement('div');
      d.innerHTML = t;
      if (typeof icoTree === 'function') icoTree(d);
      return d.innerHTML;
    },
    tpl = JSON.stringify({ run: ico(P.run), foot: ico(P.foot) }).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${h(b.name)}</title><link rel="stylesheet" href="/css/openmaltforge.css"><style>
${bxPdfFonts()}
@page{size:A4 portrait;margin:0}
html,body{margin:0;padding:0;background:#fff!important}
.shwrap{display:block!important;padding:0!important;zoom:1!important}
.shpage{box-shadow:none!important;margin:0}
.sd-classique .shtit h2{line-height:1.4!important;margin:3mm 0 2.6mm!important} /* 6.12.5 : titre plus haut (PDF) */
.sd-classique .shhead{padding-bottom:5mm!important}
table.proc tr.pph td{font-weight:700;background:#ececec;text-transform:uppercase;font-size:7.5pt;letter-spacing:.06em}
table.proc tr.ptot td{font-weight:700;border-top:.3mm solid #111}
table.proc td:not(:first-child),table.proc th:not(:first-child){text-align:right}
</style></head><body><div class="shwrap" id="omfwrap" style="--ac:${SHDEF.acc}"><div class="shpage sd-classique" id="omfsrc">${box.innerHTML}</div></div>
<script type="application/json" id="omftpl">${tpl}</script><script>${omfPaginate.toString()}</script></body></html>`;
}
document.addEventListener(
  'click',
  e => {
    const t = e.target.closest && e.target.closest('[data-bexp],[data-bmail]');
    if (!t) return;
    e.stopPropagation();
    if (t.dataset.bexp !== undefined) bxShare(+t.dataset.bexp, false, t);
    else bxShare(+t.dataset.bmail, true, t);
  },
  true
);
