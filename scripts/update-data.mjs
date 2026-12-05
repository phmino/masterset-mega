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

// Lista da coleção em português (nomes e imagens PT). Uma requisição por coleção.
async function loadPt(id) {
  if (rawDir) {
    try { return JSON.parse(await readFile(path.join(rawDir, `pt-${id}.json`), 'utf8')); } catch {}
  }
  try { return await get(`https://api.tcgdex.net/v2/pt/sets/${encodeURIComponent(id)}`); }
  catch { return null; }
}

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
      // Carta com Foil + Reverse: a versão Normal só sai em produtos promocionais (decks, blisters),
      // então não faz parte do master set da coleção → vira extra.
      if (keys.includes('H') && keys.some((k) => k === 'R' || k.startsWith('R-')) && keys.includes('N'))
        keys = keys.map((k) => (k === 'N' ? 'X:normal+promo' : k));
      keys = [...new Set(keys)].sort((a, b) => ORDER(a) - ORDER(b) || a.localeCompare(b));
      const out = { n: c.localId, name: c.name, r: RARITY[c.rarity] || (c.rarity && c.rarity !== 'None' ? c.rarity : '') };
      if (c.image) out.img = c.image.replace('https://assets.tcgdex.net/', '');
      const p = ptCards.get(c.id);
      if (p && p.name && p.name !== c.name) out.pn = p.name;
      if (p && p.image) out.pi = p.image.replace('https://assets.tcgdex.net/', '');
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
