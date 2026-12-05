/* Master Set Mega — checklist de master set do bloco Mega Evolução (Pokémon TCG).
   Sem dependências. Estado salvo no localStorage do aparelho; backup via exportar/importar. */
(() => {
  'use strict';

  const DATA = window.MS_DATA;
  const ASSETS = DATA.assets;
  const STORE_KEY = 'masterset-mega-v1';
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  /* ---------------- Rótulos ---------------- */
  const RARITY_NAME = {
    C: 'Comum', U: 'Incomum', R: 'Rara', RR: 'Rara Dupla (ex)', IR: 'Ilustração Rara', UR: 'Ultra Rara (Full Art)',
    SIR: 'Ilustração Rara Especial (SAR)', MHR: 'Mega Hiper Rara (Gold)', MAR: 'Mega Ataque Rara', HR: 'Hiper Rara',
    SR: 'Shiny Rara', SUR: 'Shiny Ultra Rara', ACE: 'ACE SPEC', PR: 'Promo', PKR: 'Pikachu Rara', FTR: 'Futurística Rara', RGB: 'RGB Rara',
  };
  const PATTERN = {
    pokeball: ['PB', 'Poké Ball'], masterball: ['MB', 'Master Ball'], energy: ['EN', 'Energia'], duskball: ['DB', 'Dusk Ball'],
    friendball: ['FB', 'Friend Ball'], loveball: ['LB', 'Love Ball'], quickball: ['QB', 'Quick Ball'], 'team-rocket': ['TR', 'Equipe Rocket'],
  };
  const EXTRA = {
    holo: ['', 'Holo'], normal: ['', 'Normal'], reverse: ['', 'Reverse'], lenticular: ['LEN', 'Lenticular'],
    cosmos: ['COS', 'Cosmos'], promo: ['NP', 'produto promocional (deck, blister)'], jumbo: ['JUM', 'Jumbo'], 'player-rewards-program': ['PLAY', 'Play! Pokémon'],
    'set-logo': ['PRE', 'Carimbo da coleção (pré-release)'], staff: ['STF', 'Staff'], gamestop: ['GS', 'GameStop'],
    'eb-games': ['EB', 'EB Games'], 'pokemon-center': ['PC', 'Pokémon Center'], 'ace-trainer': ['ACE', 'Ace Trainer'],
    'game-on': ['GO', 'Game On'], winner: ['WIN', 'Winner'], 'regional-championships': ['REG', 'Regional'],
    'trick-or-trade': ['ToT', 'Trick or Trade'], '30th-pokeday': ['DAY', 'Pokémon Day'], '30th-anniversary': ['30', '30º aniversário'],
    league: ['LIG', 'Liga'], 'ultra-ball-league': ['UBL', 'Liga Ultra Ball'],
  };
  const SPECIAL_ART = new Set(['UR', 'IR', 'SIR', 'MHR', 'MAR', 'HR', 'SR', 'SUR', 'PKR', 'FTR', 'RGB']);

  // Categorias para filtro. Ordem = ordem dos botões.
  const CATS = [
    ['normal', 'Normal'], ['foil', 'Foil'], ['reverse', 'Reverse'], ['pattern', 'Reverse padrão'],
    ['fullart', 'Full Art'], ['ir', 'IR'], ['sir', 'SIR / SAR'], ['hyper', 'Hyper / Gold'], ['special', 'Outras raras'], ['extra', 'Extras'],
  ];

  const vinfoCache = new Map();
  function vinfo(card, key) {
    const ck = card.r + '|' + key;
    if (vinfoCache.has(ck)) return vinfoCache.get(ck);
    let out;
    if (key === 'N') out = { s: 'N', l: 'Normal', d: 'Sem brilho', cat: 'normal' };
    else if (key === 'H') {
      if (SPECIAL_ART.has(card.r)) {
        const cat = card.r === 'UR' ? 'fullart' : card.r === 'IR' ? 'ir' : card.r === 'SIR' ? 'sir' : (card.r === 'MHR' || card.r === 'HR') ? 'hyper' : 'special';
        out = { s: card.r, l: RARITY_NAME[card.r] || card.r, d: 'Holo', cat };
      } else out = { s: 'F', l: card.r === 'RR' ? 'Foil (ex)' : 'Foil', d: 'Holo', cat: 'foil' };
    } else if (key === 'R') out = { s: 'R', l: 'Reverse Foil', d: 'Brilho fora da arte', cat: 'reverse' };
    else if (key.startsWith('R-')) {
      const p = key.slice(2);
      const [s, l] = PATTERN[p] || [p.slice(0, 3).toUpperCase(), p];
      out = { s, l: 'Reverse ' + l, d: 'Padrão ' + l, cat: 'pattern' };
    } else {
      const parts = key.slice(2).split('+');
      const shorts = parts.map((p) => (EXTRA[p] || [p.slice(0, 3).toUpperCase()])[0]).filter(Boolean);
      const longs = parts.map((p) => (EXTRA[p] || [, p])[1]);
      out = { s: shorts.join('·') || 'EXT', l: longs.join(' · '), d: 'Variante extra (fora dos boosters)', cat: 'extra' };
    }
    vinfoCache.set(ck, out);
    return out;
  }

  /* ---------------- Estado ---------------- */
  const defaults = { extras: false, gray: true, view: 'grid', theme: 'auto', hidden: [], lang: 'pt' };
  // owned: variantes que tenho. ts: quando cada variante foi marcada/desmarcada (usado para juntar aparelhos).
  let state = { owned: {}, ts: {}, settings: { ...defaults } };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (saved && saved.owned) state = { owned: saved.owned, ts: saved.ts || {}, settings: { ...defaults, ...(saved.settings || {}) } };
  } catch { /* armazenamento indisponível */ }

  // Migração: cada idioma tem o próprio progresso. Marcações antigas (sem idioma) vão para o português.
  for (const k of Object.keys(state.owned)) if (!/^(pt|en):/.test(k)) { state.owned['pt:' + k] = 1; delete state.owned[k]; }
  for (const k of Object.keys(state.ts)) if (!/^(pt|en):/.test(k)) { state.ts['pt:' + k] = state.ts[k]; delete state.ts[k]; }

  // Migração: Normal de cartas Foil+Reverse virou variante extra ("X:normal+promo").
  for (const k of Object.keys(state.owned)) {
    const m = k.match(/^(pt|en):(.+)\/([^/]+)\/N$/);
    if (!m) continue;
    const set = DATA.sets.find((s) => s.id === m[2]);
    const card = set && set.cards.find((c) => c.n === m[3]);
    if (card && !card.v.includes('N') && card.v.includes('X:normal+promo')) {
      const nk = `${m[1]}:${m[2]}/${m[3]}/X:normal+promo`;
      delete state.owned[k];
      state.owned[nk] = 1;
      state.ts[k] = state.ts[nk] = Date.now();
    }
  }

  let saveTimer, marksDirty = false;
  function save() {
    clearTimeout(saveTimer);
    if (marksDirty) { marksDirty = false; scheduleSync(); }
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
      catch { toast('Não foi possível salvar neste navegador', { error: true }); }
    }, 250);
  }
  window.addEventListener('pagehide', () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {} });

  const okey = (setId, n, v) => `${state.settings.lang === 'en' ? 'en' : 'pt'}:${setId}/${n}/${v}`;
  const langPrefix = () => (state.settings.lang === 'en' ? 'en:' : 'pt:');
  const LANG_NAME = { pt: 'português', en: 'inglês' };
  function setOwnedKey(k, on) {
    if (on) state.owned[k] = 1; else delete state.owned[k];
    state.ts[k] = Date.now();
    marksDirty = true;
  }
  const has = (setId, n, v) => !!state.owned[okey(setId, n, v)];
  function setOwned(setId, n, v, on) {
    const k = okey(setId, n, v);
    if (on) state.owned[k] = 1; else delete state.owned[k];
    state.ts[k] = Date.now();
    marksDirty = true;
  }

  const setsById = new Map(DATA.sets.map((s) => [s.id, s]));
  const slots = (card) => (state.settings.extras ? card.v : card.v.filter((k) => k[0] !== 'X'));

  function setStats(set) {
    let have = 0, total = 0, cardsHave = 0;
    for (const c of set.cards) {
      const ks = slots(c);
      let any = false;
      for (const k of ks) { total++; if (has(set.id, c.n, k)) { have++; any = true; } }
      if (!any) for (const k of c.v) if (has(set.id, c.n, k)) { any = true; break; }
      if (any) cardsHave++;
    }
    return { have, total, cardsHave, cards: set.cards.length, pct: total ? have / total : 0 };
  }

  /* ---------------- Tema ---------------- */
  function applyTheme() {
    const t = state.settings.theme;
    if (t === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t);
    document.body.classList.toggle('gray', !!state.settings.gray);
  }

  /* ---------------- Aviso / desfazer ---------------- */
  let toastTimer, undoFn = null;
  function toast(text, { undo = null, error = false } = {}) {
    const t = $('#toast');
    $('#toast-text').textContent = text;
    undoFn = undo;
    $('#toast-undo').hidden = !undo;
    t.classList.toggle('err', error);
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; undoFn = null; }, undo ? 5000 : 2600);
  }
  $('#toast-undo').addEventListener('click', () => {
    if (undoFn) undoFn();
    undoFn = null;
    $('#toast').hidden = true;
  });

  /* ---------------- Utilidades de exibição ---------------- */
  // Idioma das cartas: 'pt' usa nome/imagem em português quando existem; senão cai para o inglês.
  const isPt = () => state.settings.lang === 'pt';
  const cname = (card) => (isPt() && card.pn ? card.pn : card.name);
  const sname = (set) => (isPt() && set.pname ? set.pname : set.name);
  const imgPath = (card) => (isPt() && card.pi ? card.pi : card.img);
  const imgUrl = (card, q = 'low') => (imgPath(card) ? `${ASSETS}${imgPath(card)}/${q}.webp` : '');
  // Imagem reserva em inglês, caso a portuguesa não carregue.
  const imgAlt = (card, q = 'low') => (isPt() && card.pi && card.img ? `${ASSETS}${card.img}/${q}.webp` : '');
  const altAttr = (url) => (url ? ` data-alt="${url}"` : '');
  const setLogo = (set) => {
    const p = isPt() && set.plogo ? set.plogo : set.logo;
    return p ? `${ASSETS}${p}.webp` : '';
  };
  const code = (set) => set.id.toUpperCase();
  const numLabel = (set, card) => (set.official && /^\d+$/.test(card.n) ? `${card.n}/${String(set.official).padStart(card.n.length, '0')}` : card.n);
  const fmtDate = (d) => {
    if (!d) return '';
    const [y, m] = d.split('-');
    return new Date(+y, +m - 1, 1).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '');
  };
  const pctTxt = (p) => (p >= 1 ? '100%' : `${Math.floor(p * 1000) / 10}%`.replace('.', ','));

  function placeholder(set, card) {
    return `<div class="ph-card"><small>${esc(numLabel(set, card))}</small>${esc(cname(card))}</div>`;
  }

  // Troca imagens que falharam por um marcador com número e nome.
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    if (img.dataset.alt) {
      const alt = img.dataset.alt;
      delete img.dataset.alt;
      img.src = alt;
      return;
    }
    if (img.dataset.fallback === 'card') {
      const tile = img.closest('[data-idx]');
      const set = current.set;
      if (tile && set) {
        const card = set.cards[+tile.dataset.idx];
        img.insertAdjacentHTML('afterend', placeholder(set, card));
      }
      img.remove();
    } else if (img.dataset.fallback === 'none') {
      img.remove();
    } else if (img.dataset.fallback === 'logo') {
      img.replaceWith(Object.assign(document.createElement('span'), { className: 'ph', textContent: img.alt }));
    }
  }, true);

  /* ---------------- Roteamento ---------------- */
  const main = $('#main');
  const current = { view: 'home', set: null, status: 'all', cat: 'all', q: '', visible: [] };

  function route() {
    closeSheet(); closeMenu();
    const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    const [page, arg] = h.split('/');
    if (page === 'set' && setsById.has(arg)) openSet(setsById.get(arg));
    else if (page === 'ajustes') renderSettings();
    else renderHome();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  function setChrome({ back = false, title = null, codeTxt = '', setMode = false }) {
    $('#btn-back').hidden = !back;
    $('#brand').hidden = !!title;
    $('#title-block').hidden = !title;
    $('#title').textContent = title || '';
    $('#title-code').textContent = codeTxt;
    $('#toolbar').hidden = !setMode;
    $('#set-progress').hidden = !setMode;
    $('#btn-menu').hidden = !setMode;
    document.title = title ? `${title} · Master Set Mega` : 'Master Set Mega';
  }
  $('#btn-back').addEventListener('click', () => { location.hash = '#/'; });

  /* ---------------- Início ---------------- */
  function renderHome() {
    current.view = 'home'; current.set = null;
    setChrome({});
    const hidden = new Set(state.settings.hidden);
    const visible = DATA.sets.filter((s) => !hidden.has(s.id));
    let have = 0, total = 0, done = 0, cardsHave = 0, cards = 0;
    const stats = new Map();
    for (const s of visible) {
      const st = setStats(s); stats.set(s.id, st);
      have += st.have; total += st.total; cardsHave += st.cardsHave; cards += st.cards;
      if (st.total && st.have === st.total) done++;
    }
    const main_ = DATA.sets.filter((s) => /^me\d/.test(s.id));
    const card = (s) => {
      const st = stats.get(s.id);
      const isDone = st.total && st.have === st.total;
      const logo = setLogo(s);
      return `<a class="set-card" href="#/set/${encodeURIComponent(s.id)}">
        <div class="set-logo">${logo ? `<img src="${logo}" alt="${esc(code(s))}" data-fallback="logo"${altAttr(isPt() && s.plogo && s.logo ? `${ASSETS}${s.logo}.webp` : '')} loading="lazy">` : `<span class="ph">${esc(code(s))}</span>`}</div>
        <div class="set-info">
          <div class="set-name">${esc(sname(s))}</div>
          <div class="set-meta"><span class="code">${esc(code(s))}</span><span>${esc(fmtDate(s.date))}</span><span>${s.cards.length} cartas</span>${isDone ? '<span class="badge-done">★ Completo</span>' : ''}</div>
          <div class="bar${isDone ? ' done' : ''}"><i style="width:${(st.pct * 100).toFixed(2)}%"></i></div>
          <div class="set-nums"><span><b>${st.have}</b> / ${st.total} variantes</span><span>${pctTxt(st.pct)}</span></div>
        </div>
      </a>`;
    };
    const mainSets = visible.filter((s) => main_.includes(s));
    const otherSets = visible.filter((s) => !main_.includes(s));
    main.innerHTML = `
      <section class="hero-sum">
        <h2>Bloco Mega Evolução <span class="lang-tag">${isPt() ? 'em português' : 'em inglês'}</span></h2>
        <p>Toque numa coleção e marque as variantes que você tem. Cada ficha abaixo da carta é uma versão diferente: Normal, Foil, Reverse, padrões de Poké Ball e as raras de arte especial.</p>
        <div class="sum-stats">
          <div><b>${pctTxt(total ? have / total : 0)}</b><span>do master set</span></div>
          <div><b>${have.toLocaleString('pt-BR')}</b><span>de ${total.toLocaleString('pt-BR')} variantes</span></div>
          <div><b>${cardsHave.toLocaleString('pt-BR')}</b><span>de ${cards.toLocaleString('pt-BR')} cartas</span></div>
          <div><b>${done}</b><span>coleções completas</span></div>
        </div>
      </section>
      ${cloud.configured && !cloud.user && syncStatus !== 'loading' ? `<div class="signin-banner"><div><strong>Sincronize celular e computador</strong><span>Entre com o Google para salvar o progresso na sua conta.</span></div><button class="btn google" data-signin>${GOOGLE_G}Entrar</button></div>` : ''}
      ${mainSets.length ? `<div class="section-label">Coleções principais</div><div class="sets">${mainSets.map(card).join('')}</div>` : ''}
      ${otherSets.length ? `<div class="section-label">Promos e especiais</div><div class="sets">${otherSets.map(card).join('')}</div>` : ''}
      ${!visible.length ? `<div class="empty"><b>Nenhuma coleção visível</b>Ative coleções em <a href="#/ajustes">Ajustes</a>.</div>` : ''}
      <p class="foot">Dados: TCGdex, atualizados em ${esc(DATA.generated.split('-').reverse().join('/'))}. ${cloud.user ? 'Progresso sincronizado com sua conta do Google.' : 'Seu progresso fica salvo neste aparelho.'}</p>`;
  }

  /* ---------------- Coleção ---------------- */
  function openSet(set) {
    if (current.set !== set) { current.status = 'all'; current.cat = 'all'; current.q = ''; $('#q').value = ''; }
    current.view = 'set'; current.set = set;
    setChrome({ back: true, title: sname(set), codeTxt: `${code(set)} · ${fmtDate(set.date)}`, setMode: true });
    renderCats();
    syncSegs();
    renderSet();
    updateProgress();
  }

  // Por tipo: quantas variantes existem e quantas já tenho.
  function catsInSet(set) {
    const present = new Map();
    for (const c of set.cards) for (const k of slots(c)) {
      const cat = vinfo(c, k).cat;
      const st = present.get(cat) || { have: 0, total: 0 };
      st.total++;
      if (has(set.id, c.n, k)) st.have++;
      present.set(cat, st);
    }
    return present;
  }

  function renderCats() {
    const present = catsInSet(current.set);
    if (current.cat !== 'all' && !present.has(current.cat)) current.cat = 'all';
    $('#cats').innerHTML = CATS.filter(([id]) => present.has(id)).map(([id, label]) => {
      const st = present.get(id);
      const done = st.have === st.total;
      return `<button class="cat${done ? ' done' : ''}" data-cat="${id}" aria-pressed="${current.cat === id}" aria-label="${esc(label)}: ${st.have} de ${st.total}">${esc(label)} <small>${st.have}/${st.total}</small></button>`;
    }).join('');
  }

  function syncSegs() {
    for (const b of document.querySelectorAll('#seg-status button')) b.setAttribute('aria-pressed', b.dataset.status === current.status);
    for (const b of document.querySelectorAll('.seg-view button')) b.setAttribute('aria-pressed', b.dataset.view === state.settings.view);
  }

  function matches(card) {
    const set = current.set;
    const q = current.q.trim().toLowerCase();
    if (q) {
      const m = q.match(/^(\d+)\s*([a-z-]*)$/);
      if (m) { if (parseInt(card.n, 10) !== parseInt(m[1], 10) && !card.n.toLowerCase().startsWith(q)) return false; }
      else if (!card.name.toLowerCase().includes(q) && !(card.pn || '').toLowerCase().includes(q) && !(card.il || '').toLowerCase().includes(q) && !card.n.toLowerCase().includes(q)) return false;
    }
    let ks = slots(card);
    if (current.cat !== 'all') ks = ks.filter((k) => vinfo(card, k).cat === current.cat);
    if (!ks.length) return false;
    if (current.status === 'missing') return ks.some((k) => !has(set.id, card.n, k));
    if (current.status === 'owned') return ks.some((k) => has(set.id, card.n, k));
    return true;
  }

  function chipsHtml(set, card) {
    return slots(card).map((k) => {
      const vi = vinfo(card, k);
      const on = has(set.id, card.n, k);
      const dim = current.cat !== 'all' && vi.cat !== current.cat;
      return `<button class="chip${k[0] === 'X' ? ' x' : ''}${dim ? ' dim' : ''}" data-v="${esc(k)}" aria-pressed="${on}" title="${esc(vi.l)}" aria-label="${esc(vi.l)}">${esc(vi.s)}</button>`;
    }).join('');
  }

  function tileState(set, card) {
    const ks = slots(card);
    const n = ks.filter((k) => has(set.id, card.n, k)).length;
    return n === 0 ? 'none' : n === ks.length ? 'full' : 'part';
  }

  function tileHtml(set, card, idx) {
    const st = tileState(set, card);
    const src = imgUrl(card);
    const rar = card.r ? `<span class="rar r-${esc(card.r)}">${esc(card.r)}</span>` : '';
    if (state.settings.view === 'list') {
      return `<div class="row ${st}" data-idx="${idx}">
        <button class="row-num" data-open>${esc(card.n)}</button>
        <button class="row-name" data-open>${rar}<span>${esc(cname(card))}</span></button>
        <div class="chips">${chipsHtml(set, card)}</div>
      </div>`;
    }
    return `<div class="tile ${st}" data-idx="${idx}">
      <button class="tile-img" data-open aria-label="Ver ${esc(cname(card))} em detalhe">
        ${src ? `<img src="${src}" alt="" loading="lazy" decoding="async" data-fallback="card"${altAttr(imgAlt(card))}>` : placeholder(set, card)}
        <span class="tile-num">${esc(card.n)}</span>
        ${st === 'full' ? `<span class="tile-check">${CHECK}</span>` : ''}
      </button>
      <div class="tile-name">${rar}<span title="${esc(cname(card))}">${esc(cname(card))}</span></div>
      <div class="chips">${chipsHtml(set, card)}</div>
    </div>`;
  }

  function renderSet() {
    const set = current.set;
    current.visible = [];
    set.cards.forEach((c, i) => { if (matches(c)) current.visible.push(i); });
    if (!current.visible.length) {
      const msg = current.status === 'missing' ? '<b>Nada faltando aqui</b>Todas as variantes deste filtro estão marcadas.'
        : current.q ? `<b>Nenhuma carta encontrada</b>Nada corresponde a “${esc(current.q)}”.`
        : '<b>Nenhuma carta neste filtro</b>Troque o filtro acima.';
      main.innerHTML = `<div class="empty">${msg}</div>`;
      return;
    }
    const cls = state.settings.view === 'list' ? 'list' : 'grid';
    main.innerHTML = `<div class="${cls}" id="cards">${current.visible.map((i) => tileHtml(set, set.cards[i], i)).join('')}</div>`;
  }

  function refreshTile(idx) {
    const set = current.set;
    const el = main.querySelector(`[data-idx="${idx}"]`);
    if (!el) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = tileHtml(set, set.cards[idx], idx);
    const fresh = tmp.firstElementChild;
    // Mantém a <img> já carregada para não piscar.
    const oldImg = el.querySelector('.tile-img img, .tile-img .ph-card');
    const newImgBox = fresh.querySelector('.tile-img');
    if (oldImg && newImgBox) newImgBox.replaceChild(oldImg, newImgBox.querySelector('img, .ph-card'));
    el.replaceWith(fresh);
  }

  function updateProgress() {
    const set = current.set;
    if (!set) return;
    const st = setStats(set);
    const isDone = st.total && st.have === st.total;
    $('#set-progress').innerHTML = `
      <div class="bar${isDone ? ' done' : ''}"><i style="width:${(st.pct * 100).toFixed(2)}%"></i></div>
      <span class="stat"><b>${st.have}</b>/${st.total} variantes · <b>${pctTxt(st.pct)}</b></span>
      <span class="stat"><b>${st.cardsHave}</b>/${st.cards} cartas</span>`;
  }

  function toggle(idx, v, { silent = false, force } = {}) {
    const set = current.set;
    const card = set.cards[idx];
    const was = has(set.id, card.n, v);
    const on = force === undefined ? !was : force;
    if (on === was) return false;
    setOwned(set.id, card.n, v, on);
    save();
    afterChange([idx]);
    if (!silent) {
      const vi = vinfo(card, v);
      toast(`${on ? '✓' : '✕'} ${card.n} ${cname(card)} · ${vi.l}`, {
        undo: () => { setOwned(set.id, card.n, v, was); save(); afterChange([idx]); },
      });
    }
    return true;
  }

  function afterChange(idxs) {
    for (const i of idxs) refreshTile(i);
    updateProgress();
    renderCats();
    if (!$('#sheet').hidden && sheetIdx != null && idxs.includes(sheetIdx)) renderSheet();
  }

  // Cliques na grade/lista
  main.addEventListener('click', (e) => {
    if (current.view !== 'set') return;
    const chip = e.target.closest('.chip');
    const item = e.target.closest('[data-idx]');
    if (!item) return;
    const idx = +item.dataset.idx;
    if (chip) { toggle(idx, chip.dataset.v, { silent: true }); return; }
    if (e.target.closest('[data-open]')) openSheet(idx);
  });

  // Status / categoria / visualização
  $('#seg-status').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    current.status = b.dataset.status; syncSegs(); renderSet();
  });
  $('#cats').addEventListener('click', (e) => {
    const b = e.target.closest('.cat'); if (!b) return;
    current.cat = current.cat === b.dataset.cat ? 'all' : b.dataset.cat;
    renderCats(); renderSet();
  });
  document.querySelector('.seg-view').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    state.settings.view = b.dataset.view; save(); syncSegs(); renderSet();
  });

  /* ---------------- Busca e entrada rápida ---------------- */
  const SUFFIX = { n: 'N', f: 'H', h: 'H', r: 'R', rh: 'R', pb: 'R-pokeball', mb: 'R-masterball', en: 'R-energy', e: 'R-energy',
    db: 'R-duskball', fb: 'R-friendball', lb: 'R-loveball', qb: 'R-quickball', tr: 'R-team-rocket' };
  const q = $('#q');
  const fitPlaceholder = () => { q.placeholder = innerWidth < 560 ? 'Nº ou nome · Enter marca' : 'Nº ou nome · Enter marca (ex: 45, 45r, 45pb)'; };
  fitPlaceholder(); addEventListener('resize', fitPlaceholder);
  let qTimer;
  q.addEventListener('input', () => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { current.q = q.value; renderSet(); }, 90);
  });
  q.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { q.value = ''; current.q = ''; renderSet(); q.blur(); return; }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    clearTimeout(qTimer);
    current.q = q.value;
    const set = current.set;
    const val = q.value.trim().toLowerCase();
    const m = val.match(/^(\d+)\s*([a-z-]*)$/);
    if (m) {
      const idx = set.cards.findIndex((c) => parseInt(c.n, 10) === parseInt(m[1], 10));
      if (idx < 0) { toast(`Não existe a carta ${m[1]} em ${sname(set)}`, { error: true }); return; }
      const card = set.cards[idx];
      const ks = slots(card);
      let v;
      if (m[2]) {
        v = SUFFIX[m[2]] || ks.find((k) => vinfo(card, k).s.toLowerCase() === m[2]);
        if (!v || !card.v.includes(v)) {
          toast(`${card.n} ${cname(card)} não tem “${m[2]}”. Opções: ${ks.map((k) => vinfo(card, k).s).join(', ')}`, { error: true });
          return;
        }
      } else {
        v = ks.find((k) => !has(set.id, card.n, k));
        if (!v) { toast(`${card.n} ${cname(card)}: todas as variantes já marcadas`); q.select(); return; }
      }
      toggle(idx, v, { force: m[2] ? undefined : true });
      q.value = ''; current.q = ''; renderSet();
      return;
    }
    renderSet();
    if (current.visible.length === 1) openSheet(current.visible[0]);
  });

  /* ---------------- Folha de detalhe ---------------- */
  let sheetIdx = null;
  function openSheet(idx) {
    sheetIdx = idx;
    renderSheet();
    $('#sheet').hidden = false;
    $('#sheet-backdrop').hidden = false;
    document.body.style.overflow = 'hidden';
    $('#sheet').focus({ preventScroll: true });
  }
  function closeSheet() {
    if ($('#sheet').hidden) return;
    $('#sheet').hidden = true; $('#sheet-backdrop').hidden = true;
    document.body.style.overflow = ''; sheetIdx = null;
  }
  function renderSheet() {
    const set = current.set;
    const card = set.cards[sheetIdx];
    const pos = current.visible.indexOf(sheetIdx);
    const all = card.v.filter((k) => state.settings.extras || k[0] !== 'X');
    const hiddenExtras = card.v.length - all.length;
    const big = imgUrl(card, 'high');
    $('#sheet').tabIndex = -1;
    $('#sheet').innerHTML = `
      <div class="sheet-grid">
        <div class="sheet-img"${imgPath(card) ? ` style="background-image:url('${imgUrl(card)}')"` : ''}>${big ? `<img src="${big}" alt="${esc(cname(card))}" data-fallback="none"${altAttr(imgAlt(card, 'high'))}>` : placeholder(set, card)}</div>
        <div class="sheet-body">
          <div class="sheet-head">
            <div>
              <h2 id="sheet-title">${esc(cname(card))}</h2>
              ${isPt() && card.pn ? `<div class="sheet-alt">${esc(card.name)}</div>` : !isPt() && card.pn ? `<div class="sheet-alt">${esc(card.pn)}</div>` : ''}
              <div class="sheet-sub">
                <span class="mono">${esc(numLabel(set, card))}</span>
                ${card.r ? `<span class="rar r-${esc(card.r)}">${esc(card.r)}</span><span>${esc(RARITY_NAME[card.r] || card.r)}</span>` : ''}
                ${card.il ? `<span>· Ilus. ${esc(card.il)}</span>` : ''}
              </div>
            </div>
            <button class="icon-btn" data-close aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
          </div>
          <div class="vlist">
            ${all.map((k, i) => {
              const vi = vinfo(card, k);
              const on = has(set.id, card.n, k);
              return `<button class="vbtn" data-v="${esc(k)}" aria-pressed="${on}">
                <span class="box">${CHECK}</span>
                <span><strong>${esc(vi.l)}</strong><small>${esc(vi.d)}</small></span>
                ${i < 9 ? `<kbd>${i + 1}</kbd>` : ''}
              </button>`;
            }).join('')}
          </div>
          ${hiddenExtras ? `<small style="color:var(--muted)">+${hiddenExtras} variante(s) extra (carimbos, Cosmos, jumbo). Ative em Ajustes para contar.</small>` : ''}
          <div class="sheet-nav">
            <button class="btn" data-nav="-1" ${pos <= 0 ? 'disabled' : ''}>← Anterior</button>
            <button class="btn" data-nav="1" ${pos < 0 || pos >= current.visible.length - 1 ? 'disabled' : ''}>Próxima →</button>
          </div>
        </div>
      </div>`;
  }
  function sheetNav(d) {
    const pos = current.visible.indexOf(sheetIdx);
    const next = current.visible[pos + d];
    if (next != null) { sheetIdx = next; renderSheet(); }
  }
  $('#sheet').addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) return closeSheet();
    const nav = e.target.closest('[data-nav]');
    if (nav) return sheetNav(+nav.dataset.nav);
    const vb = e.target.closest('.vbtn');
    if (vb) toggle(sheetIdx, vb.dataset.v, { silent: true });
  });
  $('#sheet-backdrop').addEventListener('click', closeSheet);

  // Gesto de deslizar na folha para navegar
  let touchX = null, touchY = null;
  $('#sheet').addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }, { passive: true });
  $('#sheet').addEventListener('touchend', (e) => {
    if (touchX == null) return;
    const dx = e.changedTouches[0].clientX - touchX, dy = e.changedTouches[0].clientY - touchY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) sheetNav(dx < 0 ? 1 : -1);
    else if (dy > 110 && Math.abs(dy) > Math.abs(dx) * 1.5 && $('#sheet').scrollTop <= 0) closeSheet();
    touchX = null;
  });

  /* ---------------- Teclado ---------------- */
  document.addEventListener('keydown', (e) => {
    const typing = e.target.matches('input, select, textarea');
    if (!$('#sheet').hidden) {
      if (e.key === 'Escape') { closeSheet(); return; }
      if (typing) return;
      if (e.key === 'ArrowRight') { sheetNav(1); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { sheetNav(-1); e.preventDefault(); }
      else if (/^[1-9]$/.test(e.key)) {
        const b = document.querySelectorAll('#sheet .vbtn')[+e.key - 1];
        if (b) toggle(sheetIdx, b.dataset.v, { silent: true });
      }
      return;
    }
    if (e.key === 'Escape') closeMenu();
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (current.view === 'set' && (e.key === '/' || (e.key.length === 1 && /[0-9]/.test(e.key)))) {
      q.focus();
      if (e.key === '/') e.preventDefault();
    }
  });

  /* ---------------- Menu da coleção ---------------- */
  function closeMenu() { $('#menu').hidden = true; }
  $('#btn-menu').addEventListener('click', (e) => { e.stopPropagation(); $('#menu').hidden = !$('#menu').hidden; });
  document.addEventListener('click', (e) => { if (!e.target.closest('#menu')) closeMenu(); });
  $('#menu').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    closeMenu();
    const set = current.set;
    const act = b.dataset.act;
    if (act === 'copy-missing') {
      const lines = [];
      for (const c of set.cards) {
        const miss = slots(c).filter((k) => !has(set.id, c.n, k)).map((k) => vinfo(c, k).l);
        if (miss.length) lines.push(`${numLabel(set, c)} ${cname(c)} — ${miss.join(', ')}`);
      }
      const text = `${sname(set)} (${code(set)}) — faltam ${lines.length} cartas\n` + lines.join('\n');
      try { await navigator.clipboard.writeText(text); toast(`Lista copiada: ${lines.length} cartas`); }
      catch { showText('Lista de faltantes', text); }
    } else if (act === 'mark-visible' || act === 'unmark-visible') {
      const on = act === 'mark-visible';
      const changed = [];
      for (const i of current.visible) {
        const c = set.cards[i];
        for (const k of slots(c)) {
          if (current.cat !== 'all' && vinfo(c, k).cat !== current.cat) continue;
          if (has(set.id, c.n, k) !== on) { changed.push([c.n, k]); setOwned(set.id, c.n, k, on); }
        }
      }
      save();
      renderSet(); updateProgress(); renderCats();
      toast(`${changed.length} variantes ${on ? 'marcadas' : 'desmarcadas'}`, {
        undo: changed.length ? () => { for (const [n, k] of changed) setOwned(set.id, n, k, !on); save(); renderSet(); updateProgress(); renderCats(); } : null,
      });
    }
  });

  function showText(title, text) {
    sheetIdx = null;
    $('#sheet').innerHTML = `<div class="sheet-head"><h2 id="sheet-title">${esc(title)}</h2>
      <button class="icon-btn" data-close aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <textarea id="txt-out" readonly style="width:100%;height:50vh;margin-top:12px;font:13px/1.5 var(--f-mono);background:var(--surface-2);color:var(--fg);border:1px solid var(--line);border-radius:10px;padding:10px"></textarea>`;
    $('#txt-out').value = text;
    $('#sheet').hidden = false; $('#sheet-backdrop').hidden = false;
    $('#txt-out').select();
  }

  /* ---------------- Idioma ---------------- */
  function syncLangBtn() {
    const b = $('#btn-lang');
    b.textContent = isPt() ? 'PT' : 'EN';
    b.setAttribute('aria-label', isPt() ? 'Idioma das cartas: português. Trocar para inglês' : 'Card language: English. Switch to Portuguese');
    b.title = isPt() ? 'Cartas em português (toque para inglês)' : 'Cards in English (tap for Portuguese)';
  }
  function setLang(lang) {
    state.settings.lang = lang === 'en' ? 'en' : 'pt';
    save(); syncLangBtn();
    if (current.view === 'set') {
      const y = window.scrollY;
      setChrome({ back: true, title: sname(current.set), codeTxt: `${code(current.set)} · ${fmtDate(current.set.date)}`, setMode: true });
      renderCats(); updateProgress(); renderSet(); window.scrollTo(0, y);
      if (!$('#sheet').hidden && sheetIdx != null) renderSheet();
    } else if (current.view === 'settings') renderSettings();
    else renderHome();
    toast(isPt() ? 'Coleção em português' : 'Coleção em inglês');
  }
  $('#btn-lang').addEventListener('click', () => setLang(isPt() ? 'en' : 'pt'));

  /* ---------------- Ajustes ---------------- */
  function renderSettings() {
    current.view = 'settings'; current.set = null;
    setChrome({ back: true, title: 'Ajustes' });
    const s = state.settings;
    const hidden = new Set(s.hidden);
    const lp = langPrefix();
    const count = Object.keys(state.owned).filter((k) => k.startsWith(lp)).length;
    const countOther = Object.keys(state.owned).length - count;
    main.innerHTML = `<div class="settings">
      <div class="panel" id="sync-panel">${syncPanelHtml()}</div>

      <div class="panel">
        <h3>Contagem</h3>
        <label class="opt" for="opt-extras"><div><strong>Incluir variantes extras</strong>
          <small>Carimbadas (pré-release, Play! Pokémon, GameStop, Staff), holo Cosmos de blister e jumbo. Fora dos boosters, ficam fora do master set padrão.</small></div>
          <span class="switch"><input type="checkbox" id="opt-extras" ${s.extras ? 'checked' : ''}><span></span></span></label>
        <label class="opt" for="opt-gray"><div><strong>Cartas que faltam em cinza</strong><small>Destaca o que você já tem na grade.</small></div>
          <span class="switch"><input type="checkbox" id="opt-gray" ${s.gray ? 'checked' : ''}><span></span></span></label>
        <label class="opt" for="opt-lang"><div><strong>Idioma das cartas</strong><small>Nomes e imagens. Quando a versão em português não existe, mostra a inglesa.</small></div>
          <select id="opt-lang"><option value="pt">Português</option><option value="en">English</option></select></label>
        <label class="opt" for="opt-theme"><div><strong>Tema</strong></div>
          <select id="opt-theme"><option value="auto">Do sistema</option><option value="dark">Escuro</option><option value="light">Claro</option></select></label>
      </div>

      <div class="panel">
        <h3>Legenda das fichas</h3>
        <div class="legend">
          <span class="chip">N</span><span>Normal (sem brilho)</span>
          <span class="chip">F</span><span>Foil / Holo (raras e ex)</span>
          <span class="chip">R</span><span>Reverse Foil</span>
          <span class="chip">PB</span><span>Reverse com padrão: PB Poké Ball, MB Master Ball, EN Energia, DB Dusk Ball, FB Friend Ball, LB Love Ball, QB Quick Ball, TR Equipe Rocket</span>
          <span class="chip">UR</span><span>Ultra Rara / Full Art</span>
          <span class="chip">IR</span><span>Ilustração Rara</span>
          <span class="chip">SIR</span><span>Ilustração Rara Especial (SAR)</span>
          <span class="chip">MHR</span><span>Mega Hiper Rara (Gold)</span>
          <span class="chip">MAR</span><span>Mega Ataque Rara</span>
        </div>
        <small style="color:var(--muted);display:block;padding-bottom:12px">Atalhos: digite o número e Enter para marcar a próxima variante que falta. Use sufixos para escolher: <b>45r</b> reverse, <b>45pb</b> Poké Ball, <b>45f</b> foil, <b>45n</b> normal. Na carta aberta, teclas 1–9 marcam e ← → navegam.</small>
      </div>

      <div class="panel">
        <h3>Coleções exibidas</h3>
        ${DATA.sets.map((set) => `<label class="opt" for="vis-${esc(set.id)}"><div><strong>${esc(sname(set))}</strong><small>${esc(code(set))} · ${esc(fmtDate(set.date))} · ${set.cards.length} cartas</small></div>
          <span class="switch"><input type="checkbox" id="vis-${esc(set.id)}" data-set="${esc(set.id)}" ${hidden.has(set.id) ? '' : 'checked'}><span></span></span></label>`).join('')}
      </div>

      <div class="panel">
        <h3>Backup</h3>
        <div class="opt"><div><strong>${count.toLocaleString('pt-BR')} variantes marcadas em ${LANG_NAME[lp.slice(0, 2)]}</strong>
          <small>${countOther.toLocaleString('pt-BR')} em ${LANG_NAME[lp === 'pt:' ? 'en' : 'pt']}. Cada idioma é uma coleção separada.</small>
          <small>Cópia de segurança em arquivo ou texto. Importar soma ao que já existe, sem apagar nada.</small></div></div>
        <div class="btn-row">
          <button class="btn primary" id="btn-export">Exportar backup</button>
          <label class="btn" for="file-import">Importar backup</label>
          <input type="file" id="file-import" accept=".json,application/json" hidden>
          <button class="btn" id="btn-copy">Copiar como texto</button>
          <button class="btn" id="btn-paste">Colar texto</button>
          <button class="btn danger" id="btn-reset">Apagar progresso em ${LANG_NAME[lp.slice(0, 2)]}</button>
        </div>
        <div id="paste-box" hidden style="padding-bottom:12px">
          <textarea id="paste-in" placeholder="Cole aqui o texto do backup" style="width:100%;height:120px;font:12px var(--f-mono);background:var(--surface-2);color:var(--fg);border:1px solid var(--line);border-radius:10px;padding:10px"></textarea>
          <div class="btn-row"><button class="btn primary" id="btn-paste-ok">Importar texto</button></div>
        </div>
      </div>
      <p class="foot">Dados e imagens das cartas: <a href="https://tcgdex.dev" target="_blank" rel="noopener">TCGdex</a> (${esc(DATA.generated.split('-').reverse().join('/'))}). Pokémon e suas marcas pertencem à Nintendo, Creatures e GAME FREAK. App não oficial.</p>
    </div>`;
    bindSyncPanel();
    $('#opt-theme').value = s.theme;
    $('#opt-lang').value = s.lang;
    $('#opt-lang').addEventListener('change', (e) => setLang(e.target.value));
    $('#opt-extras').addEventListener('change', (e) => { s.extras = e.target.checked; save(); });
    $('#opt-gray').addEventListener('change', (e) => { s.gray = e.target.checked; save(); applyTheme(); });
    $('#opt-theme').addEventListener('change', (e) => { s.theme = e.target.value; save(); applyTheme(); });
    for (const cb of main.querySelectorAll('[data-set]')) cb.addEventListener('change', () => {
      const h = new Set(s.hidden);
      if (cb.checked) h.delete(cb.dataset.set); else h.add(cb.dataset.set);
      s.hidden = [...h]; save();
    });
    $('#btn-export').addEventListener('click', exportBackup);
    $('#file-import').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      importBackup(await f.text());
      e.target.value = '';
    });
    $('#btn-copy').addEventListener('click', async () => {
      const txt = backupText();
      try { await navigator.clipboard.writeText(txt); toast('Backup copiado. Cole no outro aparelho em Ajustes › Colar texto'); }
      catch { showText('Backup', txt); }
    });
    $('#btn-paste').addEventListener('click', () => { $('#paste-box').hidden = !$('#paste-box').hidden; $('#paste-in').focus(); });
    $('#btn-paste-ok').addEventListener('click', () => importBackup($('#paste-in').value));
    const reset = $('#btn-reset');
    reset.addEventListener('click', () => {
      if (!reset.classList.contains('armed')) {
        reset.classList.add('armed'); reset.textContent = 'Toque de novo para apagar';
        setTimeout(() => { reset.classList.remove('armed'); reset.textContent = `Apagar progresso em ${LANG_NAME[lp.slice(0, 2)]}`; }, 4000);
        return;
      }
      const before = Object.keys(state.owned).filter((k) => k.startsWith(lp));
      for (const k of before) setOwnedKey(k, false);
      save(); renderSettings();
      toast(`Progresso em ${LANG_NAME[lp.slice(0, 2)]} apagado`, { undo: () => { for (const k of before) setOwnedKey(k, true); save(); renderSettings(); } });
    });
  }

  function backupText() {
    return JSON.stringify({ app: 'masterset-mega', version: 3, exported: new Date().toISOString(), owned: Object.keys(state.owned).sort(), settings: state.settings });
  }
  function exportBackup() {
    const blob = new Blob([backupText()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `masterset-mega-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Backup exportado');
  }
  function importBackup(text) {
    let data;
    try { data = JSON.parse(text); } catch { toast('Arquivo inválido: não é um backup deste app', { error: true }); return; }
    if (!data || data.app !== 'masterset-mega' || !Array.isArray(data.owned)) { toast('Arquivo inválido: não é um backup deste app', { error: true }); return; }
    const added = [];
    for (let k of data.owned) {
      if (typeof k !== 'string') continue;
      if (/^[^:/]+\/[^/]+\/[^/]+$/.test(k)) k = langPrefix() + k; // backup antigo, sem idioma
      if (/^(pt|en):[^/]+\/[^/]+\/[^/]+$/.test(k) && !state.owned[k]) { setOwnedKey(k, true); added.push(k); }
    }
    if (data.settings) state.settings = { ...defaults, ...data.settings };
    save(); applyTheme(); syncLangBtn(); renderSettings();
    toast(`Backup importado: ${added.length} variantes novas somadas`, { undo: () => { for (const k of added) setOwnedKey(k, false); save(); renderSettings(); } });
  }

  /* ---------------- Sincronização (login com Google via Firebase) ---------------- */
  // Cada variante guarda [tenho?, quando mudou]. Ao juntar aparelhos, vale a mudança mais recente.
  // Nuvem: documento users/{uid} no Firestore, com as marcações num único campo JSON.
  const KEY_RE = /^(pt|en):[^/]+\/[^/]+\/[^/]+$/;
  const cloud = { api: null, user: null, unsub: null, configured: !!window.FIREBASE_CONFIG };
  let syncStatus = 'off', syncError = '', syncTimer, pushing = false, pushAgain = false, lastSync = 0;

  function localMarks() {
    const marks = {};
    for (const k of Object.keys(state.ts)) marks[k] = [state.owned[k] ? 1 : 0, state.ts[k]];
    for (const k of Object.keys(state.owned)) if (!marks[k]) marks[k] = [1, 0];
    return marks;
  }
  const parseMarks = (data) => { try { return JSON.parse((data && data.marks) || '{}'); } catch { return {}; } };

  // Junta as marcações remotas no local. Retorna { changed: local mudou, push: nuvem está desatualizada }.
  function mergeRemote(r) {
    let changed = false, push = false;
    for (const [k, val] of Object.entries(r || {})) {
      if (!Array.isArray(val) || !KEY_RE.test(k)) continue;
      const on = !!val[0], t = +val[1] || 0;
      const lt = k in state.ts ? state.ts[k] : (state.owned[k] ? 0 : -1);
      const lon = !!state.owned[k];
      if (t > lt || (t === lt && on && !lon)) {
        if (on) state.owned[k] = 1; else delete state.owned[k];
        state.ts[k] = t;
        if (on !== lon) changed = true;
      }
    }
    for (const [k, [on, t]] of Object.entries(localMarks())) {
      const rv = r && r[k];
      if (!rv || (+rv[1] || 0) < t || (!!rv[0] !== !!on)) { push = true; break; }
    }
    return { changed, push };
  }

  function persistLocal() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {} }

  function onRemoteData(data) {
    const { changed, push } = mergeRemote(parseMarks(data));
    if (changed) { persistLocal(); refreshAfterRemote(); }
    lastSync = Date.now();
    if (push) scheduleSync(300);
    else if (syncStatus !== 'pending' && !pushing) setSyncStatus('ok');
  }

  async function pushNow({ quiet = true } = {}) {
    if (!cloud.user) return;
    if (pushing) { pushAgain = true; return; }
    pushing = true; pushAgain = false;
    setSyncStatus('syncing');
    let changed = false;
    try {
      await cloud.api.update(cloud.user.uid, (data) => {
        const res = mergeRemote(parseMarks(data));
        changed = changed || res.changed;
        if (!res.push && data) return null;
        return { app: 'masterset-mega', version: 3, updated: new Date().toISOString(), marks: JSON.stringify(localMarks()) };
      });
      if (changed) { persistLocal(); refreshAfterRemote(); }
      lastSync = Date.now(); syncError = '';
      setSyncStatus('ok');
      if (!quiet) toast('Sincronizado');
    } catch (e) {
      const offline = !navigator.onLine || /unavailable|network|offline/i.test(e.code || e.message || '');
      syncError = offline ? 'Sem conexão. As marcações ficam guardadas e sobem quando a internet voltar.'
        : /permission/i.test(e.code || '') ? 'O Firebase recusou o acesso. Confira as regras do Firestore.' : (e.message || 'Erro ao sincronizar');
      setSyncStatus(offline ? 'offline' : 'error');
      if (!quiet) toast(offline ? 'Sem conexão para sincronizar' : syncError, { error: true });
    } finally {
      pushing = false;
      if (pushAgain) scheduleSync(300);
    }
  }

  function scheduleSync(ms = 1200) {
    if (!cloud.user) return;
    clearTimeout(syncTimer);
    if (syncStatus !== 'syncing') setSyncStatus('pending');
    syncTimer = setTimeout(() => pushNow(), ms);
  }

  function refreshAfterRemote() {
    if (current.view === 'set') {
      const y = window.scrollY;
      renderSet(); updateProgress(); renderCats(); window.scrollTo(0, y);
      if (!$('#sheet').hidden && sheetIdx != null) renderSheet();
    } else if (current.view === 'home') renderHome();
    else if (current.view === 'settings') { const c = $('#sync-status'); if (c) c.innerHTML = syncStatusHtml(); }
  }

  async function initCloud() {
    if (!cloud.configured) return;
    setSyncStatus('loading');
    try {
      cloud.api = await import('./cloud.js');
      await cloud.api.init(window.FIREBASE_CONFIG, onAuthChange);
    } catch (e) {
      cloud.api = null;
      syncError = navigator.onLine ? 'Não foi possível carregar o login. Recarregue a página.' : 'Sem conexão: o login fica disponível quando a internet voltar.';
      setSyncStatus('offline');
    }
  }

  function onAuthChange(user) {
    if (cloud.unsub) { cloud.unsub(); cloud.unsub = null; }
    cloud.user = user || null;
    if (!user) { setSyncStatus('signedout'); if (current.view === 'settings') renderSettings(); else if (current.view === 'home') renderHome(); return; }
    setSyncStatus('syncing');
    cloud.unsub = cloud.api.watch(user.uid, onRemoteData, (e) => {
      syncError = /permission/i.test(e.code || '') ? 'O Firebase recusou o acesso. Confira as regras do Firestore.' : (e.message || 'Erro ao sincronizar');
      setSyncStatus('error');
    });
    pushNow();
    if (current.view === 'settings') renderSettings(); else if (current.view === 'home') renderHome();
  }

  async function signIn() {
    if (!cloud.api) { await initCloud(); if (!cloud.api) { toast(syncError || 'Login indisponível', { error: true }); return; } }
    try {
      await cloud.api.signIn();
    } catch (e) {
      if (/popup-closed|cancelled-popup/.test(e.code || '')) return;
      const msg = /unauthorized-domain/.test(e.code || '') ? 'Este endereço não está autorizado no Firebase (Authentication › Settings › Authorized domains).'
        : /network/.test(e.code || '') ? 'Sem conexão para entrar.' : (e.message || 'Não foi possível entrar');
      toast(msg, { error: true });
    }
  }
  async function signOut() {
    if (cloud.api) await cloud.api.signOut();
    toast('Você saiu. O progresso continua salvo neste aparelho e na sua conta');
  }

  const SYNC_LABEL = { off: 'Desligada', loading: 'Carregando…', signedout: 'Não conectado', pending: 'Alterações a enviar…', syncing: 'Sincronizando…', ok: 'Sincronizado', offline: 'Sem conexão', error: 'Erro' };
  function setSyncStatus(st) {
    syncStatus = st;
    const dot = $('#sync-dot');
    dot.hidden = st === 'off' || st === 'signedout' || st === 'loading';
    dot.dataset.s = st;
    $('#btn-settings').title = dot.hidden ? 'Ajustes' : `Ajustes · Sincronização: ${SYNC_LABEL[st]}`;
    const line = $('#sync-status');
    if (line) line.innerHTML = syncStatusHtml();
  }
  function fmtTime(t) {
    if (!t) return 'ainda não';
    const d = new Date(t);
    const today = new Date().toDateString() === d.toDateString();
    return today ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }
  function syncStatusHtml() {
    const cls = syncStatus === 'error' || syncStatus === 'offline' ? 'bad' : syncStatus === 'ok' ? 'good' : '';
    return `<span class="sync-pill ${cls}">${esc(SYNC_LABEL[syncStatus])}</span> Última sincronização: ${esc(fmtTime(lastSync))}${syncError ? `<br><span class="sync-err">${esc(syncError)}</span>` : ''}`;
  }

  const GOOGLE_G = '<svg class="g-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

  function syncPanelHtml() {
    if (!cloud.configured) {
      return `<h3>Sincronização</h3>
        <div class="opt"><div><strong>Login com Google ainda não configurado</strong>
        <small>Falta ligar o app a um projeto do Firebase (arquivo js/firebase-config.js). Enquanto isso, o progresso fica salvo neste aparelho; use o Backup abaixo para levar a outro.</small></div></div>`;
    }
    if (cloud.user) {
      const u = cloud.user;
      return `<h3>Sincronização</h3>
        <div class="opt account">
          ${u.photoURL && /^https:\/\//.test(u.photoURL) ? `<img class="avatar" src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">` : `<span class="avatar ph">${esc((u.displayName || u.email || '?')[0].toUpperCase())}</span>`}
          <div><strong>${esc(u.displayName || 'Conta Google')}</strong><small>${esc(u.email || '')}</small>
          <small id="sync-status">${syncStatusHtml()}</small></div></div>
        <small class="sync-help">Entre com esta mesma conta no celular e no computador. As marcações dos dois idiomas sincronizam sozinhas.</small>
        <div class="btn-row">
          <button class="btn primary" id="btn-sync-now">Sincronizar agora</button>
          <button class="btn" id="btn-signout">Sair</button>
        </div>`;
    }
    return `<h3>Sincronização</h3>
      <div class="opt"><div><strong>Use no celular e no computador</strong>
        <small>Entre com sua conta do Google em cada aparelho. O progresso fica salvo na sua conta e aparece igual em todos.</small>
        ${syncError ? `<small class="sync-err">${esc(syncError)}</small>` : ''}</div></div>
      <div class="btn-row"><button class="btn google" id="btn-signin">${GOOGLE_G}Entrar com Google</button></div>`;
  }

  function bindSyncPanel() {
    const si = $('#btn-signin');
    if (si) si.addEventListener('click', signIn);
    const now = $('#btn-sync-now');
    if (now) now.addEventListener('click', () => pushNow({ quiet: false }));
    const out = $('#btn-signout');
    if (out) out.addEventListener('click', signOut);
  }
  main.addEventListener('click', (e) => { if (e.target.closest('[data-signin]')) signIn(); });

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && cloud.user && syncStatus !== 'ok') pushNow(); });
  window.addEventListener('online', () => { if (!cloud.api) initCloud(); else if (cloud.user) pushNow(); });
  window.addEventListener('pagehide', () => { if (syncStatus === 'pending') { clearTimeout(syncTimer); pushNow(); } });

  /* ---------------- Início ---------------- */
  applyTheme();
  syncLangBtn();
  route();
  setSyncStatus(cloud.configured ? 'loading' : 'off');
  initCloud();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
