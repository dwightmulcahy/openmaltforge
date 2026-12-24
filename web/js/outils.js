/* 6.16.12 : écran « Outils » (menu ☰) — cartes des catégories, puis écran des outils d'une catégorie avec un lien de
   retour (reprend les outils de Brewfather). Champs vides au départ, constantes par défaut en italique ; valeurs
   gardées en mémoire pour la session (C2, unités de base : SG, °C, L, kg, volumes de CO₂). Le mélange de températures
   (ex-Paramètres › Calculs) reste dans app.js (calcPanel / updCalc, valeurs dans S.kv.equip.calc). */
const C2 = {};
let OUTCAT = null;
/* nombre décimal d'un texte traduit : point en anglais (6.16.11) */
const decL = s => (LANG === 'en' ? s.replace(/(\d),(\d)/g, '$1.$2') : s);

/* ---- formules ---- */
/* densité finale corrigée d'après les Brix initial et actuel (Sean Terrill), Brix déjà divisés par le facteur */
const refrFg = (bi, bf) =>
  1 -
  0.0044993 * bi +
  0.011774 * bf +
  0.00027581 * bi * bi -
  0.0012717 * bf * bf -
  0.00000728 * bi ** 3 +
  0.000063293 * bf ** 3;
/* correction de température du densimètre (formule en °F) */
const hydroK = c => {
  const f = (c * 9) / 5 + 32;
  return 1.00130346 - 0.000134722124 * f + 0.00000204052596 * f * f - 0.00000000232820948 * f ** 3;
};
/* starter sur agitateur (modèle de Kai Troester / Braukaiser) : croissance en milliards par g d'extrait */
function starterVol(need, init, extL) {
  if (!(need > init) || !(extL > 0)) return 0;
  const tot = V => {
    const ext = extL * V,
      r = init / ext,
      g = r < 1.4 ? 1.4 : r <= 3.5 ? 2.33 - 0.67 * r : 0;
    return init + ext * g;
  };
  if (tot(100) < need) return NaN;
  let a = 0,
    b = 100;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (tot(m) >= need) b = m;
    else a = m;
  }
  return b;
}
/* pression de carbonatation forcée (psi), T en °F */
const carbPsi = (tf, v) =>
  -16.6999 - 0.0101059 * tf + 0.00116512 * tf * tf + 0.173354 * tf * v + 4.24267 * v - 0.0684226 * v * v;
const PLATO = sg => sgPlato(sg);

/* ---- catégories et outils ----
   champ : [clé, libellé, type, défaut, options] ; types : d densité, t température, v volume, k poids (kg), co CO₂,
   n nombre, s liste, c case, date ; résultat : [clé, libellé] ; c(v) → { clé: texte } */
const C2CATS = [
  ['gen', 'Général', 'calc', ['mix', 'abv', 'starter', 'refr', 'dens', 'hydro', 'carb', 'hopf']],
  ['brconv', 'Conversion de brassage', 'beer', ['cdens', 'ccol']],
  ['uconv', 'Conversion d’unités', 'scale', ['cvol', 'cpoids', 'ctemp', 'cpres']],
  ['mash', 'Empâtage', 'thermometer', ['strike', 'infus', 'tun']]
];
const C2PITCH = [
  ['0.35', 'Levure sèche, recommandation fabricant (0,35)'],
  ['0.5', 'Levure liquide, recommandation fabricant (0,5)'],
  ['0.75', 'Ale jusqu’à 1,060 (0,75)'],
  ['1', 'Ale au-delà de 1,060 (1)'],
  ['1.5', 'Lager jusqu’à 1,060 (1,5)'],
  ['2', 'Lager au-delà de 1,060 (2)']
];
const C2ADD = [
  ['384', 'Sucre de table'],
  ['350', 'Dextrose'],
  ['368', 'Extrait de malt sec'],
  ['300', 'Extrait de malt liquide']
];
const ok2 = x => x !== undefined && x !== null && isFinite(x);
const C2TOOLS = {
  mix: { t: 'Température d’un mélange' },
  abv: {
    t: 'Alcool / Atténuation / Calories',
    f: [
      ['og', 'Densité initiale (DI)', 'd'],
      ['fg', 'Densité finale (DF)', 'd']
    ],
    r: [
      ['abv', 'Alcool (% vol.)'],
      ['abw', 'Alcool massique (% masse)'],
      ['kcal', 'Énergie pour 100 mL (kcal)'],
      ['kj', 'Énergie pour 100 mL (kJ)'],
      ['carb', 'Glucides pour 100 mL (g)'],
      ['aa', 'Atténuation apparente (%)'],
      ['ra', 'Atténuation réelle (%)'],
      ['oe', 'Extrait original (°P)'],
      ['ae', 'Extrait apparent (°P)'],
      ['re', 'Extrait réel (°P)']
    ],
    c: v => {
      if (!(ok2(v.og) && ok2(v.fg))) return {};
      const oe = PLATO(v.og),
        ae = PLATO(v.fg),
        re = 0.1808 * oe + 0.8192 * ae,
        abw = (oe - re) / (2.0665 - 0.010665 * oe),
        carb = (re - 0.1) * v.fg,
        kcal = abw * v.fg * 7 + carb * 4;
      return {
        abv: nf((v.og - v.fg) * 131.25, 1),
        abw: nf(abw, 1),
        kcal: nf(kcal, 1),
        kj: nf(kcal * 4.184, 1),
        carb: nf(carb, 1),
        aa: nf(((oe - ae) / oe) * 100, 1),
        ra: nf(((oe - re) / oe) * 100, 1),
        oe: nf(oe, 2),
        ae: nf(ae, 2),
        re: nf(re, 2)
      };
    },
    n: 'Alcool : (DI − DF) × 131,25 ; extrait réel et alcool massique d’après Balling ; énergie : 7 kcal par g d’alcool, 4 kcal par g de glucides.'
  },
  starter: {
    t: 'Taux d’ensemencement / Starter de levure',
    f: [
      ['og', 'Densité initiale (DI)', 'd'],
      ['vol', 'Volume de moût (L)', 'v'],
      ['rate', 'Taux d’ensemencement (M cellules / mL / °P)', 's', '0.75', C2PITCH],
      [
        'type',
        'Type de levure',
        's',
        'liq',
        [
          ['liq', 'Liquide'],
          ['dry', 'Sèche']
        ]
      ],
      ['cpp', 'Milliards de cellules par paquet', 'n', v => (v.type === 'dry' ? 110 : 100)],
      ['via', 'Calculer la viabilité', 'c', false],
      ['date', 'Date de fabrication', 'date'],
      ['spk', 'Paquets pour le starter', 'n'],
      ['sg', 'Densité du starter', 'd', 1.036]
    ],
    r: [
      ['need', 'Cellules nécessaires (milliards)'],
      ['viab', 'Viabilité (%)'],
      ['pk', 'Paquets à utiliser'],
      ['dry', 'Levure sèche (g)'],
      ['svol', 'Volume de starter (L)'],
      ['dme', 'Extrait de malt sec du starter (g)'],
      ['scells', 'Cellules après le starter (milliards)']
    ],
    c: v => {
      if (!(ok2(v.og) && ok2(v.vol))) return {};
      const need = +v.rate * v.vol * 1000 * PLATO(v.og) * 0.001,
        days = v.via && v.date ? Math.max(0, (Date.now() - new Date(v.date).getTime()) / 86400000) : 0,
        viab = v.via && v.date ? Math.max(0, 97 - 0.7 * days) : 100,
        per = (v.cpp * viab) / 100,
        o = {
          need: nf(need, 0),
          viab: v.via && v.date ? nf(viab, 0) : '-',
          pk: per > 0 ? String(Math.ceil(need / per)) : '-',
          dry: gN(need / 10, 1)
        };
      if (ok2(v.spk) && v.spk > 0 && ok2(v.sg) && v.sg > 1) {
        const extL = PLATO(v.sg) * v.sg * 10,
          sv = starterVol(need, v.spk * per, extL);
        o.svol = ok2(sv) ? vN(sv, 2) : tx('au-delà de 100 L');
        if (ok2(sv)) {
          o.dme = gN((sv * (v.sg - 1) * 1000 * 1000) / 368, 0);
          const ext = extL * sv,
            r = (v.spk * per) / (ext || 1),
            g = sv > 0 ? (r < 1.4 ? 1.4 : r <= 3.5 ? 2.33 - 0.67 * r : 0) : 0;
          o.scells = nf(v.spk * per + ext * g, 0);
        }
      }
      return o;
    },
    n: 'Hypothèses : levure sèche à 10 milliards de cellules par gramme, viabilité 97 % à la fabrication puis −0,7 % par jour, starter sur agitateur magnétique (modèle de Kai Troester), extrait de malt sec à 368 L°/kg.'
  },
  refr: {
    t: 'Réfractomètre / Brix',
    f: [
      ['bi', 'Brix initial (°Bx)', 'n'],
      ['bf', 'Brix actuel, en fermentation (°Bx)', 'n'],
      ['wcf', 'Facteur de correction du moût', 'n', 1.04],
      ['csg', 'Calibrer : densité mesurée au densimètre', 'd'],
      ['cbx', 'Calibrer : Brix lu au réfractomètre (°Bx)', 'n']
    ],
    r: [
      ['og', 'Densité initiale (DI)'],
      ['fg', 'Densité actuelle corrigée'],
      ['att', 'Atténuation apparente (%)'],
      ['abv', 'Alcool (% vol.)'],
      ['cf', 'Facteur de correction calculé']
    ],
    c: v => {
      const o = {},
        f = v.wcf || 1;
      if (ok2(v.bi)) {
        const bi = v.bi / f,
          og = platoSg(bi);
        o.og = dN(og);
        if (ok2(v.bf)) {
          const fg = refrFg(bi, v.bf / f);
          o.fg = dN(fg);
          o.att = og > 1 ? nf(((og - fg) / (og - 1)) * 100, 1) : '-';
          o.abv = nf((og - fg) * 131.25, 1);
        }
      }
      if (ok2(v.csg) && ok2(v.cbx) && v.csg > 1) o.cf = nf(v.cbx / PLATO(v.csg), 3);
      return o;
    }
  },
  dens: {
    t: 'Ajustement de la densité',
    f: [
      ['g', 'Densité actuelle', 'd'],
      ['t', 'Densité visée', 'd'],
      ['vol', 'Volume actuel (L)', 'v'],
      ['add', 'Ajout pour monter la densité', 's', '384', C2ADD],
      ['ev', 'Évaporation (L/h)', 'v', () => +S.kv.equip.evap || '']
    ],
    r: [
      ['water', 'Eau à ajouter (L)'],
      ['vf', 'Volume final (L)'],
      ['kg', 'Ajout pour atteindre la densité visée (kg)'],
      ['evap', 'Ou volume à évaporer (L)'],
      ['min', 'Ébullition en plus (min)']
    ],
    c: v => {
      if (!(ok2(v.g) && ok2(v.t) && ok2(v.vol)) || v.t <= 1) return {};
      const o = {},
        V2 = ((v.g - 1) * v.vol) / (v.t - 1);
      if (v.t <= v.g) {
        o.water = vN(V2 - v.vol, 2);
        o.vf = vN(V2, 2);
      } else {
        o.kg = kN(((v.t - v.g) * 1000 * v.vol) / +v.add, 2);
        o.evap = vN(v.vol - V2, 2);
        o.vf = vN(V2, 2);
        if (ok2(v.ev) && v.ev > 0) o.min = nf(((v.vol - V2) / v.ev) * 60, 0);
      }
      return o;
    }
  },
  hydro: {
    t: 'Correction de température du densimètre',
    f: [
      ['g', 'Densité lue', 'd'],
      ['t', 'Température du moût (°C)', 't'],
      ['c', 'Température d’étalonnage (°C)', 't', 20]
    ],
    r: [['cor', 'Densité corrigée']],
    c: v => (ok2(v.g) && ok2(v.t) && ok2(v.c) ? { cor: dN(v.g * (hydroK(v.t) / hydroK(v.c))) } : {})
  },
  carb: {
    t: 'Carbonatation',
    f: [
      [
        'type',
        'Type de carbonatation',
        's',
        'sug',
        [
          ['sug', 'Sucre (refermentation)'],
          ['force', 'Forcée (CO₂)']
        ]
      ],
      ['co', 'Carbonatation visée (vol)', 'co'],
      ['vol', 'Volume à conditionner (L)', 'v'],
      ['tf', 'Température de fermentation la plus haute (°C)', 't'],
      ['ts', 'Température de service (carbonatation forcée) (°C)', 't', 4]
    ],
    r: [
      ['res', 'CO₂ résiduel (vol)'],
      ['sug', 'Sucre de table (g)'],
      ['dex', 'Dextrose (g)'],
      ['dme', 'Extrait de malt sec (g)'],
      ['bar', 'Pression (bar)'],
      ['psi', 'Pression (psi)']
    ],
    c: v => {
      const o = {};
      if (v.type === 'force') {
        if (ok2(v.co) && ok2(v.ts)) {
          const p = Math.max(0, carbPsi((v.ts * 9) / 5 + 32, v.co));
          o.psi = nf(p, 1);
          o.bar = nf(p * 0.0689476, 2);
        }
        return o;
      }
      if (!ok2(v.tf)) return o;
      const res = co2res(v.tf);
      o.res = coN(res);
      if (ok2(v.co) && ok2(v.vol)) {
        const g = Math.max(0, v.co - res) * 4 * v.vol;
        o.sug = gN(g, 0);
        o.dex = gN(g * 1.1, 0);
        o.dme = gN(g * 1.47, 0);
      }
      return o;
    },
    n: 'Sucre : 4 g/L de sucre de table par volume de CO₂ (comme le resucrage de la Conception), dextrose × 1,1, extrait de malt sec × 1,47 ; CO₂ résiduel d’après la température la plus haute atteinte pendant la fermentation.'
  },
  hopf: {
    t: 'Fraîcheur des houblons',
    f: [
      ['hop', 'Houblon de la base', 'hop'],
      ['alpha', 'Acides alpha (%)', 'n'],
      ['hsi', 'Perte après 6 mois à 20 °C (%)', 'n'],
      [
        'pack',
        'Emballage',
        's',
        '0.5',
        [
          ['1', 'Ouvert'],
          ['0.75', 'Fermé'],
          ['0.5', 'Sous vide ou gaz inerte']
        ]
      ],
      ['t', 'Température de stockage (°C)', 't', 20],
      ['m', 'Durée de stockage (mois)', 'n']
    ],
    r: [
      ['a', 'Acides alpha restants (%)'],
      ['lost', 'Pourcentage perdu (%)'],
      ['f', 'Facteur de fraîcheur']
    ],
    c: v => {
      if (!(ok2(v.alpha) && ok2(v.hsi) && ok2(v.m) && ok2(v.t)) || v.hsi >= 100) return {};
      const k = Math.log(100 / (100 - v.hsi)) / 180,
        f = Math.exp(-k * 2 ** ((v.t - 20) / 15) * +v.pack * v.m * 30);
      return { a: nf(v.alpha * f, 1), lost: nf((1 - f) * 100, 2), f: nf(f, 3) };
    },
    n: 'Formule de Mark Garetz : perte d’acides alpha selon la perte après 6 mois à 20 °C, la température (× 2 tous les 15 °C) et l’emballage (ouvert 1, fermé 0,75, sous vide 0,5).'
  },
  cdens: {
    t: 'Conversion de densité',
    conv: [
      ['Densité (SG)', x => x, b => b, 4],
      ['Points de densité', x => 1 + x / 1000, b => (b - 1) * 1000, 1],
      ['Degrés Plato (°P)', x => platoSg(x), b => PLATO(b), 2],
      ['Degrés Brix (°Bx)', x => platoSg(x), b => PLATO(b), 2]
    ]
  },
  ccol: {
    t: 'Conversion de la couleur',
    conv: [
      ['SRM', x => x, b => b, 1],
      ['EBC', x => x / 1.97, b => b * 1.97, 1],
      ['Degrés Lovibond (°L)', x => 1.3546 * x - 0.76, b => (b + 0.76) / 1.3546, 1]
    ]
  },
  cvol: {
    t: 'Conversion de volume',
    conv: [
      ['#Métrique'],
      ['Litres (L)', 1],
      ['Millilitres (mL)', 0.001],
      ['#États-Unis'],
      ['Cuillère à café (tsp)', 0.00492892159375],
      ['Cuillère à soupe (tbsp)', 0.01478676478125],
      ['Once liquide (fl oz)', 0.0295735295625],
      ['Tasse (cup)', 0.2365882365],
      ['Pinte (pt)', 0.473176473],
      ['Quart (qt)', 0.946352946],
      ['Gallon (gal)', 3.785411784],
      ['Baril (bbl)', 117.347765304],
      ['#Impérial'],
      ['Once liquide (fl oz)', 0.0284130625],
      ['Pinte (pt)', 0.56826125],
      ['Quart (qt)', 1.1365225],
      ['Gallon (gal)', 4.54609],
      ['Baril (bbl)', 163.65924]
    ]
  },
  cpoids: {
    t: 'Conversion de poids',
    conv: [
      ['#Métrique'],
      ['Kilogrammes (kg)', 1],
      ['Grammes (g)', 0.001],
      ['#Impérial / États-Unis'],
      ['Livres (lb)', 0.45359237],
      ['Onces (oz)', 0.028349523125],
      ['Stones (st)', 6.35029318]
    ]
  },
  ctemp: {
    t: 'Conversion de température',
    conv: [
      ['Degrés Celsius (°C)', x => x, b => b, 2],
      ['Degrés Fahrenheit (°F)', x => ((x - 32) * 5) / 9, b => (b * 9) / 5 + 32, 2],
      ['Kelvin (K)', x => x - 273.15, b => b + 273.15, 2]
    ]
  },
  cpres: {
    t: 'Conversion de pression',
    conv: [
      ['Livres par pouce carré (psi)', 6.894757],
      ['Bars (bar)', 100],
      ['Kilopascals (kPa)', 1],
      ['Atmosphères (atm)', 101.325]
    ]
  },
  strike: {
    t: 'Température initiale de l’eau d’empâtage',
    f: [
      ['ta', 'Température ambiante (cuve) (°C)', 't'],
      ['tg', 'Température des grains (°C)', 't'],
      ['tc', 'Température cible de l’empâtage (°C)', 't'],
      ['v', 'Volume d’eau d’empâtage (L)', 'v'],
      ['g', 'Quantité de grains (kg)', 'k'],
      ['cap', 'Capacité calorifique de la cuve (L d’eau équivalents)', 'v', 0]
    ],
    r: [['t', 'Température initiale de l’eau (°C)']],
    c: v => {
      if (!(ok2(v.tg) && ok2(v.tc) && ok2(v.v) && ok2(v.g)) || !(v.v > 0)) return {};
      const cap = v.cap || 0,
        ta = ok2(v.ta) ? v.ta : v.tg;
      return { t: tF((v.tc * (v.v + 0.4 * v.g + cap) - 0.4 * v.g * v.tg - cap * ta) / v.v, 1) };
    },
    n: 'Chaleur massique des grains : 0,4 fois celle de l’eau ; la cuve compte pour son volume d’eau équivalent (outil « Calibration de la cuve d’empâtage », 0 si la cuve est préchauffée).'
  },
  infus: {
    t: 'Température pour l’empâtage (palier par infusion)',
    f: [
      ['t0', 'Température actuelle (°C)', 't'],
      ['t1', 'Température visée (°C)', 't'],
      ['tb', 'Température de l’eau ajoutée (°C)', 't', 100],
      ['v', 'Volume d’eau d’empâtage (L)', 'v'],
      ['g', 'Quantité de grains (kg)', 'k'],
      ['cap', 'Capacité calorifique de la cuve (L d’eau équivalents)', 'v', 0]
    ],
    r: [['add', 'Eau à ajouter (L)']],
    c: v => {
      if (!(ok2(v.t0) && ok2(v.t1) && ok2(v.tb) && ok2(v.v) && ok2(v.g)) || !(v.tb > v.t1)) return {};
      return { add: vN(((v.t1 - v.t0) * (v.v + 0.4 * v.g + (v.cap || 0))) / (v.tb - v.t1), 2) };
    }
  },
  tun: {
    t: 'Calibration de la cuve d’empâtage',
    f: [
      ['tt', 'Température de la cuve (°C)', 't'],
      ['v', 'Volume d’eau chaude (L)', 'v'],
      ['t0', 'Température de l’eau à 0 min (°C)', 't'],
      ['t5', 'Température après 5 minutes dans la cuve (°C)', 't']
    ],
    r: [['cap', 'Capacité calorifique de la cuve (L d’eau équivalents)']],
    c: v => {
      if (!(ok2(v.tt) && ok2(v.v) && ok2(v.t0) && ok2(v.t5)) || v.t5 === v.tt) return {};
      return { cap: vN((v.v * (v.t0 - v.t5)) / (v.t5 - v.tt), 2) };
    },
    n: 'Mesurez la température de la cuve, versez un volume d’eau chaude mesuré (température à 0 min), fermez le couvercle et relevez la température après 5 minutes.'
  }
};
/* clé « outil.champ » → champ */
const C2F = {};
for (const id in C2TOOLS) (C2TOOLS[id].f || []).forEach(f => (C2F[id + '.' + f[0]] = f));

/* valeurs d'un outil en unités de base (défauts compris) */
function c2Vals(id) {
  const v = {};
  (C2TOOLS[id].f || []).forEach(f => {
    const k = id + '.' + f[0];
    if (C2[k] !== undefined && C2[k] !== '') v[f[0]] = C2[k];
  });
  (C2TOOLS[id].f || []).forEach(f => {
    if (v[f[0]] === undefined && f[3] !== undefined) v[f[0]] = typeof f[3] === 'function' ? f[3](v) : f[3];
    if (v[f[0]] === '') delete v[f[0]];
  });
  return v;
}
const c2Shown = (f, x) =>
  !ok2(x)
    ? ''
    : f[2] === 'd'
      ? +dV(x).toFixed(dDec() + 1)
      : f[2] === 't'
        ? +tV(x).toFixed(2)
        : f[2] === 'v'
          ? +vV(x).toFixed(uGal() ? 3 : 2)
          : f[2] === 'k'
            ? +kV(x).toFixed(3)
            : f[2] === 'co'
              ? +(uGl() ? x * 1.977 : x).toFixed(2)
              : x;
function c2Field(id, f) {
  const k = id + '.' + f[0];
  if (f[2] === 's')
    return `<select class="wi wc" data-c2="${k}">${f[4].map(([o, l]) => `<option value="${o}">${decL(tx(l))}</option>`).join('')}</select>`;
  if (f[2] === 'hop')
    return `<select class="wi wc" data-c2="${k}"><option value="">-</option>${S.hops
      .map((h, i) => `<option value="${i}">${esc(h.name)}</option>`)
      .join('')}</select>`;
  if (f[2] === 'c') return `<input type="checkbox" data-c2="${k}">`;
  if (f[2] === 'date') return `<input type="date" class="wi wc" data-c2="${k}">`;
  return `<input type="number" step="any" class="wi wc" data-c2="${k}">`;
}
const c2Lab = l => tLab(l.replace('(vol)', '(' + coU() + ')').replace(/\(L d’eau/, '(' + vU() + ' d’eau'));
function c2Panel(id) {
  if (id === 'mix') return calcPanel();
  const T = C2TOOLS[id];
  let rows;
  if (T.conv)
    rows = T.conv
      .map((u, i) =>
        u[0][0] === '#'
          ? `<tr><th colspan="2">${u[0].slice(1)}</th></tr>`
          : `<tr><td>${u[0]}</td><td><input type="number" step="any" class="wi wc" data-cv="${id}:${i}"></td></tr>`
      )
      .join('');
  else
    rows =
      T.f.map(f => `<tr><td>${c2Lab(f[1])}</td><td>${c2Field(id, f)}</td></tr>`).join('') +
      T.r.map(([k, l]) => `<tr class="sum"><td>${c2Lab(l)}</td><td class="pc" id="c2-${id}-${k}"></td></tr>`).join('');
  return `<div class="panel c2p" id="c2-${id}"><h3>${T.t}</h3><table class="wt">${rows}</table>${
    T.n ? `<div class="c2n">${decL(tx(T.n))}</div>` : ''
  }</div>`;
}
function calcsScreen() {
  const cat = C2CATS.find(c => c[0] === OUTCAT);
  if (!cat) {
    OUTCAT = null;
    main.innerHTML = `<div class="ocats">${C2CATS.map(
      ([k, n, icon, tools]) =>
        `<button class="ocard" data-ocat="${k}">${ic(icon)}<b>${n}</b><span>${tools
          .map(id => `<i>${C2TOOLS[id].t}</i>`)
          .join('')}</span></button>`
    ).join('')}</div>`;
    return;
  }
  const ids = cat[3],
    h = Math.ceil(ids.length / 2);
  main.innerHTML = `<div class="obar"><a href="#" id="oback">← ${tx('Catégories')}</a><h2>${cat[1]}</h2></div><div class="pg"><div class="col2">${ids
    .slice(0, h)
    .map(c2Panel)
    .join('')}</div><div class="col2">${ids.slice(h).map(c2Panel).join('')}</div></div>`;
  updCalc();
  updC2();
}
function updC2() {
  if (!$('.c2p') && !$('#calcp')) return;
  document.querySelectorAll('[data-c2]').forEach(el => {
    if (document.activeElement === el) return;
    const k = el.dataset.c2,
      f = C2F[k],
      id = k.split('.')[0],
      own = C2[k] !== undefined && C2[k] !== '',
      v = c2Vals(id)[f[0]];
    if (f[2] === 'c') el.checked = !!v;
    else if (f[2] === 's' || f[2] === 'hop' || f[2] === 'date') el.value = v ?? '';
    else el.value = c2Shown(f, v);
    el.classList.toggle('auto', !own && el.tagName === 'INPUT' && el.type === 'number');
  });
  document.querySelectorAll('[data-cv]').forEach(el => {
    if (document.activeElement === el) return;
    const [id, i] = el.dataset.cv.split(':'),
      u = C2TOOLS[id].conv[+i],
      b = C2['cv.' + id];
    if (!ok2(b)) return (el.value = '');
    const x = typeof u[1] === 'function' ? u[2](b) : b / u[1];
    el.value = typeof u[1] === 'function' ? +x.toFixed(u[3]) : +x.toPrecision(6);
  });
  document.querySelectorAll('.c2p[id^="c2-"]').forEach(p => {
    const id = p.id.slice(3),
      T = C2TOOLS[id];
    if (!T || !T.r) return;
    const o = T.c(c2Vals(id)) || {};
    T.r.forEach(([k]) => {
      const el = $(`#c2-${id}-${k}`);
      if (el) el.textContent = o[k] ?? '-';
    });
  });
}
/* saisie (appelée par le gestionnaire « input » d'app.js) */
function c2Input(t) {
  if (t.dataset.cv) {
    const [id, i] = t.dataset.cv.split(':'),
      u = C2TOOLS[id].conv[+i],
      x = parseFloat(t.value);
    if (t.value.trim() === '' || isNaN(x)) delete C2['cv.' + id];
    else C2['cv.' + id] = typeof u[1] === 'function' ? u[1](x) : x * u[1];
    updC2();
    return;
  }
  const k = t.dataset.c2,
    f = C2F[k];
  if (!f) return;
  if (f[2] === 'c') C2[k] = t.checked;
  else if (f[2] === 's' || f[2] === 'date') C2[k] = t.value;
  else if (f[2] === 'hop') {
    C2[k] = t.value;
    const h = S.hops[+t.value];
    if (t.value !== '' && h) {
      const a = [h.alpha_min, h.alpha_max].map(Number).filter(x => x > 0);
      if (a.length) C2['hopf.alpha'] = +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(2);
    }
  } else {
    const s = t.value.trim(),
      x = parseFloat(s);
    if (s === '' || isNaN(x)) delete C2[k];
    else
      C2[k] =
        f[2] === 'd'
          ? dIn(x)
          : f[2] === 't'
            ? tIn(x)
            : f[2] === 'v'
              ? vIn(x)
              : f[2] === 'k'
                ? kIn(x)
                : f[2] === 'co'
                  ? uGl()
                    ? x / 1.977
                    : x
                  : x;
  }
  updC2();
}
document.addEventListener('click', e => {
  const c = e.target.closest && e.target.closest('[data-ocat], #oback');
  if (!c) return;
  e.preventDefault();
  OUTCAT = c.id === 'oback' ? null : c.dataset.ocat;
  calcsScreen();
  scrollTo(0, 0);
});
