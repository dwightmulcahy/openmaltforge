const $ = s => document.querySelector(s),
  main = $('#main');
const MA =
  'cereale biscuit malte caramel chocolat sucre fruits_secs cafe toaste raisin vanille miel acide amer fume'.split(' ');
const HA = 'citrus tropical_fruit stone_fruit berry floral grassy herbal spice resin_pin'.split(' ');
const YA = 'fruits_tropicaux banane pomme_verte clou_girofle acide poivre alcoolise neutre pomme_rouge'.split(' ');
const COLS = {
  malts: ['name', 'maltier', 'ebc', 'potentiel', 'ppg', 'b46', ...MA, 'prix_kg', 'stock'],
  hops: ['name', 'alpha_min', 'alpha_max', ...HA, 'prix_g', 'stock'],
  yeasts: ['name', 'labo', 'att_min', 'att_max', 'floc_min', 'floc_max', 't_min', 't_max', ...YA, 'prix_sachet', 'stock'],
  styles: [
    'name',
    'overall_impression',
    'appearance',
    'aroma',
    'flavor',
    'mouthfeel',
    'comments',
    'history',
    'characteristic_ingredients',
    'style_comparison',
    'ibu_min',
    'ibu_max',
    'srm_min',
    'srm_max',
    'og_min',
    'og_max',
    'fg_min',
    'fg_max',
    'abv_min',
    'abv_max',
    'commercial_examples',
    'ca_min',
    'ca_max',
    'mg_min',
    'mg_max',
    'na_min',
    'na_max',
    'cl_min',
    'cl_max',
    'so4_min',
    'so4_max',
    'hco3_min',
    'hco3_max',
    'so4cl_min',
    'so4cl_max'
  ],
  eaux: ['name', 'type', 'cl', 'so4', 'ca', 'mg', 'na', 'hco3', 'prix_l', 'stock'],
  ings: ['name', 'type', 'dose_g_L', 'usage', 'potentiel', 'fermentescible', 'prix_g', 'stock'],
  conso: ['name', 'unite', 'prix', 'stock']
};
/* colonnes de base (sans « stock », absent des fichiers de référence et des CSV d'exemple) */
const CB = t => COLS[t].filter(c => c !== 'stock');
/* 6.15.32 : colonnes des ingrédients vides par défaut (potentiel vide = pas un sucre ; fermentescible vide = 100 %) */
const BLANK = ['potentiel', 'fermentescible'];
/* colonnes des lignes de référence (données de départ) : sans les colonnes BLANK, absentes de ces lignes */
const SCB = t => CB(t).filter(c => t !== 'ings' || !BLANK.includes(c));
/* unité du stock (le stock d'une recette est déduit dans cette unité) */
const STU = { malts: '(kg)', hops: '(g)', yeasts: '(sachets)', ings: '(g)', conso: '(unités)', eaux: '(L)' };
const TITLES = {
    malts: 'Malts',
    hops: 'Houblons',
    yeasts: 'Levures',
    styles: 'Styles BJCP 2021',
    ings: 'Ingrédients',
    conso: 'Consommables',
    eaux: 'Eaux'
  },
  TXT = [
    'name',
    'unite',
    'maltier',
    'labo',
    'ppg',
    'b46',
    'type',
    'usage',
    'overall_impression',
    'appearance',
    'aroma',
    'flavor',
    'mouthfeel',
    'comments',
    'history',
    'characteristic_ingredients',
    'style_comparison',
    'commercial_examples'
  ];
const HFR = {
  citrus: 'agrumes',
  tropical_fruit: 'fruits tropicaux',
  stone_fruit: 'fruits à noyau',
  berry: 'fruits rouges',
  floral: 'floral',
  grassy: 'herbacé frais',
  herbal: 'herbal',
  spice: 'épicé',
  resin_pin: 'résine / pin',
  alpha_min: 'alpha mini',
  alpha_max: 'alpha maxi',
  /* 6.6.0 : arômes des malts et des levures, accentués à l'affichage (radars, en-têtes) ; les clés en base ne changent pas */
  cereale: 'céréale',
  malte: 'malté',
  cafe: 'café',
  toaste: 'toasté',
  fume: 'fumé',
  alcoolise: 'alcoolisé'
};
const EIL = { cl: 'Cl', so4: 'SO4', ca: 'Ca', mg: 'Mg', na: 'Na', hco3: 'HCO3', so4cl: 'Ratio SO4/Cl' },
  IONS = ['cl', 'so4', 'ca', 'mg', 'na', 'hco3'],
  IONR = [...IONS, 'so4cl'];
const USES = ['First Wort', 'Ébullition', 'Whirlpool', 'Hopstand', 'Dry hop'];
let S = {};
/* 6.17.1 : texte inséré dans du HTML (contenu ou attribut) : tous les caractères spéciaux sont neutralisés */
const ESCC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' },
  esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESCC[c]);
const labM = x => (x.maltier ? `${x.name} (${x.maltier})` : x.name),
  lab = (t, x) => (t === 'malts' ? labM(x) : x.name);
const find = (t, n) => {
  const q = String(n).trim().toLowerCase();
  return S[t].find(x => lab(t, x).toLowerCase() === q) || S[t].find(x => String(x.name).toLowerCase() === q);
};
const num = v => (v !== '' && !isNaN(v) ? +v : v);
const pseed = t => parse(SEED[t], t === 'styles' ? COLS.styles.slice(0, 21) : SCB(t));
function parse(txt, cols) {
  return txt
    .trim()
    .split('\n')
    .map(l => {
      let a = l.split('|');
      if (a.length < cols.length) a = a.concat(a.pop().split(','));
      const o = {};
      cols.forEach((c, i) => (o[c] = num(a[i])));
      return o;
    });
}
const TABLES = [...Object.keys(COLS), 'eau', 'elec', 'consl', 'proc', 'biblio', 'html', 'brassins'];
const AR = [...MA, ...HA, ...YA];
let MIG = false;
const EAUTO = [
  ['init', 'Chauffe initiale', 1],
  ['pal', 'Paliers d’empâtage', 0],
  ['ramp', 'Montée en température entre-paliers', 1],
  ['mo', 'Mashout', 0],
  ['boil', 'Ébullition', 1],
  ['rinse', 'Chauffe eau de rinçage', 1]
];
/* Paramètres › Unités (6.15.0) : une ligne par grandeur = [clé, libellé, icône, choix] ; boutons segmentés ; la base garde
   toujours les unités métriques (SG, EBC, °C, L, kg…) : seuls l'affichage et la saisie sont convertis */
const UROWS = [
  ['dens', 'Affichage de la densité', 'droplet', ['SG (1.XXX)', 'Plato (°P)']],
  ['col', 'Couleur par défaut', 'beer', ['EBC', 'SRM']],
  ['temp', 'Température', 'thermometer', ['°C', '°F']],
  ['vol', 'Volume', 'beaker', ['Litre', 'Gallon US', 'Gallon impérial']],
  ['poids', 'Poids', 'weight', ['KG', 'Livre (lb)']],
  ['carbo', 'Carbonatation', 'beer', ['CO2-vol', 'g/L']],
  ['pres', 'Pression', 'gauge', ['Bar', 'PSI', 'kPa']],
  ['alt', 'Altitude', 'mountain', ['Mètres', 'Pieds']],
  ['dia', 'Pouvoir diastatique', 'wheat', ['°Lintner', '°WK']]
];
/* 6.15.7 : symbole de la devise (Paramètres › Unités), « € » par défaut ; montants inchangés (pas de conversion) */
const DEVDEF = '€',
  cur = () => String((S.kv && S.kv.equip && S.kv.equip.devise) || '').trim() || DEVDEF;
/* 6.15.5 : grandeurs masquées dans Paramètres › Unités (aucune valeur de l'application ne les utilise encore) */
const UHIDE = { pres: 1, alt: 1, dia: 1 };
/* unités par défaut : la première de chaque ligne */
const UDEF = Object.fromEntries(UROWS.map(([k, , , o]) => [k, o[0]]));
/* unité choisie pour une grandeur (valeur inconnue ou absente = unité par défaut) */
const UN = k => {
  const u = (S.kv && S.kv.equip && S.kv.equip.units) || {},
    r = UROWS.find(x => x[0] === k);
  return r && r[3].includes(u[k]) ? u[k] : UDEF[k];
};
/* densité : SG en base ; Plato à l'affichage / à la saisie si choisi */
const sgPlato = sg => -616.868 + 1111.14 * sg - 630.272 * sg * sg + 135.997 * sg * sg * sg,
  platoSg = p => 1 + p / (258.6 - (p / 258.2) * 227.1),
  uPlato = () => UN('dens') === 'Plato (°P)',
  /* valeur affichée (nombre) d'une densité SG, et décimales */
  dV = sg => (uPlato() ? sgPlato(+sg) : +sg),
  dDec = () => (uPlato() ? 1 : 3),
  /* valeur saisie (unité choisie) → SG */
  dIn = v => (v === '' || v == null || isNaN(v) ? v : uPlato() ? +platoSg(+v).toFixed(4) : +v),
  /* texte d'une densité : « 1,050 » ou « 12,4 °P » */
  dF = sg => (uPlato() ? nf(sgPlato(+sg), 1) + ' °P' : nf(+sg, 3)),
  /* texte sans unité (colonnes dont l'en-tête porte l'unité) */
  dN = sg => nf(dV(sg), dDec()),
  dUnit = () => (uPlato() ? '°P' : 'SG');
/* couleur : EBC en base (styles BJCP : SRM en base) ; SRM = EBC / 1,97 */
const uSrm = () => UN('col') === 'SRM',
  cV = ebc => (uSrm() ? +ebc / 1.97 : +ebc),
  cDec = () => (uSrm() ? 1 : 0),
  cIn = v => (v === '' || v == null || isNaN(v) ? v : uSrm() ? +(+v * 1.97).toFixed(2) : +v),
  cN = ebc => nf(cV(ebc), cDec()),
  cF = ebc => cN(ebc) + ' ' + UN('col'),
  /* styles : plages en SRM dans la base */
  cSrmV = srm => (uSrm() ? +srm : +srm * 1.97),
  cSrmIn = v => (v === '' || v == null || isNaN(v) ? v : uSrm() ? +v : +(+v / 1.97).toFixed(2));
/* température : °C en base ; °F = °C × 9/5 + 32 ; vitesses de chauffe (°C/min) : × 1,8 */
const uF = () => UN('temp') === '°F',
  tU = () => (uF() ? '°F' : '°C'),
  tV = c => (uF() ? (+c * 9) / 5 + 32 : +c),
  /* valeur d'un champ (au dixième, zéros inutiles retirés) ; vide / non numérique inchangé */
  tFld = c => (c === '' || c == null || isNaN(c) ? (c ?? '') : +tV(c).toFixed(1)),
  tIn = v => (v === '' || v == null || isNaN(v) ? v : uF() ? +(((+v - 32) * 5) / 9).toFixed(2) : +v),
  /* texte : « 65 » / « 149 » (décimales d, zéros inutiles retirés si d absent) */
  tN = (c, d) => (d == null ? String(+tV(c).toFixed(1)).replace('.', ',') : nf(tV(c), d)),
  tF = (c, d) => tN(c, d) + ' ' + tU(),
  tRV = r => (uF() ? +r * 1.8 : +r),
  tRIn = v => (v === '' || v == null || isNaN(v) ? v : uF() ? +(+v / 1.8).toFixed(3) : +v);
/* volume (6.15.2) : litres en base ; gallon US 3,785411784 L, impérial 4,54609 L. Les grandeurs « par kg » (ratio,
   rétention, occupation, absorption) et l'évaporation (L/h) suivent l'unité de volume ; les concentrations (g/L, mg/L),
   le potentiel (L°/kg) et le prix du m³ ne changent pas */
const vK = () => (UN('vol') === 'Gallon US' ? 3.785411784 : UN('vol') === 'Gallon impérial' ? 4.54609 : 1),
  uGal = () => vK() !== 1,
  vU = () => (uGal() ? 'gal' : 'L'),
  vV = l => +l / vK(),
  /* décimales : au moins 2 en gallons */
  vD = d => (uGal() ? Math.max(d, 2) : d),
  vN = (l, d) => nf(vV(l), vD(d)),
  vF = (l, d) => vN(l, d) + ' ' + vU(),
  /* valeur d'un champ : inchangée en litres ; en gallons, 3 décimales au plus */
  vFld = l => (l === '' || l == null || isNaN(l) || !uGal() ? (l ?? '') : +vV(l).toFixed(3)),
  vIn = v => (v === '' || v == null || isNaN(v) || !uGal() ? v : +(+v * vK()).toFixed(4)),
  /* prix au volume (€/L en base) */
  vPV = p => +p * vK(),
  vPIn = v => (v === '' || v == null || isNaN(v) || !uGal() ? v : +(+v / vK()).toFixed(4));
/* poids (6.15.3) : kg et g en base ; Livre (lb) = 0,45359237 kg, once (oz) = 28,349523125 g (houblons, ingrédients,
   minéraux, sucre) ; prix €/kg → €/lb, €/g → €/oz ; grandeurs « par kg » → « par lb » */
const uLb = () => UN('poids') === 'Livre (lb)',
  kK = () => (uLb() ? 0.45359237 : 1),
  gK = () => (uLb() ? 28.349523125 : 1),
  kU = () => (uLb() ? 'lb' : 'kg'),
  gU = () => (uLb() ? 'oz' : 'g'),
  kV = kg => +kg / kK(),
  gV = g => +g / gK(),
  /* décimales : au moins 2 en oz / lb */
  wD = d => (uLb() ? Math.max(d, 2) : d),
  kN = (kg, d) => nf(kV(kg), wD(d)),
  kF = (kg, d) => kN(kg, d) + ' ' + kU(),
  gN = (g, d) => nf(gV(g), wD(d)),
  gF = (g, d) => gN(g, d) + ' ' + gU(),
  /* champs : inchangés en kg / g ; en lb / oz, 3 décimales au plus */
  kFld = kg => (kg === '' || kg == null || isNaN(kg) || !uLb() ? (kg ?? '') : +kV(kg).toFixed(3)),
  kIn = v => (v === '' || v == null || isNaN(v) || !uLb() ? v : +(+v * kK()).toFixed(5)),
  gFld = g => (g === '' || g == null || isNaN(g) || !uLb() ? (g ?? '') : +gV(g).toFixed(3)),
  gIn = v => (v === '' || v == null || isNaN(v) || !uLb() ? v : +(+v * gK()).toFixed(3)),
  /* prix au poids : €/kg → €/lb, €/g → €/oz */
  pkV = p => +p * kK(),
  pgV = p => +p * gK(),
  pkIn = v => (v === '' || v == null || isNaN(v) || !uLb() ? v : +(+v / kK()).toFixed(5)),
  pgIn = v => (v === '' || v == null || isNaN(v) || !uLb() ? v : +(+v / gK()).toFixed(6)),
  /* ligne de recette : malts en g (affichés en kg / lb), houblons et ingrédients en g (affichés en g / oz) */
  rgFld = (k, g) => (k === 'malts' ? (uLb() ? +(+g / 453.59237).toFixed(3) : g / 1000) : k === 'hops' || k === 'ings' ? gFld(g) : g),
  rgIn = (k, v) => (k === 'malts' ? Math.round(+v * 1000 * kK()) : k === 'hops' || k === 'ings' ? +(+v * gK()).toFixed(2) : v);
/* carbonatation (6.15.4) : volumes de CO₂ en base ; g/L = vol × 1,977 (masse volumique du CO₂ à 0 °C, 1 atm) */
const uGl = () => UN('carbo') === 'g/L',
  coU = () => (uGl() ? 'g/L' : 'vol'),
  coN = v => nf(uGl() ? +v * 1.977 : +v, 2),
  coF = v => coN(v) + ' ' + coU();
/* clés de S.kv.equip / S.kv.equip.w / Calculs exprimées en volume (1) ou en volume par kg (2), par heure */
const UVK = { vol: 1, evap: 1, cmax: 1, mort: 1, fmax: 1, pferm: 1, cv: 1, hv: 1, ratio: 2, ratioD: 2, abs: 2, occ: 2, ret: 2 },
  /* valeur affichée d'une clé UVK (L, L/kg → gal, gal/lb…) et saisie → base */
  uvV = (k, v) => (+v / vK()) * (UVK[k] === 2 ? kK() : 1),
  uvOn = k => uGal() || (UVK[k] === 2 && uLb()),
  uvFld = (k, v) => (v === '' || v == null || isNaN(v) || !uvOn(k) ? (v ?? '') : +uvV(k, v).toFixed(3)),
  uvIn = (k, v) => (v === '' || v == null || isNaN(v) || !uvOn(k) ? v : +((+v * vK()) / (UVK[k] === 2 ? kK() : 1)).toFixed(4));
/* champs data-e (S.kv.equip) dont la valeur suit l'unité choisie : affichage / saisie */
const eFld = (k, v) =>
    k === 'ogT'
      ? +dV(v).toFixed(dDec())
      : k === 't0'
        ? tFld(v)
        : k === 'chauffe'
          ? +tRV(v).toFixed(2)
          : UVK[k]
            ? uvFld(k, v)
            : v,
  eIn = (k, v) =>
    k === 'ogT'
      ? dIn(v)
      : k === 't0'
        ? tIn(v)
        : k === 'chauffe'
          ? tRIn(v)
          : UVK[k]
            ? uvIn(k, v)
            : v,
  /* libellé : « °C », « (L) », « L/kg », « L/h », « €/L » remplacés par l'unité choisie */
  tLab = l =>
    String(l)
      .replace(/°C/g, tU())
      .replace(/\(L\)/g, '(' + vU() + ')')
      .replace(/(^|[^\p{L}])L\/(kg|h)\b/gu, '$1' + vU() + '/$2')
      .replace(/€\/L\b/g, '€/' + vU())
      /* 6.15.3 : poids */
      .replace(/(^|[^\p{L}°])(L|gal|€)\/kg\b/gu, '$1$2/' + kU())
      .replace(/\(kg\)/g, '(' + kU() + ')')
      .replace(/\(g\)/g, '(' + gU() + ')')
      .replace(/€\/g\b/g, '€/' + gU())
      /* 6.15.7 : symbole de la devise */
      .replace(/€/g, cur());
const unitsPanel = () =>
  `<div class="panel" id="unitsp"><h3>Unités</h3>${UROWS.filter(([k]) => !UHIDE[k]).map(([k, l, i, o]) => `<div class="urow"><span class="uic">${ic(i)}</span><span class="ul">${l}</span><span class="useg">${o.map(v => `<button data-ukb="${k}" data-uv="${esc(v)}"${UN(k) === v ? ' class="on"' : ''}>${v}</button>`).join('')}</span></div>`).join('')}<div class="urow"><span class="uic">${ic('banknote')}</span><span class="ul">Devise</span><span class="useg"><input type="text" id="devin" maxlength="5" value="${esc(cur())}" placeholder="${DEVDEF}" aria-label="Devise"></span></div><small class="un-n">Préférences d’unités enregistrées dans la base.</small></div>`;
const unitsRefresh = () => {
  const p = document.getElementById('unitsp');
  if (p) p.outerHTML = unitsPanel();
};
/* symbole de la devise : enregistré à la validation du champ (Entrée, sortie), puis écran redessiné ; vide = « € » */
document.addEventListener('change', e => {
  if (!e.target || e.target.id !== 'devin' || !S.kv) return;
  const v = e.target.value.trim();
  if (v && v !== DEVDEF) S.kv.equip.devise = v;
  else delete S.kv.equip.devise;
  save();
  const y = window.scrollY;
  show(CURSCR);
  window.scrollTo(0, y);
});
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-ukb]');
  if (!b || !S.kv) return;
  const E = S.kv.equip;
  if (UN(b.dataset.ukb) === b.dataset.uv) return;
  E.units = { ...E.units, [b.dataset.ukb]: b.dataset.uv };
  save();
  /* toutes les valeurs affichées changent d'unité : l'écran courant est redessiné (position de défilement gardée) */
  const y = window.scrollY;
  show(CURSCR);
  window.scrollTo(0, y);
});
/* lignes « système » de la table consommables : prix du kWh et du m³ d'eau (modifiables, non supprimables) */
const SYSC = { kwh: { name: 'Électricité', unite: 'kWh', old: 'prix_kwh', def: 0.2 }, m3: { name: 'Eau', unite: 'm³', old: 'prix_m3', def: 4 } };
const sysPrix = k => {
  const o = (S.conso || []).find(x => x.sys === k);
  return o ? +o.prix || 0 : SYSC[k].def;
};
function ensureSysConso() {
  const E = S.kv.equip;
  let n = 0;
  Object.entries(SYSC).forEach(([k, c]) => {
    if ((S.conso || []).some(x => x.sys === k)) return;
    const o = { name: c.name, unite: c.unite, prix: +E[c.old] || c.def, stock: 0, sys: k },
      j = S.conso.findIndex(x => String(x.name).toLowerCase() === c.name.toLowerCase());
    j >= 0 ? (S.conso[j] = { ...S.conso[j], sys: k, unite: S.conso[j].unite || c.unite }) : S.conso.unshift(o);
    n++;
  });
  return n;
}
const defaults = () => ({
  equip: {
    vol: 30,
    volD: 30,
    boilD: 60,
    eff: 75,
    evap: 3,
    ratio: 3,
    ratioD: 3,
    units: { ...UDEF },
    t0: 12,
    chauffe: 1.5,
    abs: 1,
    prix_kwh: 0.2,
    prix_m3: 4,
    autoOn: true,
    autoMin: 5,
    ogT: 1.06,
    ibuT: 40,
    name: 'BrewMonk B50',
    coef: { 'First Wort': 1.1, Ébullition: 1, Whirlpool: 0.4, Hopstand: 0.3, 'Dry hop': 0 }
  },
  recipe: {
    brasseur: 'Moi',
    water: [{ n: 'Épernay', p: 100 }],
    sels: {},
    sucre: 7,
    tcarbo: 20,
    name: 'Nouvelle recette',
    style: '21A American IPA',
    ogT: 1.06,
    ibuT: 40,
    malts: [{ n: 'Pilsen', g: 6000 }],
    hops: [{ n: 'Magnum', g: 30, use: 'Ébullition', t: 60 }],
    yeasts: [{ n: 'SafAle US-05', g: 2 }],
    ings: []
  }
});
function fill(t) {
  S[t].forEach(o => {
    if (t === 'malts' && o.prix_g !== undefined) {
      if (!o.prix_kg) o.prix_kg = +((+o.prix_g || 0) * 1000).toFixed(4);
      delete o.prix_g;
    }
    (COLS[t] || []).forEach(c => {
      if (o[c] === undefined) o[c] = TXT.includes(c) || (t === 'ings' && BLANK.includes(c)) ? '' : 0;
      if (/^prix/.test(c) && (o[c] === '' || o[c] === null || o[c] !== o[c])) o[c] = 0;
    });
    if (t === 'ings' && o.prix_kg !== undefined) {
      if (!o.prix_g) o.prix_g = +(o.prix_kg / 1000) || 0;
      delete o.prix_kg;
    }
  });
}
function migrate() {
  const D = defaults(),
    oldLoss = +((S.kv && S.kv.equip) || {}).loss;
  S.kv = S.kv || {};
  S.kv.equip = { ...D.equip, ...S.kv.equip };
  S.kv.equip.coef = { ...D.equip.coef, ...(S.kv.equip.coef || {}) };
  /* 6.15.16 : coefficients First Wort / Dry hop de nouveau réglables : remis une fois aux valeurs par défaut (1,10 / 0) */
  if (!S.kv.equip.coefv2) {
    Object.assign(S.kv.equip.coef, { 'First Wort': 1.1, 'Dry hop': 0 });
    S.kv.equip.coefv2 = 1;
  }
  /* 6.15.0 : unités connues seulement (anciennes lignes « saisie de la densité », « couleur du grain », « houblon » retirées) */
  S.kv.equip.units = Object.fromEntries(UROWS.map(([k]) => [k, UN(k)]));
  S.kv.recipe = { ...D.recipe, ...S.kv.recipe };
  if (!S.kv.equip.vb1) {
    /* volume à embouteiller / durée d'ébullition par défaut : reprennent les valeurs actuelles */
    S.kv.equip.volD = +S.kv.equip.vol || D.equip.volD;
    S.kv.equip.boilD = +S.kv.equip.boil || D.equip.boilD;
    delete S.kv.equip.boil;
    S.kv.equip.vb1 = 1;
  }
  if (!S.kv.equip.tgt1) {
    /* DI / IBU par défaut : reprend la cible de la recette en cours */
    S.kv.equip.ogT = +S.kv.recipe.ogT || D.equip.ogT;
    S.kv.equip.ibuT = +S.kv.recipe.ibuT || D.equip.ibuT;
    S.kv.equip.tgt1 = 1;
  }
  if (!S.kv.equip.rat1) {
    /* ratio d'empâtage par défaut : reprend le ratio actuel */
    S.kv.equip.ratioD = +S.kv.equip.ratio || D.equip.ratioD;
    S.kv.equip.rat1 = 1;
  }
  if (!S.kv.equip.clean1) {
    /* nettoyage : paramètres d'équipement qui n'étaient plus lus nulle part */
    delete S.kv.equip.mashT;
    delete S.kv.equip.mashMin;
    delete S.kv.equip.consum;
    S.kv.equip.clean1 = 1;
  }
  if (!S.kv.equip.auto5) {
    /* sauvegarde automatique : 5 minutes par défaut ; équipement par défaut : BrewMonk B50 (si le nom est vide) */
    S.kv.equip.autoMin = 5;
    if (!String(S.kv.equip.name || '').trim()) S.kv.equip.name = 'BrewMonk B50';
    S.kv.equip.auto5 = 1;
  }
  const AK = { malts: MA, hops: HA, yeasts: YA },
    half = t =>
      S[t].forEach(o =>
        AK[t].forEach(k => {
          if (o[k] !== undefined && o[k] !== '') o[k] = +((+o[k] || 0) / 2).toFixed(1);
        })
      ),
    fresh = [];
  const VIDE = S.kv.equip.vide || [] /* 6.11.0 : base créée sans ces tables : ne pas les remplir */;
  for (const t in COLS) {
    if (VIDE.includes(t)) S[t] = S[t] || [];
    else if (!S[t] || (!S[t].length && ['malts', 'hops', 'yeasts', 'styles'].includes(t))) {
      S[t] = pseed(t);
      fresh.push(t);
    }
    fill(t);
  }
  if (!S.kv.equip.scale5) {
    for (const t in AK) if (!fresh.includes(t)) half(t);
    S.kv.equip.scale5 = 1;
    MIG = true;
  }
  fresh.forEach(t => {
    if (AK[t]) half(t);
  });
  /* Base existante (ancienne) : on ajoute UNE fois les ingrédients de référence (brewpark / autobrasseur) qu'elle ne contient pas, sans rien modifier ni supprimer */
  if (!S.kv.equip.seed3) {
    for (const t in AK)
      if (!fresh.includes(t)) {
        const add = parse(SEED[t], SCB(t)).filter(o => !find(t, lab(t, o)));
        add.forEach(o =>
          AK[t].forEach(k => {
            o[k] = +((+o[k] || 0) / 2).toFixed(1);
          })
        );
        S[t].push(...add);
        fill(t);
      }
    S.kv.equip.seed3 = 1;
    MIG = true;
  }
  if (typeof CAT !== 'undefined') {
    const E = S.kv.equip,
      dn = E.catd || (E.catd = E.cat1 ? { hops: 1 } : {});
    for (const t in CAT)
      if (!dn[t]) {
        const add = parse(CAT[t], SCB(t)).filter(o => !find(t, lab(t, o)));
        S[t].push(...add);
        fill(t);
        dn[t] = 1;
        MIG = true;
      }
  }
  /* Styles : nouvelle base BJCP 2021 complète (remplace l'ancienne liste de départ, une seule fois) */
  if (!S.kv.equip.bjcp21) {
    if (!fresh.includes('styles')) {
      S.styles = pseed('styles');
      fill('styles');
    }
    S.kv.equip.bjcp21 = 1;
    MIG = true;
  }
  /* Eaux : profils d'eau par style (mini / maxi, mg/L) et minéraux dans les consommables, une seule fois */
  if (!S.kv.equip.eper1) {
    if (!S.eaux.some(x => x.name === 'Épernay'))
      S.eaux.push(parse('Épernay|ville|16.6|21.7|95|4.5|6.1|266', COLS.eaux)[0]);
    if (!(S.kv.recipe.water || []).length) S.kv.recipe.water = [{ n: 'Épernay', p: 100 }];
    S.kv.equip.eper1 = 1;
    MIG = true;
  }
  if (!S.kv.equip.ratio1) {
    S.styles.forEach(o => {
      const nm = String(o.name),
        r =
          (nm.includes(':') && WRATN[nm.split(':').pop().trim().toLowerCase()]) ?? WRAT[nm.split(' ')[0].toUpperCase()];
      if (r !== undefined) {
        o.so4cl_min = r;
        o.so4cl_max = r;
      } else {
        if (o.so4cl_min === undefined) o.so4cl_min = '';
        if (o.so4cl_max === undefined) o.so4cl_max = '';
      }
    });
    S.kv.equip.ratio1 = 1;
    MIG = true;
  }
  if (!S.kv.equip.water1) {
    S.styles.forEach(o => {
      const nm = String(o.name),
        w =
          (nm.includes(':') && WSTYN[nm.split(':').pop().trim().toLowerCase()]) || WSTY[nm.split(' ')[0].toUpperCase()];
      if (w)
        ['ca', 'mg', 'na', 'cl', 'so4', 'hco3'].forEach((k, i) => {
          o[k + '_min'] = w[2 * i];
          o[k + '_max'] = w[2 * i + 1];
        });
    });
    S.kv.equip.water1 = 1;
    MIG = true;
  }
  /* minéraux : retirés des consommables et placés dans les ingrédients (le prix saisi est conservé) */
  if (!S.kv.equip.minI1) {
    WMINS.forEach(l => {
      const o = parse(l, SCB('ings'))[0],
        k = S.conso.findIndex(x => x.name === o.name);
      if (k >= 0) {
        o.prix_g = S.conso[k].prix === '' || S.conso[k].prix == null ? o.prix_g : S.conso[k].prix;
        S.conso.splice(k, 1);
      }
      if (!S.ings.some(x => x.name === o.name)) S.ings.push(o);
    });
    S.kv.equip.minI1 = 1;
    MIG = true;
  }
  /* 6.15.21 : ajouts en sels (g) au lieu d'ions purs (mg/L) : anciens « Minéral X (g) » et anciens ajouts retirés */
  if (!S.kv.equip.sels1) {
    S.ings = (S.ings || []).filter(x => !WMINS.some(l => l.split('|')[0] === x.name));
    if (!(S.kv.equip.vide || []).includes('ings'))
      SALTL.forEach(l => {
        const o = parse(l, SCB('ings'))[0];
        if (!S.ings.some(x => x.name === o.name)) S.ings.push(o);
      });
    if (S.kv.recipe) delete S.kv.recipe.minadd;
    S.kv.equip.sels1 = 1;
    MIG = true;
  }
  /* 6.15.22 : acides lactique et phosphorique dans les ingrédients (SALTL les contient ; ajoutés s'ils manquent) */
  if (!S.kv.equip.acid1) {
    if (!(S.kv.equip.vide || []).includes('ings'))
      SALTL.forEach(l => {
        const o = parse(l, SCB('ings'))[0];
        if (!S.ings.some(x => x.name === o.name)) S.ings.push(o);
      });
    S.kv.equip.acid1 = 1;
    MIG = true;
  }
  /* 6.15.32 : sucres dans les ingrédients (potentiel en L°/kg, part fermentescible en %), ajoutés s'ils manquent ;
     6.15.34 (sucres2) : cassonades blonde et brune (seules ajoutées aux bases déjà passées par sucres1) */
  if (!S.kv.equip.sucres2) {
    const add = S.kv.equip.sucres1 ? SUGARS.filter(([n]) => /^Cassonade/.test(n)) : SUGARS;
    if (!(S.kv.equip.vide || []).includes('ings'))
      add.forEach(([name, potentiel, fermentescible]) => {
        if (!S.ings.some(x => x.name === name))
          S.ings.push({ name, type: 'Sucre', dose_g_L: 0, usage: 'Ébullition', potentiel, fermentescible, prix_g: 0, stock: 0 });
      });
    S.kv.equip.sucres1 = 1;
    S.kv.equip.sucres2 = 1;
    MIG = true;
  }
  S.biblio = S.biblio || [];
  S.biblio.forEach(b => {
    if (!b.imp && b.brasseur === undefined) {
      b.brasseur = 'Moi';
      if (b.recipe) b.recipe.brasseur = 'Moi';
    }
  });
  S.consl = S.consl || [];
  S.eau = S.eau || [{ name: 'Eau de brassage', l: 40 }];
  S.elec = S.elec || [{ name: 'Chauffe cuve', kw: 3, h: 2 }];
  S.proc = S.proc || [
    { name: 'Fond de cuve / trub', ph: 'Après ébullition', type: 'Perte', l: oldLoss >= 0 ? oldLoss : 1.5 },
    { name: 'Espace mort (cuve d’empâtage)', ph: 'Empâtage / Rinçage', type: 'Perte', l: 0 }
  ];
  S.html = S.html || [];
  if (!S.licence || !S.licence.texte) {
    S.licence = { ...LICENCE_SEED };
    MIG = true;
  }
  if (ensureSysConso()) MIG = true;
  ensureMash();
  if (!S.kv.equip.elec2) {
    const old = S.elec.filter(l => !l.auto),
      def = old.length === 1 && old[0].name === 'Chauffe cuve' && +old[0].kw === 3 && +old[0].h === 2,
      kw = +(old[0] || {}).kw || 3;
    S.elec = [
      ...EAUTO.map(([a, n, h]) => ({ name: n, kw: h ? kw : 0, min: 0, auto: a })),
      ...(def ? [] : old.map(l => ({ name: l.name, kw: l.kw, min: Math.round((+l.h || 0) * 600) / 10 })))
    ];
    S.kv.equip.elec2 = 1;
    MIG = true;
  }
  if (!S.kv.equip.elec3) {
    S.elec.forEach(l => {
      if (l.w === undefined) {
        l.w = Math.round((+l.kw || 0) * 1000);
        delete l.kw;
      }
    });
    S.kv.equip.elec3 = 1;
    MIG = true;
  }
  if (!S.kv.equip.elec6) {
    const m = {},
      dn = [
        'Palier Saccharification',
        'Palier I',
        'Palier II',
        'Palier III',
        'Rinçage / Recirculation',
        'Mashout',
        'Ébullition'
      ];
    S.elec
      .filter(l => l.auto)
      .forEach(l => {
        const a = l.auto,
          w = +l.w || 0;
        if (a === 'init' || a === 'rinse') m[a] = w;
        else if (a === 'pal') dn.slice(0, 4).forEach(n => (m['p:' + n] = w));
        else if (a === 'ramp') dn.slice(1).forEach(n => (m['r:' + n] = w));
        else if (a === 'mo') m['p:Mashout'] = w;
        else if (a === 'boil') m['p:Ébullition'] = w;
        else if (/^p\d$/.test(a)) m['p:' + dn[+a[1]]] = w;
        else if (/^r\d$/.test(a)) m['r:' + dn[+a[1]]] = w;
      });
    S.elec = [...Object.entries(m).map(([a, w]) => ({ name: a, w, min: 0, auto: a })), ...S.elec.filter(l => !l.auto)];
    S.kv.equip.elec6 = 1;
    MIG = true;
  }
  if (!S.kv.equip.sch351) {
    S.kv.equip.sch351 = 1;
    MIG = true;
  }
  /* 6.16.0 : brassins — recettes déjà brassées (date de brassage) converties une fois en brassins « Terminé » */
  S.brassins = S.brassins || [];
  if (!S.kv.equip.brass1) {
    brMigrate();
    S.kv.equip.brass1 = 1;
    MIG = true;
  }
  /* 6.16.41 : phase à froid des recettes de la bibliothèque et des brassins */
  (S.biblio || []).concat(S.brassins).forEach(b => coldFix(b.recipe));
  if (!S.kv.equip.chrono1) {
    /* 6.16.33 : lignes à temps négatif des paliers d'empâtage déplacées dans la Chronologie (R.chrono) */
    brChronoMig();
    S.kv.equip.chrono1 = 1;
    MIG = true;
  }
  if (brVerFix()) {
    /* 6.16.1 : numéros de version des brassins (1 = premier brassin de la recette) */
    MIG = true;
  }
}
function seed() {
  S = {};
  migrate();
  i18nMerge();
}
/* Persistance : la base SQLite est gérée par le serveur Go d’OpenMaltForge (API /api/etat) ; l'état complet
   de l'application est échangé en JSON (mêmes données que l'ancien couple fromDb / buildDb de sql.js) */
function dbState() {
  i18nMerge();
  const o = {};
  TABLES.forEach(t => S[t] && (o[t] = S[t]));
  /* 6.16.0 : brassin ouvert (fiche, feuille, étiquettes) : sa recette remplace un temps la recette en cours (BRSW) ;
     la base reçoit toujours la vraie recette en cours et le vrai volume */
  o.kv = BRSW ? { ...S.kv, recipe: BRSW.orig, equip: { ...S.kv.equip, vol: BRSW.vol0 } } : S.kv;
  o.i18n = S.i18n;
  o.licence = S.licence || LICENCE_SEED;
  return JSON.stringify(o);
}
let DB = null /* base ouverte, d'après le serveur : { name, path } */,
  PST = 'none',
  WHY = '',
  PEND = false,
  tm,
  tmA = 0,
  READY = false;
const WHYT = {
  noserv: 'le serveur OpenMaltForge ne répond pas (application fermée ?)',
  none: 'aucune base chargée',
  need: 'écriture refusée par le serveur'
};
const why = () => (WHYT[PST] || '') + (WHY ? ' [' + WHY + ']' : ''),
  dbName = () => ((DB && DB.name) || 'la base').replace(/\.sqlite$/i, '') /* 6.11.0 : sans suffixe */,
  escH = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/* appel de l'API du serveur ; erreur = message renvoyé par le serveur */
async function api(u, o) {
  const r = await fetch(u, { cache: 'no-store', ...(o || {}) });
  if (!r.ok) throw new Error(tx((await r.text()).trim() || 'erreur ' + r.status));
  return r;
}
const dbHdr = r =>
  (DB = {
    name: decodeURIComponent(r.headers.get('X-OpenMaltForge-Db') || 'openmaltforge.sqlite'),
    path: decodeURIComponent(r.headers.get('X-OpenMaltForge-Path') || ''),
    net: r.headers.get('X-OpenMaltForge-Network') === '1' /* network mode: no desktop mail client */
  });
/* notifications persistantes (orange) : ajoutées dans la zone de notification à la suite des autres, retirées quand le défaut est réglé */
function warnSet(k, txt) {
  const bar = $('#hbar');
  if (!bar) return;
  let el = bar.querySelector('.hw[data-k="' + k + '"]');
  if (!txt) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('span');
    el.className = 'hw';
    el.dataset.k = k;
    bar.appendChild(el);
  }
  if (el.textContent !== txt) el.textContent = txt;
  el.title = noIc(txt);
}
/* notification temporaire (10 s) dans sa propre case de la zone de notification : elle s'affiche avec celle de sauvegarde et les avertissements au lieu de la remplacer */
function notify(k, txt, cls, ttl) {
  const bar = $('#hbar');
  if (!bar) return;
  let el = bar.querySelector('.hn[data-k="' + k + '"]');
  if (!el) {
    el = document.createElement('span');
    el.dataset.k = k;
    bar.insertBefore(el, bar.querySelector('.hw'));
  }
  el.className = 'hn ' + (cls || 'ok');
  el.textContent = txt;
  el.title = noIc(txt);
  clearTimeout(el._t);
  el._t = setTimeout(() => el.remove(), ttl || 10000);
}
function badge() {
  const b = $('#dbst');
  if (!b) return;
  warnSet('db', READY && PST !== 'ok' ? '⚠ Base non synchronisée — ' + why() + ' (cliquer pour réessayer)' : '');
  b.textContent = PST === 'ok' ? '● Base : ' + dbName() : '⚠ Base non synchronisée (cliquer)';
  b.className = 'dbst ' + (PST === 'ok' ? 'ok' : 'warn');
  b.title = PST === 'ok' ? 'Données écrites dans ' + dbName() : why();
}
async function persist() {
  clearTimeout(tm);
  clearTimeout(tmA);
  tmA = 0;
  PEND = false;
  WHY = '';
  if (!READY || !DB) {
    PST = 'none';
    badge();
    return PST;
  }
  /* 6.14.30 : polices envoyées avec leur contenu (nouvelles ou remplacées) : une fois enregistrées, il est retiré de
     l'état (la base le garde ; /api/police le relit) — les sauvegardes suivantes n'envoient plus que la liste */
  const fnew = (S.kv.equip.fonts || []).filter(u => u && u.d);
  try {
    dbHdr(
      await api('api/etat', {
        method: 'PUT',
        headers: { 'X-OpenMaltForge': '1', 'Content-Type': 'application/json' },
        body: dbState()
      })
    );
    PST = 'ok';
    fnew.forEach(u => {
      delete u.d;
      u.h = 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    });
  } catch (e) {
    PST = e instanceof TypeError ? 'noserv' : 'need';
    WHY = e.message;
  }
  badge();
  return PST;
}
/* sauvegarde automatique (Paramètres › Réglages) : activée, elle écrit la base au plus tard N minutes après la première modification (0 = après chaque modification) ; désactivée, seul « Enregistrer » écrit */
const autoMin = () => (S.kv.equip.autoOn === false ? -1 : Math.max(0, Math.floor(+S.kv.equip.autoMin) || 0));
const save = () => {
  if (!READY) return;
  ratioWarn();
  PEND = true;
  clearTimeout(tm);
  const m = autoMin();
  if (m === 0) tm = setTimeout(autoPersist, 400);
  else if (m > 0 && !tmA)
    tmA = setTimeout(() => {
      tmA = 0;
      autoPersist();
    }, m * 60000);
};
window.addEventListener('beforeunload', e => {
  if (READY && PEND && autoMin() !== 0) {
    e.preventDefault();
    e.returnValue = '';
  }
});
/* écriture immédiate (migration, polices intégrées) sans attendre le délai de la sauvegarde automatique, sauf si elle est désactivée */
const saveNow = async () => {
  if (autoMin() === -1) return save();
  PEND = true;
  return persist();
};
/* Chargement : tant que la base n'est pas indiquée, un popup bloquant empêche d'utiliser l'application */
function gate(msg, btns) {
  let d = document.querySelector('#gate');
  if (!d) {
    d = document.createElement('div');
    d.id = 'gate';
    document.body.appendChild(d);
  }
  d.innerHTML =
    '<div class="box"><h2>🍺 OpenMaltForge</h2><p>' +
    msg +
    '</p><div class="gb">' +
    btns.map((b, i) => '<button class="' + (i ? '' : 'go') + '" data-g="' + i + '">' + b.l + '</button>').join('') +
    '</div><div id="gerr"></div></div>';
  d.querySelectorAll('button').forEach(
    x =>
      (x.onclick = async () => {
        const e = d.querySelector('#gerr');
        e.textContent = '';
        try {
          await btns[+x.dataset.g].f();
        } catch (err) {
          e.textContent =
            err && err.name === 'AbortError'
              ? 'Sélection annulée : la base de données est obligatoire pour utiliser OpenMaltForge.'
              : '⚠ ' + ((err && err.message) || err);
        }
      })
  );
}
/* charge l'état de la base ouverte par le serveur (au démarrage, ou après un changement de base) */
async function useState() {
  const r = await api('api/etat'),
    o = await r.json();
  if (!o || typeof o !== 'object' || !o.kv) throw new Error('réponse du serveur invalide');
  dbHdr(r);
  brRunDrop(); /* 6.16.38 : déroulé d'un brassin de l'ancienne base */
  S = o;
  /* 6.15.12 : base (re)chargée — création, ouverture, import : la ligne « Base de données » mémorisée n'est plus valable */
  DBINFO = null;
  migrate();
  i18nMerge();
  lblRegFonts();
  if (htmlRefreshAll()) MIG = true;
  {
    const l = S.kv.equip.lang || LANG /* 6.14.13 : sans langue choisie, anglais (LANG, i18n.js) */;
    if (l !== LANG) setLang(l);
    else {
      i18nCompile();
      i18nApply();
    }
  }
  READY = true;
  PST = 'ok';
  WHY = '';
  badge();
  if (MIG) {
    MIG = false;
    /* migration d'une ancienne base : écrite tout de suite (sauf sauvegarde automatique désactivée), sans attendre le délai */
    await saveNow();
  }
  fontsSeed().catch(() => 0) /* 6.14.31 : en arrière-plan (fonts_seed.js chargé au besoin) : l'écran s'affiche sans l'attendre */;
}
/* Paramètres › Base de données : fichier réellement ouvert par le navigateur et tables qu'il contient (relues sur le disque) */
/* Paramètres › Contactez-moi : adresse de contact du développeur (lien mailto + copie dans le presse-papiers) */
const CONTACT = 'openmaltforge@pm.me';
function contactPanel() {
  return `<div class="panel" id="contactp"><h3>Contactez-moi</h3><p class="ctxt">Une question, une idée, un problème ? Écrivez-moi :</p><p class="cmail"><span class="cic">${ic('mail')}</span><a href="mailto:${CONTACT}" data-nt>${CONTACT}</a><button data-ccopy="1" title="Copier l’adresse">Copier</button></p></div>`;
}
document.addEventListener('click', async e => {
  if (!e.target.closest || !e.target.closest('[data-ccopy]')) return;
  try {
    await navigator.clipboard.writeText(CONTACT);
    notify('contact', '✔ Adresse copiée dans le presse-papiers.', 'ok');
  } catch (_) {
    notify('contact', '⚠ Copie impossible : sélectionnez l’adresse à la main.', 'err');
  }
});
/* Paramètres › Réglages : sauvegarde automatique, langue, base de données */
const reglagesPanel = () => {
  setTimeout(dbInfo, 0);
  const E = S.kv.equip,
    on = E.autoOn !== false;
  return `<div class="panel" id="regp"><h3>Réglages</h3>
<div class="rgrow"><label class="sw" title="Activer / désactiver la sauvegarde automatique"><input type="checkbox" id="autoon"${on ? ' checked' : ''}><span class="sl"></span></label><span class="ul">Sauvegarde automatique</span><span class="rgin"><input type="number" min="0" step="1" id="automin" value="${Math.max(0, Math.floor(+E.autoMin) || 0)}"${on ? '' : ' readonly'}> min</span></div>
<div class="rgrow"><label class="sw" title="Activer / désactiver le remplissage automatique des nouvelles recettes"><input type="checkbox" id="autofill"${E.autoFill ? ' checked' : ''}><span class="sl"></span></label><span class="ul">Remplissage automatique des nouvelles recettes</span></div>
<div class="rgrow"><label class="sw" title="Afficher / masquer la modification de l’eau (sels et acides)"><input type="checkbox" id="wateradj"${E.waterAdj !== false ? ' checked' : ''}><span class="sl"></span></label><span class="ul">Modification de l’eau (sels et acides)</span></div>
<div class="rgrow"><label class="sw" title="Activer / désactiver la génération du HTML de la recette"><input type="checkbox" id="htmlgen"${htmlOn() ? ' checked' : ''}><span class="sl"></span></label><span class="ul">Générer le HTML de la recette</span></div>
<div class="rgrow"><span class="ul">Liste de courses au chargement d’une recette</span><select id="courauto">${[
    ['', 'Demander'],
    ['oui', 'Toujours vider et recalculer'],
    ['non', 'Toujours garder']
  ]
    .map(([v, l]) => `<option value="${v}"${(E.courAuto || '') === v ? ' selected' : ''}>${l}</option>`)
    .join('')}</select></div>
<div class="rgrow"><span class="ul">Langue</span><select id="langsel">${LANGS.map(([c, n]) => `<option value="${c}"${c === LANG ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
<div class="rgrow rgdb"><span class="ul"><b>Base de données :</b> <span id="dbinfo"${DBINFO ? ` title="${esc(DBINFO.t)}"` : ''}>${DBINFO ? DBINFO.h : 'Lecture du fichier…'}</span></span><span class="rgbtns"><button id="dbexp" title="Télécharger une copie de la base SQLite (état actuel, modifications non enregistrées comprises)">⬇ Exporter la base…</button><button id="dbchg" title="Remplacer la base par le contenu d’un autre fichier .sqlite (une copie de la base actuelle est conservée)">📂 Changer de base…</button><button id="dbnew" title="Créer une nouvelle base de données dans le dossier d’OpenMaltForge et l’ouvrir">＋ Créer une base de données…</button></span></div></div>`;
};
/* 6.14.8 : vue cartes de la Bibliothèque — sélecteur portrait / paysage (mémorisé) ; 6.14.9 : même sélecteur que le thème */
document.addEventListener('click', e => {
  if (!e.target.closest || !e.target.closest('#bland') || !S.kv) return;
  S.kv.equip.bland = !S.kv.equip.bland;
  save();
  CURSCR === 'brassins' ? brassinsScreen() : biblio();
});
/* 6.14.21 : écran trop étroit pour une carte paysage (fenêtre < 520 px) : cartes toujours en portrait et sélecteur
   masqué ; le choix enregistré (E.bland) revient dès que la largeur le permet. Vue redessinée au franchissement du seuil. */
const BX_LAND = typeof matchMedia === 'function' ? matchMedia('(min-width: 520px)') : null;
const bxLandOk = () => !BX_LAND || BX_LAND.matches;
const bxLand = () => !!(S.kv && S.kv.equip.bland) && bxLandOk();
if (BX_LAND && BX_LAND.addEventListener)
  BX_LAND.addEventListener('change', () => {
    if (CURSCR === 'biblio' && S.kv && S.kv.equip.bview === 'cards') biblio();
    if (CURSCR === 'brassins' && S.kv && S.kv.equip.brview === 'cards') brassinsScreen();
  });
/* 6.14.3 : ＋ Nouvelle recette remplie au hasard (malts, houblons, levure) seulement si activé ; désactivé par défaut */
document.addEventListener('change', e => {
  if (!e.target || e.target.id !== 'wateradj' || !S.kv) return;
  S.kv.equip.waterAdj = e.target.checked;
  /* 6.15.27 : passage à 0 = sels et acide de la recette en cours vidés (pH cible 5,4 et part du lactique 50 %
     reviennent aux valeurs par défaut, 6.15.31) ; remis à 1, la saisie reprend à vide */
  if (!e.target.checked) {
    S.kv.recipe.sels = {};
    delete S.kv.recipe.acid;
  }
  updCart();
  save();
});
/* 6.16.13 : formules de calcul (IBU, couleur) et DF selon la température d'empâtage */
document.addEventListener('change', e => {
  const t = e.target;
  if (!t || !S.kv || t.id !== 'mashatt') return;
  S.kv.equip.mashAtt = t.checked;
  save();
});
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-efb]');
  if (!b || !S.kv || b.classList.contains('on')) return;
  S.kv.equip[b.dataset.efb] = b.dataset.uv;
  b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  save();
});
document.addEventListener('change', e => {
  if (!e.target || e.target.id !== 'htmlgen' || !S.kv) return;
  const E = S.kv.equip;
  E.htmlGen = e.target.checked;
  /* réactivé : HTML de toutes les recettes recalculés */
  if (E.htmlGen) {
    E.htmlv = 0;
    htmlRefreshAll();
  }
  show(CURSCR);
  save();
});
document.addEventListener('change', e => {
  if (!e.target || e.target.id !== 'autofill' || !S.kv) return;
  S.kv.equip.autoFill = e.target.checked;
  save();
});
document.addEventListener('change', e => {
  const t = e.target;
  if (!t || !S.kv || (t.id !== 'autoon' && t.id !== 'automin')) return;
  const E = S.kv.equip;
  if (t.id === 'autoon') {
    E.autoOn = t.checked;
    const m = document.getElementById('automin');
    if (m) m.readOnly = !t.checked;
  } else if (E.autoOn === false) {
    t.value = E.autoMin;
    return;
  } else E.autoMin = Math.max(0, Math.floor(+t.value) || 0);
  t.id === 'automin' && (t.value = E.autoMin);
  clearTimeout(tmA);
  tmA = 0;
  save();
  persist();
});
const dbPath = () => (DB && DB.path) || dbName();
/* 6.15.8 : dernier contenu affiché (nom ou liste des bases), réutilisé au redessin des Paramètres : la ligne garde sa hauteur
   (avant, « Lecture du fichier… » puis la liste déroulante faisaient sauter les sections, ex. à chaque clic dans Unités) */
let DBINFO = null;
async function dbInfo() {
  const box = document.getElementById('dbinfo');
  if (!box) return;
  try {
    if (PEND) await persist();
    const i = await (await api('api/info')).json();
    /* 6.11.0 : plusieurs bases dans le dossier → liste pour passer de l'une à l'autre */
    const l = await (await api('api/bases')).json(),
      h =
        l.bases && l.bases.length > 1
          ? `<select id="dbsel" title="Ouvrir une autre base du dossier d’OpenMaltForge">${l.bases.map(b => `<option value="${esc(b)}"${b === l.actif ? ' selected' : ''}>${escH(b.replace(/\.sqlite$/i, ''))}</option>`).join('')}</select>`
          : escH(i.nom);
    DBINFO = { h, t: i.chemin };
    const b2 = document.getElementById('dbinfo');
    if (!b2) return;
    if (b2.innerHTML !== h) b2.innerHTML = h;
    b2.title = i.chemin;
  } catch (e) {
    box.textContent = '⚠ ' + ((e && e.message) || e);
  }
}
/* export de la base : copie SQLite de l'état actuel, nommée AAAAMMJJ_openmaltforge.sqlite */
const exportName = d => {
  d = d || new Date();
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_openmaltforge.sqlite';
};
/* l'export contient l'état affiché, modifications non encore enregistrées comprises, sans écrire dans la base */
async function exportDb() {
  try {
    const b = await (
        await api('api/export', {
          method: 'POST',
          headers: { 'X-OpenMaltForge': '1', 'Content-Type': 'application/json' },
          body: dbState()
        })
      ).blob(),
      a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = exportName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    notify('export', '✔ Base exportée : ' + a.download, 'ok');
  } catch (e) {
    notify('export', '⚠ Export impossible : ' + ((e && e.message) || e), 'err');
  }
}
document.addEventListener('click', e => {
  if (e.target.closest && e.target.closest('#dbexp')) exportDb();
});
/* changer de base : le fichier choisi remplace la base ouverte (le serveur le vérifie, le met à niveau et garde une copie de l'ancienne base) */
document.addEventListener('click', async e => {
  if (!e.target.closest || !e.target.closest('#dbchg')) return;
  try {
    if (PEND) await persist();
    let fi = '';
    try {
      const i = await (await api('api/info')).json();
      fi = `<tr><td>Taille</td><td>${Math.round(i.taille / 1024).toLocaleString('fr-FR')} Ko</td></tr><tr><td>Dernière modification</td><td>${esc(new Date(i.modifie).toLocaleString('fr-FR'))}</td></tr>`;
    } catch (_) {}
    const cnt = [
      ['Recettes', S.biblio.length],
      ['Malts', S.malts.length],
      ['Houblons', S.hops.length],
      ['Levures', S.yeasts.length],
      ['Styles', S.styles.length]
    ]
      .map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`)
      .join('');
    const go = await bcForm(
      'Vous allez remplacer la base de données utilisée par OpenMaltForge par le contenu d’un autre fichier .sqlite. Les modifications en cours sont d’abord enregistrées et une copie de la base actuelle est conservée dans le dossier des sauvegardes. Le sélecteur de fichiers de votre système s’ouvrira ensuite.',
      {
        title: 'Changer de base de données',
        ok: 'Choisir un fichier…',
        cancel: 'Annuler',
        wide: 1,
        body: `<div class="bcmap bcdb"><table><tr><td>Base actuelle</td><td><b>${esc(dbName())}</b></td></tr><tr><td>Emplacement</td><td>${esc(dbPath())}</td></tr>${fi}${cnt}</table></div>`,
        collect: () => true
      }
    );
    if (!go) return;
    const f = await new Promise((res, rej) => {
      const i = document.createElement('input');
      i.type = 'file';
      i.accept = '.sqlite,.db';
      i.onchange = () => (i.files[0] ? res(i.files[0]) : rej({ name: 'AbortError' }));
      i.click();
    });
    await api('api/import', { method: 'POST', headers: { 'X-OpenMaltForge': '1' }, body: f });
    await useState();
    show('params');
    notify('import', '✔ Base remplacée par ' + f.name + ' (copie de l’ancienne dans les sauvegardes)', 'ok');
  } catch (err) {
    if (!err || err.name !== 'AbortError') bcAlert('⚠ ' + ((err && err.message) || err));
  }
});
/* 6.11.0 : créer une base de données (nom, avec ou sans données, tables à remplir), puis l'ouvrir ;
   tables cochées = données de départ d'OpenMaltForge (bibliothèque : recettes de la base actuelle) ;
   paramètres (équipement, process, polices, logos, traductions) repris de la base actuelle */
const NBT = [
  ['hops', '🌿 Houblons'],
  ['malts', '🌾 Malts'],
  ['yeasts', '🧫 Levures'],
  ['eaux', '💧 Eaux'],
  ['ings', '🧂 Ingrédients'],
  ['conso', '📦 Consommables'],
  ['biblio', '🍺 Bibliothèque de recettes'],
  ['styles', '📝 Styles']
];
function newBaseState(tb) {
  const o = JSON.parse(dbState()),
    E = o.kv.equip;
  /* malts, houblons, levures, styles : liste vide → remplie au chargement par migrate() (échelle des arômes comprise) ;
     eaux, ingrédients, consommables : données de départ écrites tout de suite ; tables décochées : vides (E.vide) */
  Object.keys(COLS).forEach(t => (o[t] = tb.includes(t) && !['malts', 'hops', 'yeasts', 'styles'].includes(t) ? pseed(t) : []));
  if (!tb.includes('biblio')) {
    o.biblio = [];
    o.html = [];
  }
  o.brassins = [] /* 6.16.0 : une nouvelle base démarre sans brassins (leur stock déduit est celui de la base actuelle) */;
  E.vide = Object.keys(COLS).filter(t => !tb.includes(t));
  E.courses = [];
  E.arech = [];
  return JSON.stringify(o);
}
const NB_RE = /^[\p{L}\p{N} ._-]{1,80}$/u;
async function newBase() {
  if (PEND) await persist();
  const r = await bcForm('La nouvelle base est créée dans le dossier d’OpenMaltForge, puis ouverte ; la base actuelle reste intacte.', {
    title: 'Créer une base de données',
    ok: 'Créer',
    cancel: 'Annuler',
    ico: '＋',
    wide: 1,
    body: `<div class="nbf"><label class="nbn">Nom de la base<input id="nbnom" autocomplete="off" spellcheck="false" maxlength="80" placeholder="Ex. : Brasserie 2"></label><label class="nbr"><input type="radio" name="nbd" value="0"> Démarrer sans données (base vierge)</label><label class="nbr"><input type="radio" name="nbd" value="1" checked> Démarrer avec des données</label><div class="nbt" id="nbt"><p>Tables à remplir (données de départ d’OpenMaltForge ; bibliothèque : recettes de la base actuelle) :</p>${NBT.map(([k, l]) => `<label><input type="checkbox" data-nbt="${k}" checked> ${l}</label>`).join('')}</div><p class="nbmsg" hidden></p></div>`,
    collect: d => {
      const n = d.querySelector('#nbnom').value.trim().replace(/\.sqlite$/i, '').trim(),
        m = d.querySelector('.nbmsg'),
        err = t => {
          m.textContent = tx(t);
          m.hidden = false;
          d.querySelector('#nbnom').focus();
        };
      if (!n) return err('Donnez un nom à la base.');
      if (!NB_RE.test(n) || n.startsWith('.')) return err('Nom invalide : lettres, chiffres, espaces, tirets, points et soulignés uniquement.');
      const avec = d.querySelector('input[name="nbd"]:checked').value === '1';
      return { n, tb: avec ? [...d.querySelectorAll('[data-nbt]:checked')].map(x => x.dataset.nbt) : [] };
    }
  });
  if (!r) return;
  try {
    await api('api/bases', {
      method: 'POST',
      headers: { 'X-OpenMaltForge': '1', 'Content-Type': 'application/json' },
      body: '{"action":"creer","nom":' + JSON.stringify(r.n) + ',"etat":' + newBaseState(r.tb) + '}'
    });
    await useState();
    await saveNow();
    show('params');
    notify('nbase', '✔ Base créée et ouverte : ' + r.n, 'ok');
  } catch (e) {
    bcAlert('⚠ ' + ((e && e.message) || e));
  }
}
async function openBase(n) {
  try {
    if (PEND) await persist();
    await api('api/bases', {
      method: 'POST',
      headers: { 'X-OpenMaltForge': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ouvrir', nom: n })
    });
    await useState();
    show('params');
    notify('nbase', '✔ Base ouverte : ' + dbName(), 'ok');
  } catch (e) {
    bcAlert('⚠ ' + ((e && e.message) || e));
    dbInfo();
  }
}
document.addEventListener('click', e => {
  if (e.target.closest && e.target.closest('#dbnew')) newBase();
});
document.addEventListener('change', e => {
  if (e.target.id === 'dbsel') openBase(e.target.value);
  else if (e.target.name === 'nbd') {
    const on = e.target.value === '1' && e.target.checked,
      b = document.getElementById('nbt');
    if (b) {
      b.classList.toggle('off', !on);
      b.querySelectorAll('input').forEach(i => (i.disabled = !on));
    }
  }
});
async function load() {
  try {
    await useState();
  } catch (e) {
    PST = 'noserv';
    gate(
      '⚠ Impossible de charger la base de données : ' +
        escH((e && e.message) || e) +
        '<br><br>OpenMaltForge doit être ouvert par son application (menu, raccourci ou exécutable OpenMaltForge) : c’est elle qui gère la base de données.',
      [{ l: '↻ Réessayer', f: async () => location.reload() }]
    );
    return new Promise(() => {});
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && PEND) persist();
  });
  /* battement : le serveur s'arrête quand la fenêtre n'en envoie plus */
  const beat = () => fetch('api/ping', { cache: 'no-store' }).catch(() => {});
  beat();
  setInterval(beat, 3000);
  addEventListener('pagehide', () => navigator.sendBeacon && navigator.sendBeacon('api/bye'));
}
/* Calculs : Tinseth x coefficient d'usage */
/* 6.15.15 : IBU d'un houblon (Tinseth) — bigness × ftemps × mg/L, sur le volume de fin d'ébullition. First Wort :
   durée d'ébullition de la recette (champ Min ignoré) × coefficient ; Ébullition, Whirlpool, Hopstand : minutes saisies
   × coefficient. 6.15.16 : tous les coefficients sont réglables (Paramètres) ; défauts First Wort = FWH_FACTOR (1,10),
   Dry hop = DRY_FACTOR (0). */
const FWH_FACTOR = 1.1,
  DRY_FACTOR = 0,
  HOP_DEF = { 'First Wort': FWH_FACTOR, 'Dry hop': DRY_FACTOR },
  boilMin = () => wIn('duree') * 60,
  hopMin = h => (h.use === 'First Wort' ? boilMin() : +h.t || 0),
  hopK = use => {
    const v = S.kv.equip.coef[use];
    return v === '' || v == null || isNaN(+v) ? (HOP_DEF[use] ?? 1) : +v;
  },
  tinseth = (g, alpha, og, t, V) =>
    1.65 * Math.pow(0.000125, og - 1) * ((1 - Math.exp(-0.04 * t)) / 4.15) * (((alpha / 100) * g * 1000) / V),
  /* 6.16.13 : autres formules d'IBU (Paramètres › Formules de calcul, E.ibuF) — mêmes unités que tinseth (g, %α, DI,
     min, L) ; facteur de densité C = 1 + (DI − 1,050) / 0,2 au-delà de 1,050 (Rager, Daniels) */
  ibuGC = og => (og > 1.05 ? 1 + (og - 1.05) / 0.2 : 1),
  rager = (g, alpha, og, t, V) =>
    ((18.11 + 13.86 * Math.tanh((t - 31.32) / 18.27)) / 100) * (((alpha / 100) * g * 1000) / (V * ibuGC(og))),
  /* Daniels (Designing Great Beers), table d'utilisation des pellets */
  DANIELS_U = [
    [75, 34],
    [60, 30],
    [45, 27],
    [30, 24],
    [20, 19],
    [10, 15],
    [0, 6]
  ],
  daniels = (g, alpha, og, t, V) =>
    t > 0 ? ((DANIELS_U.find(([m]) => t >= m) || [0, 0])[1] / 100) * (((alpha / 100) * g * 1000) / (V * ibuGC(og))) : 0,
  /* Garetz : utilisation 7,2994 + 15,0746 × tanh((t − 21,86) / 24,71) %, corrections densité (GF) et taux de houblonnage
     (HF = IBU totaux / 260 + 1, calculé par itération sur le total) ; altitude, levure, filtration = 1 */
  garetz = (g, alpha, og, t, V, ibuTot) => {
    const u = Math.max(0, 7.2994 + 15.0746 * Math.tanh((t - 21.86) / 24.71)) / 100;
    return (u * ((alpha / 100) * g * 1000)) / (V * ibuGC(og) * ((ibuTot || 0) / 260 + 1));
  },
  IBUF = { Tinseth: tinseth, Rager: rager, Garetz: garetz, Daniels: daniels },
  ibuF = () => (IBUF[S.kv.equip.ibuF] ? S.kv.equip.ibuF : 'Tinseth'),
  /* 6.16.13 : Whirlpool / Hopstand : utilisation relative à l'ébullition selon la température du moût (données de
     Malowicki, k = 2,39·10¹¹ × e^(−9773 / T K), 1 à 100 °C) ; T° par houblon (h.tw), 80 °C par défaut */
  HOP_TW = ['Whirlpool', 'Hopstand'],
  TW_DEF = 80,
  hopTw = h => (h.tw === '' || h.tw == null || isNaN(+h.tw) ? TW_DEF : +h.tw),
  twFactor = T => Math.min(1, Math.exp(9773 / 373.15 - 9773 / (Math.min(100, Math.max(0, T)) + 273.15))),
  hopFac = h => (HOP_TW.includes(h.use) ? twFactor(hopTw(h)) : hopK(h.use)),
  /* 6.16.13 : couleur (E.colF) : Morey 1,4922 × MCU^0,6859, Daniels 0,2 × MCU + 8,4, Mosher 0,3 × MCU + 4,7 (SRM) */
  COLF = {
    Morey: m => 1.4922 * Math.pow(m, 0.6859),
    Daniels: m => 0.2 * m + 8.4,
    Mosher: m => 0.3 * m + 4.7
  },
  colF = () => (COLF[S.kv.equip.colF] ? S.kv.equip.colF : 'Morey'),
  /* 6.16.13 : DF selon la température d'empâtage : moyenne des paliers entre 60 et 75 °C pondérée par leur durée ;
     atténuation de la levure − 1 point par °C au-dessus de 66 °C, + 1 en dessous, ± 5 au plus (E.mashAtt, absent = actif) */
  MASH_REF = 66,
  mashAttAdj = R => {
    if (S.kv.equip.mashAtt === false) return 0;
    let tm = 0,
      mm = 0;
    (R.mash || []).forEach(r => {
      const t = +r.t,
        m = +r.m;
      if (!r.role && !r.cold && r.t !== '' && t >= 60 && t <= 75 && m > 0) {
        tm += t * m;
        mm += m;
      }
    });
    return mm ? Math.max(-5, Math.min(5, MASH_REF - tm / mm)) : 0;
  },
  boilEndVol = () => {
    const v = wcalc().vpost;
    return v > 0 ? v : +S.kv.equip.vol || 30;
  };
/* 6.15.32 : usage d'un ingrédient dans la recette (colonne Usage de la Conception, r.u) ; absent = usage de la base */
const IUSES = ['', 'Empâtage', 'Ébullition', 'Fin d’ébullition', 'Fermenteur', 'Embouteillage'],
  SUG_OG = ['Empâtage', 'Ébullition', 'Fin d’ébullition'] /* sucres comptés dans la DI */,
  SUG_BOIL = ['Ébullition', 'Fin d’ébullition'] /* sucres absents des densités d'avant l'ébullition */;
const ingUse = r => {
  if (r.u !== undefined && IUSES.includes(r.u)) return r.u;
  const d = find('ings', r.n) || {},
    u = String(d.usage || '')
      .toLowerCase()
      .replace(/’/g, "'");
  /* 6.15.34 : mots du prompt « À rechercher » dans les 5 langues */
  if (/fin d'[ée]bull|end of boil|fin del hervido|fine bollitura|fim da fervura/.test(u)) return 'Fin d’ébullition';
  if (/[ée]bull|boil|hervid|bollit|fervur/.test(u)) return 'Ébullition';
  if (/emp[âa]t|mash|macera|ammost|brassag/.test(u)) return 'Empâtage';
  if (/ferment|dry/.test(u)) return 'Fermenteur';
  if (/embout|bottl|embotell|imbottigl|engarraf/.test(u)) return 'Embouteillage';
  return +d.potentiel > 0 ? 'Ébullition' : '';
};
/* sucres de la recette : ingrédient de la base avec un potentiel (L°/kg) ; L = points (L°) = kg × potentiel (un sucre se
   dissout entièrement : pas de rendement), f = part fermentescible (vide = 100 %) */
const recSugars = R =>
  (R.ings || []).flatMap(r => {
    const d = find('ings', r.n),
      pot = d ? +d.potentiel : 0;
    if (!(pot > 0) || !(+r.g > 0)) return [];
    const fv = d.fermentescible,
      f = fv === '' || fv == null || isNaN(fv) ? 100 : Math.max(0, Math.min(100, +fv));
    return [{ u: ingUse(r), L: (+r.g / 1000) * pot, f: f / 100 }];
  });
/* lignes de sucre comptées dans la DI (potentiel, poids > 0, usage empâtage / ébullition / fin d'ébullition) */
const sugRows = R =>
  (R.ings || []).filter(r => {
    const d = find('ings', r.n);
    return d && +d.potentiel > 0 && +r.g > 0 && SUG_OG.includes(ingUse(r));
  });
function compute() {
  const R = S.kv.recipe,
    E = S.kv.equip,
    V = +E.vol || 30,
    e = E.eff / 100;
  let pts = 0,
    mcu = 0;
  R.malts.forEach(m => {
    const d = find('malts', m.n);
    if (d) {
      pts += ((m.g / 1000) * d.potentiel * e) / V;
      mcu += ((m.g / 1000) * 2.2046 * (d.ebc / 1.97)) / (V * 0.2642);
    }
  });
  /* 6.15.32 : sucres (ingrédients avec un potentiel) : empâtage / ébullition / fin d'ébullition = dans la DI, sans
     rendement ; au fermenteur = alcool seulement. 6.15.33 : DF = atténuation de la levure appliquée aussi à la part
     fermentescible du sucre ; la part non fermentescible reste entière */
  let spts = 0,
    sf = 0,
    snf = 0,
    sfer = 0;
  recSugars(R).forEach(x => {
    const p = x.L / V;
    if (SUG_OG.includes(x.u)) {
      spts += p;
      sf += p * x.f;
      snf += p * (1 - x.f);
    } else if (x.u === 'Fermenteur') sfer += p * x.f;
  });
  const og = 1 + (pts + spts) / 1000,
    VE = R.hops.length ? boilEndVol() : V;
  const F = IBUF[ibuF()],
    hibu = tot =>
      R.hops.map(h => {
        const d = find('hops', h.n);
        return d ? F(+h.g || 0, (d.alpha_min + d.alpha_max) / 2, og, hopMin(h), VE, tot) * hopFac(h) : 0;
      });
  let ibus = hibu(0),
    ibu = ibus.reduce((a, b) => a + b, 0);
  /* Garetz : le facteur de houblonnage dépend des IBU totaux → itération */
  for (let k = 0; F === garetz && k < 30; k++) {
    ibus = hibu(ibu);
    const n = ibus.reduce((a, b) => a + b, 0);
    if (Math.abs(n - ibu) < 1e-6) break;
    ibu = n;
  }
  ibu = ibus.reduce((a, b) => a + b, 0);
  const ys = R.yeasts.map(h => find('yeasts', h.n)).filter(Boolean),
    mn = f => (ys.length ? ys.reduce((a, y) => a + (+y[f] || 0), 0) / ys.length : null),
    attAdj = mashAttAdj(R),
    att = Math.max(0, Math.min(100, (ys.length ? (mn('att_min') + mn('att_max')) / 2 : 75) + attAdj)),
    fg = 1 + ((pts + sf) * (1 - att / 100) + snf) / 1000,
    floc = ys.length ? (mn('floc_min') + mn('floc_max')) / 2 : null;
  return {
    att,
    attAdj,
    attMin: mn('att_min'),
    attMax: mn('att_max'),
    floc,
    flocMin: mn('floc_min'),
    flocMax: mn('floc_max'),
    og,
    fg,
    ibu,
    ibus,
    pts,
    spts,
    attE: og > 1 ? (og - fg) / (og - 1) : att / 100,
    ebc: mcu > 0 ? COLF[colF()](mcu) * 1.97 : 0,
    abv: (og - fg) * 131.25 + (sfer / 1000) * 131.25
  };
}
async function adjust() {
  const R = S.kv.recipe,
    og = parseFloat(R.ogT),
    ib = parseFloat(R.ibuT);
  const err = t => notify('calc', '⚠ ' + t, 'err');
  const bad = ['malts', 'hops']
    .map(k => [k, pcv(k).reduce((a, b) => a + b, 0)])
    .filter(([k, t]) => t > 0 && Math.abs(t - 100) > 0.05);
  if (bad.length) {
    const lb = { malts: 'malts', hops: 'houblons' };
    if (
      !(await bcAsk(
        'Les pourcentages des ' +
          bad.map(([k, t]) => lb[k] + ' (' + nf(t, 1) + ' %)').join(' et des ') +
          ' ne totalisent pas 100 %.\n\nRedimensionner à 100 % (règle de trois) ?',
        { title: 'Pourcentages incomplets', ok: 'Redimensionner', cancel: 'Annuler' }
      ))
    )
      return err(
        'Calcul non effectué : les pourcentages des ' +
          bad.map(([k]) => lb[k]).join(' et des ') +
          ' ne totalisent pas 100 %.'
      );
    bad.forEach(([k, t]) => {
      const a = R[k],
        T = (R.pm && R.pm[k]) || a.reduce((x, y) => x + (+y.g || 0), 0),
        P = pcv(k);
      a.forEach((x, i) => {
        x.p = (P[i] * 100) / t;
        x.g = k === 'malts' ? Math.round((T * x.p) / 100) : Math.round(((T * x.p) / 100) * 10) / 10;
      });
      document.querySelectorAll(`.rin[data-k="${k}"][data-f="g"]`).forEach(el => {
        el.value = rgFld(k, a[+el.dataset.i].g);
      });
    });
    refresh();
  }
  if (!R.ogT || !R.ibuT || isNaN(og) || isNaN(ib))
    return err('Les cibles sont vides : saisissez une DI cible (ex. 1.060) et des IBU cibles.');
  if (!(og > 1.01 && og < 1.2) || !(ib > 0)) return err('Valeurs invalides : DI entre 1.010 et 1.200, IBU > 0.');
  let c = compute(),
    warn = '';
  /* 6.15.34 : sucre fermentescible compté dans la DI (empâtage, ébullition, fin d'ébullition) → fenêtre : ajuster les malts
     (sucres fixes) ou les sucres (malts fixes, sucres changés proportionnellement à leur quantité) ; arrêt à la DI
     cible ou quand les ingrédients ajustés tombent à 0 */
  const SR = sugRows(R);
  let mode = 'malts';
  if (SR.length) {
    mode = await bcForm('Un sucre fermentescible est ajouté à la recette : quels ingrédients ajuster pour atteindre la DI cible ?', {
      title: 'Calculer',
      ok: 'Calculer',
      body: `<div class="adjk"><label><input type="radio" name="adjk" value="malts" checked> ${tx('Malts')}</label><label><input type="radio" name="adjk" value="sucres"> ${tx('Sucres fermentescibles')}</label></div>`,
      collect: d => (d.querySelector('input[name="adjk"]:checked') || {}).value || 'malts'
    });
    if (!mode) return;
  }
  if (mode === 'sucres') {
    const need = (og - 1) * 1000 - c.pts;
    if (need <= 0) {
      SR.forEach(r => (r.g = 0));
      warn = 'DI cible non atteinte : les sucres sont à 0.';
    } else {
      const f = need / c.spts;
      SR.forEach(r => (r.g = Math.round(r.g * f)));
    }
    pclr('hops');
    setRO('hops');
  } else {
    if (c.pts <= 0) {
      /* 6.14.19 : malts à 0 g (nom reconnu dans la base) : poids de départ de 1 kg chacun, puis ajustement à la DI cible
         (avant, 0 × facteur restait 0 et le calcul échouait, ex. recette vide puis malts ajoutés) */
      const z = R.malts.filter(m => !(+m.g > 0) && find('malts', m.n));
      z.forEach(m => (m.g = 1000));
      c = compute();
      if (c.pts <= 0) z.forEach(m => (m.g = 0));
    }
    if (c.pts <= 0) return err('Aucun malt reconnu (ou poids nul) : impossible d’ajuster la DI.');
    pclr('malts');
    pclr('hops');
    setRO('malts');
    setRO('hops');
    /* 6.15.32 : les sucres restent fixes ; les malts apportent le reste de la DI cible */
    const need = (og - 1) * 1000 - c.spts;
    if (need <= 0) {
      R.malts.forEach(x => (x.g = 0));
      warn = 'DI cible non atteinte : les malts sont à 0.';
    } else {
      const f = need / c.pts;
      R.malts.forEach(x => (x.g = Math.round(x.g * f)));
    }
  }
  c = compute();
  if (c.ibu <= 0) {
    /* 6.14.16 : houblons à 0 g (nom reconnu, temps > 0, usage compté dans les IBU) : poids de départ de 1 g, puis
       ajustement à l'IBU cible comme les autres (avant, 0 × facteur restait 0 et le calcul échouait) */
    const z = R.hops.filter(h => !(+h.g > 0) && find('hops', h.n) && hopMin(h) > 0 && hopFac(h) > 0);
    z.forEach(h => (h.g = 1));
    c = compute();
    if (c.ibu <= 0) z.forEach(h => (h.g = 0));
  }
  if (c.ibu <= 0)
    return err(
      'Aucun houblon contributif (nom reconnu, poids, temps, usage ≠ Dry hop) : impossible d’ajuster les IBU.'
    );
  const g = ib / c.ibu;
  R.hops.forEach(h => {
    if (hopFac(h) > 0) h.g = Math.round(h.g * g * 10) / 10;
  });
  document.querySelectorAll('.rin[data-f="g"]').forEach(el => {
    el.value = rgFld(el.dataset.k, R[el.dataset.k][el.dataset.i].g);
  });
  refresh();
  if (warn) notify('calc', '⚠ ' + warn, 'err');
  else notify('calc', '✔ Recalculé : DI ' + dF(og) + ' / ' + ib + ' IBU', 'ok');
  save();
}
function ratios(c) {
  const dg = (c.og - 1) * 1000,
    r = dg > 0 ? c.ibu / dg : 0,
    aa = c.og > 1 ? (c.og - c.fg) / (c.og - 1) : 0;
  return { ibudi: r, rbr: r * (1 + aa - 0.77) };
}
/* Tableau d’électricité généré depuis le tableau « Paliers d’empâtage » de la Conception :
   montée initiale, puis (montée + palier) pour chaque ligne, puis chauffe de l’eau de rinçage. Clés : init, p:<palier>, r:<palier> (montée qui précède), rinse. */
function mkeys(M) {
  const c = {};
  return M.map(r => {
    const n = String(r.k || '');
    c[n] = (c[n] || 0) + 1;
    return c[n] > 1 ? n + '#' + c[n] : n;
  });
}
function mrow(role) {
  ensureMash();
  return S.kv.recipe.mash.find(r => r.role === role);
}
function elecPlan() {
  const R = S.kv.recipe,
    E = S.kv.equip;
  ensureMash();
  const ch = +E.chauffe > 0 ? +E.chauffe : 1.5,
    t0 = E.t0 === '' || E.t0 == null || isNaN(+E.t0) ? 12 : +E.t0,
    M = R.mash.filter(r => !r.cold) /* 6.16.41 : phase à froid : pas de chauffe */,
    K = mkeys(M),
    hasT = r => r.t !== '' && r.t != null && !isNaN(+r.t),
    dm = r => (+r.m > 0 ? +r.m : r.role === 'boil' ? 60 : 0),
    eff = r => hasT(r) && dm(r) > 0,
    L = [];
  /* une ligne d’électricité par ligne du tableau des paliers (même ordre), avec une montée en température avant chaque palier */
  L.push({ key: 'init', kind: 'init', label: 'Montée en température initiale', min: 0, def: 3000 });
  let prev = null;
  M.forEach((r, i) => {
    const e = eff(r);
    let rl = null;
    if (e && prev === null) {
      L[0].min = Math.max(0, (+r.t - t0) / ch);
      L[0].label = 'Montée en température initiale (' + tN(t0) + ' → ' + tN(r.t) + ' ' + tU() + ')';
    }
    if (i > 0)
      rl = {
        key: 'r:' + K[i],
        kind: 'ramp',
        label: 'Montée en température' + (e && prev !== null ? ' (' + tN(prev) + ' → ' + tN(r.t) + ' ' + tU() + ')' : ''),
        min: e && prev !== null ? Math.max(0, (+r.t - prev) / ch) : 0,
        def: 3000
      };
    if (rl) L.push(rl);
    if (e) prev = +r.t;
    L.push({
      key: 'p:' + K[i],
      kind: 'pal',
      label: String(r.k || '') + (hasT(r) ? ' (' + tF(r.t) + ')' : ''),
      min: dm(r),
      def: r.role === 'boil' ? 3000 : 0
    });
  });
  let rf = 1;
  try {
    const w = wcalc();
    rf = w.v0 > 0 ? Math.max(0, w.rinc) / w.v0 : 1;
  } catch (x) {}
  const rr = mrow('rinse');
  L.push({
    key: 'rinse',
    kind: 'rinse',
    label: 'Chauffe eau de rinçage' + (rr && hasT(rr) ? ' (' + tN(t0) + ' → ' + tN(rr.t) + ' ' + tU() + ')' : ''),
    min: rr && hasT(rr) ? Math.max(0, (+rr.t - t0) / ch) * rf : 0,
    def: 3000
  });
  return L;
}
function elecSync() {
  const L = elecPlan();
  return L.map(line => {
    let i = S.elec.findIndex(l => l.auto === line.key);
    if (i < 0) {
      S.elec.push({ name: line.label, w: line.def, min: 0, auto: line.key });
      i = S.elec.length - 1;
    }
    S.elec[i].name = line.label;
    return { i, line };
  });
}
function elecKwh() {
  const a = elecSync().map(({ i, line }) => (((+S.elec[i].w || 0) / 1000) * line.min) / 60);
  S.elec.forEach(l => {
    if (!l.auto) a.push((((+l.w || 0) / 1000) * (+l.min || 0)) / 60);
  });
  return a;
}
function costs() {
  const R = S.kv.recipe,
    E = S.kv.equip;
  R.conso = R.conso || [];
  const sum = a => a.reduce((x, y) => x + y, 0),
    ln = (k, f) =>
      R[k].map(x => {
        const d = find(k, x.n);
        return d ? (+x.g || 0) * (+d[f] || 0) : 0;
      });
  const mal = R.malts.map(x => {
      const d = find('malts', x.n);
      return d ? ((+x.g || 0) / 1000) * (+d.prix_kg || 0) : 0;
    }),
    hop = ln('hops', 'prix_g'),
    yea = ln('yeasts', 'prix_sachet'),
    ing = ln('ings', 'prix_g'),
    rco = ln('conso', 'prix');
  const cmin = minCost().tot;
  return {
    mal,
    hop,
    yea,
    ing,
    rco,
    tco: sum(rco),
    cmin,
    tm: sum(mal),
    th: sum(hop),
    ty: sum(yea),
    ti: sum(ing),
    eau: (() => {
      let ml = 0,
        mc = 0;
      (R.water || []).forEach(x => {
        const d = find('eaux', x.n);
        if (d && eauMin(d) && +d.prix_l > 0) {
          ml += +x.l || 0;
          mc += (+x.l || 0) * +d.prix_l;
        }
      });
      return (Math.max(0, (wcalc().tot || 0) - ml) / 1000) * (+sysPrix('m3') || 0) + mc;
    })(),
    el: sum(elecKwh()) * (+sysPrix('kwh') || 0),
    cons: sum(rco) + cmin
  };
}
/* écran Eaux : seules les eaux minérales s'achètent */
const eauMin = o => /min[ée]ral/i.test((o && o.type) || '');
/* stock (6.7.0) : à la saisie de la date de brassage, les composants de la recette sont déduits du stock (malts en kg, le reste dans l'unité de la table) ; la date effacée les remet en stock */
function stockUse(R) {
  const out = [],
    add = (t, n, q) => {
      const d = find(t, n) || (t === 'ings' && typeof bxIngBase === 'function' ? find(t, bxIngBase(n)) : null);
      if (d && q > 0) out.push([t, d.name, q]);
    };
  (R.malts || []).forEach(x => add('malts', x.n, (+x.g || 0) / 1000));
  (R.hops || []).forEach(x => add('hops', x.n, +x.g || 0));
  (R.yeasts || []).forEach(x => add('yeasts', x.n, +x.g || 0));
  (R.ings || []).forEach(x => add('ings', x.n, +x.g || 0));
  (R.conso || []).forEach(x => add('conso', x.n, +x.g || 0));
  minCost().r.forEach(m => add('ings', MCO[m.k], m.g));
  /* eaux minérales (achetées) : litres de chaque eau du mélange ; les eaux de ville ne comptent pas */
  (R.water || []).forEach(x => {
    const d = find('eaux', x.n);
    if (d && eauMin(d)) add('eaux', x.n, stkR(+x.l || 0));
  });
  return out;
}
const stkR = v => Math.round(v * 1000) / 1000;
function stockOut(R) {
  const log = [];
  stockUse(R).forEach(([t, n, q]) => {
    const d = (S[t] || []).find(x => x.name === n),
      had = +d.stock || 0,
      take = Math.min(had, q);
    if (take <= 0) return;
    d.stock = stkR(had - take);
    log.push([t, n, stkR(take)]);
  });
  R.stk = log;
  return log.length;
}
function stockBack(R) {
  (R.stk || []).forEach(([t, n, q]) => {
    const d = (S[t] || []).find(x => x.name === n);
    if (d) d.stock = stkR((+d.stock || 0) + q);
  });
  delete R.stk;
}
/* ---------- courses : caddie (stock insuffisant pour la recette) → liste de courses imprimable ---------- */
const CUN = { malts: 'kg', hops: 'g', yeasts: 'sachet(s)', ings: 'g', conso: 'unité(s)', eaux: 'L' },
  /* 6.15.2 : quantité / unité d'un article des courses dans l'unité choisie (eaux : litres en base) */
  cQ = (t, x) =>
    t === 'eaux'
      ? +vV(+x || 0).toFixed(uGal() ? 3 : 2)
      : t === 'malts' && uLb()
        ? +kV(+x || 0).toFixed(3)
        : (t === 'hops' || t === 'ings') && uLb()
          ? +gV(+x || 0).toFixed(2)
          : x,
  cUn = t => (t === 'eaux' ? vU() : t === 'malts' ? kU() : t === 'hops' || t === 'ings' ? gU() : CUN[t]),
  /* quantité saisie dans les courses → unité du stock (6.15.2 / 6.15.3) */
  cQIn = (t, v) => (t === 'eaux' ? vIn(v) : t === 'malts' ? kIn(v) : t === 'hops' || t === 'ings' ? gIn(v) : v),
  CNM = { malts: 'Malts', hops: 'Houblons', yeasts: 'Levures', ings: 'Ingrédients', conso: 'Consommables', eaux: 'Eaux minérales' },
  CPR = { malts: 'prix_kg', hops: 'prix_g', yeasts: 'prix_sachet', ings: 'prix_g', conso: 'prix', eaux: 'prix_l' },
  cfr = (v, d = 3) => (+v || 0).toLocaleString('fr-FR', { maximumFractionDigits: d });
const courList = () => S.kv.equip.courses || (S.kv.equip.courses = []);
const recKey = () => S.kv.recipe.id || S.kv.recipe.name || 'recette';
const R0 = () => S.kv.recipe;
/* quantité d'un composant utilisée par la recette en cours (unité du stock) */
const recNeed = (t, n) => stockUse(S.kv.recipe).reduce((a, u) => (u[0] === t && u[1] === n ? a + u[2] : a), 0);
/* manque d'un composant pour la recette en cours : besoin total − stock (dans l'unité du stock) */
function stockShort(t, name, need) {
  const d = find(t, name);
  if (!d) return 0;
  /* need : cache {t|nom → besoin} calculé une fois par mise à jour (updCart) */
  if (!need) {
    need = {};
    stockUse(S.kv.recipe).forEach(u => (need[u[0] + '|' + u[1]] = (need[u[0] + '|' + u[1]] || 0) + u[2]));
  }
  return Math.max(0, stkR((need[t + '|' + d.name] || 0) - (+d.stock || 0)));
}

/* liste de courses automatique (recette en cours) : un composant que la recette épuise (besoin ≥ stock) y est ajouté
   — quantité = ce qui manque, ou la quantité utilisée quand le stock tombe tout juste à zéro — et retiré dès que le stock
   suffit de nouveau. Raison « auto » dans c.r ; les ajouts manuels (caddie, quantité saisie) ne sont jamais retirés.
   Une fois dans la liste, la quantité d'un article ne change plus d'elle-même (Calculer, modification d'une ligne…) :
   si elle devient insuffisante, un triangle orange et une notification le signalent (courWarn).
   Un article retiré à la main (croix) n'est pas remis tant que le stock reste épuisé (R.courNo). */
function courSync() {
  const R = S.kv.recipe;
  if (!R) return false;
  const need = {},
    back = {},
    want = {},
    L = courList();
  stockUse(R).forEach(([t, n, q]) => (need[t + '|' + n] = (need[t + '|' + n] || 0) + q));
  /* recette déjà réalisée : son stock a été déduit, on le compte comme encore disponible */
  (R.stk || []).forEach(([t, n, q]) => (back[t + '|' + n] = (back[t + '|' + n] || 0) + (+q || 0)));
  for (const k in need) {
    const i = k.indexOf('|'),
      t = k.slice(0, i),
      d = (S[t] || []).find(x => x.name === k.slice(i + 1));
    if (!d) continue;
    const st = stkR((+d.stock || 0) + (back[k] || 0)),
      q = stkR(need[k]);
    if (q > 0 && q >= st) want[k] = stkR(q > st ? q - st : q);
  }
  let ch = false;
  const no = (R.courNo || []).filter(k => want[k] !== undefined);
  if (no.length !== (R.courNo || []).length) {
    if (no.length) R.courNo = no;
    else delete R.courNo;
    ch = true;
  }
  const rk = recKey();
  for (const k in want) {
    if (no.includes(k)) continue;
    const i = k.indexOf('|'),
      t = k.slice(0, i),
      n = k.slice(i + 1);
    if (L.some(x => x.t === t && x.n === n)) continue; /* déjà dans la liste : quantité figée */
    L.push({ t, n, q: want[k], r: { auto: want[k] } });
    ch = true;
  }
  for (let j = L.length - 1; j >= 0; j--) {
    const c = L[j],
      k = c.t + '|' + c.n;
    if (!c.r || c.r.auto === undefined || (want[k] !== undefined && !no.includes(k) && !(c.r[rk] !== undefined))) continue;
    delete c.r.auto;
    ch = true;
    if (!Object.keys(c.r).length) L.splice(j, 1);
  }
  /* 6.6.0 : composant sorti de la recette en cours → son ajout au caddie pour cette recette est retiré aussi
     (les ajouts manuels des écrans de base, « manuel », restent) */
  for (let j = L.length - 1; j >= 0; j--) {
    const c = L[j];
    if (!c.r || c.r[rk] === undefined || need[c.t + '|' + c.n] !== undefined) continue;
    delete c.r[rk];
    ch = true;
    if (!Object.keys(c.r).length) L.splice(j, 1);
  }
  return ch;
}
/* manque actuel de chaque composant de la recette en cours (unité du stock), recette réalisée recomptée */
function courMissing() {
  const R = S.kv.recipe,
    need = {},
    back = {},
    out = {};
  if (!R) return out;
  stockUse(R).forEach(([t, n, q]) => (need[t + '|' + n] = (need[t + '|' + n] || 0) + q));
  (R.stk || []).forEach(([t, n, q]) => (back[t + '|' + n] = (back[t + '|' + n] || 0) + (+q || 0)));
  for (const k in need) {
    const i = k.indexOf('|'),
      d = (S[k.slice(0, i)] || []).find(x => x.name === k.slice(i + 1));
    if (d) out[k] = Math.max(0, stkR(need[k] - (+d.stock || 0) - (back[k] || 0)));
  }
  return out;
}
/* quantités de la liste inférieures au manque : triangle orange à côté de la quantité + notification d'avertissement */
function courWarn() {
  const M = courMissing(),
    bad = [];
  courList().forEach((c, i) => {
    const m = M[c.t + '|' + c.n] || 0,
      low = (+c.q || 0) < m - 1e-9,
      w = document.querySelector('#courses .cwarn[data-ci="' + i + '"]');
    if (low) bad.push(c.n);
    if (w) {
      w.hidden = !low;
      w.title = low ? `Quantité insuffisante : il manque ${cfr(cQ(c.t, m))} ${cUn(c.t)} pour la recette` : '';
    }
  });
  warnSet('courses', bad.length ? '⚠ Liste de courses : quantité insuffisante pour ' + bad.join(', ') : '');
}
/* 6.12.0 : recette chargée depuis la bibliothèque : vider et recalculer la liste de courses ?
   E.courAuto : absent = demander, 'oui' = toujours vider et recalculer, 'non' = toujours garder (Paramètres › Réglages) */
let COURNEV = false;
async function courAskReset(had) {
  const E = S.kv.equip;
  if (!had) return /* liste vide avant le chargement : rien à vider */;
  let yes = E.courAuto === 'oui';
  if (!E.courAuto) {
    COURNEV = false;
    yes = !!(await bcAsk(
      'Une recette vient d’être chargée. Voulez-vous vider la liste de courses et la recalculer pour cette recette ?\nNon : la liste est gardée telle quelle.',
      {
        title: 'Liste de courses',
        ok: 'Oui',
        cancel: 'Non',
        ico: '🛒',
        body: '<label class="nbr crask"><input type="checkbox" id="courask"> Ne plus afficher cette fenêtre (retenir ce choix)</label>'
      }
    ));
    if (COURNEV) {
      E.courAuto = yes ? 'oui' : 'non';
      save();
    }
  }
  if (!yes) return;
  E.courses = [];
  courSync();
  const el = $('#courses');
  if (el) el.innerHTML = coursesBox();
  courWarn();
  save();
  notify('courses', '✔ Liste de courses vidée et recalculée', 'ok');
}
document.addEventListener('change', e => {
  if (e.target.id === 'courask') COURNEV = e.target.checked;
  else if (e.target.id === 'courauto') {
    const v = e.target.value;
    v ? (S.kv.equip.courAuto = v) : delete S.kv.equip.courAuto;
    save();
  }
});
function updCart() {
  if (courSync()) {
    const el = $('#courses');
    if (el) el.innerHTML = coursesBox();
    save();
  }
  courWarn();
  const R = S.kv.recipe,
    need = {};
  stockUse(R).forEach(u => (need[u[0] + '|' + u[1]] = (need[u[0] + '|' + u[1]] || 0) + u[2]));
  const set = (b, k, name) => {
      const m = name ? stockShort(k, name, need) : 0,
        dn = (find(k, name) || {}).name || name,
        on = courList().some(c => c.t === k && c.n === dn);
      b.hidden = !(name && find(k, name)); /* caddie sur chaque ligne dont le composant est dans la base */
      b.classList.toggle('on', on);
      b.classList.toggle('short', m > 0);
      b.title = on
        ? 'Déjà dans la liste de courses'
        : m > 0
          ? `Stock insuffisant : il manque ${cfr(cQ(k, m))} ${cUn(k)} — ajouter à la liste de courses`
          : 'Ajouter à la liste de courses';
    };
  document.querySelectorAll('button[data-cart]').forEach(b => {
    const r = (R[b.dataset.cart] || [])[+b.dataset.i];
    set(b, b.dataset.cart, r && r.n);
  });
  document.querySelectorAll('button[data-cartd]').forEach(b => {
    const k = b.dataset.cartd,
      o = (S[k] || [])[+b.dataset.i];
    set(b, k, o && o.name);
    b.hidden = !o || (k === 'eaux' && !eauMin(o)); /* écrans de base : le caddie est toujours là (Eaux : minérales seulement) */
    if (o && stockShort(k, o.name, need) <= 0)
      b.title = b.classList.contains('on') ? 'Déjà dans la liste de courses' : 'Ajouter à la liste de courses';
  });
}
function courPrice(c) {
  const d = find(c.t, c.n);
  return d ? (+c.q || 0) * (+d[CPR[c.t]] || 0) * 1 : 0;
}
const courTot = () => courList().reduce((a, c) => a + courPrice(c), 0);
/* section « Courses » de la Conception : résumé + ouverture de la liste (popup) */
function courRefresh() {
  const el = $('#courses');
  if (el) el.innerHTML = coursesBox();
  updCart();
}
const CDEF = { malts: 1, hops: 100, yeasts: 1, ings: 100, conso: 1, eaux: 10 }; /* quantité proposée depuis un écran de base quand rien ne manque pour la recette */
function courAddItem(k, name, manual, rec) {
  const d = find(k, name),
    m = d ? stockShort(k, d.name) : 0;
  if (!d || (m <= 0 && !manual && !rec)) return;
  let c = courList().find(x => x.t === k && x.n === d.name);
  const msg = $('#hmsg');
  if (rec && c && m <= 0) {
    /* ligne de la recette déjà dans la liste : rien à ajouter */
    if (msg) {
      msg.textContent = '✔ « ' + d.name + ' » est déjà dans la liste de courses';
      msg.className = 'ok';
    }
    return;
  }
  if (rec && R0().courNo) R0().courNo = R0().courNo.filter(x => x !== k + '|' + d.name);
  if (!c) courList().push((c = { t: k, n: d.name, q: 0, r: {} }));
  c.r = c.r || {};
  delete c.r.auto; /* ajout manuel : l'article n'est plus géré automatiquement */
  if (m > 0) c.r[recKey()] = m;
  else if (rec) c.r[recKey()] = stkR(recNeed(k, d.name)) || CDEF[k]; /* stock suffisant : quantité utilisée par la recette */
  else if (!c.q) c.r.manuel = CDEF[k];
  c.q = stkR(Object.values(c.r).reduce((a, v) => a + (+v || 0), 0));
  save();
  courRefresh();
  if (msg) {
    msg.textContent = '✔ « ' + d.name + ' » : ' + cfr(cQ(k, c.q)) + ' ' + cUn(k) + ' dans la liste de courses (' + courList().length + ' article(s))';
    msg.className = 'ok';
  }
}
/* section « Courses » (Conception) : même présentation que la fiche recette ; n'apparaît que s'il y a au moins un article à acheter */
function coursesBox() {
  const L = courList();
  if (!L.length) return '';
  const rows = Object.keys(CNM)
    .filter(t => L.some(c => c.t === t))
    .map(
      t =>
        `<tr class="cg"><th colspan="5">${CNM[t]}</th></tr>` +
        L.map((c, i) => [c, i])
          .filter(([c]) => c.t === t)
          .map(
            ([c, i]) =>
              `<tr><td>${esc(c.n)}</td><td class="cqc"><button class="cinfo" data-cinfo="${i}" aria-label="État du stock">${ic('info')}</button><input class="rin" type="number" min="0" step="any" data-cq="${i}" value="${cQ(t, c.q)}"><span class="cwarn" data-ci="${i}" hidden>⚠</span></td><td class="un">${cUn(t)}</td><td class="pc" id="cpx${i}">${nf(courPrice(c), 2)}</td><td class="xc"><button class="cart" tabindex="-1" aria-hidden="true" hidden>🛒</button><button class="x" data-cdel="${i}" title="Retirer de la liste">✕</button></td></tr>`
          )
          .join('')
    )
    .join('');
  return `<div class="panel"><h3>🛒 Courses<button id="cpp" title="Imprimer la liste de courses">🖨</button></h3><table class="rvt cour"><tr><th>Article</th><th>À acheter</th><th>Unité</th><th>Estimation (${cur()})</th><th></th></tr>${rows}</table><div class="ctot">Total estimé : <b id="ctot">${nf(courTot(), 2)}</b> ${cur()}</div></div>`;
}
/* 6.6.0 : bouton info d'un article des courses — après 1 s de survol (ou au clic), état du stock du composant :
   stock actuel, besoin de la recette en cours, stock après achat, puis après brassage */
function courInfo(i) {
  const c = courList()[i];
  if (!c) return '';
  const R = S.kv.recipe,
    d = find(c.t, c.n),
    u = tx(cUn(c.t)),
    v = x => cfr(cQ(c.t, x)) + ' ' + u,
    need = stockUse(R)
      .filter(([t, n]) => t === c.t && n === (d || {}).name)
      .reduce((a, x) => a + x[2], 0),
    st = d ? +d.stock || 0 : 0,
    after = stkR(st + (+c.q || 0)),
    row = (l, x, cl) => `<tr${cl ? ` class="${cl}"` : ''}><td>${esc(tx(l))}</td><td>${x}</td></tr>`;
  let h = `<b>${esc(c.n)}</b><table>`;
  if (!d) return h + row('Composant absent de la base : stock inconnu.', '') + '</table>';
  h += row('Stock actuel', v(st));
  if (R.stk && R.stk.length) h += row('Recette déjà réalisée : sa consommation est déjà déduite du stock.', '');
  else if (need > 0) h += row('Besoin de la recette en cours', v(stkR(need)));
  h += row('Après achat', v(after), 'ok');
  if (!(R.stk && R.stk.length) && need > 0) {
    const rest = stkR(after - need);
    h += row('Après brassage', v(rest), rest < 0 ? 'bad' : '');
  }
  return h + '</table>';
}
let cinfoT = null;
const cinfoHide = () => {
  clearTimeout(cinfoT);
  cinfoT = null;
  document.getElementById('cinfo')?.remove();
};
function cinfoShow(b) {
  cinfoHide();
  const t = document.createElement('div');
  t.id = 'cinfo';
  t.innerHTML = courInfo(+b.dataset.cinfo);
  document.body.appendChild(t);
  const r = b.getBoundingClientRect(),
    w = t.offsetWidth;
  t.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
  t.style.top = r.bottom + 6 + 'px';
}
document.addEventListener('mouseover', e => {
  const b = e.target.closest && e.target.closest('[data-cinfo]');
  if (!b || (e.relatedTarget && b.contains(e.relatedTarget))) return;
  cinfoHide();
  cinfoT = setTimeout(() => cinfoShow(b), 1000);
});
document.addEventListener('mouseout', e => {
  const b = e.target.closest && e.target.closest('[data-cinfo]');
  if (b && !(e.relatedTarget && b.contains(e.relatedTarget))) cinfoHide();
});
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-cinfo]');
  if (b) cinfoShow(b);
  else cinfoHide();
});
window.addEventListener('scroll', cinfoHide, true);
/* feuille imprimable : même esprit que la fiche recette (verre, pastilles, tuiles chiffrées, cartes par rubrique), A4 */
function coursesHtml() {
  const L = courList(),
    dt = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    kinds = Object.keys(CNM).filter(t => L.some(c => c.t === t)),
    tile = (l, v, u) => `<div class="k"><b>${v}</b>${u ? `<small>${u}</small>` : ''}<span>${l}</span></div>`,
    card = t => {
      const rows = L.filter(c => c.t === t)
        .sort((a, b) => a.n.localeCompare(b.n, 'fr'))
        .map(
          c =>
            `<tr><td class="bx"><i></i></td><td>${esc(c.n)}</td><td class="r">${cfr(cQ(t, c.q))} <small>${cUn(t)}</small></td><td class="r">${courPrice(c) ? cfr(courPrice(c), 2) + ' ' + cur() : '–'}</td></tr>`
        )
        .join('');
      return `<section><h3><i><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[{ malts: 'wheat', hops: 'leaf', yeasts: 'flask', ings: 'mortar', conso: 'box', eaux: 'droplet' }[t]] || ''}</svg></i>${CNM[t]}<em>${L.filter(c => c.t === t).length}</em></h3><table><tr><th></th><th>Article</th><th class="r">Quantité</th><th class="r">Estim.</th></tr>${rows}</table></section>`;
    };
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Liste de courses</title><style>
@page{size:A4;margin:14mm}
*{box-sizing:border-box}
body{margin:0;font:13px/1.45 'Inter',sans-serif;color:#1d2733;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.box{border:1px solid #c4ccd8;border-top:4px solid #b4570a;border-radius:14px;overflow:hidden}
header{display:flex;align-items:center;gap:16px;padding:16px 22px;border-bottom:1px solid #c4ccd8;background:linear-gradient(180deg,#eef1f5,#fff)}
header svg.g{flex:none}
header h1{margin:0 0 6px;font-size:26px;line-height:1.15}
.m{display:flex;flex-wrap:wrap;gap:6px 8px;font-size:12px;color:#5b6878}
.m span{background:#eef1f5;border-radius:20px;padding:2px 10px}
.m span:first-letter{text-transform:uppercase}
.bd{padding:18px 22px 10px}
.ks{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:10px;margin-bottom:18px}
.k{background:#eef1f5;border:1px solid #c4ccd8;border-radius:10px;padding:10px 8px;text-align:center}
.k b{font-size:21px;color:#b4570a}
.k small{font-size:11px;color:#5b6878;margin-left:3px}
.k span{display:block;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:#5b6878;margin-top:3px}
.gr{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start}
section{border:1px solid #c4ccd8;border-radius:10px;padding:12px 14px 6px;background:#fafbfc;break-inside:avoid}
h3{margin:0 0 8px;font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#5b6878;display:flex;align-items:center;gap:8px}
h3 i{font-style:normal;font-size:15px}
h3 em{margin-left:auto;font-style:normal;background:#f3e2cf;color:#b4570a;border-radius:10px;padding:0 8px;font-size:11px;letter-spacing:0}
table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:6px}
th{text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.05em;color:#5b6878;font-weight:600;padding:4px 6px;border-bottom:1px solid #c4ccd8}
td{padding:6px;border-bottom:1px solid #e3e7ee}
tr:last-child td{border-bottom:0}
.r{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
td.r small{color:#5b6878}
td.bx{width:22px}
td.bx i{display:block;width:13px;height:13px;border:1.5px solid #5b6878;border-radius:3px;background:#fff}
.tot{display:flex;justify-content:flex-end;align-items:baseline;gap:12px;margin:14px 0 8px;padding:10px 14px;border:1px solid #c4ccd8;border-radius:10px;background:#eef1f5;font-weight:600}
.tot b{font-size:20px;color:#b4570a}
.vide{padding:36px;text-align:center;color:#5b6878}
footer{padding:8px 22px 12px;text-align:center;font-size:10.5px;color:#8a95a5}
</style></head><body><div class="box"><header><svg class="g" viewBox="0 0 46 56" width="40" height="48">${bxGlass('#d9962a').replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg><div><h1>Liste de courses</h1><div class="m"><span>${dt}</span><span>${L.length} article${L.length > 1 ? 's' : ''}</span></div></div></header><div class="bd">${
    L.length
      ? `<div class="ks">${kinds.map(t => tile(CNM[t], L.filter(c => c.t === t).length)).join('')}${tile('Estimation', cfr(courTot(), 2), cur())}</div><div class="gr">${kinds.map(card).join('')}</div><div class="tot">Total estimé <b>${cfr(courTot(), 2)} ${cur()}</b></div>`
      : '<div class="vide">La liste de courses est vide.</div>'
  }</div><footer>OpenMaltForge — estimation d’après les prix de la base</footer></div></body></html>`;
}
/* mise à l'échelle : toute la liste tient sur une seule feuille A4 (marges 14 mm → 269 mm utiles) */
function coursesFit(w) {
  const bx = w.document.querySelector('.box');
  if (!bx) return 1;
  const avail = (269 * 96) / 25.4 - 4,
    h = bx.getBoundingClientRect().height;
  const z = h > avail ? Math.max(0.35, avail / h) : 1;
  bx.style.zoom = z;
  return z;
}
function coursesPrint() {
  const f = document.createElement('iframe');
  /* largeur utile d'un A4 (210 − 2×14 mm) pour que la mise en page mesurée soit celle de l'impression */
  f.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + Math.round((182 * 96) / 25.4) + 'px;height:1200px;border:0';
  document.body.appendChild(f);
  const w = f.contentWindow;
  w.document.open();
  w.document.write(coursesHtml());
  w.document.close();
  /* document à part : traduit ici (le traducteur de la page ne le voit pas) */
  if (LANG !== 'fr') {
    w.document.documentElement.lang = LANG;
    trTree(w.document.head.querySelector('title'));
    trTree(w.document.body);
  }
  const go = () => {
    f.dataset.zoom = coursesFit(w);
    if (!window.__bcNoPrint) {
      w.focus();
      w.print();
    }
    setTimeout(() => f.remove(), 60000);
  };
  setTimeout(go, 150);
}
function fillCosts() {
  const C = costs(),
    e = x => x.toFixed(2).replace('.', ',');
  [
    ['malts', C.mal],
    ['hops', C.hop],
    ['yeasts', C.yea],
    ['ings', C.ing],
    ['conso', C.rco]
  ].forEach(([k, a]) => {
    a.forEach((v, i) => {
      const el = $(`#cs-${k}-${i}`);
      if (el) el.textContent = e(v);
    });
    const t = $('#cost-' + k);
    if (t) t.textContent = e(a.reduce((x, y) => x + y, 0) + (k === 'ings' ? C.cmin : 0));
  });
  const rows = [
      ['Malts', C.tm],
      ['Houblons', C.th],
      ['Levures', C.ty],
      ['Ingrédients', C.ti + C.cmin],
      ['Électricité', C.el],
      ['Eau', C.eau],
      ['Consommables', C.tco]
    ],
    tot = rows.reduce((x, r) => x + r[1], 0),
    V = +S.kv.equip.vol || 1;
  $('#costs').innerHTML =
    rows.map(([l, v]) => `<tr><td>${l}</td><td class="pc">${e(v)} ${cur()}</td></tr>`).join('') +
    `<tr class="sum"><td>Total</td><td class="pc">${e(tot)} ${cur()}</td></tr><tr><td><small>${uGal() ? 'Coût au gallon' : 'Coût au litre'}</small></td><td class="pc"><small>${e(vPV(tot / V))} ${cur()}/${vU()}</small></td></tr>`;
}
/* Graphiques */
/* valeur d'un point de radar (virgule décimale, 2 décimales au plus) */
const rvFmt = v => String(+(+v).toFixed(2)).replace('.', ',');
/* infobulle des points de radar : après 1 s de survol, la valeur numérique du point s'affiche */
(function () {
  if (typeof document === 'undefined') return;
  let t = 0;
  const hide = () => {
    clearTimeout(t);
    t = 0;
    const x = document.getElementById('rtip');
    if (x) x.remove();
  };
  document.addEventListener('mouseover', e => {
    const c = e.target.closest && e.target.closest('circle.rpt');
    if (!c) return;
    hide();
    const px = e.clientX,
      py = e.clientY;
    t = setTimeout(() => {
      t = 0;
      if (!c.isConnected) return;
      const d = c.dataset,
        el = document.createElement('div');
      el.id = 'rtip';
      if (d.t) {
        const sm = document.createElement('small');
        sm.textContent = d.t;
        el.appendChild(sm);
        el.appendChild(document.createElement('br'));
      }
      el.appendChild(document.createTextNode(d.a + ' : '));
      const b = document.createElement('b');
      b.textContent = d.v;
      el.appendChild(b);
      el.style.left = Math.min(px + 12, innerWidth - 220) + 'px';
      el.style.top = py + 16 + 'px';
      document.body.appendChild(el);
      const r = el.getBoundingClientRect();
      if (r.bottom > innerHeight - 6) el.style.top = Math.max(6, py - r.height - 12) + 'px';
    }, 1000);
  });
  document.addEventListener('mouseout', e => {
    if (e.target.closest && e.target.closest('circle.rpt')) hide();
  });
  document.addEventListener('click', hide, true);
})();
function radarRadius(keys, W, H) {
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = '11px sans-serif';
  let radius = H / 2 - 28;
  keys.forEach((key, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / keys.length;
    const x = Math.abs(Math.cos(angle));
    if (x < 0.05) return;
    const label = HFR[key] || key.replace(/_/g, ' ');
    const width = ctx.measureText(label + ' 5.0').width + 10;
    radius = Math.min(radius, (W / 2 - width) / x - 9);
  });
  return Math.max(1, radius);
}
function radar(title, keys, vals, W, H, col) {
  const n = keys.length,
    R = radarRadius(keys, W, H),
    cx = W / 2,
    cy = H / 2 + 6,
    id = 'rg' + title.replace(/\W/g, ''),
    pt = (i, r) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    },
    ring = k => keys.map((_, i) => pt(i, (R * k) / 5).join()).join(' ');
  let s = `<div class="panel"><h4>${title}</h4><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><radialGradient id="${id}"><stop offset="0" stop-color="${col}" stop-opacity=".12"/><stop offset="1" stop-color="${col}" stop-opacity=".55"/></radialGradient></defs>`;
  for (let k = 5; k >= 1; k--)
    s += `<polygon class="rg${k === 5 ? ' out' : ''}" style="fill:${k === 5 ? 'rgba(255,255,255,.07)' : 'none'}" points="${ring(k)}"/>`;
  keys.forEach((k, i) => {
    const [x, y] = pt(i, R),
      [a, b] = pt(i, R + 9),
      an = a < cx - 6 ? 'end' : a > cx + 6 ? 'start' : 'middle',
      v = Math.min(5, +vals[i] || 0);
    s += `<line class="g" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/><text class="rl" x="${a}" y="${b + 3}" text-anchor="${an}">${HFR[k] || k.replace(/_/g, ' ')} <tspan fill="${col}" font-weight="700">${v > 0 ? v.toFixed(1) : ''}</tspan></text>`;
  });
  const P = vals.map((v, i) => pt(i, (R * Math.min(5, +v || 0)) / 5)),
    has = vals.some(v => +v > 0);
  if (has)
    s += `<polygon class="vv" points="${P.map(q => q.join()).join(' ')}" fill="url(#${id})" stroke="${col}" style="filter:drop-shadow(0 0 5px ${col})"/>`;
  P.forEach((q, i) => {
    if (has && (+vals[i] || 0) > 0)
      s += `<circle cx="${q[0]}" cy="${q[1]}" r="3.2" fill="${col}" stroke="#1b2028" stroke-width="1.5"/><circle class="rpt" cx="${q[0]}" cy="${q[1]}" r="9" fill="transparent" data-t="${esc(title)}" data-a="${esc(HFR[keys[i]] || keys[i].replace(/_/g, ' '))}" data-v="${rvFmt(Math.min(5, +vals[i] || 0))}"/>`;
  });
  for (let k = 1; k <= 5; k++) s += `<text class="rn" x="${cx + 4}" y="${cy - (R * k) / 5 + 11}">${k}</text>`;
  return s + `</svg></div>`;
}
const RCOL = ['#8fd14f', '#F5D63D', '#4fc3f7', '#ff8a65', '#ce93d8'],
  RK = { malts: MA, hops: HA, yeasts: YA };
function radarMulti(keys, series, W, H) {
  const n = keys.length,
    R = radarRadius(keys, W, H),
    cx = W / 2,
    cy = H / 2 + 6,
    pt = (i, r) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    },
    ring = k => keys.map((_, i) => pt(i, (R * k) / 5).join()).join(' ');
  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  for (let k = 5; k >= 1; k--)
    s += `<polygon class="rg${k === 5 ? ' out' : ''}" style="fill:${k === 5 ? 'rgba(255,255,255,.07)' : 'none'}" points="${ring(k)}"/>`;
  keys.forEach((k, i) => {
    const [x, y] = pt(i, R),
      [a, b] = pt(i, R + 9),
      an = a < cx - 6 ? 'end' : a > cx + 6 ? 'start' : 'middle';
    s += `<line class="g" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/><text class="rl" x="${a}" y="${b + 3}" text-anchor="${an}">${HFR[k] || k.replace(/_/g, ' ')}</text>`;
  });
  series
    .filter(o => o.vals.some(v => +v > 0))
    .forEach(o => {
      const P = o.vals.map((v, i) => pt(i, (R * Math.min(5, +v || 0)) / 5));
      s += `<polygon points="${P.map(q => q.join()).join(' ')}" fill="${o.col}" fill-opacity=".14" stroke="${o.col}" stroke-width="2"/>`;
      P.forEach(
        (q, i) =>
          (s += `<circle cx="${q[0]}" cy="${q[1]}" r="3" fill="${o.col}" stroke="#1b2028" stroke-width="1.2"/><circle class="rpt" cx="${q[0]}" cy="${q[1]}" r="9" fill="transparent" data-t="${esc(o.name || '')}" data-a="${esc(HFR[keys[i]] || keys[i].replace(/_/g, ' '))}" data-v="${rvFmt(Math.min(5, +o.vals[i] || 0))}"/>`)
      );
    });
  for (let k = 1; k <= 5; k++) s += `<text class="rn" x="${cx + 4}" y="${cy - (R * k) / 5 + 11}">${k}</text>`;
  return s + '</svg>';
}
const ERASER =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.2 3.8l4 4a1.6 1.6 0 010 2.3L11 19.3H6.4L3.8 16.7a1.6 1.6 0 010-2.3l9.6-9.6a1.6 1.6 0 012.3-.1z"/><path d="M9.3 8.9l5.8 5.8"/><path d="M11 19.3h9"/></svg>';
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button.er');
  if (!b) return;
  e.preventDefault();
  if (b.dataset.erase === 'rs') {
    const t = b.dataset.t,
      E = S.kv.equip;
    E.rsel = E.rsel || {};
    const a = rvSel(t);
    a[+b.dataset.i] = '';
    E.rsel[t] = a;
    const inp = document.querySelector(`[data-rs="${t}"][data-rx="${b.dataset.i}"]`);
    if (inp) {
      inp.value = '';
      inp.focus();
    }
    drawRv(t);
    save();
  } else if (b.dataset.erase === 'ft') {
    const f = document.getElementById('ftf');
    if (f) {
      f.value = '';
      f.focus();
      f.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
});
function drawRv(t) {
  const el = $('#rview');
  if (!el) return;
  const keys = RK[t],
    sel = rvSel(t)
      .filter(Boolean)
      .map(n => find(t, n))
      .filter(Boolean);
  const W = 480,
    H = 336;
  el.innerHTML =
    radarMulti(
      keys,
      sel.map((o, i) => ({ vals: keys.map(k => +o[k] || 0), col: RCOL[i % 5], name: lab(t, o) })),
      W,
      H
    ) +
    `<div class="rleg">${sel.map((o, i) => `<span><i style="background:${RCOL[i % 5]}"></i>${hh(lab(t, o))}</span>`).join('')}</div>`;
  pngBtns(el);
  if (t === 'yeasts') {
    const m = document.createElement('div');
    m.className = 'rvmain';
    while (el.firstChild) m.appendChild(el.firstChild);
    el.appendChild(m);
    const c = document.createElement('div');
    c.className = 'yfl';
    c.innerHTML = yeastFlow(sel);
    el.appendChild(c);
    el.classList.add('rv2');
  } else el.classList.remove('rv2');
}
/* diagramme : plages d'atténuation et de floculation de chaque levure sélectionnée */
function yeastFlow(sel) {
  const W = 360,
    L = 14,
    R = 14,
    pw = W - L - R,
    rowH = 15,
    gap = 14,
    top = 44,
    H = top + Math.max(1, sel.length) * (2 * rowH + gap + 16) + 26,
    X = v => L + (pw * Math.max(0, Math.min(100, v))) / 100;
  let g = `<svg class="yf" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Floculation et atténuation des levures">`;
  g += `<text class="yt" x="${L}" y="16">Atténuation et floculation (%)</text>`;
  g += `<rect x="${L}" y="24" width="10" height="8" rx="2" fill="#fff"/><text class="yl" x="${L + 15}" y="32">atténuation</text><rect x="${L + 95}" y="24" width="10" height="8" rx="2" fill="none" stroke="#fff" stroke-dasharray="2 1.5"/><text class="yl" x="${L + 110}" y="32">floculation</text>`;
  const ax = top - 6,
    bot = H - 22;
  for (let k = 0; k <= 100; k += 20)
    g += `<line class="yg" x1="${X(k)}" y1="${ax}" x2="${X(k)}" y2="${bot}"/><text class="yl" x="${X(k)}" y="${H - 8}" text-anchor="middle">${k}</text>`;
  if (!sel.length)
    g += `<text class="yl" x="${W / 2}" y="${H / 2}" text-anchor="middle">Sélectionnez des levures</text>`;
  sel.forEach((o, i) => {
    const col = RCOL[i % 5],
      y0 = top + i * (2 * rowH + gap + 16),
      nm = hh(lab('yeasts', o)),
      r = (a, b, yy, hatch, t) => {
        a = +a || 0;
        b = +b || 0;
        if (b < a) [a, b] = [b, a];
        const w = Math.max(X(b) - X(a), 3);
        return `<rect x="${X(a)}" y="${yy}" width="${w}" height="${rowH - 3}" rx="3" fill="${col}" fill-opacity="${hatch ? 0.18 : 0.9}" stroke="${col}" stroke-width="1.4"${hatch ? ' stroke-dasharray="3 2"' : ''}><title>${t} ${a}–${b} %</title></rect><text class="yv" x="${b > 78 ? X(a) - 5 : X(b) + 5}" y="${yy + rowH - 5}"${b > 78 ? ' text-anchor="end"' : ''}>${a}–${b}</text>`;
      };
    g +=
      `<text class="yn" x="${L}" y="${y0 + 10}" style="fill:${col}">${nm}</text>` +
      r(o.att_min, o.att_max, y0 + 16, 0, 'Atténuation') +
      r(o.floc_min, o.floc_max, y0 + 16 + rowH + 2, 1, 'Floculation');
  });
  return g + '</svg>';
}

function aroma(kind, keys) {
  const R = S.kv.recipe;
  let tot = 0,
    v = keys.map(() => 0);
  R[kind].forEach(x => {
    const d = find(kind, x.n);
    if (d && x.g > 0) {
      tot += x.g;
      keys.forEach((k, i) => (v[i] += x.g * (+d[k] || 0)));
    }
  });
  return tot ? v.map(x => x / tot) : v;
}
function bar(v, a, b, drag) {
  if (a == null || isNaN(a)) return '<div class="bar" style="background:#1b2028"></div>';
  const w = Math.max(b - a, ((a + b) / 2) * 0.02),
    lo = a - w,
    hi = b + w,
    g1 = ((a - lo) / (hi - lo)) * 100,
    g2 = ((b - lo) / (hi - lo)) * 100,
    p = Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
  /* 6.7.0 : DI et IBU — curseur déplaçable (poignée ronde au-dessus) qui règle la cible */
  const dg = drag
    ? ` drag" data-drag="${drag}" data-lo="${lo}" data-hi="${hi}" data-v="${v}" title="${esc(noIc(tx(drag === 'og' ? 'Glisser la poignée : règle la DI cible, puis recalcule la recette' : 'Glisser la poignée : règle l’IBU cible, puis recalcule la recette')))}`
    : '';
  return `<div class="bar${dg}" style="background:linear-gradient(90deg,#d33 0%,#f90 ${g1 / 2}%,#4b4 ${g1}%,#4b4 ${g2}%,#f90 ${(g2 + 100) / 2}%,#d33 100%)"><s style="left:${p}%">${drag ? '<i class="knob"></i>' : ''}</s></div>`;
}
/* glisser la poignée d'un curseur DI / IBU : la cible varie comme la valeur affichée (cible + déplacement), le champ
   « DI cible » / « IBU cible » suit en direct ; au relâchement, la recette est recalculée (bouton Calculer) */
/* place le curseur DI / IBU du bilan sur la valeur v (saisie de la cible) */
function tgtCursor(k, v) {
  const b = document.querySelector(`#bilan .bar.drag[data-drag="${k}"]`);
  if (!b) return;
  const lo = +b.dataset.lo,
    hi = +b.dataset.hi,
    x = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  b.querySelector('s').style.left = x * 100 + '%';
  const lb = b.parentElement && b.parentElement.querySelector('.bl b');
  if (lb) lb.textContent = k === 'og' ? dN(v) : (+v).toFixed(1);
}
document.addEventListener('change', e => {
  const t = e.target;
  if (!t || !t.matches || !t.matches('input[data-r="ogT"], input[data-r="ibuT"]')) return;
  /* 6.15.35 : avec un sucre compté dans la DI, pas de calcul (la fenêtre de Calculer ne vient qu'avec le bouton ou les curseurs) */
  if (!isNaN(parseFloat(t.value)) && !sugRows(S.kv.recipe).length) adjust();
});
let BDRAG = null;
document.addEventListener('pointerdown', e => {
  const k = e.target.closest && e.target.closest('.bar.drag .knob, .bar.drag s');
  if (!k) return;
  const b = k.closest('.bar.drag'),
    R = S.kv.recipe,
    f = b.dataset.drag === 'og' ? 'ogT' : 'ibuT';
  e.preventDefault();
  BDRAG = { b, f, s: b.querySelector('s'), lo: +b.dataset.lo, hi: +b.dataset.hi, v0: +b.dataset.v, t0: parseFloat(R[f]) || +b.dataset.v };
  b.classList.add('on');
  try {
    k.setPointerCapture(e.pointerId);
  } catch (_) {}
});
document.addEventListener('pointermove', e => {
  if (!BDRAG) return;
  const D = BDRAG,
    r = D.b.getBoundingClientRect(),
    x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
    v = D.lo + x * (D.hi - D.lo),
    og = D.f === 'ogT';
  let t = D.t0 + (v - D.v0);
  t = og ? Math.max(1.01, Math.min(1.2, Math.round(t * 1000) / 1000)) : Math.max(0.1, Math.round(t * 10) / 10);
  D.s.style.left = x * 100 + '%';
  D.t = t;
  S.kv.recipe[D.f] = t;
  const inp = document.querySelector(`input[data-r="${D.f}"]`);
  if (inp) inp.value = og ? +dV(t).toFixed(dDec()) : t;
  const lb = D.b.parentElement && D.b.parentElement.querySelector('.bl b');
  if (lb) lb.textContent = og ? dN(v) : v.toFixed(1);
});
const bdragEnd = () => {
  if (!BDRAG) return;
  const D = BDRAG;
  BDRAG = null;
  D.b.classList.remove('on');
  if (D.t !== undefined) adjust();
};
document.addEventListener('pointerup', bdragEnd);
document.addEventListener('pointercancel', bdragEnd);
/* Écran conception */
const HD = {
    malts: ['Malt', 'Poids (kg)', '%', 'Coût (€)'],
    hops: ['Houblon', 'Poids (g)', '%', 'α %', 'Usage', 'Min', 'T° (°C)', 'IBU', 'Coût (€)'],
    yeasts: ['Levure', 'Sachets', 'Atténuation', 'Floculation', 'Coût (€)'],
    ings: ['Ingrédient', 'Poids (g)', 'Coût (€)'],
    conso: ['Consommable', 'Quantité', 'Coût (€)']
  },
  XTRA = { malts: 1, hops: 6, yeasts: 2, ings: 0, conso: 0 };
const tbl = (k, title) => {
  const R = S.kv.recipe,
    hd = HD[k];
  R[k] = R[k] || [];
  let h = `<div class="panel"><h3>${title}<button data-add="${k}">＋</button></h3><table><tr>${hd.map(x => `<th>${k === 'hops' && x === 'IBU' ? `IBU (${ibuF()})` : tLab(x)}</th>`).join('')}<th></th></tr>`;
  R[k].forEach((r, i) => {
    const a = `data-k="${k}" data-i="${i}"`;
    h += `<tr><td><input class="nm rin" list="dl-${k}" ${a} data-f="n" value="${esc(r.n)}" placeholder="3 lettres min…"></td><td><input class="rin" type="number" min="0" step="${k === 'malts' ? 0.001 : k === 'hops' || k === 'ings' ? (uLb() ? 'any' : 0.1) : 1}" ${a} data-f="g" value="${rgFld(k, r.g)}"${PMODE[k] === 'p' ? ' readonly' : ''}></td>`;
    if (k === 'malts' || k === 'hops')
      h += `<td><input class="rin pcin" type="number" min="0" step="0.1" ${a} data-f="p" value=""${PMODE[k] !== 'p' ? ' readonly' : ''}></td>`;
    if (k === 'hops')
      h += `<td class="pc" id="al${i}"></td><td><select class="rin" ${a} data-f="use">${USES.map(u => `<option${u === r.use ? ' selected' : ''}>${u}</option>`).join('')}</select></td><td><input class="rin" type="number" min="0" step="1" ${a} data-f="t" value="${r.t}"></td><td><input class="rin" type="number" step="1" ${a} data-f="tw" value="${HOP_TW.includes(r.use) ? tFld(hopTw(r)) : ''}"${HOP_TW.includes(r.use) ? '' : ' disabled'}></td><td class="pc" id="ib${i}"></td>`;
    if (k === 'yeasts') h += `<td class="pc" id="ya${i}"></td><td class="pc" id="yf${i}"></td>`;
    h += `<td class="pc" id="cs-${k}-${i}"></td>`;
    h += `<td class="xc"><button class="cart" data-cart="${k}" data-i="${i}" hidden>🛒</button><button class="x" data-del="${k}" data-i="${i}" title="Supprimer">✕</button></td></tr>`;
  });
  return (
    h +
    (k === 'conso' ? `<tbody id="minrows">${minRows()}</tbody>` : '') +
    `<tr class="sum"><td>Total</td><td id="sum-${k}"></td>${k === 'malts' || k === 'hops' ? `<td class="pc" id="psum-${k}"></td>` + (k === 'hops' ? '<td></td>'.repeat(XTRA[k] - 2) + `<td class="pc" id="ibu-t" title="Total des IBU (${ibuF()})"></td>` : '<td></td>'.repeat(XTRA[k] - 1)) : k === 'yeasts' ? '<td class="pc" id="ya-t" title="Moyenne des levures"></td><td class="pc" id="yf-t" title="Moyenne des levures"></td>' : '<td></td>'.repeat(XTRA[k])}<td id="cost-${k}"></td></tr></table><datalist id="dl-${k}"></datalist></div>`
  );
};

/* 6.15.32 : sections « Ingrédients » (R.ings, grammes, colonne Usage) et « Consommables » (R.conso, unités) séparées ;
   un nom qui n'existe que dans l'autre table de la base y est déplacé (ex. après une correspondance à l'import) */
const mixSort = () => {
  const R = S.kv.recipe;
  R.ings = R.ings || [];
  R.conso = R.conso || [];
  for (let i = R.ings.length - 1; i >= 0; i--) {
    const n = R.ings[i].n;
    if (n && !find('ings', n) && find('conso', n)) R.conso.push(R.ings.splice(i, 1)[0]);
  }
  for (let i = R.conso.length - 1; i >= 0; i--) {
    const n = R.conso[i].n;
    if (n && !find('conso', n) && find('ings', n)) R.ings.push(R.conso.splice(i, 1)[0]);
  }
};
const mixAct = (k, i) =>
  `<td class="xc"><button class="cart" data-cart="${k}" data-i="${i}" hidden>🛒</button><button class="x" data-del="${k}" data-i="${i}" title="Supprimer">✕</button></td>`;
const tblIngs = () => {
  mixSort();
  const R = S.kv.recipe,
    row = (r, i) => {
      const a = `data-k="ings" data-i="${i}"`,
        u = ingUse(r);
      return `<tr><td><input class="nm rin" list="dl-ings" ${a} data-f="n" value="${esc(r.n)}" placeholder="3 lettres min…"></td><td><input class="rin" type="number" min="0" step="${uLb() ? 'any' : 0.1}" ${a} data-f="g" value="${gFld(r.g)}"></td><td><select class="rin" ${a} data-f="u">${IUSES.map(x => `<option value="${x}"${x === u ? ' selected' : ''}>${x || '-'}</option>`).join('')}</select></td><td class="pc" id="cs-ings-${i}"></td>${mixAct('ings', i)}</tr>`;
    };
  return `<div class="panel"><h3>🧂 Ingrédients<button data-add="ings">＋</button></h3><table><tr><th>Ingrédient</th><th>${tLab('Poids (g)')}</th><th>Usage</th><th>Coût (${cur()})</th><th></th></tr>${R.ings.map(row).join('')}<tbody id="minrows">${minRows()}</tbody><tr class="sum"><td>Total</td><td id="sum-ings"></td><td></td><td id="cost-ings"></td><td></td></tr></table><datalist id="dl-ings"></datalist></div>`;
};
const tblConso = () => {
  mixSort();
  const R = S.kv.recipe,
    row = (r, i) => {
      const a = `data-k="conso" data-i="${i}"`;
      return `<tr><td><input class="nm rin" list="dl-conso" ${a} data-f="n" value="${esc(r.n)}" placeholder="3 lettres min…"></td><td><input class="rin" type="number" min="0" step="1" ${a} data-f="g" value="${r.g}"></td><td class="un">${esc((find('conso', r.n) || {}).unite || 'unité')}</td><td class="pc" id="cs-conso-${i}"></td>${mixAct('conso', i)}</tr>`;
    };
  return `<div class="panel"><h3>📦 Consommables<button data-add="conso">＋</button></h3><table><tr><th>Consommable</th><th>Quantité</th><th>Unité</th><th>Coût (${cur()})</th><th></th></tr>${R.conso.map(row).join('')}<tr class="sum"><td>Total</td><td></td><td></td><td id="cost-conso"></td><td></td></tr></table><datalist id="dl-conso"></datalist></div>`;
};

const CO2T = [
  1.2, 1.16, 1.12, 1.08, 1.04, 1.01, 0.98, 0.94, 0.92, 0.89, 0.86, 0.84, 0.81, 0.79, 0.77, 0.76, 0.74, 0.73, 0.72, 0.71,
  0.7
];
const co2res = t => {
  t = Math.min(30, Math.max(10, +t || 0));
  const i = Math.floor(t),
    f = t - i;
  return CO2T[i - 10] + (i < 30 ? (CO2T[i - 9] - CO2T[i - 10]) * f : 0);
};
/* ratio d'empâtage : avertissement dès que « Volume d’eau + malt (L) » (Process) ≥ « Volume maxi empâtage + malt dans la cuve (L) » (Paramètres de brassage) ;
   affiché aussi comme notification orange dans la zone de notification, jusqu'à correction */
function ratioWarn(o) {
  let over = false;
  try {
    o = o || wcalc();
    const cm = wIn('cmax');
    over = cm > 0 && o.vgr >= cm - 1e-9;
    warnSet(
      'ratio',
      over
        ? `⚠ Ratio d’empâtage : Volume d’eau + malt (${vF(o.vgr, 1)}) ≥ volume maxi empâtage + malt dans la cuve (${vF(cm, 1)}) — réduire le ratio d’empâtage.`
        : ''
    );
  } catch (e) {}
  return over;
}
function fillWater() {
  const t = $('#wtab');
  if (!t) return;
  const R = S.kv.recipe,
    o = wcalc(),
    kg = wIn('kg'),
    f = (v, d) => nf(v, d),
    set = (id, v) => {
      const e = $('#' + id);
      if (e) e.textContent = v;
    },
    ratio = $('#ratioro');
  if (ratio && document.activeElement !== ratio) ratio.value = eFld('ratio', S.kv.equip.ratio);
  const over = ratioWarn(o),
    tip = `Volume d’eau + malt (${vF(o.vgr, 1)}) ≥ volume maxi empâtage + malt dans la cuve (${vF(wIn('cmax'), 1)})`;
  /* 6.15.2 : volumes dans l'unité choisie */
  set('w-v0', vN(o.v0, 2));
  set('w-rinc', vN(o.rinc, 2));
  set('w-tot', vN(o.v0 + o.rinc, 2)); /* 6.10.1 : eau d’empâtage + eau de rinçage */
  set('w-vm', vN(o.v0 + kg, 2));
  [
    ['w-al', over],
    ['ratio-al', over]
  ].forEach(([id, on]) => {
    const e = $('#' + id);
    if (e) {
      e.style.display = on ? 'inline' : 'none';
      e.title = tip;
    }
  });
  set('w-warn', o.rinc < 0 ? '⚠ Eau de rinçage négative (voir Paramètres).' : '');
  const sg = +R.sucre || 0,
    T = R.tcarbo === undefined || R.tcarbo === '' || R.tcarbo === null || isNaN(R.tcarbo) ? 20 : +R.tcarbo,
    res = co2res(T),
    vol = res + sg / 4,
    Vb = o.vbot;
  set('r-res', coN(res));
  set('r-vol', coN(vol));
  set('r-vb', vN(Vb, 1));
  set('r-tot', gF(sg * Vb, 0));
}
function conception0() {
  const R = S.kv.recipe;
  R.water = R.water || [];
  R.sels = R.sels || {};
  R.malts.forEach(m => {
    const d = find('malts', m.n);
    if (d) m.n = labM(d);
  });
  main.innerHTML = `<div class="top"><label>Recette<input data-r="name" value="${esc(R.name)}" style="width:220px"></label>
<label>Style<span class="fselr"><select data-r="style" class="ssel" hidden>${S.styles.some(s => s.name === R.style) ? '' : `<option selected>${hh(R.style)}</option>`}${S.styles.map(s => `<option${s.name === R.style ? ' selected' : ''}>${hh(s.name)}</option>`).join('')}</select><input class="sin" type="text" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" value="${esc(R.style || '')}" placeholder="Choisir ou saisir un style…" title="Liste déroulante ou saisie avec autocomplétion (3 lettres min.)"></span></label>
<label>${tLab('Volume à embouteiller (L)')}<input type="number" min="0" step="${uGal() ? 'any' : '1'}" data-e="vol" value="${eFld('vol', S.kv.equip.vol)}"></label>
<label>${tLab('Ratio d’empâtage (L/kg)')}<span class="rin2"><input type="number" min="0" step="${uGal() ? 'any' : '0.1'}" data-e="ratio" id="ratioro" value="${eFld('ratio', S.kv.equip.ratio)}"><span class="al" id="ratio-al" style="display:none">⚠</span></span></label>
<div class="tgt"><label>DI cible${uPlato() ? ' (°P)' : ''}<input type="number" step="${uPlato() ? '0.1' : '0.001'}" data-r="ogT" value="${R.ogT === '' || R.ogT == null || isNaN(R.ogT) ? (R.ogT ?? '') : +dV(R.ogT).toFixed(dDec())}"></label><label>IBU cible<input type="number" step="1" data-r="ibuT" value="${R.ibuT ?? ''}"></label><button class="go" id="calc" title="Calculer : ajuste les malts à la DI cible et les houblons à l’IBU cible" aria-label="Calculer">${ic('calc')}</button></div><button class="go" id="brew" title="Brasser : crée un brassin de cette recette (stock déduit)" aria-label="Brasser">${ic('fourquet')}</button><span class="rt"><button id="newrec">＋ Nouvelle recette</button></span></div>
<div class="radars" id="radars"></div>
<div class="grid"><div class="col">${tbl('malts', '🌾 Malts')}${tbl('hops', '🌿 Houblons')}${tbl('yeasts', '🧫 Levures')}${mineralPanel()}${tblIngs()}${tblConso()}<div id="courses">${coursesBox()}</div></div>
<div class="col"><div class="panel"><h3>Bilan de la recette</h3><div id="bilan"></div></div>${mashPanel()}<div class="panel"><h3>Quantités d’eau</h3><table id="wtab" class="kv"><tr><td>Eau d’empâtage <span class="al" id="w-al" style="display:none">⚠</span></td><td class="pc" id="w-v0"></td></tr>
<tr><td>Eau de rinçage</td><td class="pc" id="w-rinc"></td></tr>
<tr class="sum"><td>Empâtage + rinçage</td><td class="pc" id="w-tot"></td></tr>
<tr><td colspan="2" id="w-warn" style="color:#ffb4b4"></td></tr></table></div><div class="panel"><h3>Resucrage & CO₂</h3><table id="rtab" class="kv"><tr><td>Sucre de resucrage (g/L)</td><td><input type="number" min="0" step="0.1" data-r="sucre" value="${R.sucre ?? ''}"></td></tr>
<tr><td>Température de la bière (${tU()})</td><td><input type="number" min="${tFld(10)}" max="${tFld(30)}" step="0.5" data-r="tcarbo" value="${tFld(R.tcarbo)}" placeholder="${tFld(20)}"></td></tr>
<tr><td>CO₂ résiduel à cette température (${coU()})</td><td class="pc" id="r-res"></td></tr>
<tr class="sum"><td>CO₂ après refermentation (${coU()})</td><td class="pc" id="r-vol"></td></tr>
<tr><td>${tLab('Volume resucré / embouteillé (L)')}</td><td class="pc" id="r-vb"></td></tr>
<tr class="sum"><td>Quantité totale de sucre pour l’embouteillage</td><td class="pc" id="r-tot"></td></tr></table></div><div class="panel"><h3>Récapitulatif des coûts</h3><table id="costs" class="kv"></table></div></div></div>`;
  refresh();
  updOrg();
}
/* Analyse organoleptique du brassin (visible dès que la date d’embouteillage est renseignée) — grille BJCP : arôme /12, aspect /3, saveur /20, bouche /5, impression /10 */
const ORG = [
  ['aro', 'Arôme', 12, 'Malt, houblon, esters, phénols, défauts…'],
  ['app', 'Aspect', 3, 'Robe, limpidité, mousse (tenue, finesse)'],
  ['fla', 'Saveur', 20, 'Malt, houblon, amertume, équilibre, finale, arrière-goût'],
  ['bou', 'Sensation en bouche', 5, 'Corps, carbonatation, chaleur alcoolique, astringence'],
  ['imp', 'Impression générale', 10, 'Plaisir de boire, conformité au style, pistes d’amélioration']
];
const ORGS = {
    rob: ['Paille', 'Or', 'Ambre', 'Cuivre', 'Brun', 'Noir'],
    lim: ['Brillante', 'Légèrement voilée', 'Trouble'],
    mou: ['Aucune', 'Fine et persistante', 'Dense', 'Éphémère'],
    car: ['Plate', 'Faible', 'Moyenne', 'Forte', 'Très forte']
  },
  /* 6.15.0 : DI / DF mesurées (SG en base) affichées dans l'unité choisie */
  oDens = v => (v === '' || v == null || isNaN(parseFloat(v)) ? (v ?? '') : +dV(parseFloat(v)).toFixed(dDec())),
  ORGL = { rob: 'Robe', lim: 'Limpidité', mou: 'Mousse', car: 'Carbonatation' };
function orgPanel(br) {
  const R = S.kv.recipe,
    O = R.org || {},
    sel = k =>
      `<label>${ORGL[k]}<select data-o="${k}"><option value=""></option>${ORGS[k].map(x => `<option${O[k] === x ? ' selected' : ''}>${x}</option>`).join('')}</select></label>`;
  return `<div class="panel" id="orga"${R.embou || br ? '' : ' hidden'}><h3>🍺 Analyse organoleptique du brassin<span id="o-tot" class="otot"></span></h3>
<div class="eq orgq"><label>Date de dégustation<input type="date" data-o="ddeg" value="${esc(O.ddeg || '')}"></label>${br ? '' : `<label>DI mesurée${uPlato() ? ' (°P)' : ''}<input type="number" step="${uPlato() ? '0.1' : '0.001'}"${uPlato() ? '' : ' min="1"'} data-o="di" value="${esc(oDens(O.di))}" placeholder="${uPlato() ? '12.4' : '1.050'}"></label><label>DF mesurée${uPlato() ? ' (°P)' : ''}<input type="number" step="${uPlato() ? '0.1' : '0.001'}"${uPlato() ? '' : ' min="0.99"'} data-o="df" value="${esc(oDens(O.df))}" placeholder="${uPlato() ? '2.6' : '1.010'}"></label><label>ABV réel (%)<span class="pc" id="o-abv" style="padding:4px 0">–</span></label>`}${['rob', 'lim', 'mou', 'car'].map(sel).join('')}</div>
<div class="ogrid">${ORG.map(([k, l, m, h]) => `<div class="ob"><div class="oh"><b>${l}</b><span><input type="number" min="0" max="${m}" step="0.5" data-o="s_${k}" value="${esc(O['s_' + k] ?? '')}"> / ${m}</span></div><textarea data-o="t_${k}" rows="4" placeholder="${esc(h)}">${hh(O['t_' + k] || '')}</textarea></div>`).join('')}</div></div>`;
}
function updOrg() {
  const R = S.kv.recipe,
    O = R.org || {},
    t = $('#o-tot'),
    a = $('#o-abv');
  if (!t) return;
  let s = 0,
    any = false;
  ORG.forEach(([k]) => {
    if (O['s_' + k] !== undefined && O['s_' + k] !== '') {
      s += +O['s_' + k] || 0;
      any = true;
    }
  });
  t.textContent = any ? 'Note : ' + nf(s, 1).replace(',0', '') + ' / 50' : '';
  const di = parseFloat(O.di),
    df = parseFloat(O.df);
  if (a) a.textContent = di > 1 && df > 0 && di >= df ? nf((di - df) * 131.25, 1) + ' %' : '–';
}
/* Eau & minéraux */
const MCO = Object.fromEntries([...SALTS, ...ACIDS].map(([k, n]) => [k, n])) /* clé du sel / de l'acide → nom dans la base Ingrédients */;
let WMODE = 'p';
const wTot = () => {
  try {
    const o = wcalc();
    return Math.max(0, o.v0 + o.rinc);
  } catch (e) {
    return 0;
  }
};
function wnorm() {
  const W = S.kv.recipe.water || [];
  if (WMODE !== 'g') return;
  const sl = W.reduce((s, y) => s + (+y.l || 0), 0);
  W.forEach(y => (y.p = sl > 0 ? ((+y.l || 0) / sl) * 100 : 0));
}
function minSub() {
  const R = S.kv.recipe,
    W = R.water || [],
    ps = W.reduce((s, x) => s + (+x.p || 0), 0),
    o = {};
  IONS.forEach(k => {
    let v = 0;
    W.forEach(x => {
      const d = find('eaux', x.n);
      if (d && ps > 0) v += ((+d[k] || 0) * (+x.p || 0)) / ps;
    });
    o[k] = v;
  });
  return o;
}
/* apport des sels (mg/L) = Σ g de sel × mg d'ion par g ÷ volume d'eau (empâtage + rinçage, celui du mélange) */
/* 6.15.23 : Réglages › « Modification de l'eau (sels et acides) » : désactivée = ni sels ni acides (valeurs gardées) */
const wAdj = () => !S.kv || S.kv.equip.waterAdj !== false,
  PH_DEF = 5.4,
  LAC_DEF = 50; /* 6.15.31 : part du lactique par défaut (%) */
function minAdd(only) {
  const G = S.kv.recipe.sels || {},
    V = wTot(),
    o = {};
  IONS.forEach(k => (o[k] = 0));
  if (V > 0 && wAdj())
    SALTS.forEach(([s, , f]) => {
      if (only && s !== only) return;
      const g = +G[s] || 0;
      for (const k in f) o[k] += (g * f[k]) / V;
    });
  return o;
}
/* 6.15.22 : pH d'empâtage estimé (modèle EZ Water 3.0) : pH « eau distillée » du grain (moyenne pondérée : malt de
   base 5,7 ; caramel 5,22 − 0,00504 × °L ; torréfié 4,71 ; acide 3,44) + (0,1085 × épaisseur (qt/lb) + 0,013) × AR ÷ 50,
   AR = alcalinité résiduelle (ppm CaCO3) = HCO3 × 50/61 − (Ca/1,4 + Mg/1,7) − acide (mEq/L) × 50. */
const MALT_ROAST = /black|noir|chocolat|chocolate|roast|torréf|café|coffee|carafa|mroost/i,
  MALT_CRYS = /cara|crystal|caramel|special b|special x/i,
  MALT_ACID = /acid|sauer/i;
function maltDiPh(n, ebc) {
  if (MALT_ACID.test(n)) return 3.44;
  if (MALT_ROAST.test(n) || ebc >= 500) return 4.71;
  if (MALT_CRYS.test(n)) return 5.22 - 0.00504 * ((ebc / 1.97 + 0.76) / 1.3546);
  return 5.7;
}
/* mEq par ml d'acide au pH donné (fraction dissociée de chaque proton) */
function acidMeq(k, ph) {
  const [, , d, w, mm, pk] = ACIDS.find(a => a[0] === k);
  return ((d * w * 1000) / mm) * pk.reduce((s, p) => s + 1 / (1 + 10 ** (p - ph)), 0);
}
function mashPh() {
  const R = S.kv.recipe,
    A = R.acid || {},
    kg = wIn('kg'),
    o = { di: null };
  let v0 = 0;
  try {
    v0 = wcalc().v0;
  } catch (e) {}
  if (!(kg > 0) || !(v0 > 0)) return o;
  let s = 0;
  R.malts.forEach(m => {
    const g = +m.g || 0,
      d = find('malts', m.n);
    if (g > 0) s += g * maltDiPh(m.n || '', +(d && d.ebc) || 0);
  });
  o.di = s / (kg * 1000);
  const T = minTot(),
    k = 0.1085 * ((v0 / kg) * 0.479306) + 0.013,
    ra = (T.hco3 * 50) / 61 - (T.ca / 1.4 + T.mg / 1.7);
  o.ph0 = o.di + (k * ra) / 50;
  o.lac = o.pho = 0;
  o.ph = o.ph0;
  const tg = A.ph === undefined ? PH_DEF : parseFloat(A.ph);
  if (wAdj() && !isNaN(tg) && tg < o.ph0) {
    const meqL = (o.ph0 - tg) / k /* mEq/L d'acide dans l'eau d'empâtage */,
      meq = meqL * wTot() /* même concentration dans toute l'eau (empâtage + rinçage) */,
      pl = Math.max(0, Math.min(100, A.lac === undefined || A.lac === '' ? LAC_DEF : +A.lac)) / 100;
    o.lac = (meq * pl) / acidMeq('lac', tg);
    o.pho = (meq * (1 - pl)) / acidMeq('pho', tg);
    o.ph = tg;
  }
  return o;
}
function minTot() {
  const o = minSub(),
    a = minAdd();
  IONS.forEach(k => (o[k] += a[k]));
  return o;
}
function minCost() {
  const G = S.kv.recipe.sels || {},
    r = [];
  let tot = 0;
  if (!wAdj()) return { r, tot };
  SALTS.forEach(([k, n]) => {
    const g = +G[k] || 0;
    if (g > 0) {
      const pr = +(find('ings', n) || {}).prix_g || 0;
      r.push({ k, g, c: g * pr });
      tot += g * pr;
    }
  });
  /* acides (ml → g par la densité) */
  const P = mashPh();
  ACIDS.forEach(([k, n, d]) => {
    const g = (+P[k] || 0) * d;
    if (g > 0) {
      const pr = +(find('ings', n) || {}).prix_g || 0;
      r.push({ k, g, c: g * pr });
      tot += g * pr;
    }
  });
  return { r, tot };
}
const minRows = () =>
  minCost()
    .r.map(
      x =>
        `<tr class="mr"><td><input class="nm rin" readonly tabindex="-1" value="${esc(MCO[x.k])} — auto"></td><td><input class="rin" type="number" readonly tabindex="-1" value="${gV(x.g).toFixed(uLb() ? 3 : 2)}"></td><td></td><td class="pc">${nf(x.c, 2)}</td><td></td></tr>`
    )
    .join('');
function mineralPanel() {
  /* 6.15.30 : interrupteur « Modification de l’eau » sur 0 = section absente de la Conception */
  if (!wAdj()) return '';
  const R = S.kv.recipe,
    W = R.water;
  let h = `<div class="panel" id="wmin"><h3>💧 Eau & minéraux<button data-wadd="1">＋</button></h3><div class="scr"><table class="wm"><tr><th>Eau</th><th>${uGal() ? 'Gallons' : 'Litres'}</th><th>%</th>${IONS.map(k => `<th>${EIL[k]}</th>`).join('')}<th></th></tr>`;
  W.forEach((x, i) => {
    h += `<tr><td><input class="nm rin" list="dl-eaux" data-wi="${i}" data-wf="n" value="${esc(x.n)}" placeholder="3 lettres min…"></td><td><input class="rin" type="number" min="0" step="0.1" data-wi="${i}" data-wf="l" value=""${WMODE === 'p' ? ' readonly' : ''}></td><td><input class="rin" type="number" min="0" step="0.1" data-wi="${i}" data-wf="p" value="${esc(x.p ?? 0)}"${WMODE === 'g' ? ' readonly' : ''}></td>${IONS.map(k => `<td class="pc" id="wv-${i}-${k}"></td>`).join('')}<td class="xc"><button class="cart" tabindex="-1" aria-hidden="true" hidden>🛒</button><button class="x" data-wdel="${i}" title="Supprimer">✕</button></td></tr>`;
  });
  h += `<tr class="sum"><td>Sous-total (mg/L)</td><td id="wsl"></td><td id="wsp"></td>${IONS.map(k => `<td id="ws-${k}"></td>`).join('')}<td></td></tr>`;
  h += `<tr class="addr salth"><td colspan="3">Sels ajoutés (${gU()})</td>${IONS.map(() => '<td></td>').join('')}<td></td></tr>`;
  SALTS.forEach(([k, n]) => {
    const g = +(R.sels || {})[k] || 0;
    h += `<tr class="addr"><td>${n}</td><td><input class="rin" type="number" min="0" step="0.1" data-sa="${k}" value="${g ? gFld(g) : ''}" placeholder="0"></td><td></td>${IONS.map(i => `<td class="pc" id="sa-${k}-${i}"></td>`).join('')}<td class="xc"><button class="x sclr" data-sclr="${k}" title="Vider le champ">${ic('eraser')}</button></td></tr>`;
  });
  h += `<tr class="sum"><td colspan="3">Ajout de sels (mg/L)</td>${IONS.map(k => `<td class="pc" id="wa-${k}"></td>`).join('')}<td></td></tr>`;
  h += `<tr class="sum"><td colspan="3">Total (mg/L) = sous-total + ajout</td>${IONS.map(k => `<td class="pc" id="wt-${k}"></td>`).join('')}<td></td></tr>`;
  h += `<tr class="exp"><td colspan="3"><small>attendu</small></td>${IONS.map(k => `<td class="pc" id="we-${k}"></td>`).join('')}<td></td></tr>`;
  h += `<tr class="rat"><td colspan="3">Ratio SO₄/Cl</td><td class="pc" id="wrat" colspan="2"></td><td colspan="5"></td></tr><tr class="exp"><td colspan="3"><small>attendu</small></td><td class="pc" id="wrat-e" colspan="2"></td><td colspan="5"></td></tr>`;
  const A = R.acid || {};
  h += `<tr class="addr salth"><td colspan="3">pH d’empâtage</td>${IONS.map(() => '<td></td>').join('')}<td></td></tr>`;
  h += `<tr class="addr"><td colspan="3">pH estimé sans acide</td><td class="pc" id="wph0" colspan="2"></td><td colspan="5"></td></tr>`;
  h += `<tr class="addr"><td colspan="3">pH cible</td><td colspan="2"><input class="rin" type="number" min="4" max="7" step="0.01" data-ap="ph" value="${esc(A.ph ?? PH_DEF)}" placeholder="${PH_DEF}"></td><td colspan="5"></td></tr>`;
  h += `<tr class="addr"><td colspan="3">Part de l’acide lactique (%)</td><td colspan="6"><span class="lacw"><input class="rin" type="number" min="0" max="100" step="1" data-ap="lac" value="${esc(A.lac ?? LAC_DEF)}"><input class="lacr" type="range" min="0" max="100" step="1" data-ap="lac" value="${esc(A.lac ?? LAC_DEF)}" title="Part de l’acide lactique (%)"><span>Phosphorique (%)</span><input class="rin" id="wpho-p" type="number" readonly tabindex="-1"></span></td><td></td></tr>`;
  h += `<tr class="addr"><td colspan="3">Acide lactique 80 % (ml)</td><td class="pc" id="wac-lac" colspan="2"></td><td colspan="5"></td></tr>`;
  h += `<tr class="addr"><td colspan="3">Acide phosphorique 75 % (ml)</td><td class="pc" id="wac-pho" colspan="2"></td><td colspan="5"></td></tr>`;
  h += `<tr class="sum"><td colspan="3">pH d’empâtage estimé</td><td class="pc" id="wph" colspan="2"></td><td colspan="5"></td></tr>`;
  return h + `</table></div><div class="wchk" id="wlchk"></div><datalist id="dl-eaux"></datalist></div>`;
}
function fillMin() {
  if (!$('#wmin')) return;
  const R = S.kv.recipe,
    W = R.water || [];
  if (WMODE === 'p') {
    const ps = W.reduce((s, x) => s + (+x.p || 0), 0),
      Tn = wTot();
    W.forEach(x => (x.l = ps > 0 ? (Tn * (+x.p || 0)) / ps : 0));
  }
  document.querySelectorAll('#wmin .rin[data-wf="l"],#wmin .rin[data-wf="p"]').forEach(el => {
    const x = W[+el.dataset.wi];
    if (!x) return;
    const l = el.dataset.wf === 'l';
    el.readOnly = l ? WMODE === 'p' : WMODE === 'g';
    if (document.activeElement !== el) el.value = +(l ? vV(+x.l || 0) : +x.p || 0).toFixed(l ? (uGal() ? 3 : 2) : 1);
  });
  const T = minTot(),
    st = find('styles', R.style) || {};
  const ps = W.reduce((s, x) => s + (+x.p || 0), 0),
    Tn = wTot(),
    SB = minSub();
  W.forEach((x, i) => {
    const d = find('eaux', x.n);
    IONS.forEach(k => {
      const c = $(`#wv-${i}-${k}`);
      if (c) {
        const sh = ps > 0 ? (+x.p || 0) / ps : 0;
        /* part nulle (0 %) : on affiche quand même la valeur de l'eau, estompée (elle n'entre pas dans le mélange) */
        c.textContent = d ? nf((+d[k] || 0) * (sh > 0 ? sh : 1), 2) : '';
        c.classList.toggle('dim', !!d && !(sh > 0));
        c.title = d && !(sh > 0) ? 'Valeur de cette eau (0 % : n’entre pas dans le mélange)' : '';
        const n = c.querySelector('input');
        if (n)
          n.dataset.tip = d
            ? `Apport = ${nf(+d[k] || 0, 2)} mg/L (valeur de « ${x.n} ») × ${vF(+x.l || 0, 2)} ÷ ${vF(
                W.reduce((a, y) => a + (+y.l || 0), 0),
                2
              )} (part de cette eau dans le total des litres).`
            : '';
      }
    });
  });
  const sl = W.reduce((a, y) => a + (+y.l || 0), 0),
    sp = $('#wsp'),
    sll = $('#wsl');
  if (sll) sll.textContent = vN(sl, 2);
  if (sp) sp.textContent = nf(ps, 1) + ' %';
  IONS.forEach(k => {
    const c = $('#ws-' + k);
    if (c) c.textContent = nf(SB[k], 2);
  });
  const ck = $('#wlchk');
  if (ck) {
    const ok = W.length && Math.abs(sl - Tn) <= 0.05;
    ck.className = 'wchk ' + (ok ? 'okc' : 'bad');
    ck.textContent =
      !W.length || ok ? '' : `⚠ Total des litres (${vF(sl, 2)}) ≠ quantité totale d’eau nécessaire (${vF(Tn, 2)}).`;
  }
  const AD = minAdd();
  SALTS.forEach(([s]) => {
    const a = minAdd(s);
    IONS.forEach(k => {
      const c = $(`#sa-${s}-${k}`);
      if (c) c.textContent = a[k] > 0 ? nf(a[k], 1) : '';
    });
  });
  IONS.forEach(k => {
    const c = $('#wa-' + k);
    if (c) c.textContent = nf(AD[k], 2);
  });
  IONS.forEach(k => {
    const t = $('#wt-' + k),
      e = $('#we-' + k),
      mn = st[k + '_min'],
      mx = st[k + '_max'],
      has = mx !== undefined && mx !== '' && !(mn === 0 && mx === 0);
    if (t) t.textContent = nf(T[k], 2);
    if (e) {
      e.innerHTML = '<small>' + (has ? +(+mn).toFixed(3) + '–' + +(+mx).toFixed(3) : '-') + '</small>';
      e.className = 'pc' + (has ? (T[k] >= mn - 0.005 && T[k] <= mx + 0.005 ? ' okc' : ' bad') : '');
    }
  });
  {
    const P = mashPh(),
      f = (id, t) => {
        const c = $(id);
        if (c) c.textContent = t;
      };
    f('#wph0', P.di == null ? '–' : nf(P.ph0, 2));
    f('#wph', P.di == null ? '–' : nf(P.ph, 2));
    f('#wac-lac', nf(P.lac || 0, 1));
    f('#wac-pho', nf(P.pho || 0, 1));
    const pp = $('#wpho-p'),
      lc = (S.kv.recipe.acid || {}).lac;
    if (pp) pp.value = 100 - Math.max(0, Math.min(100, lc === undefined || lc === '' ? LAC_DEF : +lc));
  }
  const wr = $('#wrat'),
    we = $('#wrat-e');
  if (wr) wr.textContent = T.cl > 0 ? nf(T.so4 / T.cl, 2) : '–';
  if (we) {
    const a = st.so4cl_min,
      b = st.so4cl_max,
      ok = a !== '' && a !== undefined && !isNaN(a) && b !== '' && b !== undefined && !isNaN(b);
    we.innerHTML =
      '<small>' + (ok ? (+a === +b ? +(+a).toFixed(2) : +(+a).toFixed(2) + '–' + +(+b).toFixed(2)) : '-') + '</small>';
  }
  const mr = $('#minrows');
  if (mr) mr.innerHTML = minRows();
  const ct = $('#cost-ings');
  if (ct) {
    const C = costs();
    ct.textContent = (C.ti + C.cmin).toFixed(2).replace('.', ',');
  }
}
let PFORCE = false;
const pcv = k => {
  const a = S.kv.recipe[k] || [],
    t = a.reduce((s, x) => s + (+x.g || 0), 0);
  return a.map(x => (x.p !== undefined && x.p !== null && x.p !== '' ? +x.p : t ? (x.g / t) * 100 : 0));
};
const PMODE = { malts: 'g', hops: 'g' },
  PFRESH = {};
const setRO = k => {
  document.querySelectorAll(`.rin[data-k="${k}"][data-f="g"]`).forEach(el => (el.readOnly = PMODE[k] === 'p'));
  document.querySelectorAll(`.rin[data-k="${k}"][data-f="p"]`).forEach(el => (el.readOnly = PMODE[k] !== 'p'));
};
const pclr = k => {
  (S.kv.recipe[k] || []).forEach(x => delete x.p);
  if (S.kv.recipe.pm) delete S.kv.recipe.pm[k];
  if (PMODE[k]) PMODE[k] = 'g';
};
/* 6.15.15 : usage First Wort → champ Min grisé, égal à la durée d'ébullition de la recette (suivi en direct) ; la
   valeur saisie reste dans la recette et revient si l'usage change */
function hopMinSync() {
  /* 6.16.13 : T° du moût seulement pour Whirlpool / Hopstand */
  document.querySelectorAll('.rin[data-k="hops"][data-f="tw"]').forEach(el => {
    const h = S.kv.recipe.hops[el.dataset.i],
      on = !!h && HOP_TW.includes(h.use);
    if (on && el.disabled) {
      el.disabled = false;
      el.value = tFld(hopTw(h));
    } else if (!on && !el.disabled) {
      el.disabled = true;
      el.value = '';
    }
    el.title = on ? 'Température du moût pendant l’infusion (utilisation relative à l’ébullition)' : '';
  });
  document.querySelectorAll('.rin[data-k="hops"][data-f="t"]').forEach(el => {
    const h = S.kv.recipe.hops[el.dataset.i];
    if (h && h.use === 'First Wort') {
      el.disabled = true;
      el.value = '' /* 6.15.17 : valeur masquée (le calcul prend la durée d'ébullition, bm) */;
      el.title = 'First Wort : durée d’ébullition de la recette';
    } else if (el.disabled) {
      el.disabled = false;
      el.value = h ? (h.t ?? '') : '';
      el.removeAttribute('title');
    }
    /* 6.15.18 : houblon en Ébullition dont la durée dépasse la durée d'ébullition prévue → triangle orange à côté du
       champ Min, avec infobulle */
    const td = el.parentNode,
      over = h && h.use === 'Ébullition' && +h.t > boilMin() && boilMin() > 0;
    let w = td.querySelector('.hwarn');
    if (over && !w) {
      w = document.createElement('span');
      w.className = 'hwarn';
      w.textContent = '⚠';
      w.title = HWARN_TIP;
      td.appendChild(w);
    } else if (!over && w) w.remove();
  });
}
const HWARN_TIP = 'Le temps d’ébullition prévu est inférieur au temps d’infusion de ce houblon';
function refresh() {
  if (!$('#sum-malts')) return;
  const R = S.kv.recipe,
    c = compute();
  fillMin();
  hopMinSync();
  ['malts', 'hops', 'yeasts', 'ings', 'conso'].forEach(k => {
    const t = (R[k] || []).reduce((s, x) => s + (+x.g || 0), 0);
    const se = $('#sum-' + k);
    if (se)
      se.textContent =
      k === 'conso'
        ? ''
        : k === 'malts'
          ? kV(t / 1000).toFixed(3) + ' ' + kU()
          : k === 'hops' || k === 'ings'
            ? gV(t).toFixed(uLb() ? 2 : 1) + ' ' + gU()
            : t.toFixed(0) + (k === 'yeasts' ? ' sachet(s)' : '');
  });
  ['malts', 'hops'].forEach(k => {
    const P = pcv(k);
    P.forEach((v, i) => {
      const el = document.querySelector(`.rin[data-k="${k}"][data-i="${i}"][data-f="p"]`);
      if (el && (document.activeElement !== el || PFORCE)) el.value = v ? +v.toFixed(1) : '';
    });
    const ps = $('#psum-' + k);
    if (ps)
      ps.textContent = P.length
        ? nf(
            P.reduce((a, b) => a + b, 0),
            1
          ) + ' %'
        : '';
  });
  R.yeasts.forEach((h, i) => {
    const d = find('yeasts', h.n),
      a = $('#ya' + i),
      f = $('#yf' + i);
    if (a) a.textContent = d ? nf((d.att_min + d.att_max) / 2, 0) + ' %' : '-';
    if (f) f.textContent = d ? nf((d.floc_min + d.floc_max) / 2, 0) + ' %' : '-';
  });
  const ta = $('#ya-t'),
    tf = $('#yf-t');
  if (ta) {
    const m = R.yeasts.length > 1;
    ta.textContent = c.floc === null ? '-' : (m ? 'moy. ' : '') + nf(c.att, 0) + ' %';
    tf.textContent = c.floc === null ? '-' : (m ? 'moy. ' : '') + nf(c.floc, 0) + ' %';
  }
  const it = $('#ibu-t');
  if (it) it.textContent = c.ibus.reduce((a, b) => a + b, 0).toFixed(1);
  R.hops.forEach((h, i) => {
    const d = find('hops', h.n);
    $('#al' + i).textContent = d ? ((d.alpha_min + d.alpha_max) / 2).toFixed(1) : '?';
    $('#ib' + i).textContent = c.ibus[i].toFixed(1);
  });
  $('#bilan').innerHTML =
    bilanRows(R, c)
      .map(
        ([l, v, a, b, d, k]) =>
          `<div class="bi"><div class="bl"><span>${l}</span><b>${d === 3 ? dF(v) : v.toFixed(d)}</b></div>${bar(v, a, b, k)}<small>attendu : ${a == null || isNaN(a) ? '-' : d === 3 ? +dV(a).toFixed(dDec()) + '–' + +dV(b).toFixed(dDec()) + (uPlato() ? ' °P' : '') : +(+a).toFixed(3) + '–' + +(+b).toFixed(3)}</small></div>`
      )
      .join('') + colorBar(c.ebc, find('styles', R.style));
  fillCosts();
  updCart();
  fillWater();
  // Match the actual CSS grid tracks, including responsive breakpoints.
  const rw = Math.max(1, Math.floor(parseFloat(getComputedStyle($('#radars')).gridTemplateColumns) || 400)),
    rh = 336;
  $('#radars').innerHTML =
    radar('Houblons', HA, aroma('hops', HA), rw, rh, '#8fd14f') +
    radar('Malts', MA, aroma('malts', MA), rw, rh, '#F5D63D') +
    radar('Levure', YA, aroma('yeasts', YA), rw, rh, '#D0872E');
  pngBtns($('#radars'));
}
/* lignes du Bilan de la recette : [libellé, valeur, attendu mini, maxi, décimales, curseur déplaçable] (6.14.4 : partagées
   avec la fenêtre « œil » d'une section repliée) */
function bilanRows(R, c) {
  const st = find('styles', R.style) || {};
  const rt = ratios(c),
    gm = st.og_min ? ((st.og_min + st.og_max) / 2 - 1) * 1000 : 0,
    ra = gm ? st.ibu_min / gm : undefined,
    rb = gm ? st.ibu_max / gm : undefined;
  return [
      ['Densité initiale (DI)', c.og, st.og_min, st.og_max, 3, 'og'],
      ['IBU (' + ibuF() + ')', c.ibu, st.ibu_min, st.ibu_max, 1, 'ibu'] /* 6.7.1 : sous la DI (les deux curseurs déplaçables) */,
      ['Densité Finale (DF)', c.fg, st.fg_min, st.fg_max, 3],
      /* 6.14.6 : plus d'atténuation, de floculation ni de couleur (EBC) : la couleur est dans « Couleur de la bière » */
      ['Alcool (% vol.)', c.abv, st.abv_min, st.abv_max, 1],
      ['IBU / DI', rt.ibudi, ra, rb, 2],
      ['RBR', rt.rbr, ra, rb, 2]
  ];
}
/* Bases de données */
function dl(name, data, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
}
const csvEsc = v => {
  v = String(v ?? '');
  return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
};
const toCsv = t =>
  '\ufeff' + [COLS[t], ...S[t].map(o => COLS[t].map(c => o[c]))].map(r => r.map(csvEsc).join(';')).join('\r\n');
function parseCsv(txt) {
  txt = txt.replace(/^\ufeff/, '');
  const l0 = txt.split('\n')[0],
    sep = [';', ',', '\t'].map(x => [x, l0.split(x).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let r = [],
    f = '',
    q = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (q) {
      if (ch === '"') {
        if (txt[i + 1] === '"') {
          f += '"';
          i++;
        } else q = false;
      } else f += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) {
      r.push(f);
      f = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && txt[i + 1] === '\n') i++;
      r.push(f);
      f = '';
      if (r.some(x => x !== '')) rows.push(r);
      r = [];
    } else f += ch;
  }
  r.push(f);
  if (r.some(x => x !== '')) rows.push(r);
  return rows;
}
function recalcMalts() {
  S.malts.forEach(m => {
    const p = +m.potentiel || 0;
    m.ppg = +(p / 8.345).toFixed(1);
    m.b46 = +(p / 383.6).toFixed(3);
  });
}
const SL = [
    ['overall_impression', 'Overall Impression'],
    ['appearance', 'Appearance'],
    ['aroma', 'Aroma'],
    ['flavor', 'Flavor'],
    ['mouthfeel', 'Mouthfeel'],
    ['comments', 'Comments'],
    ['history', 'History'],
    ['characteristic_ingredients', 'Characteristic Ingredients'],
    ['style_comparison', 'Style Comparison']
  ],
  SV = [
    ['ibu', 'IBU', 0],
    ['srm', 'SRM', 1],
    ['og', 'OG', 3],
    ['fg', 'FG', 3],
    ['abv', 'ABV %', 1]
  ],
  nv = (v, d) => (v === '' || v == null || isNaN(v) ? '-' : +(+v).toFixed(d));
/* 6.15.0 : colonnes SRM / OG / FG des styles dans l'unité choisie (couleur, densité) : libellé, valeur, décimales */
const svL = (k, l) => (k === 'srm' ? UN('col') : (k === 'og' || k === 'fg') && uPlato() ? l + ' (°P)' : l),
  svV = (k, v) =>
    v === '' || v == null || isNaN(v) ? v : k === 'srm' ? cSrmV(+v) : k === 'og' || k === 'fg' ? dV(+v) : v,
  svD = (k, d) => (k === 'srm' ? cDec() : k === 'og' || k === 'fg' ? dDec() : d),
  svR = (o, k, d) =>
    o[k + '_min'] === '' || o[k + '_min'] == null || isNaN(o[k + '_min'])
      ? '-'
      : +(+svV(k, o[k + '_min'])).toFixed(svD(k, d)) + ' – ' + +(+svV(k, o[k + '_max'])).toFixed(svD(k, d));
const SRMC = [
  [0, '#FFE699'],
  [2, '#FFD878'],
  [3, '#FFCA5A'],
  [4, '#FFBF42'],
  [6, '#FBB123'],
  [8, '#F8A600'],
  [10, '#F39C00'],
  [13, '#EA8F00'],
  [17, '#CF6900'],
  [20, '#BB5100'],
  [24, '#9C3600'],
  [29, '#7A2300'],
  [35, '#4E1500'],
  [40, '#1E0A00']
];
function colorBar(ebc, st) {
  /* 6.15.20 : plage attendue du style (SRM en base) sous la barre, comme les autres lignes du bilan */
  const ex =
      st && st.srm_min != null && st.srm_min !== '' && !isNaN(st.srm_min)
        ? +cSrmV(st.srm_min).toFixed(cDec()) + '–' + +cSrmV(st.srm_max).toFixed(cDec())
        : '-',
    mx = 40,
    srm = Math.max(0, Math.min(mx, (+ebc || 0) / 1.97)),
    gr = SRMC.map(([v, c]) => c + ' ' + ((v / mx) * 100).toFixed(1) + '%').join(',');
  return `<div class="bi cbar"><div class="bl"><span>Couleur de la bière (${colF()})</span><b>${cF(+ebc || 0)}</b></div><div class="cb" style="background:linear-gradient(90deg,${gr})"><i style="left:${((srm / mx) * 100).toFixed(1)}%"></i></div><div class="cs">${uSrm() ? '<span>0</span><span>10</span><span>20</span><span>30</span><span>40 SRM</span>' : '<span>0</span><span>20</span><span>40</span><span>60</span><span>80 EBC</span>'}</div><small>attendu : ${ex}</small></div>`;
}
let SSEL = 0;
function stylesScreen() {
  if (!SORT.styles) sortBy('styles', 'name', S.styles);
  const cut = v => {
      v = String(v == null ? '' : v);
      return hh(v.length > 45 ? v.slice(0, 45) + '…' : v);
    },
    row = (o, i) =>
      `<tr data-ss="${i}"${i === SSEL ? ' class="sel"' : ''}><td title="${esc(o.name)}">${hh(o.name)}</td>${SL.map(([k]) => `<td title="${esc(o[k])}">${cut(o[k])}</td>`).join('')}${SV.map(([k, l, d]) => ['min', 'max'].map(m => `<td>${nv(svV(k, o[k + '_' + m]), svD(k, d))}</td>`).join('')).join('')}<td title="${esc(o.commercial_examples)}">${cut(o.commercial_examples)}</td>${IONR.map(k => ['min', 'max'].map(m => `<td>${nv(o[k + '_' + m], k === 'so4cl' ? 2 : 0)}</td>`).join('')).join('')}<td class="act"><button class="x" data-sdel="${i}" title="Supprimer ce style">✕</button></td></tr>`;
  main.innerHTML = `<div class="panel" style="margin:10px 12px"><h3>Styles BJCP 2021 (${S.styles.length}) <button id="sadd">＋ Style</button><button id="sexp">Exporter CSV</button></h3>
<div class="sty"><div class="scr stl"><table class="db">${fltRow('styles', ['name', ...SL.map(x => x[0]), ...SV.flatMap(x => [x[0] + '_min', x[0] + '_max']), 'commercial_examples', ...IONR.flatMap(k => [k + '_min', k + '_max'])], ['name', 'commercial_examples'])}<tr class="hd"><th class="srt" data-sort="name">Style${arrow('styles', 'name')}</th>${SL.map(([k, l]) => `<th class="srt" data-sort="${k}">${l}${arrow('styles', k)}</th>`).join('')}${SV.map(([k, l]) => ['min', 'max'].map(m => `<th class="srt" data-sort="${k}_${m}">${svL(k, l).replace(' %', '')} ${m === 'min' ? 'mini' : 'maxi'}${arrow('styles', k + '_' + m)}</th>`).join('')).join('')}<th class="srt" data-sort="commercial_examples">Commercial Examples${arrow('styles', 'commercial_examples')}</th>${IONR.map(k => ['min', 'max'].map(m => `<th class="srt" data-sort="${k}_${m}">${EIL[k]} ${m === 'min' ? 'mini' : 'maxi'}${arrow('styles', k + '_' + m)}</th>`).join('')).join('')}<th></th></tr>${S.styles.map(row).join('')}</table></div></div></div>`;
  fltApply('styles');
  main.onclick = async e => {
    const b = e.target.closest('[data-sdel]'),
      r = e.target.closest('tr[data-ss]');
    if (b) {
      const i = +b.dataset.sdel;
      if (
        await bcAsk('Supprimer définitivement le style « ' + S.styles[i].name + ' » ?', {
          title: 'Supprimer le style',
          ok: 'Supprimer',
          danger: 1
        })
      ) {
        S.styles.splice(i, 1);
        SSEL = Math.max(0, Math.min(SSEL, S.styles.length - 1));
        save();
        stylesScreen();
      }
    } else if (r) {
      SSEL = +r.dataset.ss;
      main.querySelectorAll('tr.sel').forEach(x => x.classList.remove('sel'));
      r.classList.add('sel');
    }
  };
  $('#sadd').onclick = () => {
    const o = {};
    COLS.styles.forEach(c => (o[c] = TXT.includes(c) ? '' : 0));
    o.name = 'Nouveau style';
    S.styles.unshift(o);
    SSEL = 0;
    save();
    stylesScreen();
  };
  $('#sexp').onclick = () => dl('styles.csv', toCsv('styles'), 'text/csv;charset=utf-8');
  main.querySelectorAll('th[data-sort]').forEach(
    h =>
      (h.onclick = () => {
        const k = h.dataset.sort;
        sortBy('styles', k, S.styles);
        save();
        stylesScreen();
      })
  );
}
const SORT = {},
  FLT = {};
const nrm = v =>
  String(v == null ? '' : v)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
function fltRow(t, keys, tx) {
  const num = c => (S[t] || []).some(x => isNum(x[c]));
  return `<tr class="flt">${keys.map(c => `<th><input class="fi" data-ft="${t}" data-fc="${c}" ${tx.includes(c) ? `list="fl-${t}-${c}"` : ''} value="${esc((FLT[t] || {})[c] || '')}" placeholder="filtrer…"${num(c) ? ` title="${esc(FNUMTIP)}"` : ''} autocomplete="off">${tx.includes(c) ? `<datalist id="fl-${t}-${c}"></datalist>` : ''}</th>`).join('')}<th><button class="fx" onclick="fltClear('${t}')" title="Effacer tous les filtres et revenir au tri par nom croissant"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M16.2 3.8l4 4a1.6 1.6 0 010 2.3L11 19.3H6.6L3.8 16.5a1.6 1.6 0 010-2.3l10.1-10.4a1.6 1.6 0 012.3 0z"/><path d="M8.5 9.3l6.2 6.2M10.5 19.3H21"/></svg></button></th></tr>`;
}
function fltClear(t) {
  FLT[t] = {};
  PG[t] = 0;
  SORT[t] = undefined;
  sortBy(t, 'name', S[t]);
  save();
  t === 'styles' ? stylesScreen() : dbScreen(t);
}
/* pagination : au-delà de PGSZ lignes, les listes sont découpées en pages (PG[t] = page courante, à partir de 0) */
const PGSZ = 15,
  PG = {};
/* barre de pagination : « ‹ 1 2 3 … 8 9 10 › » ; boutons : début, précédent, numéros (page directe), suivant, fin */
function pgBar(t, n) {
  const pages = Math.ceil(n / PGSZ),
    p = PG[t] || 0,
    num = k =>
      `<button class="pgb pgn${k === p ? ' cur' : ''}" data-pg="${t}" data-p="${k}" title="Page ${k + 1} sur ${pages}">${k + 1}</button>`,
    gap = '<span class="pgb pgx"></span>',
    nav = (go, icon, title, off) =>
      `<button class="pgb" data-pg="${t}" data-p="${go}" title="${title}"${off ? ' disabled' : ''}>${ic(icon)}</button>`;
  /* 7 emplacements fixes : 3 premières pages, « … » (ou la page courante si elle est au milieu), 3 dernières pages */
  let slots;
  if (pages <= 6) slots = Array.from({ length: 7 }, (_, k) => (k < pages ? num(k) : gap));
  else
    slots = [
      num(0),
      num(1),
      num(2),
      p > 2 && p < pages - 3 ? num(p) : '<span class="pgb pgd">…</span>',
      num(pages - 3),
      num(pages - 2),
      num(pages - 1)
    ];
  return (
    nav(0, 'pfirst', 'Première page', p <= 0) +
    nav(p - 1, 'pprev', 'Page précédente', p <= 0) +
    slots.join('') +
    nav(p + 1, 'pnext', 'Page suivante', p >= pages - 1) +
    nav(pages - 1, 'plast', 'Dernière page', p >= pages - 1)
  );
}
/* lignes vides sous la dernière page : la hauteur du tableau, donc la place de la barre de pagination, ne change pas */
function pgFill(table, shown) {
  table.querySelectorAll('tr.pgfill').forEach(r => r.remove());
  if (!table || shown >= PGSZ) return;
  const r = [...table.rows].find(x => !x.classList.contains('flt') && !x.classList.contains('hd') && x.style.display !== 'none');
  const h = r ? r.getBoundingClientRect().height : 34;
  table.insertAdjacentHTML(
    'beforeend',
    `<tr class="pgfill" style="height:${h}px"><td colspan="${table.rows[0].cells.length}"></td></tr>`.repeat(PGSZ - shown)
  );
}
/* 6.10.0 : filtres numériques des écrans de base (malts, houblons, levures, eaux, styles) — sur les colonnes à valeurs
   numériques : <3, >4, <=3, >=4, =3, !=3 ou <>3, intervalles [2;4] (bornes incluses), ]2;4[ (exclues), ]2;4], [2;4[,
   liste 2;4 (égal à l’une des valeurs). Virgule ou point décimal. Renvoie null si l’expression n’est pas numérique
   (filtre texte habituel). */
const FNUM = '(-?\\d+(?:[.,]\\d+)?)',
  fnum = x => parseFloat(String(x).replace(',', '.'));
function numFilter(expr) {
  const v = String(expr).trim(),
    eq = (a, b) => Math.abs(a - b) < 1e-9;
  let m = new RegExp('^(<=|>=|<>|!=|<|>|=)\\s*' + FNUM + '$').exec(v);
  if (m) {
    const n = fnum(m[2]);
    return {
      '<': x => x < n,
      '>': x => x > n,
      '<=': x => x <= n + 1e-9,
      '>=': x => x >= n - 1e-9,
      '=': x => eq(x, n),
      '!=': x => !eq(x, n),
      '<>': x => !eq(x, n)
    }[m[1]];
  }
  m = new RegExp('^([\\[\\]])\\s*' + FNUM + '\\s*;\\s*' + FNUM + '\\s*([\\[\\]])$').exec(v);
  if (m) {
    const a = fnum(m[2]),
      b = fnum(m[3]),
      li = m[1] === '[',
      ri = m[4] === ']';
    return x => (li ? x >= a - 1e-9 : x > a) && (ri ? x <= b + 1e-9 : x < b);
  }
  if (new RegExp('^' + FNUM + '(\\s*;\\s*' + FNUM + ')+$').test(v)) {
    const L = v.split(';').map(fnum);
    return x => L.some(n => eq(x, n));
  }
  /* 6.10.0 : un nombre seul = égalité (réécrit « =3 » en quittant le champ, fltNumEq) */
  if (new RegExp('^' + FNUM + '$').test(v)) {
    const n = fnum(v);
    return x => eq(x, n);
  }
  return null;
}
/* 6.10.0 : filtre d’une colonne numérique — un nombre seul saisi devient « =nombre » (sauf stock 0 / 1 : en stock ou non) */
function fltNumEq(el) {
  const t = el.dataset.ft,
    c = el.dataset.fc,
    v = el.value.trim();
  if (c === 'stock' && /^[01]$/.test(v)) return;
  if (!new RegExp('^' + FNUM + '$').test(v) || !(S[t] || []).some(x => isNum(x[c]))) return;
  el.value = '=' + v;
  fltInput(el);
}
document.addEventListener('change', e => {
  if (!e.target.classList || !e.target.classList.contains('fi')) return;
  if (e.target.dataset.bf) return;
  fltNumEq(e.target);
});
/* 6.14.22 / 6.14.23 : Bibliothèque, colonne de nombres : « 3 » réécrit « =3 » en quittant le champ (focusout, car le
   champ est recréé à chaque frappe : pas de « change ») ; différé, et seulement si le champ est encore affiché (un champ
   retiré par le redessin envoie aussi focusout : redessin imbriqué = NotFoundError) */
document.addEventListener('focusout', e => {
  const el = e.target,
    c = el && el.dataset && el.dataset.bf;
  if (!c || BIBNUM[c] === undefined) return;
  setTimeout(() => {
    const v = el.value.trim();
    if (!el.isConnected || !new RegExp('^' + FNUM + '$').test(v)) return;
    FLT.biblio = FLT.biblio || {};
    FLT.biblio[c] = '=' + v;
    biblio();
  });
});
const FNUMTIP =
    'Filtre numérique : 3 ou =3, <3, >4, <=3, >=4, !=3, [2;4] (bornes incluses), ]2;4[ (exclues), ]2;4], [2;4[, 2;4 (égal à 2 ou 4)',
  /* 6.14.22 : colonnes de nombres de la Bibliothèque → décimales affichées */
  BIBNUM = { og: 3, fg: 3, ibu: 1, ebc: 0, abv: 1 };
/* 6.15.0 : valeur et décimales d'une colonne de nombres de la Bibliothèque dans l'unité choisie (filtres) */
const bibV = (c, v) => (c === 'og' || c === 'fg' ? dV(v) : c === 'ebc' ? cV(v) : +v),
  bibDec = c => (c === 'og' || c === 'fg' ? dDec() : c === 'ebc' ? cDec() : BIBNUM[c]);
const isNum = x => x !== '' && x !== null && x !== undefined && !isNaN(fnum(x));
function fltApply(t) {
  const act = Object.entries(FLT[t] || {}).filter(([, v]) => v !== ''),
    arr = S[t],
    vis = [];
  document.querySelectorAll(t === 'styles' ? 'tr[data-ss]' : 'tr[data-ri]').forEach(tr => {
    const o = arr[+(tr.dataset.ss !== undefined ? tr.dataset.ss : tr.dataset.ri)],
      ok =
        !o ||
        newRow(o) /* 6.14.14 : ligne qu'on vient d'ajouter, toujours visible malgré les filtres */ ||
        act.every(([c, v]) => {
          if (c === 'stock' && /^[01]$/.test(v.trim())) return (+o.stock > 0) === (v.trim() === '1');
          const f = numFilter(v);
          /* filtre numérique : seulement sur une colonne numérique (sinon texte) ; cellule vide = écartée */
          if (f && arr.some(x => isNum(x[c]))) return isNum(o[c]) && f(fnum(ucOut(t, c, o[c])));
          return nrm(o[c]).includes(nrm(v));
        });
    tr.style.display = ok ? '' : 'none';
    if (ok) vis.push(tr);
  });
  const bar = document.getElementById('pager'),
    tbl = main.querySelector('.scr table.db');
  if (tbl) tbl.querySelectorAll('tr.pgfill').forEach(r => r.remove());
  if (!bar || t === 'styles') return;
  const n = vis.length;
  if (n <= PGSZ) {
    PG[t] = 0;
    bar.innerHTML = '';
    return;
  }
  PG[t] = Math.max(0, Math.min(PG[t] || 0, Math.ceil(n / PGSZ) - 1));
  vis.forEach((tr, k) => {
    if (k < PG[t] * PGSZ || k >= (PG[t] + 1) * PGSZ) tr.style.display = 'none';
  });
  bar.innerHTML = pgBar(t, n);
  if (tbl) pgFill(tbl, Math.min(PGSZ, n - PG[t] * PGSZ));
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-pg]');
  if (!b || b.disabled) return;
  const t = b.dataset.pg;
  PG[t] = Math.max(0, +b.dataset.p);
  if (t === 'biblio') biblio();
  else if (t === 'fonts') fontsRefresh();
  else {
    fltApply(t);
    const sc = main.querySelector('.scr');
    if (sc) sc.scrollTop = 0;
  }
});
function fltInput(el) {
  const t = el.dataset.ft,
    c = el.dataset.fc;
  FLT[t] = FLT[t] || {};
  FLT[t][c] = el.value;
  PG[t] = 0;
  const dl = document.getElementById('fl-' + t + '-' + c);
  if (dl) {
    const v = nrm(el.value);
    dl.innerHTML =
      v.length >= 3
        ? [
            ...new Set(
              S[t].map(o => String(o[c] == null ? '' : o[c])).filter(x => x && x.length <= 80 && nrm(x).includes(v))
            )
          ]
            .slice(0, 15)
            .map(x => `<option value="${esc(x)}">`)
            .join('')
        : '';
  }
  fltApply(t);
}
function sortBy(t, c, arr) {
  const d = SORT[t] && SORT[t].c === c && SORT[t].d === 1 ? -1 : 1;
  SORT[t] = { c, d };
  const nm = arr.every(o => o[c] === '' || o[c] == null || !isNaN(+o[c]));
  arr.sort((a, b) => {
    const x = a[c],
      y = b[c];
    return (
      d *
      (nm
        ? (+x || 0) - (+y || 0)
        : String(x == null ? '' : x).localeCompare(String(y == null ? '' : y), 'fr', {
            numeric: true,
            sensitivity: 'base'
          }))
    );
  });
}
const arrow = (t, c) =>
  SORT[t] && SORT[t].c === c
    ? `<span class="sar ${SORT[t].d === 1 ? 'up' : 'dn'}" title="${SORT[t].d === 1 ? 'Tri croissant' : 'Tri décroissant'}"></span>`
    : '';
function rvSel(t) {
  const a = (S.kv.equip.rsel || {})[t] || [];
  return [0, 1, 2, 3, 4].map(i => a[i] || '');
}
function rvInner(t) {
  const sel = rvSel(t);
  return `<div class="rlist"><table class="db rt"><tr><th>Nom <small>(5 max)</small></th><th></th></tr>${sel.map((n, i) => `<tr><td><input class="nm rin" list="dl-rs" data-rs="${t}" data-rx="${i}" value="${esc(n)}" placeholder="3 lettres min…" autocomplete="off"></td><td class="ers"><button class="er" data-erase="rs" data-t="${t}" data-i="${i}" title="Effacer">${ERASER}</button></td></tr>`).join('')}</table><datalist id="dl-rs"></datalist></div><div class="rview" id="rview"></div>`;
}
function rvBlock(t) {
  return `<div class="rwrap" id="rblock">${rvInner(t)}</div>`;
}
/* valeur affichée d'une cellule : en lecture seule, les textes (hors nom) sont traduits (type d'eau, usage, unité…) ;
   la ligne en cours de modification garde la valeur brute, seule enregistrée */
const dbShow = (o, c, ro) => (ro && c !== 'name' && typeof o[c] === 'string' ? tx(o[c]) : o[c]);
/* 6.15.0 : colonnes des bases qui suivent l'unité choisie (la base garde EBC pour les malts, SRM / SG pour les styles) */
const UCOL = (t, c) =>
    t === 'malts' && c === 'ebc'
      ? 'ebc'
      : t === 'styles' && /^srm_/.test(c)
        ? 'srm'
        : t === 'styles' && /^(og|fg)_/.test(c)
          ? 'sg'
          : t === 'yeasts' && /^t_m(in|ax)$/.test(c)
            ? 'temp'
            : t === 'eaux' && c === 'stock'
              ? 'vol'
              : t === 'eaux' && c === 'prix_l'
                ? 'pvol'
                : /* 6.15.3 : poids (malts en kg, houblons / ingrédients en g ; prix au kg / au g) */
                  t === 'malts' && c === 'stock'
                  ? 'kg'
                  : (t === 'hops' || t === 'ings') && c === 'stock'
                    ? 'g'
                    : c === 'prix_kg'
                      ? 'pkg'
                      : c === 'prix_g' && (t === 'hops' || t === 'ings')
                        ? 'pg'
                        : '',
  /* valeur de la base → nombre dans l'unité choisie */
  ucNum = (t, c, n) => {
    const k = UCOL(t, c);
    return k === 'ebc'
      ? cV(n)
      : k === 'srm'
        ? cSrmV(n)
        : k === 'sg'
          ? dV(n)
          : k === 'temp'
            ? tV(n)
            : k === 'vol'
              ? vV(n)
              : k === 'pvol'
                ? vPV(n)
                : k === 'kg'
                  ? kV(n)
                  : k === 'g'
                    ? gV(n)
                    : k === 'pkg'
                      ? pkV(n)
                      : k === 'pg'
                        ? pgV(n)
                        : n;
  },
  /* valeur affichée dans un champ (non convertie si l'unité est celle de la base) */
  ucOut = (t, c, v) => {
    const k = UCOL(t, c);
    if (!k || !isNum(v)) return v;
    if (
      (k === 'ebc' && !uSrm()) ||
      (k === 'srm' && uSrm()) ||
      (k === 'sg' && !uPlato()) ||
      (k === 'temp' && !uF()) ||
      ((k === 'vol' || k === 'pvol') && !uGal()) ||
      (/^p?k?g$/.test(k) && !uLb())
    )
      return v;
    return +ucNum(t, c, fnum(v)).toFixed(
      k === 'sg' ? dDec() : k === 'temp' ? 1 : k === 'vol' || k === 'pvol' || /^p?k?g$/.test(k) ? 3 : cDec()
    );
  },
  /* valeur saisie dans l'unité choisie → unité de la base */
  ucIn = (t, c, v) => {
    const k = UCOL(t, c);
    if (!k || typeof v !== 'number') return v;
    return k === 'ebc' ? cIn(v) : k === 'srm' ? cSrmIn(v) : k === 'temp' ? tIn(v) : k === 'vol' ? vIn(v) : k === 'pvol' ? vPIn(v) : k === 'kg' ? kIn(v) : k === 'g' ? gIn(v) : k === 'pkg' ? pkIn(v) : k === 'pg' ? pgIn(v) : dIn(v);
  };
function dbRows(t, ed) {
  const cols = COLS[t],
    ro = true,
    calc = c => t === 'malts' && (c === 'ppg' || c === 'b46'),
    /* 6.10.7 : colonnes de texte au moins aussi larges que leur valeur la plus longue (toutes les pages, 60 car. au plus) */
    mw = {};
  cols.forEach(c => {
    const n = Math.min(60, Math.max(0, ...S[t].map((o, i) => String(dbShow(o, c, i !== ed) ?? '').length)));
    if (n > 8) mw[c] = ` style="min-width:calc(${n}ch + 14px)"`;
  });
  return S[t]
    .map(
      (o, i) =>
        `<tr data-ri="${i}">${cols.map(c => `<td><input${calc(c) ? ' class="calc"' : ''} data-t="${t}" data-i="${i}" data-c="${c}" value="${esc(ucOut(t, c, dbShow(o, c, i !== ed)))}"${calc(c) || (ro && i !== ed) ? ' readonly' : ''}${mw[c] || ''}></td>`).join('')}<td class="act">${ro ? `<button data-ed="${i}" class="${i === ed ? '' : 'pen'}" title="Modifier">${i === ed ? 'OK' : '✎'}</button>` : ''}<button class="dup" data-dup="${i}" title="Dupliquer">⧉</button><button class="cart" data-cartd="${t}" data-i="${i}" hidden>🛒</button>${o.sys ? '' : `<button class="x" data-dr="${i}" title="Supprimer">✕</button>`}</td></tr>`
    )
    .join('');
}
/* ajout / copie / suppression d'une ligne : seules les lignes du tableau sont remplacées (pas de reconstruction de l'écran → pas de clignotement) */
/* 6.14.14 : ligne ajoutée par ＋ (écrans de base) et pas encore validée par OK : retirée au changement d'écran */
let NEWROWS = [];
const newRow = o => NEWROWS.some(n => n.o === o);
function newRowDrop() {
  const L = NEWROWS;
  NEWROWS = [];
  let ch = 0;
  L.forEach(n => {
    const i = S[n.t] ? S[n.t].indexOf(n.o) : -1;
    if (i < 0) return;
    S[n.t].splice(i, 1);
    if (n.t === 'malts') recalcMalts();
    ch++;
  });
  if (ch) save();
}
function dbPatch(t, ed = -1, top) {
  const hd = main.querySelector('.scr table.db tr.hd'),
    sc = main.querySelector('.scr');
  if (!hd || !sc) return dbScreen(t, ed);
  const y = sc.scrollTop,
    tb = hd.parentNode;
  tb.querySelectorAll('tr[data-ri]').forEach(r => r.remove());
  tb.insertAdjacentHTML('beforeend', dbRows(t, ed));
  const h3 = main.querySelector('.panel h3');
  if (h3 && h3.firstChild && h3.firstChild.nodeType === 3)
    h3.firstChild.nodeValue = TITLES[t] + ' (' + S[t].length + ') ';
  dbBind(t);
  updCart();
  if (top) PG[t] = 0;
  fltApply(t);
  sc.scrollTop = top ? 0 : y;
}
function dbBind(t) {
  main.querySelectorAll('[data-ed]').forEach(
    b =>
      (b.onclick = () => {
        const tr = b.closest('tr'),
          on = b.textContent !== 'OK';
        tr.querySelectorAll('input:not(.calc)').forEach(x =>
          on ? x.removeAttribute('readonly') : x.setAttribute('readonly', '')
        );
        b.textContent = on ? 'OK' : '✎';
        b.classList.toggle('pen', !on);
        if (!on) NEWROWS = NEWROWS.filter(n => n.o !== S[t][+tr.dataset.ri]); /* ligne ajoutée validée par OK */
      })
  );
  main.querySelectorAll('[data-dup]').forEach(
    b =>
      (b.onclick = () => {
        const i = +b.dataset.dup,
          o = { ...S[t][i] };
        o.name = String(o.name) + ' (copie)';
        S[t].splice(i + 1, 0, o);
        if (t === 'malts') recalcMalts();
        save();
        dbPatch(t);
      })
  );
  main.querySelectorAll('[data-dr]').forEach(
    b =>
      (b.onclick = () => {
        S[t].splice(+b.dataset.dr, 1);
        save();
        dbPatch(t);
      })
  );
}
function dbScreen(t, ed = -1) {
  if (!SORT[t]) sortBy(t, 'name', S[t]);
  const cols = COLS[t],
    ro = true,
    csv = true,
    calc = c => t === 'malts' && (c === 'ppg' || c === 'b46'),
    fmt = csv ? 'CSV' : 'JSON';
  main.innerHTML = `<div class="panel" style="margin:10px 12px">${RK[t] ? rvBlock(t) : ''}<h3>${TITLES[t]} (${S[t].length}) ${['malts', 'hops', 'yeasts'].includes(t) ? '<small>notes aromatiques : échelle 0 à 5</small>' : ''}<button id="exj">Exporter ${fmt}</button><button id="csvp" title="Coller des données au format CSV dans une zone de texte">📋 Coller CSV</button><button id="clr" class="dng">Tout effacer</button></h3>
<div class="scr"><table class="db">${fltRow(t, cols, TXT)}<tr class="hd">${cols.map(c => `<th class="srt" data-sort="${c}">${{ prix_g: t === 'hops' || t === 'ings' ? 'prix/' + gU() : 'prix/g', prix_kg: 'prix/' + kU(), prix_sachet: 'prix/sachet', prix_l: uGal() ? 'prix/gal' : 'prix/L', unite: 'unité', prix: 'prix (' + cur() + ')', stock: 'stock ' + tLab(STU[t]), ebc: uSrm() ? 'srm' : 'ebc', ...(t === 'ings' ? { potentiel: 'potentiel (L°/kg)', fermentescible: 'fermentescible (%)' } : {}), ...(uF() ? { t_min: 't min (°F)', t_max: 't max (°F)' } : {}) }[c] || (c === 'name' ? 'nom' : HFR[c] || (t === 'eaux' && EIL[c])) || c.replace(/_/g, ' ')}${arrow(t, c)}</th>`).join('')}<th class="addc"><button id="add" title="Ajouter une ligne">＋</button></th></tr>${dbRows(t, ed)}</table></div><div class="pager noprint" id="pager"></div></div>`;
  fltApply(t);
  updCart();
  drawRv(t);
  drawRv(t);
  main.querySelectorAll('th[data-sort]').forEach(
    h =>
      (h.onclick = () => {
        sortBy(t, h.dataset.sort, S[t]);
        PG[t] = 0;
        save();
        dbScreen(t);
      })
  );
  $('#add').onclick = () => {
    const o = {};
    cols.forEach(c => (o[c] = TXT.includes(c) || (t === 'ings' && BLANK.includes(c)) ? '' : 0));
    o.name = 'Nouveau';
    S[t].unshift(o);
    NEWROWS.push({ t, o }) /* 6.14.14 : supprimée si on change d'écran sans cliquer sur OK */;
    if (t === 'malts') recalcMalts();
    save();
    dbPatch(t, ro ? 0 : -1, 1);
  };
  $('#clr').onclick = async () => {
    if (
      await bcAsk('Effacer TOUTES les lignes de « ' + TITLES[t] + ' » ?', {
        title: 'Vider la table',
        ok: 'Tout effacer',
        danger: 1
      })
    ) {
      S[t] = S[t].filter(x => x.sys);
      save();
      dbScreen(t);
    }
  };
  $('#exj').onclick = () =>
    csv
      ? dl(t + '.csv', toCsv(t), 'text/csv;charset=utf-8')
      : dl(t + '.json', JSON.stringify(S[t], null, 1), 'application/json');
  const ingest = a => {
    a.forEach(o => {
      if (!o || !o.name) return;
      const i = S[t].findIndex(x => String(x.name).toLowerCase() === String(o.name).toLowerCase());
      i >= 0 ? (S[t][i] = { ...S[t][i], ...o }) : S[t].push(o);
    });
    fill(t); /* prix vide → 0 */
    if (t === 'malts') recalcMalts();
    save();
    dbScreen(t);
  };
  const csvRows = txt => {
    const rw = parseCsv(txt),
      h = rw.shift().map(x => x.trim().replace(/^\ufeff/, ''));
    return {
      h,
      a: rw
        .filter(l => l.some(z => String(z).trim()))
        .map(l => {
          const o = {};
          h.forEach((k, j) => {
            if (!cols.includes(k)) return;
            let v = (l[j] ?? '').trim();
            if (/^-?\d+,\d+$/.test(v)) v = v.replace(',', '.');
            o[k] = num(v);
          });
          return o;
        })
    };
  };
  $('#csvp').onclick = async () => {
    const ok = await bcForm(
      'Collez ci-dessous des données au format CSV (séparateur « ; », « , » ou tabulation). La première ligne doit contenir les noms de colonnes (' +
        cols.join(' ; ') +
        '). Une ligne dont le nom existe déjà met à jour l’ingrédient, sinon elle est ajoutée.',
      {
        title: 'Coller des données CSV — ' + TITLES[t],
        ok: 'Importer',
        cancel: 'Annuler',
        wide: 1,
        body:
          '<textarea class="bccsv" spellcheck="false" placeholder="' +
          cols.join(';') +
          '"></textarea><div class="bcmsg" hidden></div>',
        collect: d => {
          const ta = d.querySelector('.bccsv'),
            m = d.querySelector('.bcmsg');
          let r;
          try {
            r = csvRows(ta.value);
          } catch (x) {
            r = null;
          }
          const bad = !ta.value.trim()
            ? 'Collez d’abord du texte CSV.'
            : !r || !r.h.includes('name')
              ? 'Colonne « name » introuvable dans la première ligne.'
              : !r.a.some(o => o.name)
                ? 'Aucune ligne exploitable.'
                : '';
          if (bad) {
            m.hidden = false;
            m.textContent = bad;
            return undefined;
          }
          return r.a;
        }
      }
    );
    if (ok && ok.length) ingest(ok);
  };
  dbBind(t);
}
/* Paramètres */
/* Équipement & process : caractéristiques de l'équipement, puis sous-section « Valeurs par défaut »
   (le ratio eau/grain n'est plus ici : c'est le « Ratio d’empâtage (L/kg) » saisi dans la Conception) */
const EQ = [
  /* 6.9.0 : « Volume à embouteiller » retiré (référence : écran Conception) ; « Volume maxi empâtage », « Volume mort sous
     le panier » et le taux d'évaporation viennent des Paramètres de brassage (valeurs gardées dans E.w / E.evap) */
  ['cmax', 'Volume maxi empâtage (L)', 'w'],
  ['eff', 'Rendement d’empâtage (%)'],
  ['mort', 'Volume mort sous le panier (L)', 'w'],
  ['evap', 'Taux d’évaporation horaire (L/h)']
];
const EQD = [
  ['chauffe', 'Chauffe (°C/min)'],
  ['ogT', 'DI cible par défaut'],
  ['ibuT', 'IBU cible par défaut'],
  ['ratioD', 'Ratio d’empâtage par défaut (L/kg)']
];
function updParams() {
  if (!$('#te-k')) return;
  const E = S.kv.equip,
    e = x => x.toFixed(2).replace('.', ','),
    f = v => +v || 0;
  let ta = 0,
    tl = 0,
    tk = 0,
    tc = 0,
    tn = 0;
  elecSync().forEach(({ i, line }) => {
    const m = line.min,
      k = ((f(S.elec[i].w) / 1000) * m) / 60,
      c = k * f(sysPrix('kwh')),
      em = $('#em' + i);
    if (em) {
      em.value = m.toFixed(1);
      /* 6.10.1 : libellé recalculé (ex. « Chauffe eau de rinçage (12 → 78 °C) » suit la T° initiale de l’eau) */
      const nm = em.closest('tr').querySelector('input.nm');
      if (nm && nm.value !== tx(S.elec[i].name)) nm.value = tx(S.elec[i].name) /* 6.14.13 : libellé traduit */;
    }
    tk += k;
    tc += c;
    const a = $('#pk' + i),
      b = $('#ec' + i);
    if (a) a.textContent = e(k);
    if (b) b.textContent = e(c);
  });
  S.elec.forEach((l, i) => {
    if (l.auto) return;
    const k = ((f(l.w) / 1000) * f(l.min)) / 60,
      c = k * f(sysPrix('kwh'));
    tk += k;
    tc += c;
    $('#pk' + i).textContent = e(k);
    $('#ec' + i).textContent = e(c);
  });
  $('#te-k').textContent = e(tk) + ' kWh';
  $('#tot-elec').textContent = e(tc) + ' ' + cur();
  updProc();
  updWater();
}
function params() {
  params0();
  const E = S.kv.equip,
    L = (k, i, f, v, t) =>
      `<td><input ${t ? `class="nm"${k === 'consl' ? ' list="dl-consl"' : ''}` : 'type="number" min="0" step="any"'} data-ln="${k}" data-i="${i}" data-lf="${f}" value="${esc(v)}"></td>`,
    X = (k, i) => `<td><button class="x" data-dl="${k}" data-i="${i}" title="Supprimer">✕</button></td>`;
  main.innerHTML =
    `<div class="pg">` +
    main.innerHTML +
    `<div class="col2">${procPanel()}${coefPanel()}${reglagesPanel()}${unitsPanel()}${logoPanel()}</div><div class="col2">${waterPanel()}<div class="panel"><h3>Besoins en électricité<button data-al="elec">＋</button></h3><table><tr><th>Désignation</th><th>Puissance (W)</th><th>Durée (min)</th><th>kWh</th><th>Coût (${cur()})</th><th></th></tr>${elecSync()
      .map(({ i, line }) => {
        const l = S.elec[i];
        return `<tr class="ea" data-ek="${line.kind}"><td><input class="nm" readonly tabindex="-1" value="${esc(tx(l.name))}"></td>${L('elec', i, 'w', l.w)}<td><input type="number" readonly tabindex="-1" id="em${i}"></td><td class="pc" id="pk${i}"></td><td class="pc" id="ec${i}"></td><td></td></tr>`;
      })
      .join(
        ''
      )}${S.elec.map((l, i) => (l.auto ? '' : `<tr>${L('elec', i, 'name', l.name, 1)}${L('elec', i, 'w', l.w)}${L('elec', i, 'min', l.min)}<td class="pc" id="pk${i}"></td><td class="pc" id="ec${i}"></td>${X('elec', i)}</tr>`)).join('')}<tr class="sum"><td>Total</td><td></td><td></td><td id="te-k"></td><td id="tot-elec"></td><td></td></tr></table></div>${fontsPanel()}${contactPanel()}</div>${arPanel()}</div>`;
  updParams();
  logoBind();
}

/* Calculs d’eau (d’après la feuille Excel « calculs ») */
const WD = {
  mort: 8,
  occ: 0.7,
  ret: 0.825,
  trub: 2,
  contr: 4,
  pferm: 2,
  resuc: 2,
  /* 6.13.0 : plus de glace ; valeurs par défaut de la section Calculs (mélange froid / chaud) */
  cv: 6,
  ct: -16,
  ht: 95,
  fmax: 30,
  cmax: 45,
  bout: 30
};
/* ---------- thème : picker + harmonies ---------- */
const TH0 = {
  bg: '#2b3340',
  p: '#222933',
  b: '#3d4756',
  y: '#ffe600',
  c: '#20d6c7',
  bl: '#3a8fe8',
  t: '#d9dee6',
  m: '#8d98a8',
  hd: '#232a34',
  in: '#1b2028',
  pn: 'rgba(34,41,51,.9)',
  bd: '#4b525d',
  bk: '#3d4756',
  pn2: 'rgba(34,41,51,.9)',
  hf: "'Inter',sans-serif"
};
const hsl2hex = (h, s, l) => {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(100, s)) / 100;
  l = Math.max(0, Math.min(100, l)) / 100;
  const a = s * Math.min(l, 1 - l),
    f = n => {
      const k = (n + h / 30) % 12;
      return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    };
  return (
    '#' +
    [f(0), f(8), f(4)]
      .map(x =>
        Math.round(x * 255)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
};
const hex2hsl = x => {
  x = x.replace('#', '');
  const r = parseInt(x.slice(0, 2), 16) / 255,
    g = parseInt(x.slice(2, 4), 16) / 255,
    b = parseInt(x.slice(4, 6), 16) / 255,
    M = Math.max(r, g, b),
    m = Math.min(r, g, b),
    d = M - m,
    l = (M + m) / 2;
  let h = 0,
    s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [(h + 360) % 360, s * 100, l * 100];
};
const HARM = [
  ['an', 'Analogues', [-30, 0, 30]],
  ['co', 'Complémentaires', [0, 180]],
  ['sp', 'Complémentaires divisées', [0, 150, 210]],
  ['tr', 'Triadiques', [0, 120, 240]],
  ['te', 'Tétradiques', [0, 60, 180, 240]],
  ['ca', 'Carré', [0, 90, 180, 270]]
];
const okHex = x => /^#[0-9a-f]{6}$/i.test(x);
function harmonies(hex) {
  const [h, s, l] = hex2hsl(hex);
  return HARM.map(([id, n, a]) => ({
    id,
    n,
    cols: a.map(o => (o === 0 ? hex.toLowerCase() : hsl2hex(h + o, s, l))),
    base: a.indexOf(0)
  }));
}
function themeVars(cols, harm) {
  const L = (x, min) => {
      const [h, s, l] = hex2hsl(x);
      return hsl2hex(h, Math.max(s, 35), Math.min(Math.max(l, min), 75));
    },
    [h0, s0] = hex2hsl(cols[0]),
    sat = Math.min(s0, 40) * 0.5 + 8,
    H = (l, s) => hsl2hex(h0, s === undefined ? sat : s, l);
  const c3 = cols[2] || hsl2hex(hex2hsl(cols[0])[0] + 30, hex2hsl(cols[0])[1], hex2hsl(cols[0])[2]);
  const [h1, s1] = hex2hsl(cols[1] || cols[0]),
    sat2 = Math.min(38, s0 * 0.6 + 12),
    G = (a, b) => `linear-gradient(180deg,${a},${b})`;
  return {
    bg: H(20),
    p: H(15),
    b: H(30),
    y: L(cols[0], 58),
    c: L(cols[1] || cols[0], 55),
    bl: L(c3, 55),
    t: H(88, 12),
    m: H(65, 10),
    hd: H(12),
    in: H(10),
    pn: G(hsl2hex(h0, sat2, 19), hsl2hex(h0, sat2, 14)),
    pn2: G(hsl2hex(h1, sat2, 19), hsl2hex(h1, sat2, 13)),
    bk: hsl2hex(h1, Math.max(s1, 40), 52)
  };
}
function applyTheme() {
  const T = S.kv && S.kv.equip && S.kv.equip.theme,
    lt = !!(T && T.light),
    v = !lt && T && T.cols && T.cols.length ? themeVars(T.cols, T.harm) : null,
    r = document.documentElement.style;
  document.documentElement.classList.toggle('light', lt);
  Object.keys(TH0).forEach(k => (v && v[k] !== undefined ? r.setProperty('--' + k, v[k]) : r.removeProperty('--' + k)));
  const sw = document.getElementById('thsw');
  if (sw) {
    sw.setAttribute('aria-checked', lt ? 'false' : 'true'); /* coché = thème sombre */
    sw.title = lt ? 'Passer au thème sombre' : 'Passer au thème clair';
    sw.classList.toggle('dark', !lt);
  }
}
/* sélecteur de thème (angle haut droit) : clair ⇄ sombre */
document.addEventListener('click', e => {
  if (!e.target.closest || !e.target.closest('#thsw') || !S.kv) return;
  const lt = !!(S.kv.equip.theme && S.kv.equip.theme.light);
  if (lt) delete S.kv.equip.theme;
  else S.kv.equip.theme = { light: 1 };
  applyTheme();
  save();
});
/* licence : texte stocké dans la table « licence » de la base */
document.addEventListener('click', e => {
  if (!e.target.closest || !e.target.closest('#lic')) return;
  e.preventDefault();
  const L = S.licence || LICENCE_SEED,
    h = String(L.texte).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  bcDlg('OpenMaltForge est un logiciel libre distribué sous ' + L.nom + '.', {
    alert: 1,
    wide: 1,
    title: 'Licence ' + L.nom,
    body: '<pre class="lictxt">' + h + '</pre>'
  });
});
const WIN = [
  /* 6.9.0 : une seule liste, sans sous-sections ; la contraction se règle dans le Process */
  [
    '',
    [
      ['fmax', 'Volume maxi du fermenteur inox (L)', 'w', 1],
      ['pferm', 'Perte fond de fermenteur (L)', 'w', 2],
      ['occ', 'Occupation du malt sec concassé (L/kg)', 'w', 2],
      ['ret', 'Rétention d’eau par les grains (L/kg)', 'w', 3],
      ['pot', 'Potentiel du grain (L°/kg)', 'a', 1],
      ['abs', 'Absorption des drêches (L/kg)', 'e', 2] /* 6.10.0 : venu des valeurs par défaut */
    ]
  ]
];
function wIn(k) {
  const E = S.kv.equip,
    W = E.w || {},
    R = S.kv.recipe;
  if (['ratio', 'vol', 'eff', 'evap', 'abs'].includes(k)) return +E[k] || 0;
  if (k === 'bout') return +E.vol || 0; /* volume à embouteiller = champ de l'écran Conception (source unique) */
  if (k === 'vmoût') return (+E.vol || 0) + wIn('pferm') - wIn('resuc');
  if (k === 'duree') {
    const b = mrow('boil');
    return (+(b && b.m) || 60) / 60;
  }
  if (k !== 'kg' && W[k] !== undefined) return +W[k];
  if (k === 'kg') return R.malts.reduce((a, x) => a + (+x.g || 0), 0) / 1000;
  if (k === 'pot') {
    let g = 0,
      p = 0;
    R.malts.forEach(m => {
      const d = find('malts', m.n);
      if (d) {
        g += +m.g || 0;
        p += (+m.g || 0) * (+d.potentiel || 0);
      }
    });
    return g ? p / g : 0;
  }
  return WD[k];
}
function wcalc() {
  const g = wIn,
    kg = g('kg'),
    ratio = g('ratio'),
    mort = g('mort'),
    MG = g('vmoût'),
    pot = g('pot'),
    eff = g('eff'),
    occ = g('occ') || 1,
    ret = g('ret'),
    evap = g('evap'),
    dur = g('duree'),
    trub = g('trub'),
    ct = g('contr') / 100,
    pf = g('pferm'),
    rs = g('resuc'),
    ice = 0 /* 6.13.0 : plus de glace */,
    o = {};
  o.v0 = kg * ratio + mort;
  o.vgr = o.v0 + kg / occ;
  o.vpre = o.v0 - kg * ret;
  o.vcold = MG - ice;
  o.vferm = o.vcold * (1 + ct);
  o.vpost = o.vferm + trub;
  o.vpreb = o.vpost + evap * dur;
  o.rinc = o.vpreb - o.vpre;
  o.vtr = MG - pf;
  o.vres = o.vtr + rs;
  o.vbot = o.vres;
  o.ret = kg * ret;
  o.vpreT = MG / (1 - ct) + evap * dur + trub;
  o.rincN = o.vpreT - o.vpre - ice;
  o.rincN = o.rinc;
  o.tot = o.rinc + o.v0 + ice;
  /* 6.15.32 : sucres d'empâtage / d'ébullition (L°) ; ceux de l'ébullition ne comptent qu'à partir de l'ébullition */
  const SG = recSugars(S.kv.recipe),
    sL = us => SG.filter(x => us.includes(x.u)).reduce((a, x) => a + x.L, 0);
  o.spb = sL(SUG_BOIL);
  o.pts = (kg * pot * eff) / 100 + sL(SUG_OG);
  o.hot = o.vpost;
  o.cold = o.vpost;
  o.d1 = 1 + (o.pts - o.spb) / o.vpre / 1000;
  o.d2 = 1 + (o.pts - o.spb) / o.vpreb / 1000;
  o.d3 = 1 + o.pts / o.vpost / 1000;
  o.d4 = 1 + o.pts / MG / 1000;
  o.vreq = g('bout') + pf - rs;
  o.mg = MG;
  /* tableau Process (phases 1 et 2) : les lignes personnalisées l'emportent sur le calcul analytique */
  const pr = procSolve(),
    by = k => {
      const r = pr.rows.filter(x => x.r.k === k);
      return r.length ? r[r.length - 1] : null;
    },
    vp = by('ret'),
    vr = by('rinc'),
    ve = by('evap'),
    vt = by('trub'),
    vc = by('contr'),
    vf = by('pferm'),
    vs = by('resuc');
  const pre0 = pr.rows.filter(x => x.pre);
  if (pre0.length && vp) o.v0 = pre0[pre0.length - 1].v;
  o.vgr = o.v0 + kg / occ;
  if (vp) o.vpre = vp.v;
  if (vr) {
    o.rinc = pr.R;
    o.rincN = pr.R;
    o.vpreb = vr.v;
  }
  if (ve) o.vpost = ve.v;
  if (vt) o.vferm = vt.v;
  if (vc) o.vcold = vc.v;
  if (vf) o.vtr = vf.v;
  if (vs) o.vres = vs.v;
  o.vbot = pr.end;
  o.ret = kg * ret;
  /* 6.9.0 : eau totale = tous les « Ajouts » du Process (empâtage, volume mort, rinçage, resucrage, ajouts
     personnalisés) ; sans Process, empâtage + rinçage */
  o.tot = pr.rows.length ? pr.rows.reduce((a, x) => a + (+x.a || 0), 0) : o.rinc + o.v0;
  o.hot = o.vpost;
  o.cold = o.vpost;
  /* 6.10.0 : densités ramenées au volume froid (la contraction au refroidissement ne change pas la densité) */
  const hk = procHotK(pr),
    kv = r => (r && pr.rows.indexOf(r) < hk.i ? hk.k : 1),
    dens = () => {
      o.d1 = 1 + (o.pts - o.spb) / (o.vpre * kv(vp)) / 1000;
      o.d2 = 1 + (o.pts - o.spb) / (o.vpreb * kv(vr)) / 1000;
      o.d3 = 1 + o.pts / (o.vpost * kv(ve)) / 1000;
      o.d4 = 1 + o.pts / o.mg / 1000;
    };
  dens();
  /* DI (OG) = cible de l'écran Conception : fixe les points extraits pour que la densité en fermenteur soit égale à la cible */
  const ot = parseFloat(S.kv.recipe.ogT);
  if (ot > 1 && o.mg > 0) {
    o.pts = (ot - 1) * 1000 * o.mg;
    dens();
  }
  return o;
}
/* ===== Tableau Process : phases (ajoutables, renommables, déplaçables) et étapes (pertes / ajouts d’eau) =====
   S.kv.equip.proc3 = [{ n: nom de la phase, rows: [{ k: rôle, n: nom, l: pertes, a: ajouts }] }] ;
   l / a absents = valeur automatique tirée des Paramètres (selon le rôle k) ; volumes et densités cumulés */
const PDEF = [
  {
    n: 'Phase 1 — Empâtage' /* 6.12.7 */,
    rows: [
      { k: 'emp', n: 'Eau d’empâtage (grains × ratio)' },
      { k: 'mort', n: 'Volume mort sous le panier' },
      { k: 'ret', n: 'Rétention d’eau par les grains' }
    ]
  },
  {
    n: 'Phase 2 — Rinçage & Ébullition',
    rows: [
      { k: 'rinc', n: 'Eau de rinçage (équilibre le volume visé)' },
      { k: 'evap', n: 'Évaporation à l’ébullition' },
      { k: 'trub', n: 'Pertes de fond de cuve / trub' },
      { k: 'contr', n: 'Contraction du moût au refroidissement' }
    ] /* 6.12.7 : plus d'étape « Glace dans le fermenteur » par défaut */
  },
  {
    n: 'Phase 3 — Fermentation & Embouteillage',
    rows: [
      { k: 'ferm', n: 'Fermentation' },
      { k: 'pferm', n: 'Perte au fond du fermenteur' },
      { k: 'resuc', n: 'Resucrage' }
    ]
  }
];
const clone = o => JSON.parse(JSON.stringify(o));
function ensureProc() {
  const E = S.kv.equip;
  if (!Array.isArray(E.proc3)) {
    /* bases ≤ 5.0.1 : trois phases fixes { p1, p2, p3 } (proc2) → liste de phases nommées */
    const P = E.proc2 && E.proc2.p1 && E.proc2.p2 ? E.proc2 : null;
    if (P) {
      if (!P.p3) {
        const i = P.p2.findIndex(r => r.k === 'pferm');
        P.p3 = i >= 0 ? P.p2.splice(i) : clone(PDEF[2].rows);
      }
      if (!P.p3.some(r => r.k === 'ferm')) P.p3.unshift(clone(PDEF[2].rows[0]));
      E.proc3 = ['p1', 'p2', 'p3'].map((k, i) => ({ n: PDEF[i].n, rows: P[k] }));
    } else E.proc3 = clone(PDEF);
    delete E.proc2;
  }
  for (const ph of E.proc3) {
    if (!Array.isArray(ph.rows)) ph.rows = [];
    for (const r of ph.rows) if (r.k === 'ferm' && /atténuation de la levure/.test(r.n)) r.n = 'Fermentation';
  }
  /* 6.15.35 : étape « Ajout de sucre » (rôle sucre), non supprimable : insérée dans la phase 2, avant l'ébullition, au
     premier sucre d'ébullition ou de fin d'ébullition (6.15.36 : pas avant, sinon une étape masquée décale les indices) ;
     ensuite masquée (place gardée) tant que la recette n'a pas de tel sucre (procShow) */
  if (S.kv.recipe && sugBoilG() > 0 && !E.proc3.some(ph => ph.rows.some(r => r.k === 'sucre'))) {
    const ph = E.proc3[Math.min(1, E.proc3.length - 1)];
    if (ph) {
      const i = ph.rows.findIndex(r => r.k === 'evap');
      ph.rows.splice(i < 0 ? ph.rows.length : i, 0, { k: 'sucre', n: 'Ajout de sucre' });
    }
  }
  /* 6.13.0 : plus de notion de glace — les étapes de rôle « glace » sont retirées une fois des Process enregistrés */
  if (!E.noglace1) {
    E.proc3.forEach(ph => (ph.rows = ph.rows.filter(r => r.k !== 'glace')));
    E.noglace1 = 1;
  }
  return E.proc3;
}
function procAuto() {
  const g = wIn,
    kg = g('kg');
  return {
    emp: { a: kg * g('ratio') },
    mort: { a: g('mort') },
    ret: { l: kg * g('ret') },
    evap: { l: g('evap') * g('duree') },
    trub: { l: g('trub') },
    pferm: { l: g('pferm') },
    resuc: { a: g('resuc') }
  };
}
/* étapes à plat, dans l’ordre des phases : [indice de phase, indice dans la phase, étape] */
const procFlat = P => P.flatMap((ph, p) => ph.rows.map((r, i) => [p, i, r])).filter(([, , r]) => procShow(r));
/* 6.15.35 : sucres de la recette ajoutés à l'ébullition ou en fin d'ébullition (g) ; étape « Ajout de sucre » visible s'il y en a */
const sugBoilG = () =>
  (S.kv.recipe.ings || [])
    .filter(r => {
      const d = find('ings', r.n);
      return d && +d.potentiel > 0 && +r.g > 0 && SUG_BOIL.includes(ingUse(r));
    })
    .reduce((a, r) => a + +r.g, 0);
const procShow = r => r.k !== 'sucre' || sugBoilG() > 0;
function procRun(R0) {
  const P = ensureProc(),
    A = procAuto(),
    ct = wIn('contr') / 100,
    F = procFlat(P),
    ir = F.findIndex(([, , r]) => r.k === 'ret'),
    rows = [];
  let V = 0;
  F.forEach(([p, i, r], j) => {
    const au = A[r.k] || {};
    let l = r.l !== undefined ? +r.l : au.l || 0,
      a = r.a !== undefined ? +r.a : au.a || 0;
    if (r.k === 'contr' && r.l === undefined) l = (V * ct) / (1 + ct);
    if (r.k === 'rinc' && r.a === undefined && R0 !== undefined) a = R0;
    V = V - l + a;
    rows.push({
      ph: p,
      i,
      r,
      l,
      a,
      v: V,
      /* étapes avant la rétention par les grains : leur volume final = eau d’empâtage initiale */
      pre: ir > 0 && j < ir,
      al: r.l === undefined && (au.l !== undefined || r.k === 'contr'),
      aa: r.a === undefined && (au.a !== undefined || r.k === 'rinc')
    });
  });
  return { rows, end: V };
}
function procSolve() {
  const P = ensureProc(),
    T = +S.kv.equip.vol || 0,
    f = procFlat(P).find(([, , r]) => r.k === 'rinc'),
    ri = f && f[2];
  let R = 0;
  if (ri && ri.a === undefined) {
    const f0 = procRun(0).end,
      f1 = procRun(1).end;
    R = Math.abs(f1 - f0) > 1e-9 ? (T - f0) / (f1 - f0) : 0;
  } else if (ri) R = +ri.a || 0;
  const run = procRun(R);
  return { rows: run.rows, end: run.end, R, T };
}
/* phase qui se termine par la DI (densité initiale) : 6.13.0 (plus de glace) celle du refroidissement (étape
   « Contraction du moût »), sinon celle qui précède la fermentation, sinon la dernière */
function procDiPhase(P) {
  let p = P.findIndex(ph => ph.rows.some(r => r.k === 'contr'));
  if (p < 0) p = P.findIndex(ph => ph.rows.some(r => r.k === 'ferm')) - 1;
  return p < 0 ? P.length - 1 : p;
}
/* densité de chaque étape du Process. Jusqu’à la DI : points extraits / volume (l’eau d’empâtage porte déjà les
   points extraits). Ensuite (ou dès la fermentation) : les points suivent le liquide perdu, un ajout d’eau dilue,
   la fermentation retire l’atténuation de la levure, le resucrage ajoute le sucre (saccharose 0,384 L° par g/L ×
   volume embouteillé) */
/* 6.10.0 : volumes chauds — avant l'étape « Contraction du moût au refroidissement », les volumes sont mesurés à chaud ;
   la densité (mesurée sur un échantillon refroidi) se calcule sur le volume froid équivalent : volume × k,
   k = volume après contraction ÷ volume avant. La contraction ne change donc pas la densité. i = indice de l'étape. */
function procHotK(pr) {
  const i = pr.rows.findIndex(x => x.r.k === 'contr'),
    c = i >= 0 ? pr.rows[i] : null,
    vb = c ? c.v + (+c.l || 0) - (+c.a || 0) : 0;
  return { i, k: c && vb > 0 && c.v > 0 ? c.v / vb : 1 };
}
function procDens(pr, pts) {
  const sg = +S.kv.recipe.sucre || 0,
    C = compute(),
    att = C.att / 100,
    /* 6.15.32 : sucres d'ébullition absents des lignes d'avant l'ébullition (rôle evap) ; la fermentation retire
       l'atténuation effective (part non fermentescible des sucres comprise) */
    spb = recSugars(S.kv.recipe)
      .filter(x => SUG_BOIL.includes(x.u))
      .reduce((a, x) => a + x.L, 0),
    is = pr.rows.findIndex(x => x.r.k === 'sucre'),
    ie = is >= 0 ? is : Math.max(0, pr.rows.findIndex(x => x.r.k === 'evap')) /* 6.15.35 : sucre compté à partir de l'étape « Ajout de sucre » */,
    dp = procDiPhase(ensureProc()),
    out = [];
  let pt = null,
    sp = 0,
    prop = false;
  const hk = procHotK(pr);
  out.att = att;
  out.dp = dp;
  pr.rows.forEach((x, j) => {
    if (x.ph > dp || x.r.k === 'ferm') prop = true;
    if (prop) {
      if (pt === null) pt = j < ie ? pts - spb : pts;
      else if (j === ie) pt += spb; /* étape « Ajout de sucre » placée après la phase de la DI */
      const vp = x.v - x.a + x.l;
      if (x.l && vp > 0) pt -= (pt * Math.min(x.l, vp)) / vp;
      if (x.r.k === 'ferm') pt *= 1 - C.attE;
      if (x.r.k === 'resuc') {
        sp = 0.384 * sg * pr.end;
        pt += sp;
      }
      out.push(x.v > 0 ? 1 + pt / x.v / 1000 : null);
    } else out.push(x.v > 0 ? 1 + (j < ie ? pts - spb : pts) / (x.v * (j < hk.i ? hk.k : 1)) / 1000 : null);
  });
  if (pt === null) pt = pts;
  out.pt = pt;
  out.sp = sp;
  /* DF : le sucre de resucrage est refermenté en bouteille (atténuation de la levure) */ out.df =
    pr.end > 0 ? 1 + (pt - sp * att) / pr.end / 1000 : null;
  return out;
}
/* nom affiché d’une étape : la fermentation indique l’atténuation, le resucrage la quantité de sucre ;
   t = traduction (tx à l’écran, aucune dans le HTML de la recette, qui reste en français) */
function procLabel(r, att, gs, t = s => s) {
  const n = t(r.n || '');
  if (r.k === 'ferm') return n + ' ' + t('(atténuation ' + nf(att * 100, 0) + ' %)');
  if (r.k === 'resuc') return n + ' (' + nf(gs, 0) + ' g)';
  if (r.k === 'sucre') return n + ' (' + nf(sugBoilG(), 0) + ' g)';
  return n;
}
function procPanel() {
  const P = ensureProc(),
    dp = procDiPhase(P),
    n = P.length,
    ro = id => `<td><input readonly class="pi ro" id="${id}"></td>`,
    row = (p, r, i) =>
      `<tr data-prow="${p}:${i}"><td><input readonly class="nm" data-pn="${p}" data-i="${i}" placeholder="Nom de l’étape" value="${esc(tx(r.n || ''))}"></td><td><input readonly type="number" min="0" step="any" class="pi" data-pr="${p}" data-i="${i}" data-pf="l"></td><td><input readonly type="number" min="0" step="any" class="pi" data-pr="${p}" data-i="${i}" data-pf="a"></td>${ro('pv-' + p + '-' + i)}${ro('pd-' + p + '-' + i)}<td class="pact"><button class="x" data-pm="${p}:${i}:-1" title="Monter">▲</button><button class="x" data-pm="${p}:${i}:1" title="Descendre">▼</button><button class="x" data-ped="1" title="Modifier">✎</button>${r.k === 'sucre' ? '' : `<button class="x" data-pdel="${p}:${i}" title="Supprimer">✕</button>`}</td></tr>`,
    sum = (id, t, s) =>
      `<tr class="sum"><td><b>${t}</b> <small>${s}</small></td><td></td><td></td>${ro('pv-' + id)}${ro('pd-' + id)}<td></td></tr>`,
    tab = (ph, p) =>
      `<table class="ptab" data-phase="${p}"><colgroup><col><col class="cn"><col class="cn"><col class="cn"><col class="cn"><col class="ca"></colgroup><tr class="phr"><th colspan="5" class="ph"><input readonly class="phn" data-phn="${p}" placeholder="Nom de la phase" value="${esc(tx(ph.n || ''))}"></th><td class="pact"><button class="x" data-phm="${p}:-1" title="Monter la phase"${p ? '' : ' disabled'}>▲</button><button class="x" data-phm="${p}:1" title="Descendre la phase"${p < n - 1 ? '' : ' disabled'}>▼</button><button class="x" data-ped="1" title="Renommer la phase">✎</button><button class="x" data-pdel="${p}" title="Supprimer la phase">✕</button></td></tr><tr><th>Étape</th><th>${tLab('Pertes (L)')}</th><th>${tLab('Ajouts (L)')}</th><th>${tLab('Volume (L)')}</th><th>Densité</th><th class="pact"><button class="x padd" data-padd="${p}" title="Ajouter une étape à cette phase">＋</button></th></tr>${ph.rows.map((r, i) => (procShow(r) ? row(p, r, i) : '')).join('')}${p === dp ? sum('di', 'DI', '(densité initiale visée — écran Conception)') : ''}${p === n - 1 ? sum('df', 'DF', '(densité finale : après refermentation en bouteilles)') : ''}</table>`;
  const vt = (([h, r]) =>
    `<table class="wt"><tr><th colspan="2">${h}</th></tr>${r.map(([k, l, d], i) => `<tr><td>${tLab(l)}</td><td><input readonly class="wr ro" id="wo-${h[0]}${i}"></td></tr>`).join('')}<tr><td>Température initiale de l’eau (${tU()})</td><td><input type="number" step="any" class="wr t0in" data-e="t0" value="${esc(eFld('t0', S.kv.equip.t0 ?? 12))}"></td></tr></table>`)(
    WOUT[0]
  ); /* 6.10.0 : température initiale de l’eau, venue des valeurs par défaut, en dernière ligne des volumes */
  return `<div class="panel" id="procp"><h3>Process<button data-phadd="1" title="Ajouter une phase à la fin du tableau">＋ Phase</button><button data-pzero="1" title="Rétablir les lignes par défaut">↺ défaut</button></h3><small style="color:var(--m)">Case vide = valeur automatique des Paramètres (italique). Saisir une valeur la remplace pour la ligne ; la vider rétablit l’automatique. La densité tient compte des points de sucre extraits.</small>${vt}${P.map(tab).join('')}<div id="pwarn"></div></div>`;
}
/* ✎ en bout de ligne : passe la ligne (étape ou nom de phase) en modification ; le nom brut remplace le nom affiché */
function procEdit(tr, on) {
  const b = tr.querySelector('[data-ped]');
  tr.querySelectorAll('input:not(.ro)').forEach(x => (on ? x.removeAttribute('readonly') : x.setAttribute('readonly', '')));
  if (b) {
    b.textContent = on ? 'OK' : '✎';
    b.title = noIc(tx(on ? 'Valider' : b.closest('.phr') ? 'Renommer la phase' : 'Modifier'));
    b.classList.toggle('okb', on); /* 6.10.5 : OK encadré, comme dans les bases */
  }
  tr.classList.toggle('ped', on);
  const P = ensureProc(),
    nm = tr.querySelector('input.nm, input.phn');
  if (on && nm) {
    const d = nm.dataset,
      o = d.phn !== undefined ? P[+d.phn] : (P[+d.pn] || { rows: [] }).rows[+d.i];
    if (o) nm.value = o.n || '';
    nm.focus();
    nm.select();
  }
  if (!on) updProc();
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-ped]');
  if (!b) return;
  const tr = b.closest('tr');
  procEdit(tr, !tr.classList.contains('ped'));
});
document.addEventListener('keydown', e => {
  const t = e.target;
  if (e.key !== 'Enter' || !t.closest || !t.closest('.ptab tr.ped')) return;
  e.preventDefault();
  t.dispatchEvent(new Event('change', { bubbles: true }));
  procEdit(t.closest('tr'), false);
});
/* 6.14.17 : Paliers d’empâtage (Conception) — champs en lecture seule ; ✎ en bout de ligne les rend modifiables
   jusqu’au clic sur OK (ou Entrée). En modification, le nom brut remplace le nom traduit affiché. */
function mashEdit(tr, on) {
  /* 6.16.33 : aussi les lignes de la Chronologie d'un brassin (data-ced) */
  const b = tr.querySelector('[data-med],[data-ced]'),
    r = b.dataset.ced !== undefined ? (S.kv.recipe.chrono || [])[+b.dataset.ced] : S.kv.recipe.mash[+b.dataset.med],
    nm = tr.querySelector('input.nm');
  tr.querySelectorAll('input').forEach(x => (on ? x.removeAttribute('readonly') : x.setAttribute('readonly', '')));
  b.textContent = on ? 'OK' : '✎';
  b.title = noIc(tx(on ? 'Valider' : 'Modifier'));
  b.classList.toggle('okb', on);
  tr.classList.toggle('ped', on);
  if (nm && r) nm.value = on ? r.k || '' : tx(r.k || '');
  const f = nm || tr.querySelector('input'); /* 6.16.35 : prélèvement = pas de nom, premier champ */
  if (on && f) {
    f.focus();
    f.select();
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-med],[data-ced]');
  if (!b) return;
  const tr = b.closest('tr');
  mashEdit(tr, !tr.classList.contains('ped'));
});
document.addEventListener('keydown', e => {
  const t = e.target;
  if (e.key !== 'Enter' || !t.closest || !t.closest('.mtab tr.ped')) return;
  e.preventDefault();
  t.dispatchEvent(new Event('change', { bubbles: true }));
  mashEdit(t.closest('tr'), false);
});
/* après un ajout : la nouvelle ligne s’ouvre en modification */
function procOpen(sel) {
  const tr = document.querySelector(sel);
  if (tr) procEdit(tr, true);
}
function updProc() {
  if (!$('#pwarn')) return;
  const o = wcalc(),
    pr = procSolve(),
    pts = o.pts,
    f = (x, d) => vN(x, d === undefined ? 2 : d) /* 6.15.2 : volumes dans l'unité choisie */,
    P = ensureProc(),
    W = [],
    dn = procDens(pr, pts),
    sv = (id, t) => {
      const el = $(id);
      if (el) el.value = t;
    };
  pr.rows.forEach((x, ri) => {
    const k = x.ph + '-' + x.i,
      set = (f2, v, au) => {
        const el = document.querySelector(`input[data-pr="${x.ph}"][data-i="${x.i}"][data-pf="${f2}"]`);
        if (!el || document.activeElement === el) return;
        const ov = x.r[f2] !== undefined;
        el.value = ov || v ? +vV(v).toFixed(3) : '';
        el.classList.toggle('auto', au && !ov);
      };
    set('l', x.l, x.al);
    set('a', x.a, x.aa);
    sv('#pv-' + k, f(x.v));
    sv('#pd-' + k, dn[ri] == null ? '-' : dF(dn[ri]));
  });
  const di = pr.rows.filter(x => x.ph === dn.dp).pop(),
    ot = parseFloat(S.kv.recipe.ogT);
  sv('#pv-di', di ? f(di.v) : '-');
  sv('#pd-di', ot > 1 ? dF(ot) : '-');
  sv('#pv-df', f(pr.end));
  sv('#pd-df', dn.df ? dF(dn.df) : '-');
  /* noms affichés (hors ligne en modification) : traduits, avec l’atténuation / le sucre de resucrage */
  const gs = (+S.kv.recipe.sucre || 0) * pr.end;
  P.forEach((ph, p) => {
    const h = document.querySelector(`input.phn[data-phn="${p}"]`);
    if (h && h.readOnly) h.value = tx(ph.n || '');
    ph.rows.forEach((r, i) => {
      const el = document.querySelector(`input.nm[data-pn="${p}"][data-i="${i}"]`);
      if (el && el.readOnly) el.value = procLabel(r, dn.att, gs, tx);
    });
  });
  const ok = Math.abs(pr.end - pr.T) < 0.005;
  if (!ok)
    W.push(
      `⚠ Le tableau aboutit à ${f(pr.end)} ${vU()} en bouteilles pour ${f(pr.T)} ${vU()} visés (rinçage saisi à la main ou ligne ajoutée).`
    );
  if (pr.R < 0)
    W.push('⚠ Eau de rinçage négative : réduire le ratio d’empâtage / le volume mort, ou ajouter une perte.');
  const cm = wIn('cmax');
  if (cm > 0 && o.vgr >= cm - 1e-9)
    W.push(
      `⚠ Volume d’eau + malt = ${f(o.vgr, 1)} ${vU()} : atteint ou dépasse le maximum de la cuve (${f(cm, 1)} ${vU()}, paramètre « Volume maxi empâtage + malt dans la cuve »). Réduire le ratio d’empâtage ou le volume mort.`
    );
  $('#pwarn').innerHTML = W.map(x => `<p class="wmsg">${x}</p>`).join('');
}
const WOUT = [
  [
    'VOLUMES D’EAU',
    [
      ['v0', 'Volume d’eau d’empâtage initial (L)', 2],
      ['ret', 'Volume de moût retenu par le grain (L)', 2],
      ['vpre', 'Volume pré-rinçage disponible (L)', 2],
      ['vpreT', 'Volume de moût pré-ébullition cible (L)', 2],
      ['rincN', 'Volume d’eau de rinçage nécessaire (L)', 2],
      ['vgr', 'Volume d’eau + malt (L)', 2],
      ['tot', 'Volume d’eau total (L)', 2]
    ]
  ],
  [
    'DENSITÉS',
    [
      ['pts', 'Points de sucre totaux extraits (L°)', 1],
      ['hot', 'Volume de moût post-ébullition à chaud (L)', 2],
      ['cold', 'Volume final de moût froid en fermenteur (L)', 2],
      ['d1', 'Densité pré-rinçage', 3],
      ['d2', 'Densité pré-ébullition', 3],
      ['d3', 'Densité post-ébullition', 3],
      ['d4', 'Densité initiale (DI)', 3]
    ]
  ],
];
function waterPanel() {
  const inp = ([k, l, t, d]) =>
    `<tr><td>${tLab(l)}</td><td><input type="number" step="any" class="wi" ${t === 'e' ? `data-e="${k}"` : `data-w="${k}"`} data-d="${d}" data-t="${t}"${k === 'kg' || k === 'ratio' || k === 'duree' ? ` readonly title="Issu de l’écran Conception${k === 'duree' ? ' (paliers d’empâtage › Ébullition)' : ''}"` : k === 'pot' ? ' readonly title="Calculé d’après les malts de la recette (écran Conception)"' : ''}></td></tr>`;
  return `<div class="panel"><h3>Paramètres de brassage <small>— vide = valeur automatique (recette / équipement)</small></h3><div class="wgrid2">${WIN.map(([h, r]) => `<table class="wt">${h ? `<tr><th colspan="2">${h}</th></tr>` : ''}${r.map(inp).join('')}</table>`).join('')}${WOUT.slice(
    2
  )
    .map(
      ([h, r]) =>
        `<table class="wt"><tr><th colspan="2">${h}</th></tr>${r.map(([k, l, d], i) => `<tr><td>${tLab(l)}</td><td><input readonly class="wr ro" id="wo-${h[0]}${i}"></td></tr>`).join('')}</table>`
    )
    .join('')}<div id="wwarn"></div></div></div>`;
}
/* 6.9.0 : section « Calculs » des Paramètres — température d'un mélange de liquide froid et de liquide chaud, comme
   l'ancienne « Température du moût dans le fermenteur en fin de transfert » : par défaut (6.13.0, valeurs fixes WD),
   liquide froid 6 L à −16 °C, liquide chaud = moût en fermenteur − 6 L à 95 °C.
   Liquide froid à 0 °C ou moins = glace : il faut la fondre (80 kcal/kg) et la réchauffer (0,5 kcal/kg/°C).
   Valeurs saisies dans S.kv.equip.calc ; case vide = valeur par défaut (italique). */
const CALC = [
  ['c', 'Volume de liquide froid'],
  ['h', 'Volume de liquide chaud']
];
function calcDef() {
  /* 6.13.0 : valeurs par défaut fixes (plus de glace dans le Process) */
  const o = wcalc();
  return { cv: WD.cv, ct: WD.ct, hv: Math.max(0, (o.mg || 0) - WD.cv), ht: WD.ht };
}
function calcVal() {
  const D = calcDef(),
    C = S.kv.equip.calc || {},
    v = k => (C[k] !== undefined && C[k] !== '' && !isNaN(+C[k]) ? +C[k] : D[k]);
  const cv = v('cv'),
    ct = v('ct'),
    hv = v('hv'),
    ht = v('ht'),
    V = cv + hv;
  return { cv, ct, hv, ht, t: V > 0 ? (ct <= 0 ? (hv * ht - cv * (80 + 0.5 * Math.abs(ct))) / V : (hv * ht + cv * ct) / V) : 0 };
}
function calcPanel() {
  const cell = k => `<td><input type="number" step="any" class="wi wc" data-calc="${k}"></td>`;
  return `<div class="panel" id="calcp"><h3>Température d’un mélange</h3><table class="wt"><tr><td></td><td class="ch">${tLab('Volume (L)')}</td><td class="ch">Température (${tU()})</td></tr>${CALC.map(([p, l]) => `<tr><td>${l}</td>${cell(p + 'v')}${cell(p + 't')}</tr>`).join('')}<tr class="sum"><td>Température résultante (${tU()})</td><td></td><td class="pc" id="calc-t"></td></tr></table></div>`;
}
function updCalc() {
  if (!$('#calcp')) return;
  const D = calcDef(),
    C = S.kv.equip.calc || {},
    r = calcVal();
  document.querySelectorAll('[data-calc]').forEach(el => {
    if (document.activeElement === el) return;
    const k = el.dataset.calc,
      own = C[k] !== undefined && C[k] !== '';
    const v = +(own ? C[k] : D[k]);
    el.value = /t$/.test(k) ? +tV(v).toFixed(2) : +vV(v).toFixed(uGal() ? 3 : 2); /* 6.15.1 / 6.15.2 : unités choisies */
    el.classList.toggle('auto', !own);
  });
  $('#calc-t').textContent = tF(r.t, 1);
}
/* 6.16.12 : écran Outils (cartes de catégories, outils) : web/js/outils.js */
function updWater() {
  updCalc();
  if (!$('#wwarn')) return;
  const o = wcalc(),
    E = S.kv.equip,
    W = E.w || {};
  o.mg = wIn('vmoût');
  document.querySelectorAll('.wi:not(.wc)').forEach(el => {
    if (document.activeElement === el) return;
    const k = el.dataset.w || el.dataset.e,
      d = +el.dataset.d,
      own =
        k === 'kg' || k === 'ratio' || k === 'duree' || k === 'pot'
          ? false
          : el.dataset.t === 'w' || el.dataset.t === 'a'
            ? W[k] !== undefined
            : true;
    el.value = UVK[k] && uvOn(k) ? uvFld(k, wIn(k)) : k === 'kg' ? +kV(wIn(k)).toFixed(d) : +(+wIn(k) * (k === 'duree' ? 60 : 1)).toFixed(d); /* 6.15.2 / 6.15.3 */
    el.classList.toggle('auto', !own);
  });
  document.querySelectorAll('[data-e]').forEach(el => {
    if (
      !el.classList.contains('wi') &&
      document.activeElement !== el &&
      E[el.dataset.e] !== undefined &&
      el.type === 'number'
    )
      el.value = eFld(el.dataset.e, E[el.dataset.e]); /* 6.15.0 : unités choisies */
  });
  WOUT.forEach(([h, r]) =>
    r.forEach(([k, l, d], i) => {
      const el = $('#wo-' + h[0] + i);
      if (el) {
        const t = /\(L\)/.test(l) ? vN(o[k], d) : nf(o[k], d); /* 6.15.2 : volumes dans l'unité choisie */
        if (el.tagName === 'INPUT') el.value = t;
        else el.textContent = t;
        if (k === 'vgr') {
          const over = wIn('cmax') > 0 && o.vgr >= wIn('cmax') - 1e-9;
          el.classList.toggle('bad', over);
          el.title = 'Maximum autorisé : ' + vF(wIn('cmax'), 1) + ' (Volume maxi empâtage + malt dans la cuve)';
        }
      }
    })
  );
  const w = [],
    fm = wIn('fmax'),
    vf = wIn('vmoût');
  if (vf > fm + 1e-9)
    w.push(`⚠ Le volume cible en fermenteur (${vF(vf, 1)}) dépasse le maximum du fermenteur (${vF(fm, 1)}).`);
  if (Math.abs(o.vbot - wIn('bout')) > 0.05)
    w.push(
      `ℹ Pour obtenir ${vF(wIn('bout'), 1)} en bouteilles, il faut ${vF(o.vreq, 1)} en fermenteur (actuellement ${vF(o.vbot, 1)} en bouteilles).`
    );
  if (o.rincN < 0) w.push('⚠ Eau de rinçage négative : réduire le ratio d’empâtage ou le volume mort.');
  $('#wwarn').innerHTML = w.map(x => `<p class="wmsg">${x}</p>`).join('');
}
function params0() {
  const E = S.kv.equip;
  const fld = ([k, l, t]) =>
    t === 'w'
      ? `<label>${tLab(l)}<input type="number" step="any" data-w="${k}" value="${UVK[k] && uvOn(k) ? uvFld(k, wIn(k)) : +(+wIn(k)).toFixed(2)}"></label>`
      : `<label>${tLab(l)}${k === 'ogT' && uPlato() ? ' (°P)' : ''}<input type="number" step="any" data-e="${k}" value="${eFld(k, E[k])}"></label>`; /* 6.15.0 / 6.15.1 : unités choisies */
  main.innerHTML = `<div class="panel full"><h3>Équipement & process</h3><div class="eq"><label>Nom de l’équipement<input data-e="name" value="${esc(E.name || '')}"></label>${EQ.map(fld).join('')}</div><h4 class="eqsub">Valeurs par défaut</h4><div class="eq" id="eqdef">${EQD.map(fld).join('')}</div></div>`;
}
const coefPanel = () => {
  const E = S.kv.equip;
  /* 6.16.14 : sélecteurs segmentés, comme les unités */
  const sel = (k, l, i, o, v) =>
    `<div class="urow"><span class="uic">${ic(i)}</span><span class="ul">${l}</span><span class="useg">${o.map(x => `<button data-efb="${k}" data-uv="${x}"${x === v ? ' class="on"' : ''}>${x}</button>`).join('')}</span></div>`;
  /* 6.16.13 : formules d'IBU et de couleur, DF selon la T° d'empâtage ; Whirlpool / Hopstand : T° par houblon (plus de
     coefficient) */
  return `<div class="panel" id="formp"><h3>Formules de calcul</h3>${sel('ibuF', 'Formule des IBU', 'hop', Object.keys(IBUF), ibuF())}${sel('colF', 'Formule de la couleur', 'beer', Object.keys(COLF), colF())}<div class="urow"><span class="uic">${ic('thermo')}</span><span class="ul">DF selon la température d’empâtage</span><label class="sw" title="Activer / désactiver l’ajustement de la DF selon la température d’empâtage"><input type="checkbox" id="mashatt"${E.mashAtt === false ? '' : ' checked'}><span class="sl"></span></label></div></div><div class="panel"><h3>Coefficients d’utilisation des houblons <small>— appliqués aux IBU</small></h3><div class="eq">${USES.filter(u => !HOP_TW.includes(u)).map(u => `<label>${u}<input type="number" step="0.05" min="0" data-cf="${u}" value="${E.coef[u]}"></label>`).join('')}</div></div>`;
};
/* Écrans à compléter */
const stub = (t, m, pr) => () => {
  main.innerHTML = `<div class="panel" style="margin:10px 12px"><h3>${t}${pr ? '<button onclick="window.print()">🖨 Imprimer / PDF</button>' : ''}</h3><div class="stub">${m}</div></div>`;
};
/* Navigation & événements */
/* icônes du menu (6.15.6) */
const NAVIC = {
  conception: 'nconc',
  biblio: 'nlib',
  brassins: 'fourquet',
  malts: 'wheat',
  hops: 'hop',
  yeasts: 'flask',
  eaux: 'droplet',
  styles: 'beer',
  ings: 'mortar',
  conso: 'box',
  html: 'nhtml',
  labels: 'ntag',
  sheet: 'nsheet',
  calcs: 'calc',
  params: 'nparams',
  doc: 'bookopen'
};
const SCR = {
  conception: ['Conception', conception],
  biblio: ['Bibliothèque', biblio],
  brassins: ['Brassins', () => brassinsScreen()],
  brassin: ['Fiche du brassin', () => brFiche()],
  malts: ['Malts', () => dbScreen('malts')],
  hops: ['Houblons', () => dbScreen('hops')],
  yeasts: ['Levures', () => dbScreen('yeasts')],
  eaux: ['Eaux', () => dbScreen('eaux')],
  styles: ['Styles', stylesScreen],
  ings: ['Ingrédients', () => dbScreen('ings')],
  conso: ['Consommables', () => dbScreen('conso')],
  html: ['HTML', stub('HTML', 'Contenu à définir : génération HTML de la recette et du brassage.')],
  labels: ['Étiquettes', () => labelsScreen()],
  sheet: [
    'Feuille de brassage',
    stub('Feuille de brassage', 'Contenu à définir : feuille imprimable, format A4 portrait.', 1)
  ],
  calcs: ['Outils', calcsScreen],
  params: ['Paramètres', params],
  doc: ['Documentation', docScreen]
};
/* don : bouton Ko-fi de l'en-tête (image ko-fi.com copiée dans lib/kofi6.png : affichage hors ligne) ; un clic ouvre la page Ko-fi dans le navigateur habituel (le serveur n'ouvre que config.DonURL) */
async function donOpen() {
  try {
    await api('api/don', { method: 'POST', headers: { 'X-OpenMaltForge': '1' } });
    notify('don', '✔ Merci ! La page de don s’ouvre dans votre navigateur.', 'ok');
  } catch (err) {
    notify('don', /pas encore renseignée/.test(err.message) ? 'La page de don n’est pas encore disponible.' : '⚠ ' + err.message, 'err');
  }
}
document.addEventListener('click', e => {
  const l = e.target.closest && e.target.closest('[data-donopen]');
  if (!l) return;
  e.preventDefault();
  const d = l.closest('.bcdlg');
  if (d) d.querySelector('button.ok')?.click();
  donOpen();
});
/* Documentation (web/doc/index.html), affichée dans l'application ; même thème que l'interface */
function docScreen() {
  const light = document.documentElement.classList.contains('light') || document.body.classList.contains('light');
  /* documentation dans la langue de l'interface (index.html = français, index.<langue>.html sinon) */
  const f = LANG === 'fr' ? 'index.html' : 'index.' + LANG + '.html';
  main.innerHTML = `<iframe id="docf" class="docf" title="Documentation d’OpenMaltForge" src="doc/${f}?v=${VER}${light ? '&theme=light' : ''}"></iframe>`;
}
/* Paliers, volumes, densités */
const VER = '6.17.1',
  MASH = [
    'Palier Saccharification',
    'Palier I',
    'Palier II',
    'Palier III',
    'Rinçage / Recirculation',
    'Mashout',
    'Ébullition'
  ],
  SHORT = ['Sacch.', 'Palier I', 'Palier II', 'Palier III', 'Rinçage', 'Mashout', 'Ébullition'];
/* 6.16.41 : phase à froid (r.cold = 1) après la phase à chaud : Refroidissement et Fermentation, ajoutés une fois (R.froid)
   à la recette, ou au brassin non terminé (à la suite : les mesures pt / pm suivent le rang des paliers) ; lignes de même nom
   déjà saisies reprises */
const COLD = [
  ['Refroidissement', 20, 30],
  ['Fermentation', 20, 43200]
];
function coldFix(R) {
  if (!R || !R.mash || R.froid) return;
  const same = (r, k) =>
    String(r.k || '')
      .trim()
      .toLowerCase() === k.toLowerCase();
  R.mash.forEach(r => {
    if (!r.role && COLD.some(([k]) => same(r, k))) r.cold = 1;
  });
  const b = R.bid ? brList().find(x => x.id === R.bid) : null;
  if (!R.bid) R.mash = [...R.mash.filter(r => !r.cold), ...R.mash.filter(r => r.cold)];
  if (!b || b.statut !== 'fini')
    COLD.forEach(([k, t, m]) => {
      if (!R.mash.some(r => same(r, k))) R.mash.push({ k, t, m, role: '', cold: 1 });
    });
  R.froid = 1;
}
function ensureMash() {
  const R = S.kv.recipe;
  if (!R.mash)
    R.mash = MASH.map((k, i) => ({ k, t: ['', 66, '', '', 78, '', 100][i], m: ['', 60, '', '', 30, '', +S.kv.equip.boilD || 60][i] }));
  /* rôles des lignes : « rinse » = palier dont la T° sert à chauffer l’eau de rinçage, « boil » = ébullition (durée du process) */
  R.mash.forEach(r => {
    if (r.role === undefined) r.role = r.k === MASH[4] ? 'rinse' : r.k === MASH[6] ? 'boil' : '';
  });
  coldFix(R);
  /* 6.16.41 : section nommée « Paliers » (« Chronologie » de la 6.16.22 à la 6.16.32, « Paliers d’empâtage » sinon) : repli repris */
  const F = S.kv.equip.folds;
  const old = ['h3:Chronologie', 'h3:Paliers d’empâtage'];
  if (F && F.some(x => old.includes(x))) S.kv.equip.folds = [...new Set(F.map(x => (old.includes(x) ? 'h3:Paliers' : x)))];
}
const mshort = r => {
  const i = MASH.indexOf(r.k);
  return i >= 0 ? SHORT[i] : String(r.k || '');
};
const mashPanel = () => {
  ensureMash();
  const tb = c =>
    `<table class="mtab"><tr><th>Étape</th><th>${tU()}</th><th>Min</th><th></th></tr>${S.kv.recipe.mash
      .map((r, i) =>
        !!r.cold !== !!c
          ? ''
          : `<tr tabindex="-1"><td><input class="nm" readonly data-mi="${i}" data-mf="k" value="${esc(tx(r.k))}"></td>${['t', 'm'].map(f => `<td><input type="number" readonly min="0" step="1" data-mi="${i}" data-mf="${f}" value="${f === 't' ? tFld(r.t) : r[f]}"></td>`).join('')}<td class="pact"><button class="x" data-mm="${i}:-1" title="Monter">▲</button><button class="x" data-mm="${i}:1" title="Descendre">▼</button><button class="x" data-med="${i}" title="Modifier">✎</button><button class="x" data-mdel="${i}" title="Supprimer">✕</button></td></tr>`
      )
      .join('')}</table>`;
  const ph = (c, l) => `<h4>${l}<button data-madd="${c}" title="Ajouter une ligne">＋</button></h4>${tb(c === 'froid')}`;
  return `<div class="panel palp"><h3>Paliers</h3>${ph('chaud', 'Phase à chaud')}${ph('froid', 'Phase à froid')}</div>`;
};
const fd = d => (d ? d.split('-').reverse().join('/') : ''),
  hh = s =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;'),
  nf = (v, d) => (+v).toFixed(d).replace('.', ',');
function brew() {
  const R = S.kv.recipe,
    E = S.kv.equip,
    c = compute(),
    V = +E.vol || 30,
    kg = wIn('kg'),
    o = wcalc();
  return {
    c,
    V,
    kg,
    o,
    boil: wIn('duree') * 60,
    mashW: o.v0,
    sp: Math.max(0, o.rinc),
    vPre: o.vpreb,
    vEnd: o.vpost,
    total: o.tot,
    gFirst: o.d1,
    gPre: o.d2,
    gEnd: o.d3
  };
}
/* 6.16.42 : refroidissement = palier juste après l'ébullition, à une température plus basse : la descente dure le temps saisi
   sur ce palier (plus de vitesse de refroidissement ni de maintien) ; M = paliers renseignés */
const coolRow = (M, j) => j > 0 && M[j - 1].role === 'boil' && +M[j].t < +M[j - 1].t;
function curvePts() {
  const R = S.kv.recipe,
    E = S.kv.equip,
    ch = +E.chauffe > 0 ? +E.chauffe : 1.5,
    t0 = E.t0 === '' || E.t0 == null || isNaN(+E.t0) ? 12 : +E.t0;
  const M = R.mash.map(r => ({ ...r, s: mshort(r) })).filter(x => x.t !== '' && x.m !== '' && +x.m > 0);
  let T = 0,
    prev = t0;
  const P = [[0, t0]],
    K = [[0, t0, 'Eau']];
  M.forEach((x, j) => {
    const t = +x.t,
      m = +x.m;
    if (coolRow(M, j)) {
      K.push([T, t, x.s, (prev + t) / 2, m / 2]);
      T += m;
      P.push([T, t]);
      prev = t;
      return;
    }
    if (t !== prev) {
      T += Math.abs(t - prev) / ch;
      P.push([T, t]);
    }
    K.push([T, t, x.s]);
    T += m;
    P.push([T, t]);
    prev = t;
  });
  return { M, P, K, T };
}
/* 6.16.23 : courbe de la feuille de brassage coupée 1 h après la fin de l'ébullition (cut = minutes après) */
function curveCut(c, cut) {
  const j = c.M.findIndex(x => x.role === 'boil'),
    E = j < 0 ? null : c.K[j + 1][0] + +c.M[j].m + cut; /* K[j + 1] = début du palier j (K[0] = eau) */
  if (E === null || E >= c.T) return c;
  const P = [];
  c.P.forEach((q, i) => {
    if (q[0] <= E) P.push(q);
    else if (i && c.P[i - 1][0] < E) {
      const p = c.P[i - 1];
      P.push([E, p[1] + ((q[1] - p[1]) * (E - p[0])) / (q[0] - p[0])]);
    }
  });
  return { M: c.M, P, K: c.K.filter(k => k[0] < E), T: E };
}
function curveSvg(cut) {
  const { M, P: P0, K: K0, T } = cut ? curveCut(curvePts(), cut) : curvePts(),
    /* 6.15.1 : températures dans l'unité choisie */
    P = P0.map(q => [q[0], tV(q[1])]),
    K = K0.map(k => [k[0], +tV(k[1]).toFixed(1), k[2], k[3] == null ? null : tV(k[3]), k[4] || 0]);
  if (!M.length) return '<p>Aucun palier renseigné.</p>';
  const ts = P.map(q => q[1]),
    y0 = Math.max(0, Math.floor(Math.min(...ts) / 10) * 10 - 10),
    y1 = Math.ceil(Math.max(...ts) / 10) * 10 + 10,
    W = 640,
    H = 230,
    l = 50 /* 6.15.9 : place pour « 100 °C » */,
    r = 10,
    tp = 18,
    bt = 30,
    X = v => l + (v / T) * (W - l - r),
    Y = v => H - bt - ((v - y0) / (y1 - y0)) * (H - tp - bt);
  let o = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;font:10px sans-serif;fill:#000;background:#fff"><rect width="${W}" height="${H}" fill="#fff"/><rect x="${l}" y="${tp}" width="${W - l - r}" height="${H - tp - bt}" fill="none" stroke="#000" stroke-width=".8"/>`;
  /* 6.15.1 : en °F (plage plus large), une ligne tous les 20° */
  for (let v = y0; v <= y1; v += y1 - y0 > 120 ? 20 : 10)
    o += `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#000" stroke-width=".3"/><text x="${l - 4}" y="${Y(v) + 3}" text-anchor="end">${v} ${tU()}</text>`; /* 6.15.9 : unité à côté des chiffres (6.15.10 : plus d'unité isolée en haut à gauche) */
  const st = T > 240 ? 60 : T > 120 ? 30 : 15;
  for (let v = 0; v <= T; v += st)
    o += `<line x1="${X(v)}" x2="${X(v)}" y1="${tp}" y2="${H - bt}" stroke="#000" stroke-width=".3"/><text x="${X(v)}" y="${H - bt + 12}" text-anchor="middle">${Math.round(v)}</text>`;
  o += `<text x="${W / 2}" y="${H - 4}" text-anchor="middle">Temps (min)</text><polyline fill="none" stroke="#000" stroke-width="2" points="${P.map(q => X(q[0]).toFixed(1) + ',' + Y(q[1]).toFixed(1)).join(' ')}"/>`;
  P.forEach(
    q =>
      (o += `<circle cx="${X(q[0]).toFixed(1)}" cy="${Y(q[1]).toFixed(1)}" r="3.2" fill="#000" stroke="#fff" stroke-width="1.5"/>`)
  );
  K.forEach(k => {
    /* 6.16.42 : descente du refroidissement : libellé à gauche du milieu de la pente ; un libellé ne dépasse pas à droite */
    const c = k[3] != null,
      t = `${k[2]} ${k[1]} ${tU()}`,
      x = X(k[0] + k[4]) + (c ? -8 : 4),
      e = !c && x + t.length * 5.6 > W - 2;
    o += `<text x="${e ? W - r - 2 : x}" y="${c ? Y(k[3]) : Y(k[1]) + (e ? 14 : -7)}"${c || e ? ' text-anchor="end"' : ''} fill="#000">${hh(t)}</text>`;
  });
  return o + '</svg>';
}
function styleStats(st) {
  return st && st.name
    ? `<div class="stst">${SV.map(([k, l, d]) => svL(k, l) + ' : ' + svR(st, k, d)).join('  |  ')}</div>`
    : '';
}
function htmlCode() {
  const R = S.kv.recipe,
    E = S.kv.equip,
    b = brew(),
    c = b.c,
    V = b.V,
    tm = R.malts.reduce((a, x) => a + (+x.g || 0), 0),
    y = R.yeasts.map(h => find('yeasts', h.n)),
    td = (...a) => a.map(x => `<td>${x}</td>`).join(''),
    th = (...a) => a.map(x => `<th>${x}</th>`).join(''),
    tr = (x, cl) => `    <tr${cl ? ` class='${cl}'` : ''}>${x}</tr>`,
    tb = (cl, rows) => [`  <table class="${cl}">`, ...rows, '  </table>'],
    PAL = [
      'Palier de saccharification',
      'Empâtage Palier 1',
      'Empâtage Palier 2',
      'Empâtage Palier 3',
      'Rinçage',
      'Mashout',
      'Ebulition'
    ],
    pr = procSolve(),
    wo = wcalc(),
    mt = minTot(),
    sg = +R.sucre || 0,
    co2T = R.tcarbo === undefined || R.tcarbo === '' || R.tcarbo === null || isNaN(R.tcarbo) ? 20 : +R.tcarbo,
    dash = v => (v === '' ? '-' : v),
    rv = k => (R.real && R.real[k] ? hh(R.real[k]) : '-'),
    dg = (+c.og - 1) * 1000,
    aa = dg > 0 ? (c.og - c.fg) / (c.og - 1) : 0;
  return [
    '<div id="article">',
    ...tb('tabla-larga', [
      tr(th('#', 'MALTS', '%', tLab('Poid (kg)'))),
      ...R.malts.map((m, i) => tr(td('#' + (i + 1), hh(m.n), tm ? nf((m.g / tm) * 100, 0) : '-', kN(m.g / 1000, 3))))
    ]),
    ...tb('tabla-larga', [
      tr(th('#', 'HOUBLONS', tLab('Poid (g)'), 'IBU', '%AA', 'Insertion', 'Temps (Mn)', 'T° (' + tU() + ')')),
      ...R.hops.map((h, i) => {
        const d = find('hops', h.n);
        return tr(
          td(
            '#' + (i + 1),
            hh(h.n),
            gN(h.g, 1),
            nf(c.ibus[i], 1),
            d ? nf((d.alpha_min + d.alpha_max) / 2, 1) : '-',
            h.use,
            h.t,
            HOP_TW.includes(h.use) ? tN(hopTw(h)) : '-'
          )
        );
      })
    ]),
    '  <hr id="system-readmore">',
    ...tb('tabla-larga', [
      tr('<th colspan="2">PARAMETRES</th>'),
      tr(td('Date de brassage', fd(recDt(R).date))),
      tr(td('Style:', hh(R.style || '-'))),
      tr(td('Brassin réalisé (embouteillage):', recDt(R).embou ? fd(recDt(R).embou) : '-')),
      tr(td(tLab('Ratio d’empâtage (L/kg):'), nf(uvV('ratio', +E.ratio || 0), vD(2)))),
      tr(td('Durée d’ébullition (min):', (m => (m > 0 ? nf(m, 0) : '-'))(+(R.mash || []).find(r => r.role === 'boil')?.m || 0))),
      tr(td('DI cible:', R.ogT ? dF(+R.ogT) : '-')),
      tr(td('IBU cible:', R.ibuT ? nf(+R.ibuT, 0) : '-')),
      tr(td('Volume à embouteiller:', vF(V, 0).replace(' ', ''))),
      tr(td('ABV:', nf(c.abv, 1))),
      tr(td('IBU (' + ibuF().toLowerCase() + '):', nf(c.ibu, 1))),
      tr(td('IBU/DI:', dg > 0 ? nf(c.ibu / dg, 2) : '-')),
      tr(td('RBR:', dg > 0 ? nf((c.ibu / dg) * (1 + aa - 0.77), 2) : '-')),
      tr(td('Couleur (' + UN('col') + ', ' + colF().toLowerCase() + '):', cN(c.ebc))),
      tr(
        td(
          'Atténuation selon la T° d’empâtage:',
          E.mashAtt === false ? '-' : nf(c.att, 1) + ' % (' + (c.attAdj > 0 ? '+' : '') + nf(c.attAdj, 1) + ')'
        )
      )
    ]),
    ...tb('tabla-larga', [
      tr(th('EAU', tLab('Volume (L) prévu'), tLab('Volume (L) réalisé'))),
      /* 6.10.0 : mêmes lignes que « Quantités d’eau » (Conception) ; total = tous les ajouts du Process */
      tr(td('Eau d’empâtage:', vN(wo.v0, 1), rv('v_emp'))),
      tr(td('Eau de rinçage:', vN(wo.rinc, 1), rv('v_rinc'))),
      tr(td('Empâtage + rinçage:', vN(wo.v0 + wo.rinc, 1), '-'), 'total'),
      tr(td('Volume début d’ébullition:', vN(b.vPre, 1), rv('v_debeb'))),
      tr(td('Volume fin d’ébullition:', vN(b.vEnd, 1), rv('v_fineb'))),
      tr(td('Moût dans le fermenteur:', vN(b.o.mg, 1), '-'))
    ]),
    ...tb('tabla-larga', [
      tr(th('PROCESS', tLab('Pertes (L)'), tLab('Ajouts (L)'), tLab('Volume (L)'), 'Densité')),
      ...(() => {
        /* phases et étapes du tableau Process (Paramètres), densité de chaque étape, DI et DF */
        const dn = procDens(pr, b.o.pts),
          gs = sg * pr.end,
          ot = parseFloat(R.ogT),
          out = [];
        ensureProc().forEach((ph, p) => {
          out.push(tr(`<td colspan="5"><b>${hh(ph.n || '-')}</b></td>`, 'sub'));
          pr.rows.forEach((x, j) => {
            if (x.ph !== p) return;
            out.push(
              tr(
                td(
                  hh(procLabel(x.r, dn.att, gs) || '-'),
                  x.l ? vN(x.l, 2) : '-',
                  x.a ? vN(x.a, 2) : '-',
                  vN(x.v, 2),
                  dn[j] == null ? '-' : dF(dn[j])
                )
              )
            );
          });
          const last = pr.rows.filter(x => x.ph === p).pop();
          if (p === dn.dp && last)
            out.push(tr(td('DI (densité initiale visée)', '', '', vN(last.v, 2), ot > 1 ? dF(ot) : '-'), 'total'));
        });
        out.push(
          tr(
            td('DF (densité finale après refermentation en bouteilles)', '', '', vN(pr.end, 2), dn.df ? dF(dn.df) : '-'),
            'total'
          )
        );
        return out;
      })()
    ]),
    ...tb('tabla-larga', [
      tr(th('PROFIL DE L’EAU', 'CL', 'SO4', 'CA', 'MG', 'NA', 'HCO3', '%', uGal() ? 'Gallons' : 'Litres')),
      ...(R.water || [])
        .filter(x => x.n)
        .map(x => {
          const d = find('eaux', x.n) || {},
            ps = (R.water || []).reduce((q, y) => q + (+y.p || 0), 0);
          return tr(
            td(
              hh(x.n),
              ...IONS.map(k => (d[k] === undefined ? '-' : nf(+d[k] || 0, 1))),
              ps > 0 ? nf(((+x.p || 0) / ps) * 100, 0) : '-',
              x.l ? vN(+x.l, 1) : '-'
            )
          );
        }),
      ...(() => {
        const a = minAdd();
        return [tr(td('Ajout de sels', ...IONS.map(k => (a[k] ? nf(a[k], 1) : '-')), '-', '-'))];
      })(),
      tr(td('TOTAL', ...IONS.map(k => nf(mt[k], 1)), '100', '-'), 'total'),
      tr(td('RATIO SO/CL', mt.cl > 0 ? nf(mt.so4 / mt.cl, 2) : '-'), 'total'),
      ...(() => {
        if (!wAdj()) return [];
        const P = mashPh(),
          ph = v => (v == null || isNaN(v) ? '-' : nf(v, 2));
        return [
          tr(td('pH d’empâtage sans acide', ph(P.ph0))),
          tr(td('pH d’empâtage visé', ph(P.ph))),
          ...ACIDS.map(([k, n]) => tr(td(hh(n) + ' (ml)', P[k] > 0 ? nf(P[k], 1) : '-')))
        ];
      })()
    ]),
    ...tb('tabla-larga', [
      tr(th('DENSITES', 'Prévu', 'Réalisé')),
      tr(td('Densité avant rinçage', dF(b.gFirst), rv('d_pre'))),
      tr(td('Densité pre-ébullition (et après rinçage):', dF(b.gPre), rv('d_debeb'))),
      tr(td('Densité post-ébullition:', dF(b.gEnd), rv('d_post'))),
      tr(td('DI', dF(c.og), rv('d_ferm'))),
      tr(td('DF', dF(c.fg), rv('d_df')))
    ]),
    ...tb('tabla-larga', [
      tr(th('PALIERS', 'Température (' + tU() + ')', 'Temps (Mn)')),
      ...R.mash.map(r => tr(td(hh(r.k), r.t === '' || r.t == null ? dash(r.t) : tN(r.t), dash(r.m))))
    ]),
    ...tb('tabla-larga', [
      tr(th('#', 'LEVURE', 'Sachets', 'Aténuation', 'Floculation', 'Tps fermention (j)')),
      ...R.yeasts.map((h, i) =>
        tr(
          td(
            '#' + (i + 1),
            hh(h.n),
            nf(+h.g || 0, 0),
            y[i] ? nf((y[i].att_min + y[i].att_max) / 2, 0) + ' %' : '-',
            y[i] ? nf((y[i].floc_min + y[i].floc_max) / 2, 0) + ' %' : '-',
            '-'
          )
        )
      )
    ]),
    ...tb('tabla-larga', [
      tr('<th colspan="2">Embouteillage</th>'),
      tr(td(tLab('Volume embouteillé (L)'), vN(b.o.vbot, 1))),
      tr(td(uGl() ? 'CO2 (g/L)' : 'CO2-vol', coN(co2res(co2T) + sg / 4))),
      tr(td('Résiduel à ' + tN(co2T) + ' ' + tU() + ' (' + coU() + ')', coN(co2res(co2T)))),
      tr(td('Resucrage (g/L)', nf(sg, 1))),
      tr(td(tLab('Sucre total (g)'), gN(sg * b.o.vbot, 0))),
      ...(() => {
        const dn = procDens(pr, b.o.pts),
          j = pr.rows.map(x => x.r.k).lastIndexOf('resuc');
        return [
          tr(td('Densité avec le sucre ajouté (resucrage)', j >= 0 && dn[j] != null ? dF(dn[j]) : '-')),
          tr(td('Densité finale après refermentation en bouteilles (DF)', dn.df ? dF(dn.df) : '-'))
        ];
      })()
    ]),
    ...(recDt(R).embou
      ? (() => {
          const O = recDt(R).org || {},
            { di, df } = brDiDf(recDt(R)),
            sc = ORG.filter(([k]) => O['s_' + k] !== undefined && O['s_' + k] !== ''),
            tot = sc.reduce((a, [k]) => a + (+O['s_' + k] || 0), 0);
          return tb('tabla-larga', [
            tr('<th colspan="2">ANALYSE ORGANOLEPTIQUE</th>'),
            tr(td('Date de dégustation', O.ddeg ? fd(O.ddeg) : '-')),
            tr(td('DI mesurée', di > 1 ? dF(di) : '-')),
            tr(td('DF mesurée', df > 0 ? dF(df) : '-')),
            tr(td('ABV réel (%)', di > 1 && df > 0 && di >= df ? nf((di - df) * 131.25, 1) : '-')),
            ...['rob', 'lim', 'mou', 'car'].map(k => tr(td(ORGL[k], hh(O[k] || '-')))),
            ...ORG.map(([k, l, m]) =>
              tr(
                td(
                  l + ' (/' + m + ')',
                  (O['s_' + k] !== undefined && O['s_' + k] !== '' ? nf(+O['s_' + k], 1) : '-') +
                    (O['t_' + k] ? ' — ' + hh(O['t_' + k]).replace(/\r?\n/g, ' ') : '')
                )
              )
            ),
            tr(td('NOTE TOTALE (/50)', sc.length ? nf(tot, 1) : '-'), 'total')
          ]);
        })()
      : []),
    "  <table class='invisible'>",
    tr(th('#', 'INGREDIENTS', uLb() ? 'Poid(oz)' : 'Poid(g)', 'Usage')),
    ...(R.ings || []).filter(x => x.n).map((x, i) => tr(td('#' + (i + 1), hh(x.n), gN(x.g, 1), ingUse(x) || '-'))),
    ...(R.conso || [])
      .filter(x => x.n)
      .map((x, i) => tr(td('#' + ((R.ings || []).filter(z => z.n).length + i + 1), hh(x.n), nf(x.g, 1), '-'))),
    ...minCost().r.map(x => tr(td('#min', hh(MCO[x.k]), gN(x.g, 2), '-'))),
    '  </table>',
    ...(() => {
      const C = costs(),
        rows = [
          ['Malts', C.tm],
          ['Houblons', C.th],
          ['Levures', C.ty],
          ['Ingrédients', C.ti + C.cmin],
          ['Électricité', C.el],
          ['Eau', C.eau],
          ['Consommables', C.tco]
        ],
        tot = rows.reduce((x, r) => x + r[1], 0),
        bt = +(S.kv.equip.w || {}).bout || V || 1;
      return tb('tabla-larga', [
        tr(th('COUTS', cur())),
        ...rows.map(r => tr(td(r[0], nf(r[1], 2)))),
        tr(td('TOTAL', nf(tot, 2)), 'total'),
        tr(td('Coût par litre', nf(tot / (V || 1), 2)))
      ]);
    })(),
    ...tb('tabla-larga', [
      tr('<th>PROFIL AROMATIQUE</th>'),
      tr(
        `<td><img class="aromatique" src="images/images/brassins/brassin_${hh(R.name)
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '')}_${(recDt(R).date || '').slice(0, 4)}.png" loading="lazy"/></td>`
      )
    ]),
    ...(() => {
      /* 6.16.39 : notes de la recette, puis journal de son dernier brassin */
      const n = String(R.notes || '')
          .split(/\r?\n/)
          .filter(l => l.trim()),
        D = recDt(R),
        j = brJournal(D);
      if (j.length) n.push('Journal du brassin ' + brewNo(D).code + ' :', ...j);
      return n.length ? tb('tabla-larga', [tr('<th>NOTES</th>'), ...n.map(l => tr('<td>' + hh(l) + '</td>'))]) : [];
    })(),
    "  <div class='version'>",
    '    ' + VER,
    '  </div>',
    '</div>'
  ].join('\n');
}
/* le code HTML stocké pour chaque recette de la bibliothèque est recalculé quand le gabarit change (HTMLV) — jamais de liste de courses dedans */
const HTMLV = 13; /* 6.16.41 : paliers de la phase à froid ; 6.16.39 : journal du brassin dans les notes (6.16.40 : avec les notes de chaque ligne) ; 6.16.16 : formules d'IBU / couleur, T° des houblons, atténuation selon l'empâtage, pH et acides, usage des ingrédients */
/* 6.16.16 : interrupteur « Générer le HTML de la recette » (E.htmlGen, absent = activé) : désactivé, plus de calcul du HTML
   ni d'écran HTML dans le menu ; les HTML déjà enregistrés restent */
const htmlOn = () => !S.kv || S.kv.equip.htmlGen !== false;
function htmlRefreshAll() {
  const E = S.kv.equip;
  if (E.htmlv === HTMLV || !htmlOn()) return false;
  S.html = S.html || [];
  (S.biblio || []).forEach(b => {
    if (htmlOn())
      try {
        const h = { id: b.id, name: b.name, date: b.date, code: withRec(b, () => htmlCode()) },
          j = S.html.findIndex(x => x.id === b.id);
        j >= 0 ? (S.html[j] = h) : S.html.push(h);
      } catch (e) {}
  });
  E.htmlv = HTMLV;
  return true;
}
function htmlScreen() {
  main.innerHTML = `<div class="panel" style="margin:10px 12px"><h3>Rendu HTML de la recette<button id="cp">📋 Copier</button></h3><textarea id="code" readonly spellcheck="false">${hh(htmlCode())}</textarea></div>`;
  $('#cp').onclick = () => {
    const ta = $('#code'),
      b = $('#cp'),
      ok = () => {
        b.textContent = '✔ Copié';
        setTimeout(() => (b.textContent = '📋 Copier'), 1500);
      };
    if (navigator.clipboard)
      navigator.clipboard.writeText(ta.value).then(ok, () => {
        ta.select();
        document.execCommand('copy');
        ok();
      });
    else {
      ta.select();
      document.execCommand('copy');
      ok();
    }
  };
}
function withRec(rec, fn) {
  const R0 = S.kv.recipe,
    v0 = S.kv.equip.vol;
  S.kv.recipe = rec.recipe;
  S.kv.equip.vol = rec.vol;
  try {
    return fn();
  } finally {
    S.kv.recipe = R0;
    S.kv.equip.vol = v0;
  }
}
/* numéro du brassin de l'année : « année#rang », l'année étant celle de la date de brassage et le rang la position de la recette parmi celles de la
   bibliothèque brassées la même année, classées par date de brassage croissante (à date égale : ordre d'enregistrement). Les recettes importées ne comptent pas. Sans date : aujourd'hui. */
function brewNo(R) {
  R = R || S.kv.recipe;
  /* 6.16.0 : numéro du brassin (recette d'un brassin ou dernier brassin de la recette) ; sans brassin : le numéro que
     prendrait un brassin brassé aujourd'hui */
  const b = R.bid ? brById(R.bid) : R.id ? brLast(R.id) : null;
  if (b) return brNo(b);
  const y = String(new Date().getFullYear()),
    n = brList().filter(x => String((x.recipe && x.recipe.date) || '').slice(0, 4) === y).length + 1;
  return { y, n, code: y + '#' + n };
}
/* les rangs changent quand une date de brassage change : le HTML stocké des recettes des années concernées est recalculé */
function htmlRegenYears(ys, except) {
  S.html = S.html || [];
  (S.biblio || []).forEach(b => {
    if (b.id === except || !ys.includes(String((b.recipe && b.recipe.date) || b.date || '').slice(0, 4))) return;
    if (htmlOn())
      try {
        const h = { id: b.id, name: b.name, date: b.date, code: withRec(b, () => htmlCode()) },
          j = S.html.findIndex(x => x.id === b.id);
        j >= 0 ? (S.html[j] = h) : S.html.push(h);
      } catch (e) {}
  });
}
function upsertRecipe() {
  if (BRSW) return null /* 6.16.0 : brassin ouvert : sa recette n'entre pas dans la bibliothèque */;
  const R = S.kv.recipe;
  /* 6.14.27 : recette restée vide (ni malt, ni houblon, ni levure, ni ingrédient, nom par défaut ou absent) : pas enregistrée */
  const nm = String(R.name || '').trim();
  if (
    !['malts', 'hops', 'yeasts', 'ings'].some(k => (R[k] || []).length) &&
    (!nm || nm === 'Nouvelle recette' || (typeof tx === 'function' && nm === tx('Nouvelle recette')))
  )
    return null;
  R.id = R.id || 'r' + Date.now().toString(36);
  const rec = {
      id: R.id,
      name: R.name || 'Sans nom',
      style: R.style,
      date: R.date,
      vol: S.kv.equip.vol,
      brasseur: R.brasseur === undefined ? 'Moi' : R.brasseur,
      ...(R.imp ? { imp: 1, est: R.impd && R.impd.est } : {}),
      recipe: JSON.parse(JSON.stringify(R))
    },
    i = S.biblio.findIndex(x => x.id === R.id),
    oy = i >= 0 ? String((S.biblio[i].recipe && S.biblio[i].recipe.date) || S.biblio[i].date || '').slice(0, 4) : '';
  i >= 0 ? (S.biblio[i] = rec) : S.biblio.push(rec);
  if (htmlOn())
    try {
      const h = { id: R.id, name: rec.name, date: R.date, code: htmlCode() },
        j = S.html.findIndex(x => x.id === R.id);
      j >= 0 ? (S.html[j] = h) : S.html.push(h);
    } catch (e) {}
  htmlRegenYears([...new Set([String(recDt(R).date || '').slice(0, 4), oy].filter(Boolean))], R.id);
  return rec;
}
/* notifications : visibles 10 secondes, quelle que soit leur origine */
{
  const hm = document.getElementById && document.getElementById('hmsg');
  if (hm && window.MutationObserver) {
    let nt;
    new MutationObserver(() => {
      clearTimeout(nt);
      if (hm.textContent)
        nt = setTimeout(() => {
          hm.textContent = '';
          hm.className = '';
        }, 10000);
    }).observe(hm, { childList: true, characterData: true, subtree: true });
  }
}
let HT;
/* notification en haut de l'écran (#hmsg) : même message pour le bouton « Sauvegarder » et la sauvegarde automatique */
function saveNote(r) {
  const m = $('#hmsg');
  if (!m) return;
  const t = new Date().toLocaleTimeString(LOCS[LANG]);
  m.className = r === 'ok' ? 'ok' : 'err';
  m.textContent =
    r === 'ok'
      ? '✔ Tout est enregistré dans ' + dbName() + ' — ' + t
      : '⚠ Non enregistré dans la base : ' + why();
  clearTimeout(HT);
  if (r === 'ok')
    HT = setTimeout(() => {
      if (!/^✔ Tout est enregistré/.test(m.textContent)) return;
      m.textContent = '';
      m.className = '';
    }, 10000);
}
function saveAll() {
  const rec = upsertRecipe(),
    m = $('#hmsg');
  if (m) {
    m.className = '';
    m.textContent = '…';
  }
  return persist().then(saveNote);
}
/* sauvegarde automatique : écrit la base puis affiche la notification comme après un clic sur « Sauvegarder » (une erreur n'est annoncée que si la base était jusque-là synchronisée) */
/* 6.14.25 : recette en cours déjà présente dans la bibliothèque (copie d'une recette importée…) → sa fiche suit les modifications
   (sauvegarde automatique, ouverture de la bibliothèque), sans attendre un clic sur « Sauvegarder » */
function biblioSync() {
  if (BRSW) return;
  const R = S.kv && S.kv.recipe;
  if (R && R.id && !R.imp && (S.biblio || []).some(x => x.id === R.id)) upsertRecipe();
}
async function autoPersist() {
  biblioSync();
  const prev = PST,
    r = await persist(),
    cur = ($('#hmsg') || {}).textContent || '';
  /* ne remplace pas un autre message affiché (récapitulatif d'import, etc.) */
  if ((r === 'ok' || prev === 'ok') && (!cur || /^(✔ Tout est enregistré|⚠ Non enregistré dans la base|…)/.test(cur))) saveNote(r);
  return r;
}
function biblio() {
  const names = (k, arr) =>
    [
      ...new Set(
        arr
          .map(x => {
            const d = find(k, x.n);
            return d ? d.name : x.n;
          })
          .filter(Boolean)
      )
    ].join(', ');
  let L = S.biblio.map((r, i) => {
    let c = { og: 0, fg: 0, ibu: 0, ebc: 0, abv: 0 };
    try {
      withRec(r, () => {
        c = compute();
      });
    } catch (e) {}
    if (r.est) c = { ...c, ...Object.fromEntries(Object.entries(r.est).filter(([k, v]) => v != null)) };
    return {
      i,
      r,
      c,
      name: r.name || '',
      brasseur: r.brasseur || '',
      embou: brOf(r.id).length ? 1 : 0,
      style: r.style || '',
      og: c.og,
      fg: c.fg,
      ibu: c.ibu,
      ebc: c.ebc,
      abv: c.abv,
      malts: names('malts', r.recipe.malts || []),
      hops: names('hops', r.recipe.hops || []),
      yeasts: names('yeasts', r.recipe.yeasts || [])
    };
  });
  if (!SORT.biblio) SORT.biblio = { c: 'name', d: 1 };
  const so = SORT.biblio;
  {
    const num = ['embou', 'og', 'fg', 'ibu', 'ebc', 'abv'].includes(so.c);
    L.sort(
      (a, b) =>
        so.d *
        (num
          ? (+a[so.c] || 0) - (+b[so.c] || 0)
          : String(a[so.c]).localeCompare(String(b[so.c]), 'fr', { numeric: true, sensitivity: 'base' }))
    );
  }
  const BFC = ['name', 'brasseur', 'embou', 'style', 'og', 'fg', 'ibu', 'ebc', 'abv', 'malts', 'hops', 'yeasts'],
    BFN = BIBNUM,
    bfs = x => ({
      name: x.name,
      brasseur: x.brasseur,
      embou: x.embou ? 'oui' : 'non',
      style: x.style,
      og: dN(x.og),
      fg: dN(x.fg),
      ibu: nf(x.ibu, 1),
      ebc: cN(x.ebc),
      abv: nf(x.abv, 1),
      malts: x.malts,
      hops: x.hops,
      yeasts: x.yeasts
    }),
    tot = L.length,
    fa = Object.entries(FLT.biblio || {}).filter(([, v]) => v !== '');
  const bfYes = ['1', 'o', 'ou', 'oui', 'y', 'yes', 'true', 'vrai', 'x', '✔', '✓'],
    bfNo = ['0', 'n', 'no', 'non', 'false', 'faux', '-'];
  if (fa.length)
    L = L.filter(x => {
      const o = bfs(x);
      return fa.every(([c, v]) => {
        if (c === 'embou') {
          const q = nrm(v).trim();
          return bfYes.includes(q) ? !!x.embou : bfNo.includes(q) ? !x.embou : true;
        }
        /* 6.14.22 : colonnes de nombres = mêmes expressions que les bases (numFilter), valeur à la précision affichée */
        if (BFN[c] !== undefined) {
          const f = numFilter(v);
          if (f) return isFinite(+x[c]) && x[c] !== '' && x[c] != null && f(+bibV(c, x[c]).toFixed(bibDec(c)));
        }
        return nrm(o[c]).includes(nrm(v));
      });
    });
  {
    const sig = JSON.stringify([FLT.biblio, SORT.biblio]);
    if (PG.bsig !== sig) {
      PG.bsig = sig;
      PG.biblio = 0;
    }
  }
  const cv = S.kv.equip.bview === 'cards',
    paged = !cv && L.length > PGSZ;
  if (paged) PG.biblio = Math.max(0, Math.min(PG.biblio || 0, Math.ceil(L.length / PGSZ) - 1));
  const LV = paged ? L.slice(PG.biblio * PGSZ, (PG.biblio + 1) * PGSZ) : L;
  const cut = t => `<td class="cut">${t ? `<div class="cutv" title="${esc(t)}">${hh(t)}</div>` : ''}</td>`;
  const rows = LV.map(
    ({ i, r, c }) =>
      `<tr tabindex="-1"><td class="nm">${hh(r.name)}</td><td><input class="bxb" data-bbr="${i}" value="${esc(r.brasseur || (r.imp ? '-' : ''))}"${r.imp ? ' readonly tabindex="-1"' : ''} placeholder="–" title="${r.imp ? 'Recette importée : non modifiable' : 'Nom du brasseur'}"></td><td class="ckc">${brOk(r.id)}</td><td>${hh(r.style)}</td><td>${dN(c.og)}</td><td>${dN(c.fg)}</td><td>${nf(c.ibu, 1)}</td><td>${cN(c.ebc)}</td><td>${nf(c.abv, 1)}</td>${cut(names('malts', r.recipe.malts || []))}${cut(names('hops', r.recipe.hops || []))}${cut(names('yeasts', r.recipe.yeasts || []))}<td class="act"><span class="acts"><span class="as"><button class="pen" data-bview="${i}" title="Consulter la recette (lecture seule)">👁</button></span><span class="as">${r.imp ? '' : `<button class="pen" data-bedit="${i}" title="Modifier : ouvrir dans la conception">✎</button>`}</span><span class="as">${bxNeedRel(r) ? bxRelBtn(i) : ''}</span><span class="as"><button class="pen" data-bcopy="${i}" title="Copier la recette (pour la modifier)">📄</button></span><span class="as"><button class="pen" data-bexp="${i}" title="Exporter la recette (PDF, beer.xml, BeerJSON)">${ic('fexport')}</button></span>${DB && DB.net ? '' : `<span class="as"><button class="pen" data-bmail="${i}" title="Envoyer la recette par mail (PDF, beer.xml, BeerJSON)">${ic('mail')}</button></span>`}<span class="as"><button class="x" data-bdel="${i}" title="Supprimer">✕</button></span></span></td></tr>`
  ).join('');
  const BFL = {
      name: 'Nom',
      brasseur: 'Brasseur',
      embou: 'Réalisé',
      style: 'Style',
      og: uPlato() ? 'DI (°P)' : 'DI',
      fg: uPlato() ? 'DF (°P)' : 'DF',
      ibu: 'IBU',
      ebc: UN('col'),
      abv: 'ABV %',
      malts: 'Malts',
      hops: 'Houblons',
      yeasts: 'Levures'
    },
    /* 6.14.7 : filtre Style = même liste déroulante / autocomplétion que le style de la Conception (styApply, fddOpen) */
    bfi = c =>
      c === 'style'
        ? `<span class="fselr bfsty"><select class="ssel" hidden><option value=""></option>${S.styles.map(s => `<option${s.name === (FLT.biblio || {}).style ? ' selected' : ''}>${hh(s.name)}</option>`).join('')}</select><input class="fi sin" data-bf="style" data-ph="${esc(cv ? BFL.style : 'filtrer…')}" value="${esc((FLT.biblio || {}).style || '')}" placeholder="${cv ? BFL.style : 'filtrer…'}" title="Filtrer : ${BFL.style} — liste déroulante ou saisie avec autocomplétion (3 lettres min.)" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false"></span>`
        : `<input class="fi" data-bf="${c}" value="${esc((FLT.biblio || {})[c] || '')}" placeholder="${cv ? BFL[c] : 'filtrer…'}" title="${BFN[c] !== undefined ? esc(FNUMTIP) : `Filtrer : ${BFL[c]}${c === 'embou' ? ' (1 ou oui = coche verte ; 0 ou non = sans coche)' : ''}`}" autocomplete="off">`,
    bfx = `<button class="fx" id="bfclr" title="Effacer tous les filtres et revenir au tri par nom croissant"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M16.2 3.8l4 4a1.6 1.6 0 010 2.3L11 19.3H6.6L3.8 16.5a1.6 1.6 0 010-2.3l10.1-10.4a1.6 1.6 0 012.3 0z"/><path d="M8.5 9.3l6.2 6.2M10.5 19.3H21"/></svg></button>`,
    bfRow = `<tr class="flt"><th>${bfi('name')}</th><th>${bfi('brasseur')}</th><th class="ckc">${bfi('embou')}</th><th>${bfi('style')}</th><th>${bfi('og')}</th><th>${bfi('fg')}</th><th>${bfi('ibu')}</th><th>${bfi('ebc')}</th><th>${bfi('abv')}</th><th>${bfi('malts')}</th><th>${bfi('hops')}</th><th>${bfi('yeasts')}</th><th>${bfx}</th></tr>`,
    bfBar = `<div class="bflt noprint">${BFC.map(bfi).join('')}${bfx}</div>`;
  const th = (c, l, x) =>
    `<th class="srt${x || ''}" data-sort="${c}"${c === 'embou' ? ' title="Coche verte = recette brassée (au moins un brassin)"' : ''}>${l}${arrow('biblio', c)}</th>`;
  main.innerHTML = `<div class="panel" style="margin:10px 12px"><h3>Bibliothèque de recettes (${fa.length ? L.length + ' / ' : ''}${S.biblio.length})<span class="vwc"><button id="bview" title="Basculer entre la vue liste et la vue cartes">${cv ? '☰ Vue liste' : '▦ Vue cartes'}</button>${cv && bxLandOk() ? `<button id="bland" class="thsw blsw${S.kv.equip.bland ? ' dark' : ''}" role="switch" aria-checked="${S.kv.equip.bland ? 'true' : 'false'}" title="${S.kv.equip.bland ? 'Passer les cartes en portrait' : 'Passer les cartes en paysage'}"><span class="thk"></span>${ic('paysage').replace('<svg class="', '<svg class="thmo ')}${ic('portrait').replace('<svg class="', '<svg class="thsu ')}</button>` : ''}</span><label class="btn">Import beer.xml<input type="file" id="bximp" accept=".xml,.beerxml,text/xml" multiple hidden></label><label class="btn" title="Importer une recette depuis un PDF (Brewfather, BeerSmith)">Import PDF<input type="file" id="pdfimp" accept=".pdf,application/pdf" multiple hidden></label></h3>${cv ? bxCards(L, bfBar) : ''}<div class="scr"${cv ? ' style="display:none"' : ''}><table class="db lib"><colgroup><col class="c-nm"><col class="c-br"><col class="c-ok"><col class="c-st"><col class="c-n"><col class="c-n"><col class="c-n"><col class="c-n"><col class="c-n"><col class="c-l"><col class="c-l"><col class="c-l"><col></colgroup>${cv ? '' : bfRow}<tr class="hd">${th('name', 'Nom')}${th('brasseur', 'Brasseur')}${th('embou', 'Réalisé', ' ckc')}${th('style', 'Style')}${th('og', BFL.og)}${th('fg', BFL.fg)}${th('ibu', 'IBU')}${th('ebc', BFL.ebc)}${th('abv', 'ABV %')}${th('malts', 'Malts')}${th('hops', 'Houblons')}${th('yeasts', 'Levures')}<th></th></tr>${rows || '<tr><td colspan="13" style="padding:18px;color:var(--m)">' + (fa.length ? 'Aucune recette ne correspond aux filtres.' : 'Aucune recette enregistrée. Utilisez « Sauvegarder » (en haut à droite) : la recette en cours de conception est ajoutée à la bibliothèque.') + '</td></tr>'}</table></div>${paged ? `<div class="pager noprint">${pgBar('biblio', L.length)}</div>` : ''}</div>`;
  bxScrollInit();
  if (paged) pgFill(main.querySelector('table.lib'), LV.length);
  {
    const bv = $('#bview');
    if (bv)
      bv.onclick = () => {
        S.kv.equip.bview = cv ? 'list' : 'cards';
        save();
        biblio();
      };
    const imf = (id, fn) => {
      const im = $(id);
      if (im)
        im.onchange = async e => {
          const fl = [...e.target.files];
          e.target.value = '';
          if (!fl.length) return;
          const r = await fn(fl),
            m = $('#hmsg'),
            ad = Object.values(r.added).reduce((a, b) => a + b, 0);
          const msg =
            (r.ok.length
              ? '✔ ' +
                r.ok.length +
                ' recette(s) importée(s) (lecture seule)' +
                (ad ? ' — ' + ad + ' ingrédient(s) inconnu(s) ajouté(s) aux bibliothèques' : '') +
                (r.relinked ? ' — ' + r.relinked + ' ingrédient(s) relié(s)' : '') +
                (r.unk && r.unk.length && r.relinked === undefined
                  ? ' — ' +
                    r.unk.length +
                    ' ingrédient(s) inconnu(s) conservé(s) en texte (non ajoutés aux bibliothèques) : ' +
                    r.unk.join(', ')
                  : '') +
                ((r.idx || []).some(i => S.biblio[i] && bxUnres(S.biblio[i].recipe).length)
                  ? ' — ingrédients encore absents : icône ↻ pour refaire la correspondance'
                  : '')
              : '') + (r.errs.length ? (r.ok.length ? ' · ' : '') + '⚠ ' + r.errs.join(' ; ') : '');
          biblio();
          const m2 = $('#hmsg');
          if (m2) {
            m2.className = r.errs.length && !r.ok.length ? 'err' : 'ok';
            m2.textContent = msg;
          }
        };
    };
    imf('#bximp', bxImport);
    imf('#pdfimp', pdImport);
  }
  main.querySelectorAll('th[data-sort]').forEach(
    h =>
      (h.onclick = () => {
        const c = h.dataset.sort;
        SORT.biblio = { c, d: SORT.biblio && SORT.biblio.c === c && SORT.biblio.d === 1 ? -1 : 1 };
        biblio();
      })
  );
}
SCR.html[1] = htmlScreen;
SCR.sheet[1] = sheetScreen;
/* 6.7.0 (revu en 6.7.1) : écran Conception — double-clic sur le titre d'une section (h3) = la replier ou la déplier, elle
   seule ; double-clic sur le titre d'un radar (h4 de #radars) = toute la ligne des radars. Une section repliée ne garde que
   son titre (suivi d'un chevron) et son trait jaune, sur la même largeur. Clés mémorisées dans S.kv.equip.folds :
   « h3:<titre français d'origine> » ou « radars » ; réappliquées après chaque rendu (observateur sur #main). */
const foldKey = h => {
  if (h.closest('#radars')) return 'radars';
  let t = '';
  for (const n of h.childNodes) if (n.nodeType === 3) t += n.__o !== undefined ? n.__o : n.data;
  return 'h3:' + (t.replace(/\s+/g, ' ').trim() || (h.textContent || '').trim());
};
const foldTitles = () => (CURSCR === 'conception' ? [...document.querySelectorAll('#main .panel > h3, #main #radars .panel > h4')] : []);
function foldApply() {
  const F = (S.kv && S.kv.equip && S.kv.equip.folds) || [];
  foldTitles().forEach(h => {
    const on = F.includes(foldKey(h)),
      p = h.parentElement;
    if (p.classList.contains('fold') !== on) p.classList.toggle('fold', on);
    let c = h.querySelector(':scope > .foldc');
    if (on && !c) {
      c = document.createElement('span');
      c.className = 'foldc';
      c.innerHTML = ic('down');
      /* 6.10.1 : juste après le titre (et son <small>), avant les boutons ou éléments alignés à droite */
      const b = [...h.children].find(x => x.tagName === 'BUTTON' || (x.tagName === 'SPAN' && !x.classList.contains('ic')));
      h.insertBefore(c, b || null);
    } else if (!on && c) c.remove();
    /* 6.14.4 : œil au bout du titre d'une section repliée (pas les radars) → fenêtre des valeurs en lecture seule */
    let ey = h.querySelector(':scope > .foldeye');
    if (on && !ey && h.tagName === 'H3') {
      ey = document.createElement('button');
      ey.type = 'button';
      ey.className = 'foldeye';
      ey.title = noIc(tx('Afficher les valeurs de la section'));
      ey.setAttribute('aria-label', ey.title);
      ey.innerHTML = ic('eye');
      h.appendChild(ey);
    } else if (!on && ey) ey.remove();
    if (!h.title) h.title = noIc(tx(h.closest('#radars') ? 'Double-clic : replier / déplier la ligne des radars' : 'Double-clic : replier / déplier la section'));
  });
}
document.addEventListener('dblclick', e => {
  const h = e.target.closest && e.target.closest('#main .panel > h3, #main #radars .panel > h4');
  if (!h || CURSCR !== 'conception' || e.target.closest('button, input, select, label, a')) return;
  const E = S.kv.equip,
    k = foldKey(h);
  E.folds = (E.folds || []).filter(x => x === 'radars' || x.startsWith('h3:')) /* clés 6.7.0 sans préfixe : abandonnées */;
  if (E.folds.includes(k)) E.folds = E.folds.filter(x => x !== k);
  else E.folds.push(k);
  getSelection && getSelection().removeAllRanges();
  foldApply();
  save();
});
let foldQ = false;
new MutationObserver(() => {
  if (foldQ) return;
  foldQ = true;
  queueMicrotask(() => {
    foldQ = false;
    foldApply();
  });
}).observe(document.getElementById('main'), { childList: true, subtree: true });
/* 6.14.4 : fenêtre « œil » d'une section repliée — accrochée au bouton, valeurs en lecture seule, fermée au clic en dehors
   (ou Échap, ou nouveau clic sur l'œil). Bilan : pastilles (nom au-dessus, valeur dans le carré) ; Malts, Houblons,
   Levures : tableaux de la fiche de la Bibliothèque (rvRows) ; Paliers : courbe de la feuille de brassage ; autres
   sections : copie de leur contenu, champs remplacés par leur valeur, boutons retirés, tableaux au style de la fiche. */
function foldBody(p) {
  const R = S.kv.recipe;
  let c = null;
  try {
    c = compute();
  } catch (e) {}
  const T = rvRows(R, c || {});
  if (p.querySelector('#bilan') && c)
    return `<div class="fvks">${bilanRows(R, c)
      .map(([l, v, a, b, d]) => `<div class="fvk"><span>${l}</span><div class="rvk"><b>${isFinite(v) ? (d === 3 ? dF(v) : nf(v, d)) : '–'}</b></div></div>`)
      .join('')}</div>`;
  if (p.querySelector('[data-add="malts"]')) return T.malts.length ? rvT(['#', 'Malt', '%', 'Poids'], T.malts) : '';
  if (p.querySelector('[data-add="hops"]'))
    return T.hops.length ? rvT(['#', 'Houblon', 'Poids', 'Utilisation', 'Temps', 'IBU'], T.hops) : '';
  if (p.querySelector('[data-add="yeasts"]')) return T.ys.length ? rvT(['Levure', 'Quantité'], T.ys) : '';
  if (p.querySelector('[data-madd]')) return `<div class="curve">${curveSvg(60)}</div>`;
  const k = p.cloneNode(true);
  k.querySelectorAll(':scope > h3, :scope > h4, button, datalist, [hidden], script').forEach(x => x.remove());
  k.querySelectorAll('[style*="display:none"], [style*="display: none"]').forEach(x => x.remove());
  k.querySelectorAll('select').forEach(x => {
    const o = x.options[x.selectedIndex];
    x.replaceWith(document.createTextNode(o ? o.textContent : ''));
  });
  k.querySelectorAll('input, textarea').forEach(x => {
    const t = x.type === 'checkbox' || x.type === 'radio' ? (x.checked ? '✔' : '') : x.value;
    x.replaceWith(document.createTextNode(t));
  });
  k.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
  k.querySelectorAll('td.xc').forEach(x => x.remove());
  k.querySelectorAll('tr').forEach(tr => {
    const l = tr.lastElementChild;
    if (l && l.tagName === 'TH' && !l.textContent.trim()) l.remove();
  });
  k.querySelectorAll('td.pc, td.un').forEach(x => x.classList.add('r'));
  k.querySelectorAll('table').forEach(t => t.classList.add('rvt'));
  return k.innerHTML.trim() && k.textContent.trim() ? k.innerHTML : '';
}
function foldPopClose() {
  const o = document.querySelector('.foldpop');
  if (o) o.remove();
  document.querySelectorAll('.foldblur').forEach(x => x.remove());
  document.removeEventListener('mousedown', foldPopOut, true);
  document.removeEventListener('keydown', foldPopKey, true);
}
function foldPopOut(e) {
  if (!e.target.closest('.foldpop') && !e.target.closest('.foldeye')) foldPopClose();
}
function foldPopKey(e) {
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    foldPopClose();
  }
}
function foldPop(b) {
  const was = document.querySelector('.foldpop');
  const same = was && was.__b === b;
  foldPopClose();
  if (same) return;
  const p = b.closest('.panel'),
    h = b.parentElement.cloneNode(true);
  h.querySelectorAll('button, .foldc, span:not(.ic)').forEach(x => x.remove());
  const body = foldBody(p);
  const d = document.createElement('div');
  d.className = 'foldpop noprint';
  d.setAttribute('role', 'dialog');
  d.__b = b;
  d.innerHTML = `<div class="fph">${h.innerHTML}</div>${body || `<p class="fpe">${tx('Aucune valeur')}</p>`}`;
  /* 6.14.5 : fond de l'écran flouté derrière la fenêtre (un clic dessus la ferme) */
  const bl = document.createElement('div');
  bl.className = 'foldblur noprint';
  document.body.appendChild(bl);
  document.body.appendChild(d);
  const r = b.getBoundingClientRect(),
    w = d.offsetWidth,
    ht = d.offsetHeight,
    ft = (document.getElementById('foot') || { offsetHeight: 0 }).offsetHeight,
    below = innerHeight - ft - r.bottom - 12,
    above = r.top - 70;
  d.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + scrollX + 'px';
  /* au-dessus du bouton quand la place manque en dessous (pied de page fixe compris) */
  d.style.top = (ht > below && above > below ? Math.max(8, r.top - ht - 6) : r.bottom + 6) + scrollY + 'px';
  if (ht > Math.max(below, above)) d.style.maxHeight = Math.max(below, above) + 'px';
  document.addEventListener('mousedown', foldPopOut, true);
  document.addEventListener('keydown', foldPopKey, true);
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('#main .panel.fold > h3 > .foldeye');
  if (b) {
    clearTimeout(foldHoverT);
    foldPop(b);
  }
});
/* 6.14.5 : survol de l'œil pendant 1 s = ouverture de la fenêtre (comme un clic) */
let foldHoverT = 0;
document.addEventListener('mouseover', e => {
  const b = e.target.closest && e.target.closest('#main .panel.fold > h3 > .foldeye');
  if (!b || b.contains(e.relatedTarget)) return;
  clearTimeout(foldHoverT);
  foldHoverT = setTimeout(() => {
    const o = document.querySelector('.foldpop');
    if (b.isConnected && b.matches(':hover') && !(o && o.__b === b)) foldPop(b);
  }, 1000);
});
document.addEventListener('mouseout', e => {
  const b = e.target.closest && e.target.closest('.foldeye');
  if (b && !b.contains(e.relatedTarget)) clearTimeout(foldHoverT);
});
/* 6.9.0 : styles sans fourchette (styles « spéciaux » BJCP : 21B, 27, 28…34) — la valeur basse manquante
   prend la plus basse de tous les styles, la valeur haute manquante la plus haute ; écrit une fois dans la base (styfix2) */
function styleFix() {
  const E = S.kv && S.kv.equip;
  if (!E || E.styfix2 || !Array.isArray(S.styles) || !S.styles.length) return false;
  const has = v => v !== null && v !== undefined && v !== '' && !isNaN(+v);
  let n = 0;
  for (const [lo, hi] of [
    ['og_min', 'og_max'],
    ['ibu_min', 'ibu_max'],
    ['srm_min', 'srm_max'],
    ['fg_min', 'fg_max'],
    ['abv_min', 'abv_max']
  ]) {
    const L = S.styles.filter(x => has(x[lo])).map(x => +x[lo]),
      H = S.styles.filter(x => has(x[hi])).map(x => +x[hi]);
    if (!L.length || !H.length) continue;
    const mn = Math.min(...L),
      mx = Math.max(...H);
    S.styles.forEach(x => {
      if (!has(x[lo])) (x[lo] = mn), n++;
      if (!has(x[hi])) (x[hi] = mx), n++;
    });
  }
  E.styfix1 = E.styfix2 = 1;
  return true;
}
/* 6.9.0 : ＋ Nouvelle recette — malts, houblons et levure tirés au hasard dans les bases : un malt de base (EBC ≤ 10)
   et deux autres malts, deux houblons (amérisant 60 min, aromatique 10 min), une levure ; les quantités sont ensuite
   ajustées aux cibles par le calcul. Seuls les composants utilisables (potentiel, alpha connus) sont tirés. */
function newRandom(R) {
  const pick = (a, n) => {
      const c = a.slice(),
        out = [];
      while (c.length && out.length < n) out.push(c.splice(Math.floor(Math.random() * c.length), 1)[0]);
      return out;
    },
    ok = (o, k) => o && o.name && +o[k] > 0,
    M = (S.malts || []).filter(m => ok(m, 'potentiel')),
    base = pick(M.filter(m => +m.ebc > 0 && +m.ebc <= 10), 1),
    others = pick(
      M.filter(m => !base.includes(m)),
      2
    ),
    H = pick(
      (S.hops || []).filter(h => ok(h, 'alpha_min') || ok(h, 'alpha_max')),
      2
    ),
    Y = pick(
      (S.yeasts || []).filter(y => y && y.name),
      1
    );
  if (base.length || others.length)
    R.malts = [...base, ...others].map((m, i) => ({ n: m.name, g: [5000, 400, 200][i] || 200 }));
  if (H.length) R.hops = H.map((h, i) => ({ n: h.name, g: i ? 20 : 25, use: 'Ébullition', t: i ? 10 : 60 }));
  if (Y.length) R.yeasts = [{ n: Y[0].name, g: 2 }];
}
/* écran affiché (réaffiché au changement de langue : les valeurs traduites par tx() dans les champs ne le sont pas par le DOM) */
let CURSCR = 'conception';
/* menu replié derrière le bouton ☰ (#navtog), refermé au choix d'un écran — petits écrans en 6.14.20, toutes largeurs depuis la 6.14.35 */
function navOpen(on) {
  const h = document.querySelector('header'),
    b = document.getElementById('navtog');
  if (!h || !b) return;
  h.classList.toggle('navopen', on);
  b.setAttribute('aria-expanded', on ? 'true' : 'false');
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('#navtog');
  if (b) {
    if (!b.firstChild) b.innerHTML = ic('menu');
    navOpen(!document.querySelector('header').classList.contains('navopen'));
  } else if (document.querySelector('header.navopen') && !e.target.closest('#nav')) navOpen(false);
});
function show(s) {
  navOpen(false);
  {
    const b = document.getElementById('navtog');
    if (b && !b.firstChild) b.innerHTML = ic('menu');
  }
  newRowDrop();
  /* 6.16.0 : quitter la fiche d'un brassin (sauf vers sa feuille / ses étiquettes) rend la recette en cours */
  if (BRKEEP) BRKEEP = false;
  else if (s !== 'brassin') brUnuse();
  CURSCR = s;
  bxUnlock();
  /* 6.15.6 : une icône devant chaque ligne du menu ; « Documentation » écrit après son icône */
  $('#nav').innerHTML = Object.entries(SCR)
      .filter(([k]) => k !== 'brassin' && (k !== 'html' || htmlOn()))
    .map(
      ([k, [l]]) =>
        `<button data-s="${k}"${k === 'doc' ? ` class="navdoc${k === s ? ' on' : ''}"` : k === s ? ' class="on"' : ''}>${ic(NAVIC[k])}<span>${l}</span></button>`
    )
    .join('');
  applyTheme();
  const pg = document.getElementById('pgstyle');
  if (pg && s !== 'labels' && s !== 'sheet') pg.remove();
  if (s === 'biblio') biblioSync();
  SCR[s][1]();
  if (READY) ratioWarn();
}
/* ＋ Nouvelle recette (6.14.26 : aussi après la suppression de la recette en cours dans la Bibliothèque) */
function newRecipe() {
  const D = defaults().recipe;
  delete D.id;
  D.date = '' /* 6.7.0 : date de brassage à saisir (sa saisie déduit le stock) */;
  D.ogT = S.kv.equip.ogT || D.ogT;
  D.ibuT = S.kv.equip.ibuT || D.ibuT;
  S.kv.equip.ratio = +S.kv.equip.ratioD || 3 /* ratio d’empâtage par défaut (Paramètres) */;
  S.kv.recipe = D;
  S.kv.equip.courses = [] /* nouvelle recette : liste de courses réinitialisée */;
  if (S.kv.equip.autoFill) newRandom(D);
  else {
    D.malts = [];
    D.hops = [];
    D.yeasts = [];
    D.ings = [];
  }
  ensureMash();
  if (CURSCR === 'conception') conception();
  /* puis ajustement aux cibles (DI, IBU), comme le bouton Calculer */
  if (D.malts.length && D.hops.length) adjust();
  else save();
}
document.addEventListener('click', async e => {
  const d = e.target.dataset,
    R = S.kv && S.kv.recipe;
  if (d.s) show(d.s);
  else if (e.target.id === 'calc') adjust();
  else if (e.target.closest && e.target.closest('#brew')) brNew();
  else if (e.target.id === 'dbsave' || e.target.id === 'dbst' || (e.target.closest && e.target.closest('.hw'))) saveAll();
  else if (e.target.id === 'newrec') newRecipe();
  else if (d.bview !== undefined) {
    rvOpen(+d.bview);
  } else if (d.bedit !== undefined) {
    bxOpen(S.biblio[+d.bedit]);
  } else if (d.bcopy !== undefined) {
    bxCopy(S.biblio[+d.bcopy]);
  } else if (d.bcopycur !== undefined) {
    const b = S.biblio.find(x => x.id === R.id);
    if (b) bxCopy(b);
  } else if (d.bdel !== undefined) {
    const b = S.biblio[+d.bdel];
    if (
      await bcAsk('Supprimer définitivement la recette « ' + b.name + ' » ?', {
        title: 'Supprimer la recette',
        ok: 'Supprimer',
        danger: 1
      })
    ) {
      S.biblio.splice(+d.bdel, 1);
      S.html = S.html.filter(x => x.id !== b.id);
      /* 6.14.26 : recette en cours supprimée → nouvelle recette (sinon « Sauvegarder » la remettait dans la Bibliothèque) ;
         suppression écrite tout de suite dans la base (sauf sauvegarde automatique désactivée) */
      if (R && R.id === b.id) newRecipe();
      saveNow();
      biblio();
    }
  } else if (d.al) {
    S[d.al].push(
      {
        eau: { name: '', l: 0 },
        elec: { name: '', w: 0, min: 0 },
        consl: { name: '', q: 1 },
        proc: { name: '', ph: 'Après ébullition', type: 'Perte', l: 0 }
      }[d.al]
    );
    params();
    save();
  } else if (d.dl) {
    S[d.dl].splice(+d.i, 1);
    params();
    save();
  } else if (d.madd) {
    ensureMash();
    const L = S.kv.recipe.mash,
      cold = d.madd === 'froid',
      f = L.findIndex(r => r.cold),
      at = cold || f < 0 ? L.length : f;
    L.splice(at, 0, { k: 'Palier', t: '', m: '', role: '', ...(cold ? { cold: 1 } : {}) });
    conception();
    save();
    /* 6.14.17 : la ligne ajoutée s'ouvre en modification (champs en lecture seule sinon) */
    const b = document.querySelector(`[data-med="${at}"]`);
    if (b) mashEdit(b.closest('tr'), true);
  } else if (d.mdel !== undefined) {
    ensureMash();
    S.kv.recipe.mash.splice(+d.mdel, 1);
    conception();
    save();
  } else if (d.mm) {
    ensureMash();
    const [i, m] = d.mm.split(':'),
      L = S.kv.recipe.mash,
      j = +i + +m;
    /* 6.16.41 : une ligne reste dans sa phase (à chaud ou à froid) */
    if (j >= 0 && j < L.length && !L[+i].cold === !L[j].cold) {
      [L[+i], L[j]] = [L[j], L[+i]];
      conception();
      save();
    }
  } else if (d.padd !== undefined) {
    const L = ensureProc()[+d.padd].rows;
    L.push({ k: 'x' + Date.now(), n: '' });
    params();
    save();
    procOpen(`tr[data-prow="${d.padd}:${L.length - 1}"]`);
  } else if (d.phadd) {
    const P = ensureProc();
    P.push({ n: 'Phase ' + (P.length + 1), rows: [] });
    params();
    save();
    procOpen(`table[data-phase="${P.length - 1}"] tr.phr`);
  } else if (d.pdel !== undefined) {
    const [a, i] = d.pdel.split(':'),
      P = ensureProc();
    if (i !== undefined) {
      if ((P[+a].rows[+i] || {}).k === 'sucre') return; /* 6.15.35 : étape « Ajout de sucre » non supprimable */
      P[+a].rows.splice(+i, 1);
    }
    else {
      /* phase entière : confirmation si elle contient des étapes */
      if (
        P[+a].rows.length &&
        !(await bcAsk('Supprimer cette phase et toutes ses étapes ?', { title: 'Supprimer la phase', ok: 'Supprimer' }))
      )
        return;
      P.splice(+a, 1);
    }
    params();
    save();
  } else if (d.pm) {
    /* ▲ / ▼ : en tête ou en fin de phase, l’étape passe dans la phase voisine */
    const [a, i, m] = d.pm.split(':').map(Number),
      P = ensureProc(),
      L = P[a].rows,
      j = i + m;
    if (j >= 0 && j < L.length) [L[i], L[j]] = [L[j], L[i]];
    else if (P[a + m]) {
      const r = L.splice(i, 1)[0];
      if (m < 0) P[a + m].rows.push(r);
      else P[a + m].rows.unshift(r);
    } else return;
    params();
    save();
  } else if (d.phm) {
    const [a, m] = d.phm.split(':').map(Number),
      P = ensureProc();
    if (!P[a + m]) return;
    [P[a], P[a + m]] = [P[a + m], P[a]];
    params();
    save();
  } else if (d.pzero) {
    if (
      await bcAsk('Rétablir les lignes par défaut du tableau Process ?', {
        title: 'Rétablir le tableau',
        ok: 'Rétablir'
      })
    ) {
      S.kv.equip.proc3 = clone(PDEF);
      params();
      save();
    }
  } else if (d.wadd) {
    R.water = R.water || [];
    R.water.push({ n: '', p: R.water.length ? 0 : 100, l: 0 });
    wnorm();
    conception();
    save();
  } else if (d.sclr !== undefined) {
    /* 6.15.25 : gomme au bout d'une ligne de sel = champ vidé */
    R.sels = R.sels || {};
    delete R.sels[d.sclr];
    const f = $(`[data-sa="${d.sclr}"]`);
    if (f) f.value = '';
    fillMin();
    refresh();
    save();
  } else if (d.wdel !== undefined) {
    R.water.splice(+d.wdel, 1);
    wnorm();
    conception();
    save();
  } else if (d.add) {
    pclr(d.add);
    R[d.add].push(d.add === 'hops' ? { n: '', g: 0, use: 'Ébullition', t: 60 } : { n: '', g: 0 });
    conception();
    save();
  } else if (d.cart) {
    const r0 = (R[d.cart] || [])[+d.i];
    if (r0) courAddItem(d.cart, r0.n, false, true);
  } else if (d.cartd) {
    const o0 = S[d.cartd][+d.i];
    if (o0) courAddItem(d.cartd, o0.name, true);
  } else if (d.cdel !== undefined) {
    const c0 = courList()[+d.cdel];
    /* article retiré à la main : pas remis automatiquement tant que la recette épuise encore son stock */
    if (c0 && R) R.courNo = [...new Set([...(R.courNo || []), c0.t + '|' + c0.n])];
    courList().splice(+d.cdel, 1);
    save();
    courRefresh();
  } else if (e.target.id === 'cpp') {
    coursesPrint();
  } else if (d.del) {
    pclr(d.del);
    R[d.del].splice(+d.i, 1);
    conception();
    save();
  }
});
document.addEventListener('focusout', e => {
  if (e.target.dataset && e.target.dataset.pr !== undefined) setTimeout(updParams, 0);
});
document.addEventListener('input', e => {
  const t = e.target,
    d = t.dataset,
    R = S.kv.recipe;
  if (d.fc !== undefined) {
    fltInput(t);
    return;
  }
  if (d.rs !== undefined) {
    const E = S.kv.equip;
    E.rsel = E.rsel || {};
    const v = t.value.trim(),
      q = v.toLowerCase(),
      L = o => String(lab(d.rs, o));
    $('#dl-rs').innerHTML =
      q.length >= 3
        ? S[d.rs]
            .filter(o => L(o).toLowerCase().includes(q))
            .slice(0, 15)
            .map(o => `<option value="${esc(L(o))}">`)
            .join('')
        : '';
    const hit = v ? S[d.rs].find(o => L(o).toLowerCase() === q) : null;
    if (v && !hit) return;
    const a = rvSel(d.rs);
    a[+d.rx] = hit ? L(hit) : '';
    E.rsel[d.rs] = a;
    drawRv(d.rs);
    save();
    return;
  }
  if (d.wf !== undefined) {
    const x = R.water[+d.wi];
    if (d.wf === 'n') {
      x.n = t.value;
      const v = t.value.toLowerCase();
      $('#dl-eaux').innerHTML =
        v.length >= 3
          ? S.eaux
              .filter(y => String(y.name).toLowerCase().includes(v))
              .slice(0, 15)
              .map(y => `<option value="${esc(y.name)}">`)
              .join('')
          : '';
    } else if (d.wf === 'l') {
      x.l = Math.max(0, vIn(parseFloat(t.value) || 0));
      wnorm();
    } else x.p = Math.max(0, parseFloat(t.value) || 0);
    fillMin();
    refresh();
    save();
    return;
  }
  if (d.ap !== undefined) {
    R.acid = R.acid || {};
    R.acid[d.ap] = t.value === '' ? '' : +t.value;
    /* curseur et champ de la part du lactique : l'un suit l'autre */
    document.querySelectorAll(`[data-ap="${d.ap}"]`).forEach(x => x !== t && (x.value = t.value));
    fillMin();
    refresh();
    save();
    return;
  }
  if (d.sa !== undefined) {
    R.sels = R.sels || {};
    R.sels[d.sa] = Math.max(0, +gIn(parseFloat(t.value) || 0) || 0);
    fillMin();
    refresh();
    save();
    return;
  }
  if (d.r) {
    if (d.r === 'sacc') {
      R.sacc = t.value;
      save();
      return;
    }
    if (d.r === 'notes') {
      R.notes = t.value;
      const m = $('#notesp');
      if (m) m.textContent = t.value;
      save();
      return;
    }
    /* 6.5.0 : la date d’embouteillage ne peut pas précéder la date de brassage (saisie refusée, valeur rétablie) */
    if (d.r === 'embou' || d.r === 'date') {
      const em = d.r === 'embou' ? t.value : R.embou,
        br = d.r === 'date' ? t.value : R.date;
      if (em && br && em < br) {
        t.value = R[d.r] || '';
        notify(
          'embou',
          d.r === 'embou'
            ? '⚠ La date d’embouteillage ne peut pas être antérieure à la date de brassage.'
            : '⚠ La date de brassage ne peut pas être postérieure à la date d’embouteillage.',
          'err'
        );
        return;
      }
      const ie = document.querySelector('input[data-r="embou"]');
      if (ie) ie.min = br || '';
    }
    /* 6.9.0 : DI cible / IBU cible saisies — le curseur du bilan suit la cible (sans recalcul) ; la recette est
       recalculée au relâchement (événement change : flèches relâchées, Entrée, sortie du champ) */
    if (d.r === 'ogT' || d.r === 'ibuT') {
      const v = d.r === 'ogT' ? dIn(parseFloat(t.value)) : parseFloat(t.value);
      if (!isNaN(v)) {
        R[d.r] = v;
        tgtCursor(d.r === 'ogT' ? 'og' : 'ibu', v);
      }
      save();
      return;
    }
    R[d.r] = ['ogT', 'ibuT'].includes(d.r)
      ? parseFloat(t.value)
      : ['sucre', 'tcarbo'].includes(d.r)
        ? t.value === ''
          ? ''
          : d.r === 'tcarbo'
            ? tIn(parseFloat(t.value))
            : parseFloat(t.value)
        : t.value;
    /* 6.7.0 : la date de brassage renseignée déduit les composants du stock (une fois) ; effacée, elle les remet */
    if (d.r === 'date') {
      let sm = '';
      if (R.date && !R.stk) sm = stockOut(R) + ' composant(s) déduit(s) du stock';
      else if (!R.date && R.stk) {
        sm = R.stk.length + ' composant(s) remis en stock';
        stockBack(R);
      }
      if (sm) notify('stock', '✔ Brassage : ' + sm, 'ok');
      /* 6.9.0 : la recette est enregistrée (bibliothèque + base) dès que la date de brassage change */
      refresh();
      saveAll();
      return;
    }
    /* la date d’embouteillage fait toujours apparaître l’analyse organoleptique du brassin */
    if (d.r === 'embou') {
      const o = $('#orga');
      if (o) o.hidden = !R.embou;
    }
    refresh();
    save();
  } else if (d.o) {
    R.org = R.org || {};
    let v = t.value;
    if (d.o.startsWith('s_') && v !== '') {
      const m = (ORG.find(x => 's_' + x[0] === d.o) || [0, 0, 99])[2];
      v = Math.max(0, Math.min(m, parseFloat(v) || 0));
    }
    if ((d.o === 'di' || d.o === 'df') && v !== '' && !isNaN(parseFloat(v))) v = String(dIn(parseFloat(v)));
    R.org[d.o] = v;
    updOrg();
    save();
  } else if (d.e) {
    S.kv.equip[d.e] = d.e === 'name' ? t.value : eIn(d.e, parseFloat(t.value) || 0);
    refresh();
    updParams();
    save();
  } else if (d.w) {
    const E = S.kv.equip;
    E.w = E.w || {};
    if (t.value.trim() === '') delete E.w[d.w];
    else E.w[d.w] = UVK[d.w] ? uvIn(d.w, parseFloat(t.value) || 0) : parseFloat(t.value) || 0;
    updWater();
    save();
  } else if (d.c2 || d.cv) {
    c2Input(t); /* 6.16.12 : outils (outils.js) */
  } else if (d.calc) {
    const E = S.kv.equip;
    E.calc = E.calc || {};
    if (t.value.trim() === '') delete E.calc[d.calc];
    else E.calc[d.calc] = /t$/.test(d.calc) ? tIn(parseFloat(t.value) || 0) : vIn(parseFloat(t.value) || 0);
    updCalc();
    save();
  } else if (d.cf) {
    S.kv.equip.coef[d.cf] = Math.max(0, parseFloat(t.value) || 0);
    save();
  } else if (d.pr !== undefined) {
    const row = ensureProc()[+d.pr].rows[+d.i];
    if (t.value.trim() === '') delete row[d.pf];
    else row[d.pf] = Math.max(0, vIn(parseFloat(t.value) || 0));
    updParams();
    save();
  } else if (d.pn !== undefined) {
    ensureProc()[+d.pn].rows[+d.i].n = t.value.trim();
    save();
  } else if (d.phn !== undefined) {
    ensureProc()[+d.phn].n = t.value.trim();
    save();
  } else if (d.ls) {
    S.proc[d.i][d.ls] = t.value;
    updParams();
    save();
  } else if (d.ln) {
    S[d.ln][d.i][d.lf] = d.lf === 'name' ? t.value : Math.max(0, parseFloat(t.value) || 0);
    updParams();
    save();
  } else if (d.mi !== undefined) {
    R.mash[d.mi][d.mf] =
      d.mf === 'k'
        ? t.value
        : t.value === ''
          ? ''
          : d.mf === 't' /* 6.15.1 : température saisie dans l'unité choisie */
            ? Math.max(0, tIn(parseFloat(t.value) || 0))
            : Math.max(0, parseFloat(t.value) || 0);
    /* 6.15.19 : la durée d'ébullition change les IBU (First Wort) et l'alerte des houblons en Ébullition : recalcul */
    if (R.mash[d.mi].role === 'boil') refresh();
    save();
  } else if (d.t) {
    let nv = num(t.value);
    if (AR.includes(d.c) && typeof nv === 'number') nv = Math.min(5, Math.max(0, nv));
    if (/^prix/.test(d.c) && (nv === '' || nv == null || nv !== nv)) {
      nv = 0; /* prix vide → 0 */
      t.value = '0';
    }
    S[d.t][d.i][d.c] = ucIn(d.t, d.c, nv);
    if (d.c === 'stock' || (d.t === 'eaux' && d.c === 'type')) updCart();
    if (d.t === 'malts' && d.c === 'potentiel') {
      recalcMalts();
      ['ppg', 'b46'].forEach(c => {
        const el = document.querySelector(`input[data-t="malts"][data-i="${d.i}"][data-c="${c}"]`);
        if (el) el.value = S.malts[d.i][c];
      });
    }
    save();
  } else if (d.f === 'p') {
    const a = R[d.k];
    R.pm = R.pm || {};
    if (PFRESH[d.k] || R.pm[d.k] == null) {
      const T0 = a.reduce((s, x) => s + (+x.g || 0), 0);
      R.pm[d.k] = T0 || (d.k === 'malts' ? Math.round(wIn('kg') * 1000) : 0);
      a.forEach(x => (x.p = 0));
      PFRESH[d.k] = false;
    }
    const T = R.pm[d.k];
    a[+d.i].p = Math.max(0, parseFloat(t.value) || 0);
    a.forEach(x => {
      x.g = d.k === 'malts' ? Math.round((T * x.p) / 100) : Math.round(((T * x.p) / 100) * 10) / 10;
    });
    document.querySelectorAll(`.rin[data-k="${d.k}"][data-f="g"]`).forEach(el => {
      const i = +el.dataset.i;
      el.value = rgFld(d.k, a[i].g);
    });
    refresh();
    save();
  } else if (d.f) {
    const r = R[d.k][d.i];
    let v = t.value;
    if (d.f === 'n') {
      const mix = false /* 6.15.32 : sections Ingrédients et Consommables séparées */,
        dl = $('#dl-' + d.k);
      if (dl)
        dl.innerHTML =
          v.length >= 3
            ? (mix ? ['ings', 'conso'] : [d.k])
                .flatMap(kk => S[kk].filter(x => !x.sys && lab(kk, x).toLowerCase().includes(v.toLowerCase())).map(x => lab(kk, x)))
                .slice(0, 15)
                .map(n => `<option value="${esc(n)}">`)
                .join('')
            : '';
    } else if (d.f !== 'use' && d.f !== 'u' && d.f !== 'tw') {
      v = Math.max(0, parseFloat(v) || 0);
      if (d.f === 'g' && d.k !== 'yeasts' && d.k !== 'conso') v = rgIn(d.k, v);
      else if (d.k === 'yeasts' || d.f === 't') v = Math.floor(v);
    }
    if (d.f === 'tw') v = t.value.trim() === '' ? '' : Math.min(100, Math.max(0, tIn(parseFloat(t.value) || 0)));
    r[d.f] = v;
    if (d.f === 'g') pclr(d.k);
    refresh();
    save();
  }
});
/* 6.10.4 : style de la Conception — liste déroulante (tous les styles au focus) ou saisie avec autocomplétion
   (à partir de 3 lettres, 15 propositions au plus), même liste que les polices des étiquettes (fddOpen, labels.js) ;
   le <select data-r="style"> caché reste la source de la valeur. Saisie inconnue : style précédent rétabli. */
const stySel = i => i.parentNode.querySelector('select.ssel');
/* filtre Style de la Bibliothèque (6.14.7) : appliqué quand un style est choisi (ou effacé) */
document.addEventListener('input', e => {
  const s = e.target;
  if (!s || !s.matches || !s.matches('.bfsty select.ssel')) return;
  FLT.biblio = FLT.biblio || {};
  FLT.biblio.style = s.value;
  biblio();
});
const styText = s => (s.options[s.selectedIndex] || {}).textContent || '';
function styApply(i) {
  const s = stySel(i),
    v = nrm(i.value.trim());
  /* filtre Style de la Bibliothèque : champ vidé = plus de filtre ; Échap = filtre inchangé */
  if (i.dataset.bf && !v) {
    if (i.dataset.esc) delete i.dataset.esc;
    else if (s.value) {
      s.value = '';
      s.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    i.value = styText(s);
    return;
  }
  let o = null;
  if (v) {
    const op = [...s.options];
    o = op.find(x => nrm(x.textContent) === v) || null;
    if (!o && v.length >= 3) {
      const st = op.filter(x => nrm(x.textContent).startsWith(v)),
        inc = op.filter(x => nrm(x.textContent).includes(v));
      o = st.length === 1 ? st[0] : inc.length === 1 ? inc[0] : null;
    }
  }
  if (o && s.value !== o.value) {
    s.value = o.value;
    s.dispatchEvent(new Event('input', { bubbles: true }));
  }
  i.value = styText(s);
}
document.addEventListener('focusin', e => {
  const i = e.target;
  if (!i.classList || !i.classList.contains('sin')) return;
  /* champ vidé au focus : la liste propose tous les styles (la valeur actuelle reste en filigrane) */
  i.placeholder = i.value || tx('Choisir ou saisir un style…');
  i.value = '';
  fddOpen(i);
});
document.addEventListener('input', e => {
  const i = e.target;
  if (i.classList && i.classList.contains('sin')) fddOpen(i);
});
document.addEventListener('focusout', e => {
  const i = e.target;
  if (!i.classList || !i.classList.contains('sin')) return;
  if (FDD && FDD.i === i) fddClose();
  styApply(i);
  if (i.isConnected) i.placeholder = i.dataset.ph ? tx(i.dataset.ph) : tx('Choisir ou saisir un style…');
});
document.addEventListener('keydown', e => {
  const i = e.target;
  if (!i.classList || !i.classList.contains('sin')) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!FDD) fddOpen(i);
    fddMove(e.key === 'ArrowDown' ? 1 : -1);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (FDD && FDD.opts.length && (FDD.moved || FDD.opts.length === 1)) fddPick(FDD.moved ? FDD.k : 0);
    else i.blur();
  } else if (e.key === 'Escape') {
    fddClose();
    i.value = '';
    if (i.dataset.bf) i.dataset.esc = '1';
    i.blur();
  }
});
document.addEventListener('focusin', e => {
  const d = e.target.dataset;
  if (d && d.wf === 'l' && WMODE === 'p') {
    WMODE = 'g';
    fillMin();
  } else if (d && d.wf === 'p' && WMODE === 'g') {
    WMODE = 'p';
    fillMin();
  }
  if (!d || !PMODE[d.k]) return;
  const k = d.k;
  if (d.f === 'p' && PMODE[k] !== 'p') {
    PMODE[k] = 'p';
    PFRESH[k] = true;
    setRO(k);
  } else if (d.f === 'g' && PMODE[k] === 'p') {
    pclr(k);
    setRO(k);
    refresh();
  }
});
document.addEventListener('change', e => {
  const d = e.target.dataset;
  if (d.cq !== undefined) {
    const c = courList()[+d.cq];
    if (c) {
      c.q = Math.max(0, cQIn(c.t, +e.target.value || 0));
      c.r = { manuel: c.q };
      save();
      const x = $('#cpx' + d.cq),
        t = $('#ctot');
      if (x) x.textContent = nf(courPrice(c), 2);
      if (t) t.textContent = nf(courTot(), 2);
      courWarn();
    }
    return;
  }
  if (d.f === 'p') {
    PFORCE = true;
    refresh();
    PFORCE = false;
    return;
  }
  if (d.f === 'n' && (d.k === 'ings' || d.k === 'conso')) {
    const R = S.kv.recipe,
      r = R[d.k][+d.i],
      inI = !!find('ings', r.n),
      inC = !!find('conso', r.n),
      to = inI && !inC ? 'ings' : inC && !inI ? 'conso' : d.k;
    if (to !== d.k) {
      R[d.k].splice(+d.i, 1);
      R[to].push(r);
      conception();
      save();
    }
    return;
  }
  if (d.f && d.f !== 'n' && d.f !== 'use' && d.f !== 'u') {
    const x = S.kv.recipe[d.k][d.i][d.f];
    e.target.value = d.f === 'g' ? rgFld(d.k, x) : x;
  }
});
window.onerror = (m, u, l) => {
  main.innerHTML = '<div class="panel" style="margin:12px"><h3>Erreur</h3>' + m + ' (ligne ' + l + ')</div>';
};
load()
  .catch(e => {
    console.error(e);
    seed();
  })
  .then(() => {
    ensureMash();
    recalcMalts();
    if (styleFix()) save();
    show('conception') /* au lancement : toujours l'écran de conception */;
  });

window.addEventListener &&
  window.addEventListener('resize', () => {
    refresh();
    const r = $('#rview');
    if (r) {
      const t = Object.keys(RK).find(k => document.querySelector(`[data-rs="${k}"]`));
      if (t) drawRv(t);
    }
  });

window.addEventListener('resize', () => {
  clearTimeout(window._rz);
  window._rz = setTimeout(() => {
    if (document.getElementById('radars') && typeof refresh === 'function')
      try {
        refresh();
      } catch (e) {}
  }, 200);
});
/* radar plein écran (clic) */
(function () {
  if (typeof document === 'undefined') return;
  const close = () => {
    const o = document.getElementById('rzoom');
    if (o) o.remove();
  };
  const open = sv => {
    close();
    const c = sv.cloneNode(true);
    if (!c.getAttribute('viewBox'))
      c.setAttribute('viewBox', `0 0 ${sv.getAttribute('width')} ${sv.getAttribute('height')}`);
    c.removeAttribute('width');
    c.removeAttribute('height');
    const o = document.createElement('div');
    o.id = 'rzoom';
    o.appendChild(c);
    const pe = (sv.closest('.rbox') || sv).parentElement,
      lg = pe && pe.querySelector('.rleg');
    if (lg) o.appendChild(lg.cloneNode(true));
    const x = document.createElement('button');
    x.textContent = '✕';
    o.appendChild(x);
    o.onclick = close;
    document.body.appendChild(o);
    /* polices proportionnées à l'écran : taille finale ≈ 1,1 % de la largeur de la fenêtre (11 à 16 px), quel que soit le zoom du SVG */
    const fit = () => {
      if (!o.isConnected) {
        window.removeEventListener('resize', fit);
        return;
      }
      const vb = (c.getAttribute('viewBox') || '').split(/[ ,]+/).map(Number),
        k = (c.getBoundingClientRect().width || 1) / (vb[2] || 1),
        px = Math.max(11, Math.min(16, innerWidth * 0.011));
      c.querySelectorAll('text').forEach(t => (t.style.fontSize = (px / k).toFixed(2) + 'px'));
    };
    fit();
    window.addEventListener('resize', fit);
  };
  document.addEventListener('click', e => {
    const sv = e.target.closest && e.target.closest('svg');
    if (!sv || !(sv.querySelector('polygon.rg') || sv.classList.contains('yf')) || sv.closest('#rzoom')) return;
    open(sv);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') close();
  });
})();
/* v3.23 — export PNG des radars */
function pngBtns(root) {
  if (!root) return;
  root.querySelectorAll('svg').forEach(sv => {
    if (!sv.querySelector('polygon.rg') || sv.closest('.rbox') || sv.closest('#rzoom')) return;
    const b = document.createElement('div');
    b.className = 'rbox';
    sv.parentNode.insertBefore(b, sv);
    b.appendChild(sv);
    const w = document.createElement('div');
    w.className = 'rbtns';
    w.innerHTML =
      '<button class="rpng" data-bg="dark" title="Exporter ce radar en PNG (fond sombre)">PNG</button><button class="rpng lt" data-bg="light" title="Exporter ce radar en PNG (fond clair)">PNG</button>';
    b.appendChild(w);
  });
}
function radarPng(box, light) {
  const sv = box.querySelector('svg');
  if (!sv) return;
  const vb = (sv.getAttribute('viewBox') || '').split(/[ ,]+/).map(Number),
    W = vb[2] || +sv.getAttribute('width'),
    H = vb[3] || +sv.getAttribute('height');
  const c = sv.cloneNode(true),
    src = [sv, ...sv.querySelectorAll('*')],
    dst = [c, ...c.querySelectorAll('*')],
    P = [
      'fill',
      'fill-opacity',
      'stroke',
      'stroke-width',
      'stroke-opacity',
      'font-size',
      'font-family',
      'font-weight',
      'text-anchor',
      'opacity'
    ];
  src.forEach((e, i) => {
    const cs = getComputedStyle(e);
    P.forEach(q => {
      const v = cs.getPropertyValue(q);
      if (v) dst[i].style.setProperty(q, v);
    });
    dst[i].style.removeProperty('filter');
  });
  if (light)
    dst.forEach(d => {
      const k = d.getAttribute('class') || '';
      if (k === 'rl' || k === 'rn') d.style.setProperty('fill', '#222');
      else if (k === 'g') d.style.setProperty('stroke', '#c5c9d0');
      else if (/\brg\b/.test(k)) {
        d.style.setProperty('stroke', '#c5c9d0');
        d.style.setProperty('fill', /\bout\b/.test(k) ? 'rgba(0,0,0,.04)' : 'none');
      } else if (d.tagName === 'circle') d.style.setProperty('stroke', '#fff');
      if (d.tagName === 'tspan' && k === '') d.style.setProperty('fill', d.getAttribute('fill') || '#222');
    });
  c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  c.setAttribute('width', W);
  c.setAttribute('height', H);
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('width', W);
  bg.setAttribute('height', H);
  bg.setAttribute('fill', light ? '#ffffff' : '#161a20');
  c.insertBefore(bg, c.firstChild);
  const pe = box.parentElement,
    leg = [...(pe.querySelector('.rleg') || { querySelectorAll: () => [] }).querySelectorAll('span')].map(x => ({
      t: x.textContent.trim(),
      c: x.querySelector('i').style.background
    })),
    ttl = (pe.querySelector('h4') || {}).textContent || '';
  const img = new Image();
  img.onload = () => {
    const sc = 2,
      LH = leg.length ? 30 : 0,
      T = ttl ? 30 : 0,
      cv = document.createElement('canvas');
    cv.width = W * sc;
    cv.height = (H + LH + T) * sc;
    const g = cv.getContext('2d');
    g.scale(sc, sc);
    g.fillStyle = light ? '#ffffff' : '#161a20';
    g.fillRect(0, 0, W, H + LH + T);
    if (ttl) {
      g.fillStyle = light ? '#222' : '#e8eaed';
      g.font = '600 16px sans-serif';
      g.textAlign = 'center';
      g.fillText(ttl, W / 2, 21);
    }
    g.drawImage(img, 0, T, W, H);
    if (leg.length) {
      g.font = '13px sans-serif';
      g.textAlign = 'left';
      const ws = leg.map(l => g.measureText(l.t).width + 26);
      let x = Math.max(8, (W - ws.reduce((a, b) => a + b, 0)) / 2);
      leg.forEach((l, i) => {
        g.fillStyle = l.c;
        g.beginPath();
        g.arc(x + 5, T + H + 14, 5, 0, 7);
        g.fill();
        g.fillStyle = light ? '#222' : '#e8eaed';
        g.fillText(l.t, x + 15, T + H + 19);
        x += ws[i];
      });
    }
    cv.toBlob(b => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download =
        'radar_' +
        (light ? 'clair_' : '') +
        (ttl || leg.map(l => l.t).join('_') || 'selection').replace(/[^\w\-]+/g, '_').slice(0, 60) +
        '.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, 'image/png');
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c));
}
if (typeof document !== 'undefined')
  document.addEventListener(
    'click',
    e => {
      const b = e.target.closest && e.target.closest('button.rpng');
      if (b) {
        e.stopPropagation();
        radarPng(b.closest('.rbox'), b.dataset.bg === 'light');
      }
    },
    true
  );

/* v3.28 — valeurs calculées (ex-cyan) affichées dans des inputs en lecture seule */
(function () {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  const conv = root =>
    root.querySelectorAll('.pc:not(.cvd)').forEach(el => {
      if (el.closest('tr.sum,tr.exp,.shpage,.lblmain,#article,#rzoom,svg')) return;
      const v = el.textContent,
        i = document.createElement('input');
      i.readOnly = true;
      i.tabIndex = -1;
      i.className = 'cv';
      i.value = v;
      el.classList.add('cvd');
      el.textContent = '';
      el.appendChild(i);
      Object.defineProperty(el, 'textContent', {
        configurable: true,
        get() {
          return i.value;
        },
        set(x) {
          i.value = x == null ? '' : x;
        }
      });
    });
  const m = document.getElementById('main');
  if (!m) return;
  new MutationObserver(() => conv(m)).observe(m, { childList: true, subtree: true });
  conv(m);
})();

/* v3.29 — infobulles des champs en lecture seule (apparition après 0,5 s) */
(function () {
  if (typeof document === 'undefined') return;
  const WT = {
    v0: 'Volume d’empâtage = poids des grains × ratio eau/grain + volume mort sous le panier.',
    ret: 'Eau retenue par les grains = poids des grains × rétention d’eau (L/kg).',
    vpre: 'Volume pré-rinçage = eau d’empâtage − eau retenue par les grains.',
    vpreT:
      'Volume pré-ébullition cible = volume de moût ÷ (1 − contraction) + évaporation × durée d’ébullition + pertes de fond de cuve.',
    rincN: 'Eau de rinçage = volume pré-ébullition − volume pré-rinçage disponible.',
    tot: 'Eau totale = somme des « Ajouts » du Process (empâtage, volume mort, rinçage, resucrage, ajouts personnalisés).',
    pts: 'Points de sucre = poids des grains × potentiel (L°/kg) × efficacité ÷ 100.',
    hot: 'Volume à chaud = volume dans le fermenteur + pertes de fond de cuve (trub).',
    cold: 'Volume de moût froid final = volume post-ébullition (champ repris du calcul).',
    d1: 'Densité = 1 + (points de sucre ÷ volume pré-rinçage) ÷ 1000.',
    d2: 'Densité = 1 + (points de sucre ÷ volume pré-ébullition) ÷ 1000.',
    d3: 'Densité = 1 + (points de sucre ÷ volume post-ébullition) ÷ 1000.',
    d4: 'DI = 1 + (points de sucre ÷ volume de moût cible) ÷ 1000.',
    vgr: 'Eau d’empâtage + volume occupé par les grains (poids ÷ occupation L/kg). Ne doit pas dépasser « Volume maxi empâtage + malt dans la cuve » (Contraintes & températures) : sinon le champ passe en rouge.',
    rinc: 'Eau de rinçage = volume pré-ébullition − volume pré-rinçage.',
    vpreb: 'Volume pré-ébullition = volume post-ébullition + évaporation × durée d’ébullition.',
    vpost: 'Volume post-ébullition = volume dans le fermenteur + pertes de fond de cuve.',
    vferm: 'Volume dans le fermenteur = volume de moût froid × (1 + contraction).',
    vcold: 'Volume de moût froid = volume cible.',
    mg: 'Volume de moût en fermenteur = volume à embouteiller (Conception) + perte au fond du fermenteur − resucrage.',
    vtr: 'Transfert = volume de moût cible − perte au fond du fermenteur.',
    vres: 'Volume resucré = volume transféré + resucrage.',
    vbot: 'Volume en bouteille = volume de la cuve de resucrage.'
  };
  const SEC = ['V', 'D', 'T'],
    au = k =>
      k === 'init'
        ? tLab('(température du premier palier − température initiale) ÷ chauffe (°C/min).')
        : k === 'rinse'
          ? '(température du palier Rinçage / Recirculation − température initiale) ÷ chauffe × (volume d’eau de rinçage ÷ volume d’eau d’empâtage).'
          : /^r:/.test(k || '')
            ? tLab('(température du palier − température de la ligne précédente) ÷ chauffe (°C/min).')
            : 'Durée de la ligne correspondante du tableau « Paliers » de la Conception.';
  const CS = {
    malts: 'poids (kg) × prix/kg de la bibliothèque',
    hops: 'poids (g) × prix/g de la bibliothèque',
    yeasts: 'nombre de sachets × prix/sachet de la bibliothèque',
    ings: 'poids (g) × prix/g de la bibliothèque',
    conso: 'quantité × prix de la bibliothèque'
  };
  const ID = [
    [
      /^ya/,
      'Atténuation apparente de la levure (moyenne min–max de la bibliothèque) ; avec plusieurs levures, moyenne des levures.'
    ],
    [
      /^yf/,
      'Floculation de la levure (moyenne min–max de la bibliothèque) ; avec plusieurs levures, moyenne des levures.'
    ],
    [/^pv-/, 'Volume cumulé = volume de la ligne précédente − pertes + ajouts de la ligne.'],
    [
      /^pd-/,
      'Densité = 1 + (points de sucre extraits ÷ volume cumulé de la ligne) ÷ 1000 ; « - » avant l’ajout des grains.'
    ],
    [/^sa-\w+-\w+$/, 'Apport de ce sel (mg/L) = grammes × teneur de l’ion (mg par g dans 1 L) ÷ volume d’eau (empâtage + rinçage).'],
    [/^wph0$/, 'pH estimé sans acide (modèle EZ Water) = pH des malts en eau distillée + effet de l’alcalinité résiduelle de l’eau (épaisseur de la maische comprise).'],
    [/^wac-(lac|pho)$/, 'Volume d’acide pour amener toute l’eau (empâtage + rinçage) au pH cible, selon la part de chaque acide.'],
    [/^wpho-p$/, 'Part de l’acide phosphorique = 100 − part de l’acide lactique.'],
    [/^pk\d+$/, 'kWh = puissance (W) ÷ 1000 × durée (min) ÷ 60.'],
    [/^ec\d+$/, 'Coût = kWh × prix du kWh.'],
    [/^pe\d+$/, 'Coût = volume (L) ÷ 1000 × prix du m³.'],
    [/^cc\d+$/, 'Coût = quantité × prix du consommable (bibliothèque).'],
    [/^ib\d+$/, 'IBU (Tinseth) apportés par ce houblon : poids, α %, usage, durée et coefficient d’utilisation.'],
    [/^al\d+$/, 'α moyen = (α min + α max) ÷ 2 du houblon (bibliothèque).'],
    [/^pab$/, 'Absorption des drêches = poids des malts × absorption (L/kg).'],
    [/^pev$/, 'Évaporation = taux (L/h) × durée d’ébullition (h).'],
    [/^o-abv$/, 'ABV réel = (DI mesurée − DF mesurée) × 131,25.'],
    [/^calc-t$/, 'Température du mélange : (V chaud × T chaud + V froid × T froid) ÷ (V chaud + V froid) ; liquide froid à 0 °C ou moins = glace : (V chaud × T chaud − V glace × (80 + 0,5 × |T glace|)) ÷ volume total.'],
    [/^w-v0$/, 'Eau d’empâtage = poids des malts × ratio d’empâtage (L/kg) + volume mort.'],
    [/^w-vm$/, 'Eau d’empâtage + poids des malts (1 kg de malt ≈ 1 L).'],
    [/^w-rinc$/, 'Eau de rinçage nécessaire (calcul des volumes d’eau, écran Paramètres).'],
    [/^r-res$/, 'CO₂ déjà dissous dans la bière à la température saisie.'],
    [/^r-vb$/, 'Volume embouteillé = volume du moût − pertes + resucrage.'],
    [/^wrat$/, 'Ratio = sulfates (SO₄) ÷ chlorures (Cl) du total de l’eau (mg/L).'],
    [/^wv-/, 'Apport = valeur (mg/L) de l’eau choisie × part de cette eau dans le total des litres.']
  ];
  function tip(el) {
    const pid = (el.closest('[id]') || {}).id || '',
      id = el.id || pid;
    if (el.dataset.tip) return el.dataset.tip;
    let m = /^cs-(\w+)-\d+$/.exec(id);
    if (m) return 'Coût = ' + (CS[m[1]] || 'quantité × prix unitaire') + '.';
    m = /^wo-(.)(\d+)$/.exec(id);
    if (m && typeof WOUT !== 'undefined') {
      const r = WOUT[SEC.indexOf(m[1])];
      const k = r && r[1][+m[2]] && r[1][+m[2]][0];
      if (k && WT[k]) return WT[k];
    }
    m = /^em(\d+)$/.exec(id);
    if (m && S.elec[+m[1]]) return 'Durée calculée : ' + au(S.elec[+m[1]].auto);
    for (const [r, t] of ID) if (r.test(id)) return t.replace('(Tinseth)', '(' + ibuF() + ')');
    if (el.closest('#costs')) return 'Total des coûts de cette catégorie pour la recette en cours.';
    if (/^cpx\d+$/.test(id)) return 'Estimation (' + cur() + ') = quantité à acheter × prix unitaire de la base.';
    if (el.closest('.mr')) {
      return el.classList.contains('nm')
        ? 'Sel ou acide ajouté automatiquement d’après « Eau & minéraux ».'
        : 'Quantité (g) : sel saisi, ou acide calculé (ml × densité) dans « Eau & minéraux ».';
    }
    if (el.closest('tr.ea'))
      return el.classList.contains('nm')
        ? 'Désignation fixe : ligne automatique.'
        : 'Durée calculée : ' + au((S.elec[+(el.id || 'em0').replace('em', '')] || {}).auto);
    if (el.dataset.wf === 'l')
      return 'Litres = quantité totale d’eau nécessaire × % de cette eau ÷ total des %.';
    if (el.dataset.wf === 'p') return '% = litres de cette eau ÷ total des litres saisis.';
    if (el.dataset.k && el.dataset.f === 'g')
      return 'Poids calculé d’après les pourcentages saisis (ressaisir un poids pour repasser en mode poids).';
    if (el.dataset.k && el.dataset.f === 'p')
      return 'Pourcentage calculé d’après les poids saisis (ressaisir un % pour repasser en mode %).';
    const w = el.dataset.w,
      e = el.dataset.e;
    if (w === 'kg') return 'Poids total des malts de la recette (écran Conception).';
    if (w === 'duree') return 'Durée d’ébullition des paliers d’empâtage (Conception), en minutes.';
    if (e === 'ratio' || w === 'ratio') return 'Ratio eau/grain saisi dans l’écran Conception.';
    if (el.dataset.t && el.dataset.c === 'ppg') return 'PPG = potentiel (L°/kg) ÷ 8,345 (calculé).';
    if (el.dataset.t && el.dataset.c === 'b46') return 'B46 = potentiel (L°/kg) ÷ 383,6 (calculé).';
    if (el.dataset.t || el.closest('.ptab') || el.closest('.mtab')) return 'Lecture seule : cliquez sur ✎ en fin de ligne pour modifier.';
    return el.dataset.tip0 || 'Champ en lecture seule.';
  }
  window.roTip = tip;
  let tm = null,
    box = null,
    tipEl = null;
  const hide = () => {
    clearTimeout(tm);
    tm = null;
    tipEl = null;
    if (box) box.style.display = 'none';
  };
  document.addEventListener('mouseover', e => {
    const el = e.target.closest && e.target.closest('input[readonly]');
    if (!el || el === tipEl) return;
    hide();
    tipEl = el;
    if (el.title) {
      el.dataset.tip0 = el.title;
      el.removeAttribute('title');
    }
    tm = setTimeout(() => {
      if (!tipEl) return;
      let t;
      try {
        t = tip(tipEl);
      } catch (x) {
        t = 'Champ en lecture seule.';
      }
      if (!box) {
        box = document.createElement('div');
        box.id = 'rotip';
        document.body.appendChild(box);
      }
      box.textContent = t;
      box.style.display = 'block';
      const r = tipEl.getBoundingClientRect(),
        bw = box.offsetWidth,
        bh = box.offsetHeight;
      let x = Math.min(Math.max(6, r.left), innerWidth - bw - 6),
        y = r.bottom + 6;
      if (y + bh > innerHeight - 6) y = Math.max(6, r.top - bh - 6);
      box.style.left = x + 'px';
      box.style.top = y + 'px';
    }, 500);
  });
  document.addEventListener('mouseout', e => {
    if (tipEl && !(e.relatedTarget && tipEl.contains && tipEl.contains(e.relatedTarget))) hide();
  });
  ['scroll', 'mousedown', 'keydown'].forEach(n => document.addEventListener(n, hide, true));
})();

/* v3.33 — focus dans un champ modifiable : valeur précédente sélectionnée (la 1re frappe la remplace) */
(function () {
  if (typeof document === 'undefined') return;
  let fresh = null,
    dirty = false;
  const ok = el =>
    el &&
    el.tagName === 'INPUT' &&
    !(el.dataset && el.dataset.bf) &&
    !el.classList.contains('sin') &&
    !el.readOnly &&
    !el.disabled &&
    ![
      'checkbox',
      'radio',
      'file',
      'range',
      'color',
      'button',
      'submit',
      'reset',
      'date',
      'datetime-local',
      'time',
      'month',
      'week',
      'hidden'
    ].includes(el.type);
  const sel = el =>
    setTimeout(() => {
      if (!dirty && document.activeElement === el) {
        try {
          el.select();
        } catch (x) {}
      }
    }, 0);
  document.addEventListener('focusin', e => {
    const el = e.target;
    if (!ok(el)) return;
    fresh = el;
    dirty = false;
    try {
      el.select();
    } catch (x) {}
    sel(el);
  });
  document.addEventListener(
    'input',
    e => {
      if (e.target === fresh) dirty = true;
    },
    true
  );
  document.addEventListener(
    'keydown',
    e => {
      if (e.target === fresh && typeof e.key === 'string' && e.key.length === 1) dirty = true;
    },
    true
  );
  /* clic dans un champ DÉJÀ actif : le curseur se place où l'on clique (plus de re-sélection de tout le texte) ; seul le clic qui donne le focus sélectionne tout */
  let already = false;
  document.addEventListener(
    'mousedown',
    e => {
      already = !!(fresh && e.target === fresh && document.activeElement === fresh);
      if (already) dirty = true;
    },
    true
  );
  document.addEventListener(
    'mouseup',
    e => {
      if (already) {
        already = false;
        return;
      }
      if (fresh && e.target === fresh && !dirty) {
        e.preventDefault();
        try {
          fresh.select();
        } catch (x) {}
        sel(fresh);
      }
    },
    true
  );
})();

/* ===== Formules : dans n'importe quel champ, un texte commençant par « = » est calculé (ex. =3*(2+1,5)/4) =====
   champs numériques : la touche « = » (ou un collage « =… ») bascule le champ en texte le temps de la saisie ; le résultat est écrit à la validation (Entrée / sortie du champ)
   et propagé comme une saisie normale. Pas d'eval : petit analyseur (+ − × ÷ ^ ( ) % ; sqrt, abs, round ; virgule ou point décimal). */
(function () {
  function calc(src) {
    const t = String(src).replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/').replace(/,/g, '.');
    let i = 0;
    const err = () => {
      throw 0;
    };
    const num = () => {
      const m = /^\d*\.?\d+(?:e[+-]?\d+)?|^\d+\.?/i.exec(t.slice(i));
      if (!m) err();
      i += m[0].length;
      return parseFloat(m[0]);
    };
    const prim = () => {
      let v;
      if (t[i] === '(') {
        i++;
        v = ex();
        if (t[i] !== ')') err();
        i++;
      } else {
        const m = /^(sqrt|abs|round)\(/i.exec(t.slice(i));
        if (m) {
          i += m[0].length;
          const a = ex();
          if (t[i] !== ')') err();
          i++;
          v = { sqrt: Math.sqrt, abs: Math.abs, round: Math.round }[m[1].toLowerCase()](a);
        } else v = num();
      }
      while (t[i] === '%') {
        i++;
        v /= 100;
      }
      return v;
    };
    const un = () => {
      if (t[i] === '-') {
        i++;
        return -un();
      }
      if (t[i] === '+') {
        i++;
        return un();
      }
      return prim();
    };
    const pw = () => {
      const b = un();
      if (t[i] === '^') {
        i++;
        return Math.pow(b, pw());
      }
      return b;
    };
    const tm = () => {
      let v = pw();
      while (t[i] === '*' || t[i] === '/') {
        const o = t[i++],
          r = pw();
        v = o === '*' ? v * r : v / r;
      }
      return v;
    };
    const ex = () => {
      let v = tm();
      while (t[i] === '+' || t[i] === '-') {
        const o = t[i++],
          r = tm();
        v = o === '+' ? v + r : v - r;
      }
      return v;
    };
    try {
      const v = ex();
      if (i !== t.length || !isFinite(v)) return null;
      return parseFloat(v.toPrecision(12));
    } catch (e) {
      return null;
    }
  }
  window.fxCalc = calc;
  const isF = el =>
    el && el.tagName === 'INPUT' && (el.type === 'number' || el.type === 'text' || (el.dataset && el.dataset.fxT));
  function start(el, txt) {
    if (el.type === 'number') {
      el.dataset.fxT = 'number';
      el.dataset.fxPrev = el.value;
      el.type = 'text';
    }
    el.dataset.fx = '1';
    el.value = txt;
    try {
      el.setSelectionRange(txt.length, txt.length);
    } catch (x) {}
  }
  function done(el) {
    if (!el.dataset.fx) return;
    const num = el.dataset.fxT === 'number',
      v = el.value.trim();
    let r = null;
    if (v[0] === '=') r = calc(v.slice(1));
    delete el.dataset.fx;
    if (num) {
      el.type = 'number';
      delete el.dataset.fxT;
    }
    if (r === null) {
      el.value = num ? el.dataset.fxPrev || '' : v;
      el.classList.add('fxbad');
      setTimeout(() => el.classList.remove('fxbad'), 1200);
      el.title = 'Formule invalide : ' + v;
      if (!num && v[0] !== '=') return;
    } else el.value = String(r);
    delete el.dataset.fxPrev;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  document.addEventListener(
    'keydown',
    e => {
      const el = e.target;
      if (!isF(el) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        e.key === '=' &&
        !el.dataset.fx &&
        (el.type === 'number' || (el.type === 'text' && el.value === '')) &&
        !el.readOnly
      ) {
        e.preventDefault();
        start(el, '=');
        return;
      }
      if (el.dataset.fx && e.key === 'Enter') {
        done(el);
      }
    },
    true
  );
  document.addEventListener(
    'paste',
    e => {
      const el = e.target,
        t = ((e.clipboardData && e.clipboardData.getData('text')) || '').trim();
      if (el && el.tagName === 'INPUT' && el.type === 'number' && !el.readOnly && t[0] === '=') {
        e.preventDefault();
        start(el, t);
      }
    },
    true
  );
  /* texte déjà saisi sous la forme « =… » dans un champ texte (collage) : même traitement à la sortie */
  document.addEventListener(
    'input',
    e => {
      const el = e.target;
      if (!el || el.tagName !== 'INPUT') return;
      if (el.dataset.fx) {
        e.stopImmediatePropagation();
        return;
      }
      if (el.type === 'text' && el.value[0] === '=' && !el.readOnly && !el.list) {
        el.dataset.fx = '1';
        e.stopImmediatePropagation();
      }
    },
    true
  );
  document.addEventListener(
    'change',
    e => {
      if (e.target.dataset && e.target.dataset.fx) {
        e.stopImmediatePropagation();
        done(e.target);
      }
    },
    true
  );
  document.addEventListener(
    'focusout',
    e => {
      if (e.target.dataset && e.target.dataset.fx) done(e.target);
    },
    true
  );
})();
