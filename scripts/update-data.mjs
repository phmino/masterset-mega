// Atualiza data/cards.js com todas as coleções da série Mega Evolution (fonte: TCGdex).
// Uso:  node scripts/update-data.mjs            (baixa tudo da API)
//       node scripts/update-data.mjs --raw DIR  (usa JSONs já baixados em DIR)
//       node scripts/update-data.mjs --save-raw DIR (baixa e guarda os JSONs brutos em DIR)
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const API = 'https://api.tcgdex.net/v2/en';
const SERIES = 'me';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const rawDir = args.includes('--raw') ? args[args.indexOf('--raw') + 1] : null;
const saveRaw = args.includes('--save-raw') ? args[args.indexOf('--save-raw') + 1] : null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  for (let i = 0; i < 5; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return await r.json();
      if (r.status === 404) throw new Error('404 ' + url);
    } catch (e) {
      if (String(e.message).startsWith('404')) throw e;
    }
    await sleep(600 * (i + 1));
  }
  throw new Error('Falha ao baixar ' + url);
}

async function loadSeries() {
  if (rawDir) return JSON.parse(await readFile(path.join(rawDir, 'series.json'), 'utf8'));
  return get(`${API}/series/${SERIES}`);
}

async function loadSet(id) {
  if (rawDir) return JSON.parse(await readFile(path.join(rawDir, `${id}.json`), 'utf8'));
  const set = await get(`${API}/sets/${encodeURIComponent(id)}`);
  const queue = [...set.cards];
  const cards = [];
  await Promise.all(
    Array.from({ length: 12 }, async () => {
      while (queue.length) {
        const c = queue.shift();
        cards.push(await get(`${API}/cards/${encodeURIComponent(c.id)}`));
      }
    })
  );
  set.cards = cards;
  return set;
}

// Coleção em português: lista, nomes, imagens e as variantes de cada carta lançadas em PT.
async function loadPt(id) {
  if (rawDir) {
    try {
      const cached = JSON.parse(await readFile(path.join(rawDir, `pt-${id}.json`), 'utf8'));
      if (cached.cards.every((c) => 'variants_detailed' in c || 'variants' in c)) return cached;
    } catch {}
  }
  let set;
  try { set = await get(`https://api.tcgdex.net/v2/pt/sets/${encodeURIComponent(id)}`); }
  catch { return null; }
  const queue = [...set.cards];
  const cards = [];
  await Promise.all(
    Array.from({ length: 12 }, async () => {
      while (queue.length) {
        const c = queue.shift();
        try {
          const d = await get(`https://api.tcgdex.net/v2/pt/cards/${encodeURIComponent(c.id)}`);
          for (const v of d.variants_detailed || []) { delete v.pricing; delete v.thirdParty; }
          cards.push({ id: d.id, localId: d.localId, name: d.name, image: d.image, variants: d.variants, variants_detailed: d.variants_detailed });
        } catch { cards.push(c); }
      }
    })
  );
  set.cards = cards;
  return set;
}

// Nomes de padrões/carimbos em português → chaves usadas no app (só para variantes que não existem em inglês).
const PT_SLUG = {
  'Poké Bola': 'pokeball', 'Bola Mestra': 'masterball', Energia: 'energy', 'Bola do Anoitecer': 'duskball',
  'Bola Amigável': 'friendball', 'Bola do Amor': 'loveball', 'Bola Rápida': 'quickball', 'Equipe Rocket': 'team-rocket',
  Cosmos: 'cosmos', 'Logo da coleção': 'set-logo',
};
const slug = (x) => PT_SLUG[x] || String(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const RARITY = {
  Common: 'C',
  Uncommon: 'U',
  Rare: 'R',
  'Double rare': 'RR',
  'Illustration rare': 'IR',
  'Ultra Rare': 'UR',
  'Special illustration rare': 'SIR',
  'Mega Hyper Rare': 'MHR',
  'Mega Attack Rare': 'MAR',
  'Hyper rare': 'HR',
  'Shiny rare': 'SR',
  'Shiny Ultra Rare': 'SUR',
  'ACE SPEC Rare': 'ACE',
  Promo: 'PR',
  'Pikachu Rare': 'PKR',
  'Futuristic Rare': 'FTR',
  'RGB Rare': 'RGB',
};

// Converte uma variante detalhada da TCGdex numa chave curta.
// Chaves "base" (master set): N normal, H holo/foil, R reverse, R-<padrão> reverse com padrão.
// Tudo que é carimbado, cosmos, jumbo etc. vira "extra" (X:...).
function variantKey(v, inherentStamps) {
  const stamps = (v.stamp || []).filter((s) => !inherentStamps.has(s));
  const size = v.size && v.size !== 'standard' ? v.size : '';
  const foil = v.foil || '';
  if (!stamps.length && !size) {
    if (v.type === 'normal' && !foil) return 'N';
    if (v.type === 'holo' && (!foil || foil === 'gold')) return 'H';
    if (v.type === 'reverse' && !foil) return 'R';
    if (v.type === 'reverse' && foil) return 'R-' + foil;
  }
  return 'X:' + [v.type, foil, ...stamps, size].filter(Boolean).join('+');
}

function fallbackKeys(variants = {}) {
  const k = [];
  if (variants.normal) k.push('N');
  if (variants.holo) k.push('H');
  if (variants.reverse) k.push('R');
  return k;
}

const ORDER = (k) => {
  if (k === 'N') return 0;
  if (k === 'H') return 1;
  if (k === 'R') return 2;
  if (k.startsWith('R-')) return 3;
  return 9;
};

// Regra do master set: carta com Foil + Reverse → a Normal só sai em produtos promocionais (vira extra).
function finishKeys(keys) {
  if (keys.includes('H') && keys.some((k) => k === 'R' || k.startsWith('R-')) && keys.includes('N'))
    keys = keys.map((k) => (k === 'N' ? 'X:normal+promo' : k));
  return [...new Set(keys)].sort((a, b) => ORDER(a) - ORDER(b) || a.localeCompare(b));
}

function buildSet(set, pt) {
  const ptCards = new Map((pt?.cards || []).map((c) => [c.id, c]));
  // Carimbos presentes em ≥80% das variantes são intrínsecos à coleção (ex.: 30th).
  const stampCount = new Map();
  let total = 0;
  for (const c of set.cards)
    for (const v of c.variants_detailed || []) {
      total++;
      for (const s of v.stamp || []) stampCount.set(s, (stampCount.get(s) || 0) + 1);
    }
  const inherent = new Set([...stampCount].filter(([, n]) => n / total >= 0.8).map(([s]) => s));

  const cards = set.cards
    .map((c) => {
      let keys = (c.variants_detailed || []).map((v) => variantKey(v, inherent));
      if (!keys.length) keys = fallbackKeys(c.variants);
      keys = finishKeys(keys);
      // Variantes da versão em português (mesmos ids de variante da TCGdex que a inglesa).
      const byId = new Map((c.variants_detailed || []).map((v) => [v.variantId, variantKey(v, inherent)]));
      const p0 = ptCards.get(c.id);
      let ptKeys = null;
      if (p0 && (p0.variants_detailed || []).length) {
        ptKeys = finishKeys(p0.variants_detailed.map((v) => byId.get(v.variantId) || variantKey({
          type: String(v.type || '').toLowerCase(), size: v.size, foil: v.foil ? slug(v.foil) : undefined,
          stamp: (v.stamp || []).map(slug),
        }, inherent)));
      }
      const out = { n: c.localId, name: c.name, r: RARITY[c.rarity] || (c.rarity && c.rarity !== 'None' ? c.rarity : '') };
      if (c.image) out.img = c.image.replace('https://assets.tcgdex.net/', '');
      const p = ptCards.get(c.id);
      if (p && p.name && p.name !== c.name) out.pn = p.name;
      if (p && p.image) out.pi = p.image.replace('https://assets.tcgdex.net/', '');
      if (pt && !p) out.np = 1; // não existe na coleção em português
      // Carimbos de lojas que só existem fora do Brasil não entram na coleção em português.
      if (p) ptKeys = (ptKeys || keys).filter((k) => !/(^|\+)(gamestop|eb-games)(\+|$)/.test(k.slice(2)));
      if (ptKeys && JSON.stringify(ptKeys) !== JSON.stringify(keys)) out.pv = ptKeys;
      if (c.illustrator) out.il = c.illustrator;
      if (c.category && c.category !== 'Pokemon') out.cat = c.category === 'Trainer' ? 'T' : 'E';
      out.v = keys;
      return out;
    })
    .sort((a, b) => {
      const na = parseInt(a.n, 10), nb = parseInt(b.n, 10);
      if (!isNaN(na) && !isNaN(nb) && na !== nb) return na - nb;
      return a.n.localeCompare(b.n, 'en', { numeric: true });
    });

  return {
    id: set.id,
    name: set.name,
    pname: pt?.name && pt.name !== set.name ? pt.name : undefined,
    plogo: pt?.logo ? pt.logo.replace('https://assets.tcgdex.net/', '') : undefined,
    date: set.releaseDate || '',
    official: set.cardCount?.official || 0,
    total: set.cardCount?.total || cards.length,
    logo: set.logo ? set.logo.replace('https://assets.tcgdex.net/', '') : '',
    symbol: set.symbol ? set.symbol.replace('https://assets.tcgdex.net/', '') : '',
    cards,
  };
}

const series = await loadSeries();
if (saveRaw) {
  await mkdir(saveRaw, { recursive: true });
  await writeFile(path.join(saveRaw, 'series.json'), JSON.stringify(series));
}
const sets = [];
for (const s of series.sets) {
  const raw = await loadSet(s.id);
  if (saveRaw) await writeFile(path.join(saveRaw, `${s.id}.json`), JSON.stringify(raw));
  const pt = await loadPt(s.id);
  if (saveRaw && pt) await writeFile(path.join(saveRaw, `pt-${s.id}.json`), JSON.stringify(pt));
  const built = buildSet(raw, pt);
  sets.push(built);
  console.log(`${built.id.padEnd(8)} ${built.name.padEnd(28)} ${built.cards.length} cartas · PT: ${built.cards.filter((c) => c.pi).length} imagens`);
}
sets.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.id.localeCompare(b.id));

// Só grava se as cartas mudaram (assim a rotina semanal não cria commits vazios).
const outFile = path.join(root, 'data', 'cards.js');
let previous = null;
try {
  const old = await readFile(outFile, 'utf8');
  previous = JSON.parse(old.slice(old.indexOf('{'), old.lastIndexOf('}') + 1));
} catch {}
if (previous && JSON.stringify(previous.sets) === JSON.stringify(sets)) {
  console.log('Sem mudanças nas coleções.');
  process.exit(0);
}
const data = { series: series.name, generated: new Date().toISOString().slice(0, 10), assets: 'https://assets.tcgdex.net/', sets };
await mkdir(path.join(root, 'data'), { recursive: true });
await writeFile(outFile, '// Gerado por scripts/update-data.mjs — não edite à mão.\nwindow.MS_DATA = ' + JSON.stringify(data) + ';\n');

// Muda a versão dos dados no service worker para os aparelhos baixarem a lista nova.
const { createHash } = await import('node:crypto');
const hash = createHash('sha1').update(JSON.stringify(sets)).digest('hex').slice(0, 10);
const swFile = path.join(root, 'sw.js');
const sw = await readFile(swFile, 'utf8');
await writeFile(swFile, sw.replace(/const DATA_VERSION = '[^']*';/, `const DATA_VERSION = '${hash}';`));
const added = previous ? sets.filter((x) => !previous.sets.some((p) => p.id === x.id)).map((x) => x.name) : [];
console.log(`OK → data/cards.js (${sets.length} coleções${added.length ? `; novas: ${added.join(', ')}` : ''})`);
