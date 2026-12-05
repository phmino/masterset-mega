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
  const STAR_PATH = 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z';
  const STAR_SM = `<svg class="star-sm" viewBox="0 0 24 24" aria-label="Na lista de desejos"><path d="${STAR_PATH}"/></svg>`;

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
  const defaults = { extras: false, gray: true, view: 'grid', theme: 'auto', hidden: [], lang: 'pt',
    binder: { pocket: 9, mode: 'master' }, rates: null, ach: null };
  // owned: quantidade que tenho de cada variante ("pt:me01/001/N" → 2).
  // meta: lista de desejos ("…/001/#wish") e detalhes de cada variante ("…/001/N#det").
  // ts: quando cada chave mudou (usado para juntar aparelhos: vale a mudança mais recente).
  let state = { owned: {}, meta: {}, ts: {}, settings: { ...defaults } };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (saved && saved.owned) state = { owned: saved.owned, meta: saved.meta || {}, ts: saved.ts || {}, settings: { ...defaults, ...(saved.settings || {}) } };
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
    if (marksDirty) { marksDirty = false; scheduleSync(); scheduleAchievements(); }
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
      catch { toast('Não foi possível salvar neste navegador', { error: true }); }
    }, 250);
  }
  window.addEventListener('pagehide', () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {} });

  const okey = (setId, n, v) => `${state.settings.lang === 'en' ? 'en' : 'pt'}:${setId}/${n}/${v}`;
  const langPrefix = () => (state.settings.lang === 'en' ? 'en:' : 'pt:');
  const LANG_NAME = { pt: 'português', en: 'inglês' };
  function setQtyKey(k, q) {
    q = Math.max(0, Math.min(999, Math.floor(+q || 0)));
    if (q > 0) state.owned[k] = q; else delete state.owned[k];
    state.ts[k] = Date.now();
    marksDirty = true;
  }
  const setOwnedKey = (k, on) => setQtyKey(k, on ? (state.owned[k] || 1) : 0);
  const qtyOf = (setId, n, v) => state.owned[okey(setId, n, v)] || 0;
  const has = (setId, n, v) => qtyOf(setId, n, v) > 0;
  const setQty = (setId, n, v, q) => setQtyKey(okey(setId, n, v), q);
  const setOwned = (setId, n, v, on) => setOwnedKey(okey(setId, n, v), on);

  // Lista de desejos (por carta) e detalhes (por variante).
  const wishKey = (setId, n) => okey(setId, n, '#wish');
  const detKey = (setId, n, v) => okey(setId, n, v + '#det');
  const isWished = (setId, n) => !!state.meta[wishKey(setId, n)];
  function setMeta(k, val) {
    const empty = val == null || val === 0 || val === '' || (typeof val === 'object' && !Object.values(val).some((x) => x !== '' && x != null));
    if (empty) delete state.meta[k]; else state.meta[k] = val;
    state.ts[k] = Date.now();
    marksDirty = true;
  }

  const setsById = new Map(DATA.sets.map((s) => [s.id, s]));
  // Cada idioma é um master set próprio: cartas e variantes lançadas em português podem diferir das inglesas.
  const langVariants = (card) => (state.settings.lang === 'en' ? (card.ne ? [] : card.v) : (card.np ? [] : (card.pv || card.v)));
  const inLang = (card) => langVariants(card).length > 0;
  const slots = (card) => { const v = langVariants(card); return state.settings.extras ? v : v.filter((k) => k[0] !== 'X'); };
  const langCards = (set) => set.cards.filter(inLang).length;
  // Calcula algo como se o outro idioma estivesse ativo (para comparar as duas coleções).
  function withLang(lang, fn) { const old = state.settings.lang; state.settings.lang = lang; try { return fn(); } finally { state.settings.lang = old; } }

  function setStats(set) {
    let have = 0, total = 0, cardsHave = 0, cards = 0;
    for (const c of set.cards) {
      const all = langVariants(c);
      if (!all.length) continue;
      cards++;
      const ks = slots(c);
      let any = false;
      for (const k of ks) { total++; if (has(set.id, c.n, k)) { have++; any = true; } }
      if (!any) for (const k of all) if (has(set.id, c.n, k)) { any = true; break; }
      if (any) cardsHave++;
    }
    return { have, total, cardsHave, cards, pct: total ? have / total : 0 };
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
  const pctTxt = (p) => (p >= 1 ? '100%' : p > 0 && p < 0.001 ? '<0,1%' : `${Math.floor(p * 1000) / 10}%`.replace('.', ','));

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
    if (page === 'set' && setsById.has(arg) && langCards(setsById.get(arg))) openSet(setsById.get(arg));
    else if (page === 'fichario' && setsById.has(arg)) renderBinder(setsById.get(arg));
    else if (page === 'estatisticas') renderStats();
    else if (page === 'ajustes') renderSettings();
    else renderHome();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  function setChrome({ back = false, title = null, codeTxt = '', setMode = false, backTo = '#/' }) {
    current.backTo = backTo;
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
  $('#btn-back').addEventListener('click', () => { location.hash = current.backTo || '#/'; });

  /* ---------------- Início ---------------- */
  function renderHome() {
    current.view = 'home'; current.set = null;
    setChrome({});
    const hidden = new Set(state.settings.hidden);
    const visible = DATA.sets.filter((s) => !hidden.has(s.id) && langCards(s));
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
          <div class="set-meta"><span class="code">${esc(code(s))}</span><span>${esc(fmtDate(s.date))}</span><span>${stats.get(s.id).cards} cartas</span>${isDone ? '<span class="badge-done">★ Completo</span>' : ''}</div>
          <div class="bar${isDone ? ' done' : ''}"><i style="width:${(st.pct * 100).toFixed(2)}%"></i></div>
          <div class="set-nums"><span><b>${st.have}</b> / ${st.total} variantes</span><span>${pctTxt(st.pct)}</span></div>
        </div>
      </a>`;
    };
    const mainSets = visible.filter((s) => main_.includes(s));
    const otherSets = visible.filter((s) => !main_.includes(s));
    main.innerHTML = `
      <section class="hero-sum">
        <h2>Bloco Mega Evolução</h2>
        <div class="lang-cols" role="group" aria-label="Escolha a coleção">${['pt', 'en'].map((lg) => {
          const st = lg === curLang() ? { have, total } : withLang(lg, () => {
            let h = 0, t = 0;
            for (const s of DATA.sets) if (!hidden.has(s.id)) { const x = setStats(s); h += x.have; t += x.total; }
            return { have: h, total: t };
          });
          return `<button class="lang-col" data-switch-lang="${lg}" aria-pressed="${lg === curLang()}">
            <span class="lc-tag">${lg.toUpperCase()}</span>
            <span class="lc-name">Coleção em ${LANG_NAME[lg]}</span>
            <span class="lc-num"><b>${pctTxt(st.total ? st.have / st.total : 0)}</b> · ${st.have.toLocaleString('pt-BR')}/${st.total.toLocaleString('pt-BR')} variantes</span>
          </button>`;
        }).join('')}</div>
        <p>Cada idioma é um master set separado, com as cartas e variantes lançadas naquela língua. Toque numa coleção abaixo e marque as variantes que você tem.</p>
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
      <p class="foot-links"><a class="btn" href="#/estatisticas">Estatísticas, chances e conquistas</a></p>
      <p class="foot">Dados: TCGdex, atualizados em ${esc(DATA.generated.split('-').reverse().join('/'))}. ${cloud.user ? 'Progresso sincronizado com sua conta do Google.' : 'Seu progresso fica salvo neste aparelho.'}</p>`;
  }

  /* ---------------- Coleção ---------------- */
  function openSet(set) {
    if (current.set !== set) { current.status = 'all'; current.cat = 'all'; current.q = ''; $('#q').value = ''; }
    current.view = 'set'; current.set = set;
    setChrome({ back: true, title: sname(set), codeTxt: `${code(set)} · ${fmtDate(set.date)} · ${isPt() ? 'coleção PT' : 'coleção EN'}`, setMode: true });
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
      const m = q.match(QUICK_RE);
      if (m && m[2]) { const n = parseInt(card.n, 10), a = +m[1], b = +m[2]; if (!(n >= Math.min(a, b) && n <= Math.max(a, b))) return false; }
      else if (m) { if (parseInt(card.n, 10) !== parseInt(m[1], 10) && !card.n.toLowerCase().startsWith(m[1])) return false; }
      else if (!card.name.toLowerCase().includes(q) && !(card.pn || '').toLowerCase().includes(q) && !(card.il || '').toLowerCase().includes(q) && !card.n.toLowerCase().includes(q)) return false;
    }
    let ks = slots(card);
    if (current.cat !== 'all') ks = ks.filter((k) => vinfo(card, k).cat === current.cat);
    if (!ks.length) return false;
    if (current.status === 'missing') return ks.some((k) => !has(set.id, card.n, k));
    if (current.status === 'owned') return ks.some((k) => has(set.id, card.n, k));
    if (current.status === 'dupes') return ks.some((k) => qtyOf(set.id, card.n, k) > 1);
    if (current.status === 'wish') return isWished(set.id, card.n);
    return true;
  }

  function chipsHtml(set, card) {
    return slots(card).map((k) => {
      const vi = vinfo(card, k);
      const qn = qtyOf(set.id, card.n, k);
      const dim = current.cat !== 'all' && vi.cat !== current.cat;
      return `<button class="chip${k[0] === 'X' ? ' x' : ''}${dim ? ' dim' : ''}" data-v="${esc(k)}" aria-pressed="${qn > 0}" title="${esc(vi.l)}${qn > 1 ? ` · ${qn} unidades` : ''}" aria-label="${esc(vi.l)}${qn > 1 ? `, ${qn} unidades` : ''}">${esc(vi.s)}${qn > 1 ? `<b class="q">${qn}</b>` : ''}</button>`;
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
        <button class="row-name" data-open>${rar}<span>${esc(cname(card))}</span>${isWished(set.id, card.n) ? STAR_SM : ''}</button>
        <div class="chips">${chipsHtml(set, card)}</div>
      </div>`;
    }
    return `<div class="tile ${st}" data-idx="${idx}">
      <button class="tile-img" data-open aria-label="Ver ${esc(cname(card))} em detalhe">
        ${src ? `<img src="${src}" alt="" loading="lazy" decoding="async" data-fallback="card"${altAttr(imgAlt(card))}>` : placeholder(set, card)}
        <span class="tile-num">${esc(card.n)}</span>
        ${st === 'full' ? `<span class="tile-check">${CHECK}</span>` : ''}
        ${isWished(set.id, card.n) ? `<span class="tile-wish" title="Na lista de desejos">${STAR_SM}</span>` : ''}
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
        : current.status === 'dupes' ? '<b>Nenhuma repetida</b>Aumente a quantidade de uma variante na carta aberta (botão +) ou digite <b>45+</b> na busca.'
        : current.status === 'wish' ? '<b>Lista de desejos vazia</b>Abra uma carta e toque na estrela para adicioná-la.'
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
    const wasQty = qtyOf(set.id, card.n, v);
    const was = wasQty > 0;
    const on = force === undefined ? !was : force;
    if (on === was) return false;
    setOwned(set.id, card.n, v, on);
    save();
    afterChange([idx]);
    if (silent && !on && wasQty > 1) {
      toast(`✕ ${card.n} ${cname(card)} · ${vinfo(card, v).l} (tinha ${wasQty})`, {
        undo: () => { setQty(set.id, card.n, v, wasQty); save(); afterChange([idx]); },
      });
    }
    if (!silent) {
      const vi = vinfo(card, v);
      toast(`${on ? '✓' : '✕'} ${card.n} ${cname(card)} · ${vi.l}`, {
        undo: () => { setQty(set.id, card.n, v, wasQty); save(); afterChange([idx]); },
      });
    }
    return true;
  }

  function afterChange(idxs) {
    if (current.view === 'binder') refreshBinderSlots(idxs);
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
  // Entrada rápida: "45", "45r", "45+", "45r+", "1-30", "1-30n", "1-30+".
  const QUICK_RE = /^(\d+)(?:\s*-\s*(\d+))?\s*([a-z][a-z-]*)?\s*(\+)?$/;
  const SUFFIX = { n: 'N', f: 'H', h: 'H', r: 'R', rh: 'R', pb: 'R-pokeball', mb: 'R-masterball', en: 'R-energy', e: 'R-energy',
    db: 'R-duskball', fb: 'R-friendball', lb: 'R-loveball', qb: 'R-quickball', tr: 'R-team-rocket' };
  const q = $('#q');
  const fitPlaceholder = () => { q.placeholder = innerWidth < 560 ? 'Nº ou nome · Enter marca' : 'Nº ou nome · Enter marca (45, 45r, 45+, 1-30)'; };
  fitPlaceholder(); addEventListener('resize', fitPlaceholder);
  let qTimer;
  q.addEventListener('input', () => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { current.q = q.value; renderSet(); }, 90);
  });
  // Variante pedida por sufixo (45r, 45pb…) ou null se o sufixo não existe nessa carta.
  function variantFor(card, suffix) {
    const ks = slots(card);
    const v = SUFFIX[suffix] || ks.find((k) => vinfo(card, k).s.toLowerCase() === suffix);
    return v && langVariants(card).includes(v) ? v : null;
  }
  q.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { q.value = ''; current.q = ''; renderSet(); q.blur(); return; }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    clearTimeout(qTimer);
    current.q = q.value;
    const set = current.set;
    const val = q.value.trim().toLowerCase();
    const m = val.match(QUICK_RE);
    if (m && m[2]) { markRange(set, +m[1], +m[2], m[3], !!m[4]); return; }
    if (m) {
      const idx = set.cards.findIndex((c) => parseInt(c.n, 10) === parseInt(m[1], 10));
      if (idx < 0) { toast(`Não existe a carta ${m[1]} em ${sname(set)}`, { error: true }); return; }
      const card = set.cards[idx];
      const ks = slots(card);
      let v;
      if (m[3]) {
        v = variantFor(card, m[3]);
        if (!v) { toast(`${card.n} ${cname(card)} não tem “${m[3]}”. Opções: ${ks.map((k) => vinfo(card, k).s).join(', ')}`, { error: true }); return; }
      }
      if (m[4]) {
        // "45+" ou "45r+": soma uma unidade (repetida).
        v = v || ks.find((k) => has(set.id, card.n, k)) || ks[0];
        const before = qtyOf(set.id, card.n, v);
        setQty(set.id, card.n, v, before + 1); save(); afterChange([idx]);
        toast(`+1 ${card.n} ${cname(card)} · ${vinfo(card, v).l} (agora ${before + 1})`, {
          undo: () => { setQty(set.id, card.n, v, before); save(); afterChange([idx]); },
        });
      } else {
        if (!v) {
          v = ks.find((k) => !has(set.id, card.n, k));
          if (!v) { toast(`${card.n} ${cname(card)}: todas as variantes já marcadas. Use ${card.n}+ para somar uma repetida`); q.select(); return; }
        }
        toggle(idx, v, { force: m[3] ? undefined : true });
      }
      q.value = ''; current.q = ''; renderSet();
      return;
    }
    renderSet();
    if (current.visible.length === 1) openSheet(current.visible[0]);
  });

  // "1-30" marca a primeira variante de cada carta do intervalo; "1-30r" a reverse; "1-30+" soma uma unidade.
  function markRange(set, a, b, suffix, plus) {
    const lo = Math.min(a, b), hi = Math.max(a, b);
    const changed = [];
    for (const [i, c] of set.cards.entries()) {
      const n = parseInt(c.n, 10);
      if (!(n >= lo && n <= hi)) continue;
      const v = suffix ? variantFor(c, suffix) : slots(c)[0];
      if (!v) continue;
      const before = qtyOf(set.id, c.n, v);
      if (!plus && before > 0) continue;
      setQty(set.id, c.n, v, plus ? before + 1 : 1);
      changed.push([i, c.n, v, before]);
    }
    save();
    q.value = ''; current.q = '';
    renderSet(); updateProgress(); renderCats();
    if (!changed.length) { toast(`Nada a marcar entre ${lo} e ${hi}${suffix ? ` com “${suffix}”` : ''}`); return; }
    toast(`${changed.length} cartas ${plus ? 'somadas' : 'marcadas'} (${lo}–${hi}${suffix ? ` · ${suffix}` : ''})`, {
      undo: () => { for (const [, n, v, before] of changed) setQty(set.id, n, v, before); save(); renderSet(); updateProgress(); renderCats(); },
    });
  }

  /* ---------------- Folha de detalhe ---------------- */
  let sheetIdx = null;
  function openSheet(idx) {
    sheetIdx = idx; openDet = null;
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
  const COND = [['', '—'], ['NM', 'NM · Near Mint'], ['LP', 'LP · Lightly Played'], ['MP', 'MP · Moderately Played'], ['HP', 'HP · Heavily Played'], ['DMG', 'DMG · Danificada']];
  let openDet = null; // variante com o formulário de detalhes aberto
  function detFormHtml(set, card, k) {
    const d = state.meta[detKey(set.id, card.n, k)] || {};
    const val = (f) => esc(d[f] ?? '');
    return `<div class="det-form" data-detform="${esc(k)}">
      <label>Estado<select data-f="cond">${COND.map(([v, l]) => `<option value="${v}"${(d.cond || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>Graduação<input data-f="grade" value="${val('grade')}" placeholder="Ex.: PSA 10, CGC 9.5" autocomplete="off"></label>
      <label>Preço pago (R$)<input data-f="paid" value="${val('paid')}" inputmode="decimal" placeholder="0,00" autocomplete="off"></label>
      <label>Onde consegui<input data-f="where" value="${val('where')}" placeholder="Booster, loja, troca…" autocomplete="off"></label>
      <label>Data<input data-f="date" type="date" value="${val('date')}"></label>
      <label class="wide">Observação<textarea data-f="note" rows="2" placeholder="Ex.: centralização ruim, veio no ETB">${val('note')}</textarea></label>
    </div>`;
  }

  function renderSheet() {
    const set = current.set;
    const card = set.cards[sheetIdx];
    const pos = current.visible.indexOf(sheetIdx);
    const all = slots(card);
    const hiddenExtras = langVariants(card).length - all.length;
    const big = imgUrl(card, 'high');
    const wished = isWished(set.id, card.n);
    const bp = binderPos(set, sheetIdx);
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
            <div class="sheet-actions">
              <button class="icon-btn wish-btn" data-wish aria-pressed="${wished}" aria-label="${wished ? 'Tirar da lista de desejos' : 'Pôr na lista de desejos'}" title="${wished ? 'Na lista de desejos' : 'Pôr na lista de desejos'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_PATH}"/></svg></button>
              <button class="icon-btn" data-close aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
            </div>
          </div>
          ${bp ? `<a class="sheet-binder" href="#/fichario/${encodeURIComponent(set.id)}">No fichário: <b>página ${bp.page}</b>, posição ${bp.pos} <small>(folha ${bp.sheet}, ${bp.side})</small></a>` : ''}
          <div class="vlist">
            ${all.map((k, i) => {
              const vi = vinfo(card, k);
              const qn = qtyOf(set.id, card.n, k);
              const ch = qn ? '' : chanceText(set, card, k);
              const hasDet = !!state.meta[detKey(set.id, card.n, k)];
              return `<div class="vrow${qn ? ' on' : ''}">
                <button class="vbtn" data-v="${esc(k)}" aria-pressed="${qn > 0}">
                  <span class="box">${CHECK}</span>
                  <span><strong>${esc(vi.l)}</strong><small>${esc(vi.d)}${ch ? ` · ${esc(ch)}` : ''}</small></span>
                  ${i < 9 ? `<kbd>${i + 1}</kbd>` : ''}
                </button>
                <div class="vctl">
                  ${qn ? `<div class="stepper" role="group" aria-label="Quantidade de ${esc(vi.l)}">
                    <button data-dec="${esc(k)}" aria-label="Uma a menos">−</button><span class="qn" aria-live="polite">${qn}</span><button data-inc="${esc(k)}" aria-label="Uma a mais">+</button>
                  </div>` : ''}
                  <button class="det-btn${hasDet ? ' has' : ''}" data-det="${esc(k)}" aria-expanded="${openDet === k}" aria-label="Detalhes de ${esc(vi.l)}" title="Estado, graduação, preço pago…">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>
                  </button>
                </div>
                ${openDet === k ? detFormHtml(set, card, k) : ''}
              </div>`;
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
    if (next != null) { sheetIdx = next; openDet = null; renderSheet(); }
  }
  $('#sheet').addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) return closeSheet();
    const nav = e.target.closest('[data-nav]');
    if (nav) return sheetNav(+nav.dataset.nav);
    const set = current.set, card = set.cards[sheetIdx];
    const wb = e.target.closest('[data-wish]');
    if (wb) {
      const w = isWished(set.id, card.n);
      setMeta(wishKey(set.id, card.n), w ? null : 1); save();
      afterChange([sheetIdx]);
      toast(w ? 'Tirada da lista de desejos' : '★ Na lista de desejos');
      return;
    }
    const inc = e.target.closest('[data-inc], [data-dec]');
    if (inc) {
      const k = inc.dataset.inc || inc.dataset.dec;
      const now = qtyOf(set.id, card.n, k);
      setQty(set.id, card.n, k, now + (inc.dataset.inc ? 1 : -1)); save();
      afterChange([sheetIdx]);
      return;
    }
    const db = e.target.closest('[data-det]');
    if (db) { openDet = openDet === db.dataset.det ? null : db.dataset.det; renderSheet(); const f = $('#sheet [data-detform] select'); if (f) f.focus(); return; }
    const vb = e.target.closest('.vbtn');
    if (vb) toggle(sheetIdx, vb.dataset.v, { silent: true });
  });
  // Detalhes: salva enquanto digita, sem redesenhar a folha.
  $('#sheet').addEventListener('input', (e) => {
    const form = e.target.closest('[data-detform]');
    if (!form || sheetIdx == null) return;
    const set = current.set, card = set.cards[sheetIdx];
    const obj = {};
    for (const el of form.querySelectorAll('[data-f]')) obj[el.dataset.f] = el.value.trim();
    setMeta(detKey(set.id, card.n, form.dataset.detform), obj);
    save();
    const btn = $(`#sheet [data-det="${CSS.escape(form.dataset.detform)}"]`);
    if (btn) btn.classList.toggle('has', !!state.meta[detKey(set.id, card.n, form.dataset.detform)]);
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
    if (act === 'binder') { location.hash = `#/fichario/${encodeURIComponent(set.id)}`; return; }
    if (act === 'stats') { current.statsSet = set.id; location.hash = '#/estatisticas'; return; }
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


  /* ---------------- Planejador de fichário ---------------- */
  // Bolsos por página → [colunas, linhas].
  const POCKETS = { 4: [2, 2], 9: [3, 3], 12: [4, 3], 16: [4, 4] };
  const binderCfg = () => ({ pocket: 9, mode: 'master', ...(state.settings.binder || {}) });
  // Ordem das cartas no fichário: pelo número; no modo master, cada variante ocupa um bolso.
  function binderSlots(set) {
    const { mode } = binderCfg();
    const out = [];
    set.cards.forEach((c, i) => {
      const ks = slots(c);
      if (!ks.length) return;
      if (mode === 'basic') out.push({ idx: i, v: ks[0] });
      else for (const v of ks) out.push({ idx: i, v });
    });
    return out;
  }
  function binderPos(set, idx) {
    const list = binderSlots(set);
    const i = list.findIndex((x) => x.idx === idx);
    if (i < 0) return null;
    const per = +binderCfg().pocket || 9;
    const page = Math.floor(i / per) + 1;
    return { page, pos: (i % per) + 1, sheet: Math.ceil(page / 2), side: page % 2 ? 'frente' : 'verso' };
  }
  const slotOwned = (set, x) => {
    const c = set.cards[x.idx];
    return binderCfg().mode === 'basic' ? slots(c).some((k) => has(set.id, c.n, k)) : has(set.id, c.n, x.v);
  };

  function renderBinder(set) {
    current.view = 'binder'; current.set = set;
    current.visible = set.cards.map((_, i) => i);
    setChrome({ back: true, title: `Fichário · ${sname(set)}`, codeTxt: `${code(set)} · planejador`, backTo: `#/set/${encodeURIComponent(set.id)}` });
    const cfg = binderCfg();
    const [cols] = POCKETS[cfg.pocket] || POCKETS[9];
    const list = binderSlots(set);
    const per = +cfg.pocket;
    const pages = Math.max(1, Math.ceil(list.length / per));
    const have = list.filter((x) => slotOwned(set, x)).length;
    const pageHtml = (p) => {
      const items = list.slice((p - 1) * per, p * per);
      while (items.length < per) items.push(null);
      return `<section class="bpage" aria-label="Página ${p}">
        <h3>Página ${p} <small>folha ${Math.ceil(p / 2)} · ${p % 2 ? 'frente' : 'verso'}</small></h3>
        <div class="bgrid" style="--cols:${cols}">${items.map((x, i) => {
          if (!x) return '<div class="bslot empty" aria-hidden="true"></div>';
          const c = set.cards[x.idx];
          const vi = vinfo(c, x.v);
          const own = slotOwned(set, x);
          const src = imgUrl(c);
          return `<button class="bslot${own ? ' own' : ''}" data-idx="${x.idx}" data-v="${esc(x.v)}" title="${esc(`${c.n} ${cname(c)} · ${cfg.mode === 'basic' ? 'qualquer variante' : vi.l}`)}">
            ${src ? `<img src="${src}" alt="" loading="lazy" decoding="async"${altAttr(imgAlt(c))}>` : ''}
            <span class="blabel">${esc(c.n)}${cfg.mode === 'basic' ? '' : ` ${esc(vi.s)}`}</span>
            <span class="bpos">${i + 1}</span>
          </button>`;
        }).join('')}</div>
      </section>`;
    };
    // Página 1 fica sozinha à direita; depois verso + frente lado a lado, como no fichário aberto.
    const spreads = [[1]];
    for (let p = 2; p <= pages; p += 2) spreads.push(p + 1 <= pages ? [p, p + 1] : [p]);
    main.innerHTML = `<div class="binder">
      <div class="binder-ctl">
        <label class="ctl">Bolsos por página
          <select id="b-pocket">${Object.keys(POCKETS).map((n) => `<option value="${n}"${+n === +cfg.pocket ? ' selected' : ''}>${n} bolsos (${POCKETS[n][0]}×${POCKETS[n][1]})</option>`).join('')}</select>
        </label>
        <div class="seg" role="group" aria-label="O que guardar">
          <button data-bmode="master" aria-pressed="${cfg.mode === 'master'}">Master set (cada variante)</button>
          <button data-bmode="basic" aria-pressed="${cfg.mode === 'basic'}">Uma de cada carta</button>
        </div>
      </div>
      <p class="binder-sum"><b>${list.length}</b> bolsos em <b>${pages}</b> páginas (${Math.ceil(pages / 2)} folhas, frente e verso) · <b>${have}</b> preenchidos, <b>${list.length - have}</b> para guardar lugar.</p>
      <div class="spreads">${spreads.map((sp) => `<div class="spread${sp.length === 1 && sp[0] === 1 ? ' first' : ''}">${sp.map(pageHtml).join('')}</div>`).join('')}</div>
    </div>`;
    $('#b-pocket').addEventListener('change', (e) => { state.settings.binder = { ...cfg, pocket: +e.target.value }; save(); renderBinder(set); });
    for (const b of main.querySelectorAll('[data-bmode]')) b.addEventListener('click', () => { state.settings.binder = { ...cfg, mode: b.dataset.bmode }; save(); renderBinder(set); });
  }
  main.addEventListener('click', (e) => {
    if (current.view !== 'binder') return;
    const b = e.target.closest('.bslot[data-idx]');
    if (b) openSheet(+b.dataset.idx);
  });
  function refreshBinderSlots(idxs) {
    const set = current.set;
    for (const i of idxs) for (const el of main.querySelectorAll(`.bslot[data-idx="${i}"]`)) {
      el.classList.toggle('own', slotOwned(set, { idx: i, v: el.dataset.v }));
    }
  }

  /* ---------------- Chances de abertura (estimativas) ---------------- */
  // Quantas cartas de cada tipo saem por booster, em média.
  // Inglês (10 cartas): dados do TCGplayer, 5 mil+ pacotes de Mega Evolution — RR 1/5, Full Art 1/12, IR 1/9,
  // SIR 1/101, Gold 1/1.260; 4 comuns, 3 incomuns, 2 espaços de reverse (o 2º pode virar IR/SIR/Gold) e 1 rara.
  // Português (Copag, 6 cartas): mesma rara e mesmo espaço de reverse/IR, com 4 cartas comuns/incomuns em vez de 7
  // e um único espaço de reverse. A Copag não divulga a distribuição: são estimativas, ajustáveis nas Estatísticas.
  const RATES_BY_LANG = {
    en: { C: 4, U: 3, R: 0.71, RR: 0.2, UR: 0.083, IR: 0.111, SIR: 0.0099, MHR: 0.00079, MAR: 0.025, rev: 1.88, pat: 1 },
    pt: { C: 2.3, U: 1.7, R: 0.71, RR: 0.2, UR: 0.083, IR: 0.111, SIR: 0.0099, MHR: 0.00079, MAR: 0.025, rev: 0.88, pat: 0.88 },
  };
  const PACK_INFO = { en: 'Booster em inglês: 10 cartas.', pt: 'Booster em português (Copag): 6 cartas.' };
  const RATE_DEFAULT = RATES_BY_LANG.en;
  const RATE_LABEL = { C: 'Comum', U: 'Incomum', R: 'Rara', RR: 'Rara Dupla (ex)', IR: 'Ilustração Rara', UR: 'Full Art (UR)', SIR: 'SIR / SAR', MHR: 'Gold (MHR)', MAR: 'Mega Ataque Rara', rev: 'Reverse Foil', pat: 'Reverse com padrão' };
  const curLang = () => (state.settings.lang === 'en' ? 'en' : 'pt');
  // Taxas salvas por idioma ({ pt: {...}, en: {...} }); formato antigo (um objeto só) é descartado.
  const savedRates = () => { const r = state.settings.rates; return r && (r.pt || r.en) ? (r[curLang()] || {}) : {}; };
  const rates = () => ({ ...RATES_BY_LANG[curLang()], ...savedRates() });
  function saveRate(key, value) {
    const r = state.settings.rates && (state.settings.rates.pt || state.settings.rates.en) ? state.settings.rates : {};
    state.settings.rates = { ...r, [curLang()]: { ...(r[curLang()] || {}), [key]: value } };
  }
  const inBoosters = (set) => /^me\d/.test(set.id);
  function bucketOf(card, v) {
    if (v[0] === 'X') return null;
    if (v === 'R') return 'rev';
    if (v.startsWith('R-')) return 'pat';
    return card.r in RATE_DEFAULT ? card.r : null;
  }
  function buckets(set) {
    const out = new Map();
    for (const c of set.cards) for (const v of langVariants(c)) {
      const b = bucketOf(c, v);
      if (!b) continue;
      const st = out.get(b) || { n: 0, missing: 0 };
      st.n++;
      if (!has(set.id, c.n, v)) st.missing++;
      out.set(b, st);
    }
    return out;
  }
  const perPackSpecific = (rate, n) => (rate >= 1 ? 1 - Math.pow(1 - 1 / n, rate) : rate / n);
  const chanceNew = (rate, n, m) => (!m ? 0 : rate >= 1 ? 1 - Math.pow(1 - m / n, rate) : (rate * m) / n);
  function packsToComplete(rate, n, m) {
    if (!m) return 0;
    let h = 0;
    for (let i = 1; i <= m; i++) h += 1 / i;
    return (n * h) / rate; // colecionador de figurinhas: n·H(m) puxadas desse tipo
  }
  const fmtInt = (n) => Math.round(n).toLocaleString('pt-BR');
  let bucketCache = { key: '', map: null };
  function chanceText(set, card, v) {
    if (!inBoosters(set)) return '';
    const b = bucketOf(card, v);
    if (!b) return 'não vem em booster';
    const key = curLang() + set.id + JSON.stringify(state.settings.rates || {}) + state.settings.extras;
    if (bucketCache.key !== key) bucketCache = { key, map: buckets(set) };
    const st = bucketCache.map.get(b);
    const r = rates()[b];
    if (!st || !r) return '';
    return `~1 em ${fmtInt(1 / perPackSpecific(r, st.n))} boosters`;
  }

  /* ---------------- Conquistas ---------------- */
  function achievementsData() {
    const lp = langPrefix();
    let variants = 0, dupes = 0, patterns = 0;
    for (const [k, qn] of Object.entries(state.owned)) {
      if (!k.startsWith(lp)) continue;
      variants++; dupes += Math.max(0, qn - 1);
      if (/\/R-[^/#]+$/.test(k)) patterns++;
    }
    const first = { IR: false, UR: false, SIR: false, MHR: false };
    let bestIR = [0, 1], bestSIR = [0, 1], bestBasic = [0, 1], bestMaster = [0, 1];
    const better = (a, b) => (a[0] / a[1] > b[0] / b[1] ? a : b);
    for (const set of DATA.sets) {
      let irH = 0, irT = 0, sirH = 0, sirT = 0, cardsH = 0, slotsH = 0, slotsT = 0;
      for (const c of set.cards) {
        const ks = slots(c);
        let any = false;
        for (const k of ks) { slotsT++; if (has(set.id, c.n, k)) { slotsH++; any = true; } }
        if (any) { cardsH++; if (c.r in first) first[c.r] = true; }
        if (c.r === 'IR') { irT++; if (any) irH++; }
        if (c.r === 'SIR') { sirT++; if (any) sirH++; }
      }
      if (!inBoosters(set) || !slotsT) continue;
      if (irT) bestIR = better([irH, irT], bestIR);
      if (sirT) bestSIR = better([sirH, sirT], bestSIR);
      if (langCards(set)) bestBasic = better([cardsH, langCards(set)], bestBasic);
      bestMaster = better([slotsH, slotsT], bestMaster);
    }
    const other = lp === 'pt:' ? 'en:' : 'pt:';
    const bilingual = variants > 0 && Object.keys(state.owned).some((k) => k.startsWith(other));
    const details = Object.keys(state.meta).filter((k) => k.startsWith(lp) && k.endsWith('#det')).length;
    const wishes = Object.keys(state.meta).filter((k) => k.startsWith(lp) && k.endsWith('#wish')).length;
    const n = (have, goal) => [Math.min(have, goal), goal];
    return [
      ['first', 'Primeira carta', 'Marque sua primeira variante.', n(variants, 1)],
      ['v100', 'Cem na pasta', '100 variantes marcadas.', n(variants, 100)],
      ['v500', 'Meio milhar', '500 variantes marcadas.', n(variants, 500)],
      ['v1000', 'Mil variantes', '1.000 variantes marcadas.', n(variants, 1000)],
      ['ir', 'Arte de ilustração', 'Sua primeira Ilustração Rara.', [first.IR ? 1 : 0, 1]],
      ['fa', 'Full Art', 'Sua primeira Ultra Rara (Full Art).', [first.UR ? 1 : 0, 1]],
      ['sir', 'Especial', 'Sua primeira SIR / SAR.', [first.SIR ? 1 : 0, 1]],
      ['gold', 'Ouro', 'Sua primeira Mega Hiper Rara (Gold).', [first.MHR ? 1 : 0, 1]],
      ['allir', 'Galeria completa', 'Todas as IR de uma coleção.', bestIR],
      ['allsir', 'Galeria especial', 'Todas as SIR de uma coleção.', bestSIR],
      ['basic', 'Set básico', 'Uma de cada carta de uma coleção principal.', bestBasic],
      ['master', 'Master set', 'Todas as variantes de uma coleção principal.', bestMaster],
      ['patterns', 'Caçador de padrões', '50 reverses com padrão (Poké Ball, Energia…).', n(patterns, 50)],
      ['dupes', 'Pronto para trocar', '50 cartas repetidas.', n(dupes, 50)],
      ['wish', 'Lista de desejos', '10 cartas na lista de desejos.', n(wishes, 10)],
      ['details', 'Arquivista', 'Detalhes preenchidos em 10 cartas.', n(details, 10)],
      ['bilingual', 'Bilíngue', 'Cartas nas coleções em português e em inglês.', [bilingual ? 1 : 0, 1]],
    ].map(([id, title, desc, [have, goal]]) => ({ id, title, desc, have, goal, done: have >= goal && goal > 0 }));
  }
  let achTimer;
  function scheduleAchievements() { clearTimeout(achTimer); achTimer = setTimeout(checkAchievements, 700); }
  function checkAchievements() {
    const lp = langPrefix();
    const done = achievementsData().filter((a) => a.done);
    const seen = new Set(state.settings.ach || []);
    const firstRun = state.settings.ach == null;
    const fresh = done.filter((a) => !seen.has(lp + a.id));
    if (!fresh.length && !firstRun) return;
    for (const a of done) seen.add(lp + a.id);
    state.settings.ach = [...seen];
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {}
    if (!firstRun && fresh.length) toast(`Conquista: ${fresh.map((a) => a.title).join(', ')}`);
  }

  /* ---------------- Estatísticas ---------------- */
  function renderStats() {
    current.view = 'stats'; current.set = null;
    setChrome({ back: true, title: 'Estatísticas' });
    const lp = langPrefix();
    const hidden = new Set(state.settings.hidden);
    const visible = DATA.sets.filter((s) => !hidden.has(s.id) && langCards(s));
    let have = 0, total = 0, cardsHave = 0, cards = 0;
    const perSet = visible.map((s) => { const st = setStats(s); have += st.have; total += st.total; cardsHave += st.cardsHave; cards += st.cards; return [s, st]; });
    let physical = 0, dupes = 0;
    for (const [k, qn] of Object.entries(state.owned)) if (k.startsWith(lp)) { physical += qn; dupes += Math.max(0, qn - 1); }
    let paid = 0, paidN = 0;
    for (const [k, d] of Object.entries(state.meta)) {
      if (!k.startsWith(lp) || !k.endsWith('#det') || !d || !d.paid) continue;
      const v = parseFloat(String(d.paid).replace(/\./g, '').replace(',', '.'));
      if (!isNaN(v)) { paid += v; paidN++; }
    }
    const wishes = Object.keys(state.meta).filter((k) => k.startsWith(lp) && k.endsWith('#wish')).length;
    // Por tipo, somando as coleções visíveis.
    const byCat = new Map();
    for (const s of visible) for (const [cat, st] of catsInSet(s)) {
      const a = byCat.get(cat) || { have: 0, total: 0 };
      a.have += st.have; a.total += st.total; byCat.set(cat, a);
    }
    const barRow = (label, h, t, extra = '') => `<div class="srow"><span class="slabel">${label}</span>
      <div class="bar${t && h === t ? ' done' : ''}"><i style="width:${t ? ((h / t) * 100).toFixed(2) : 0}%"></i></div>
      <span class="snum"><b>${h}</b>/${t}${extra}</span></div>`;

    // Evolução: variantes marcadas por semana (últimas 12 semanas), pela data da última mudança.
    const WEEKS = 12, WEEK = 7 * 864e5;
    const now = new Date(); now.setHours(23, 59, 59, 999);
    const weeks = Array.from({ length: WEEKS }, () => 0);
    for (const k of Object.keys(state.owned)) {
      if (!k.startsWith(lp)) continue;
      const t = state.ts[k];
      if (!t) continue;
      const w = Math.floor((now - t) / WEEK);
      if (w >= 0 && w < WEEKS) weeks[WEEKS - 1 - w]++;
    }
    const chart = weekChart(weeks, now, WEEK);

    // Chances: coleção escolhida.
    const boosterSets = visible.filter(inBoosters);
    if (!boosterSets.some((s) => s.id === current.statsSet)) current.statsSet = (boosterSets.find((s) => setStats(s).pct < 1) || boosterSets[0] || {}).id;
    const cs = setsById.get(current.statsSet);
    const r = rates();
    let chanceHtml = '<p class="muted">Nenhuma coleção de booster visível.</p>';
    if (cs) {
      const bk = buckets(cs);
      const rows = [...bk.entries()].sort((a, b) => r[b[0]] - r[a[0]]);
      let worst = null;
      const body = rows.map(([b, st]) => {
        const packs = packsToComplete(r[b], st.n, st.missing);
        if (st.missing && (!worst || packs > worst[1])) worst = [b, packs];
        return `<tr><th scope="row">${esc(RATE_LABEL[b])}</th><td>${st.n - st.missing}/${st.n}</td>
          <td>${st.missing ? pctTxt(chanceNew(r[b], st.n, st.missing)) : '—'}</td>
          <td>${st.missing ? '~' + fmtInt(packs) : '<span class="ok">completo</span>'}</td></tr>`;
      }).join('');
      chanceHtml = `
        <label class="ctl">Coleção <select id="st-set">${boosterSets.map((s) => `<option value="${esc(s.id)}"${s.id === cs.id ? ' selected' : ''}>${esc(sname(s))}</option>`).join('')}</select></label>
        <p class="muted">${PACK_INFO[curLang()]} ${curLang() === 'pt' ? 'As chances das raras seguem o booster inglês (mesmo espaço de rara e de IR/SIR); comuns, incomuns e reverses vêm em menor quantidade. A Copag não divulga números oficiais.' : 'Taxas medidas pelo TCGplayer em mais de 5 mil pacotes de Mega Evolution.'}</p>
        ${worst ? `<p class="chance-head">Para completar só abrindo boosters: <b>~${fmtInt(worst[1])} boosters</b>, limitado pela raridade mais difícil (${esc(RATE_LABEL[worst[0]])}).</p>` : '<p class="chance-head"><b>Tudo o que vem em booster já está marcado.</b></p>'}
        <div class="table-wrap"><table class="stable">
          <thead><tr><th>Tipo</th><th>Tenho</th><th title="Chance de vir uma carta nova desse tipo em cada booster">Nova por booster</th><th>Boosters p/ completar</th></tr></thead>
          <tbody>${body}</tbody></table></div>
        <details class="rates"><summary>Ajustar taxas de abertura</summary>
          <p class="muted">Valores do booster ${curLang() === 'pt' ? 'em português' : 'em inglês'}; o outro idioma tem os seus. Mude se tiver números melhores (vale para todas as coleções deste idioma).</p>
          <div class="rates-grid">${Object.keys(RATE_DEFAULT).map((k) => {
            const per = r[k] >= 1;
            return `<label>${esc(RATE_LABEL[k])}<span class="rate-in">${per ? '' : '1 a cada'}
              <input type="number" min="${per ? '0.1' : '1'}" step="${per ? '0.1' : '1'}" data-rate="${k}" data-kind="${per ? 'per' : 'every'}" value="${per ? r[k] : Math.round(1 / r[k])}">
              ${per ? 'por booster' : 'boosters'}</span></label>`;
          }).join('')}</div>
          <button class="btn" id="rates-reset">Voltar aos valores padrão</button>
        </details>
        <p class="muted small">Estimativa matemática (problema do colecionador de figurinhas). Não considera trocas, compras avulsas nem variações entre lotes.</p>`;
    }

    const ach = achievementsData();
    const achDone = ach.filter((a) => a.done).length;
    main.innerHTML = `<div class="stats">
      <section class="hero-sum">
        <h2>Estatísticas <span class="lang-tag">coleção em ${isPt() ? 'português' : 'inglês'}</span></h2>
        <div class="sum-stats">
          <div><b>${pctTxt(total ? have / total : 0)}</b><span>do master set</span></div>
          <div><b>${have.toLocaleString('pt-BR')}</b><span>de ${total.toLocaleString('pt-BR')} variantes</span></div>
          <div><b>${cardsHave.toLocaleString('pt-BR')}</b><span>de ${cards.toLocaleString('pt-BR')} cartas</span></div>
          <div><b>${physical.toLocaleString('pt-BR')}</b><span>cartas físicas</span></div>
          <div><b>${dupes.toLocaleString('pt-BR')}</b><span>repetidas</span></div>
          <div><b>${wishes}</b><span>na lista de desejos</span></div>
          ${paidN ? `<div><b>${paid.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</b><span>pagos (${paidN} cartas)</span></div>` : ''}
        </div>
      </section>

      <div class="panel"><h3>Evolução</h3>${chart}</div>

      <div class="panel"><h3>Por tipo</h3>
        ${CATS.filter(([id]) => byCat.has(id)).map(([id, label]) => barRow(esc(label), byCat.get(id).have, byCat.get(id).total)).join('')}
      </div>

      <div class="panel"><h3>Por coleção</h3>
        ${perSet.map(([s, st]) => barRow(`<a href="#/set/${encodeURIComponent(s.id)}">${esc(sname(s))}</a>`, st.have, st.total, ` · ${pctTxt(st.pct)}`)).join('')}
      </div>

      <div class="panel" id="chances"><h3>Chances de tirar o que falta</h3>${chanceHtml}</div>

      <div class="panel"><h3>Conquistas <small>${achDone} de ${ach.length}</small></h3>
        <div class="ach-grid">${ach.map((a) => `<div class="ach${a.done ? ' done' : ''}">
          <span class="medal" aria-hidden="true">${a.done ? CHECK : ''}</span>
          <div><strong>${esc(a.title)}</strong><small>${esc(a.desc)}</small>
          ${!a.done && a.goal > 1 ? `<div class="bar thin"><i style="width:${((a.have / a.goal) * 100).toFixed(1)}%"></i></div><small class="tab">${a.have}/${a.goal}</small>` : ''}</div>
        </div>`).join('')}</div>
      </div>
    </div>`;
    const sel = $('#st-set');
    if (sel) sel.addEventListener('change', () => { current.statsSet = sel.value; renderStats(); $('#chances').scrollIntoView(); });
    for (const inp of main.querySelectorAll('[data-rate]')) inp.addEventListener('change', () => {
      const v = parseFloat(inp.value);
      if (!(v > 0)) return;
      saveRate(inp.dataset.rate, inp.dataset.kind === 'per' ? v : 1 / v);
      save(); renderStats(); $('#chances').scrollIntoView(); $('#chances details').open = true;
    });
    const rr = $('#rates-reset');
    if (rr) rr.addEventListener('click', () => {
      const r = state.settings.rates && (state.settings.rates.pt || state.settings.rates.en) ? { ...state.settings.rates } : {};
      delete r[curLang()];
      state.settings.rates = r; save(); renderStats(); $('#chances').scrollIntoView();
    });
  }

  // Barras por semana (uma série: dispensa legenda; o título nomeia). Dica ao passar o mouse com <title>.
  function weekChart(weeks, now, WEEK) {
    const W = 640, H = 180, padL = 30, padB = 26, padT = 18;
    const max = Math.max(...weeks, 1);
    const nice = max <= 5 ? 5 : max <= 10 ? 10 : Math.ceil(max / 10) * 10;
    const bw = (W - padL) / weeks.length;
    const y = (v) => H - padB - (v / nice) * (H - padB - padT);
    const fmt = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    const total = weeks.reduce((a, b) => a + b, 0);
    if (!total) return '<p class="muted">Nada marcado nas últimas 12 semanas. As barras aparecem conforme você marca cartas.</p>';
    const bars = weeks.map((v, i) => {
      const start = new Date(now - (weeks.length - i) * WEEK + 1);
      const x = padL + i * bw + bw * 0.18, w = bw * 0.64;
      const top = y(v), h = H - padB - top;
      const label = `Semana de ${fmt(start)}: ${v} variantes`;
      return `<g class="wbar"><title>${label}</title>
        <rect class="hit" x="${padL + i * bw}" y="${padT}" width="${bw}" height="${H - padB - padT}"/>
        ${v ? `<path class="mark" d="M${x},${H - padB} V${top + 4} q0,-4 4,-4 h${w - 8} q4,0 4,4 V${H - padB} Z"/>` : ''}
        ${v && v === max ? `<text class="vlab" x="${x + w / 2}" y="${top - 5}" text-anchor="middle">${v}</text>` : ''}
        ${i % 3 === 0 || i === weeks.length - 1 ? `<text class="xlab" x="${padL + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle">${fmt(start)}</text>` : ''}
      </g>`;
    }).join('');
    return `<p class="muted">Variantes marcadas por semana · ${total} nas últimas 12 semanas</p>
      <div class="chart-wrap"><svg class="wchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Variantes marcadas por semana nas últimas 12 semanas, total ${total}">
        <line class="grid" x1="${padL}" x2="${W}" y1="${y(nice)}" y2="${y(nice)}"/><text class="ylab" x="${padL - 6}" y="${y(nice) + 4}" text-anchor="end">${nice}</text>
        <line class="grid" x1="${padL}" x2="${W}" y1="${y(nice / 2)}" y2="${y(nice / 2)}"/><text class="ylab" x="${padL - 6}" y="${y(nice / 2) + 4}" text-anchor="end">${nice / 2}</text>
        <line class="axis" x1="${padL}" x2="${W}" y1="${H - padB}" y2="${H - padB}"/>
        ${bars}
      </svg></div>`;
  }

  /* ---------------- Idioma ---------------- */
  function syncLangBtn() {
    for (const b of document.querySelectorAll('#lang-seg [data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === curLang());
    document.documentElement.dataset.lang = curLang();
  }
  function setLang(lang) {
    state.settings.lang = lang === 'en' ? 'en' : 'pt';
    save(); syncLangBtn();
    if (current.view === 'set') {
      const y = window.scrollY;
      if (!langCards(current.set)) { location.hash = '#/'; toast(`${sname(current.set)} não foi lançada ${isPt() ? 'em português' : 'em inglês'}`); return; }
      setChrome({ back: true, title: sname(current.set), codeTxt: `${code(current.set)} · ${fmtDate(current.set.date)} · ${isPt() ? 'coleção PT' : 'coleção EN'}`, setMode: true });
      renderCats(); updateProgress(); renderSet(); window.scrollTo(0, y);
      if (!$('#sheet').hidden && sheetIdx != null) renderSheet();
    } else if (current.view === 'settings') renderSettings();
    else if (current.view === 'stats') renderStats();
    else if (current.view === 'binder') renderBinder(current.set);
    else renderHome();
    toast(isPt() ? 'Coleção em português' : 'Coleção em inglês');
  }
  $('#lang-seg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]');
    if (b && b.dataset.lang !== curLang()) setLang(b.dataset.lang);
  });
  main.addEventListener('click', (e) => { const b = e.target.closest('[data-switch-lang]'); if (b) setLang(b.dataset.switchLang); });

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
        <small style="color:var(--muted);display:block;padding-bottom:12px">Atalhos na busca da coleção: <b>45</b> + Enter marca a próxima variante que falta; sufixos escolhem a variante (<b>45r</b> reverse, <b>45pb</b> Poké Ball, <b>45f</b> foil, <b>45n</b> normal). <b>45+</b> ou <b>45r+</b> soma uma repetida. <b>1-30</b> marca a primeira variante das cartas 1 a 30; <b>1-30r</b> as reverses. Na carta aberta, teclas 1–9 marcam e ← → navegam.</small>
      </div>

      <div class="panel">
        <h3>Coleções exibidas</h3>
        ${DATA.sets.map((set) => `<label class="opt" for="vis-${esc(set.id)}"><div><strong>${esc(sname(set))}</strong><small>${esc(code(set))} · ${esc(fmtDate(set.date))} · ${langCards(set) ? `${langCards(set)} cartas em ${LANG_NAME[langPrefix().slice(0, 2)]}` : `não lançada em ${LANG_NAME[langPrefix().slice(0, 2)]}`}</small></div>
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
      const before = Object.entries(state.owned).filter(([k]) => k.startsWith(lp));
      const beforeMeta = Object.entries(state.meta).filter(([k]) => k.startsWith(lp));
      for (const [k] of before) setQtyKey(k, 0);
      for (const [k] of beforeMeta) setMeta(k, null);
      save(); renderSettings();
      toast(`Progresso em ${LANG_NAME[lp.slice(0, 2)]} apagado`, { undo: () => { for (const [k, v] of before) setQtyKey(k, v); for (const [k, v] of beforeMeta) setMeta(k, v); save(); renderSettings(); } });
    });
  }

  function backupText() {
    return JSON.stringify({ app: 'masterset-mega', version: 4, exported: new Date().toISOString(), owned: state.owned, meta: state.meta, settings: state.settings });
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
    if (!data || data.app !== 'masterset-mega' || !data.owned || typeof data.owned !== 'object') { toast('Arquivo inválido: não é um backup deste app', { error: true }); return; }
    // Versões antigas guardavam uma lista de chaves; a atual guarda { chave: quantidade }.
    const entries = Array.isArray(data.owned) ? data.owned.map((k) => [k, 1]) : Object.entries(data.owned);
    const added = [];
    for (let [k, qn] of entries) {
      if (typeof k !== 'string') continue;
      if (/^[^:/]+\/[^/]+\/[^/]+$/.test(k)) k = langPrefix() + k; // backup antigo, sem idioma
      if (/^(pt|en):[^/]+\/[^/]+\/[^/]+$/.test(k) && !k.includes('#') && !state.owned[k]) { setQtyKey(k, +qn || 1); added.push(k); }
    }
    for (const [k, v] of Object.entries(data.meta || {})) if (/^(pt|en):[^/]+\/[^/]+\/[^/]+$/.test(k) && k.includes('#') && !state.meta[k]) setMeta(k, v);
    if (data.settings) state.settings = { ...defaults, ...data.settings, ach: state.settings.ach };
    save(); applyTheme(); syncLangBtn(); renderSettings();
    toast(`Backup importado: ${added.length} variantes novas somadas`, { undo: () => { for (const k of added) setQtyKey(k, 0); save(); renderSettings(); } });
  }

  /* ---------------- Sincronização (login com Google via Firebase) ---------------- */
  // Cada variante guarda [tenho?, quando mudou]. Ao juntar aparelhos, vale a mudança mais recente.
  // Nuvem: documento users/{uid} no Firestore, com as marcações num único campo JSON.
  const KEY_RE = /^(pt|en):[^/]+\/[^/]+\/[^/]+$/;
  const cloud = { api: null, user: null, unsub: null, configured: !!window.FIREBASE_CONFIG };
  let syncStatus = 'off', syncError = '', syncTimer, pushing = false, pushAgain = false, lastSync = 0;

  // Valor atual de uma chave: quantidade (variantes) ou objeto/1 (desejos e detalhes). 0 = vazio.
  const valueOf = (k) => (k.includes('#') ? (state.meta[k] ?? 0) : (state.owned[k] || 0));
  const isEmpty = (v) => !v;
  function localMarks() {
    const marks = {};
    for (const k of Object.keys(state.ts)) marks[k] = [valueOf(k), state.ts[k]];
    for (const k of Object.keys(state.owned)) if (!marks[k]) marks[k] = [state.owned[k], 0];
    for (const k of Object.keys(state.meta)) if (!marks[k]) marks[k] = [state.meta[k], 0];
    return marks;
  }
  function applyValue(k, v) {
    if (k.includes('#')) { if (isEmpty(v)) delete state.meta[k]; else state.meta[k] = v; }
    else { const n = typeof v === 'number' ? v : (v ? 1 : 0); if (n > 0) state.owned[k] = n; else delete state.owned[k]; }
  }
  const parseMarks = (data) => { try { return JSON.parse((data && data.marks) || '{}'); } catch { return {}; } };

  // Junta as marcações remotas no local. Retorna { changed: local mudou, push: nuvem está desatualizada }.
  function mergeRemote(r) {
    let changed = false, push = false;
    for (const [k, val] of Object.entries(r || {})) {
      if (!Array.isArray(val) || !KEY_RE.test(k)) continue;
      const rvVal = val[0], t = +val[1] || 0;
      const lv = valueOf(k);
      const lt = k in state.ts ? state.ts[k] : (isEmpty(lv) ? -1 : 0);
      if (t > lt || (t === lt && !isEmpty(rvVal) && isEmpty(lv))) {
        applyValue(k, rvVal);
        state.ts[k] = t;
        if (JSON.stringify(valueOf(k)) !== JSON.stringify(lv)) changed = true;
      }
    }
    for (const [k, [v, t]] of Object.entries(localMarks())) {
      const rv = r && r[k];
      if (!rv || (+rv[1] || 0) < t || JSON.stringify(rv[0]) !== JSON.stringify(v)) { push = true; break; }
    }
    return { changed, push };
  }

  function persistLocal() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {} }

  function onRemoteData(data) {
    const { changed, push } = mergeRemote(parseMarks(data));
    if (changed) { persistLocal(); refreshAfterRemote(); scheduleAchievements(); }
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
        return { app: 'masterset-mega', version: 4, updated: new Date().toISOString(), marks: JSON.stringify(localMarks()) };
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
    else if (current.view === 'stats') renderStats();
    else if (current.view === 'binder') renderBinder(current.set);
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
  checkAchievements();
  setSyncStatus(cloud.configured ? 'loading' : 'off');
  initCloud();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
