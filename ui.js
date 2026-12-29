// Tambahan UI. Tidak mengubah app.js; hanya memakai fungsi globalnya bila ada.
document.addEventListener('DOMContentLoaded', () => {
  const call = (name, ...args) => typeof window[name] === 'function' && window[name](...args);
  const nav = document.getElementById('navbar');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 20);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  const bar = document.createElement('nav');
  bar.className = 'x-bottom';
  bar.setAttribute('aria-label', 'Navigasi utama');
  [['Beranda', () => call('showHome')],
   ['Cari', () => { if (!document.querySelector('.nav-inner.search-open')) call('toggleMobileSearch'); document.getElementById('searchInput').focus(); }],
   ['Film', () => call('showCategory', 'movie')],
   ['Serial', () => call('showCategory', 'tv')],
   ['Watchlist', () => call('showWatchlist')]
  ].forEach(([label, go], i) => {
    const b = document.createElement('button');
    b.type = 'button';
    const icons = ['M3 11l9-8 9 8v10H3z', 'M11 4a7 7 0 100 14 7 7 0 000-14zm5 12l5 5', 'M3 5h18v14H3zM8 5v14M16 5v14', 'M3 7h18v13H3zM8 3l4 4 4-4', 'M6 3h12v18l-6-4-6 4z'];
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i]}"/></svg>${label}`; if (!i) b.className = 'on';
    b.onclick = () => {
      bar.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      go(); if (label !== 'Cari') scrollTo({ top: 0 });
    };
    bar.append(b);
  });
  document.body.append(bar);
  // Sorot menu bawah mengikuti halaman aktif
  const sync = () => {
    const id = document.querySelector('.page.active')?.id;
    const i = id === 'homePage' ? 0 : id === 'searchPage' ? 1 : id === 'watchlistPage' ? 4
      : document.getElementById('navSeries').classList.contains('active') ? 3 : 2;
    [...bar.children].forEach((b, n) => b.classList.toggle('on', n === i));
  };
  document.querySelectorAll('.page').forEach(p => new MutationObserver(() => setTimeout(sync)).observe(p, { attributes: true, attributeFilter: ['class'] }));

  const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text || '' });
  function card(x, type) {
    // Pakai card asli dari app.js (sudah ada tombol favorit)
    if (typeof window.createCard === 'function') {
      const t = document.createElement('template');
      t.innerHTML = window.createCard(x, type).trim();
      return t.content.firstElementChild;
    }
    const c = el('button', 'card x-card'); c.type = 'button';
    const img = el('img', 'card-poster');
    Object.assign(img, { loading: 'lazy', width: 342, height: 513, alt: x.title || x.name, src: 'https://image.tmdb.org/t/p/w342' + x.poster_path });
    const body = el('div', 'card-body');
    const year = (x.release_date || x.first_air_date || '').slice(0, 4);
    body.append(el('div', 'card-title', x.title || x.name),
      el('div', 'card-meta', [year, x.vote_average ? '★ ' + x.vote_average.toFixed(1) : ''].filter(Boolean).join('  ')));
    c.append(img, body);
    c.onclick = () => call('openDetail', x.id, type);
    return c;
  }
  async function load(row, type, query) {
    row.replaceChildren(...Array.from({ length: 7 }, () => el('div', 'x-skel')));
    try {
      const r = await fetch(`/api/tmdb?path=/discover/${type}&${query.includes('sort_by') ? query : 'sort_by=popularity.desc&' + query}`, { signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw new Error(r.status);
      const items = (await r.json()).results.filter(x => x.poster_path);
      row.replaceChildren(...(items.length ? items.map(x => card(x, type)) : [el('p', 'card-meta', 'Belum ada judul di kategori ini.')]));
    } catch {
      const retry = el('button', 'btn-info', 'Gagal memuat. Coba lagi');
      retry.onclick = () => load(row, type, query);
      row.replaceChildren(retry);
    }
  }
  const io = new IntersectionObserver(list => list.forEach(e => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target); load(...e.target.job);
  }), { rootMargin: '300px' });
  const home = document.querySelector('#homePage .content-section');
  const addRow = (title) => {
    const s = el('div', 'row-section'), h = el('div', 'row-header'), row = el('div', 'cards-slider');
    h.append(el('h2', 'row-title', title)); s.append(h, row); home.append(s);
    return { s, row };
  };
  const anime = addRow('Anime Terbaru');
  anime.s.job = [anime.row, 'tv', 'with_genres=16&with_origin_country=JP&sort_by=first_air_date.desc&first_air_date.lte=' + new Date().toISOString().slice(0, 10)];
  io.observe(anime.s);
  // Satu baris film per negara dengan tab
  const world = addRow('Film per Negara'), tabs = el('div', 'x-tabs');
  world.row.before(tabs);
  let box = world.row;
  const pick = (code, b) => {
    tabs.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    const next = el('div', 'cards-slider'); box.replaceWith(next); box = next;
    load(next, 'movie', 'with_origin_country=' + code);
  };
  [['KR', 'Korea'], ['ID', 'Indonesia'], ['US', 'Barat'], ['JP', 'Jepang'], ['IN', 'India'], ['TH', 'Thailand']].forEach(([code, name]) => {
    const b = el('button', '', name); b.type = 'button'; b.onclick = () => pick(code, b); tabs.append(b);
  });
  world.s.job = [world.row, 'movie', 'with_origin_country=KR'];
  tabs.firstChild.className = 'on';
  io.observe(world.s);
});

// Fitur tambahan: membungkus fungsi app.js tanpa mengubah filenya.
(() => {
  const $ = id => document.getElementById(id);
  const api = async (path, params = {}) => {
    const r = await fetch('/api/tmdb?' + new URLSearchParams({ path, ...params }), { signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  };
  const make = (tag, props) => Object.assign(document.createElement(tag), props);

  // Filter tahun & negara + mode Anime
  let anime = false;
  const year = make('select', { ariaLabel: 'Tahun' }), country = make('select', { ariaLabel: 'Negara' });
  year.add(new Option('Semua Tahun', ''));
  for (let y = new Date().getFullYear(); y >= 1980; y--) year.add(new Option(y, y));
  [['', 'Semua Negara'], ['ID', 'Indonesia'], ['KR', 'Korea'], ['US', 'Amerika'], ['JP', 'Jepang'], ['IN', 'India'], ['TH', 'Thailand']]
    .forEach(([v, t]) => country.add(new Option(t, v)));
  for (const s of [year, country]) {
    const wrap = make('div', { className: 'filter-select-wrap' });
    wrap.append(s); document.querySelector('#categoryPage .filter-bar').append(wrap);
    s.onchange = () => window.filterCategory();
  }

  const loadOriginal = window.loadCategoryPage, showOriginal = window.showCategory;
  let version = 0;
  window.loadCategoryPage = async () => {
    const mine = ++version;
    if (!anime && !year.value && !country.value) return loadOriginal();
    const type = currentCategoryType, grid = $('categoryGrid');
    let sort = $('sortFilter').value;
    if (type === 'tv') sort = sort.replace('release_date', 'first_air_date');
    const params = { sort_by: sort, page: currentCategoryPage };
    const genre = [anime ? '16' : '', $('genreFilter').value].filter(Boolean).join(',');
    if (genre) params.with_genres = genre;
    if (anime || country.value) params.with_origin_country = country.value || 'JP';
    if (year.value) params[type === 'tv' ? 'first_air_date_year' : 'primary_release_year'] = year.value;
    grid.textContent = 'Memuat...';
    try {
      const data = await api('/discover/' + type, params);
      if (mine !== version) return;
      grid.innerHTML = data.results.map(x => createCard(x, type)).join('') || '<p>Tidak ada judul yang cocok. Ubah filternya.</p>';
      renderPagination(currentCategoryPage, Math.min(data.total_pages || 1, 20));
    } catch { if (mine === version) grid.textContent = 'Gagal memuat. Coba ganti filter atau muat ulang.'; }
  };
  window.showCategory = async type => { anime = false; year.value = country.value = ''; return showOriginal(type); };

  // Menu Anime & Genre
  const links = document.querySelector('.nav-links');
  const link = (text, go) => links.insertBefore(make('a', { href: '#', className: 'nav-link x-link', textContent: text,
    onclick: e => { e.preventDefault(); go(); } }), $('navWatchlist'));
  link('Anime', async () => {
    await window.showCategory('tv'); anime = true;
    $('categoryTitle').textContent = 'Anime';
    window.loadCategoryPage();
  });
  link('Genre', async () => { await window.showCategory('movie'); $('genreFilter').focus(); });

  // Autocomplete
  const input = $('searchInput'), list = make('datalist', { id: 'suggest' });
  document.body.append(list); input.setAttribute('list', 'suggest'); input.autocomplete = 'off';
  let timer;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2) return list.replaceChildren();
    timer = setTimeout(async () => {
      try {
        const data = await api('/search/multi', { query: q });
        if (q !== input.value.trim()) return;
        const names = data.results.filter(x => x.media_type !== 'person').map(x => x.title || x.name);
        list.replaceChildren(...[...new Set(names)].slice(0, 6).map(value => make('option', { value })));
      } catch { list.replaceChildren(); }
    }, 350);
  });

  // Detail: judul asli, negara, status, rekomendasi
  const detailOriginal = window.openDetail;
  const extra = make('div', {});
  $('modalCast').after(extra);
  const facts = make('div', {});
  $('modalOverview').after(facts);
  window.openDetail = async (id, type) => {
    extra.replaceChildren(); facts.replaceChildren();
    const done = detailOriginal(id, type);
    try {
      const [d, rec] = await Promise.all([api(`/${type}/${id}`), api(`/${type}/${id}/recommendations`)]);
      await done;
      if (!currentDetailItem || currentDetailItem.id !== id || currentDetailItem.type !== type) return;
      const original = d.original_title || d.original_name, name = d.title || d.name;
      const info = [original !== name && 'Judul asli: ' + original,
        d.production_countries?.length && 'Negara: ' + d.production_countries.map(c => c.name).join(', '),
        d.status && 'Status: ' + d.status].filter(Boolean);
      const row = make('div', { className: 'cards-slider' });
      row.innerHTML = rec.results.slice(0, 12).map(x => createCard(x, type)).join('');
      facts.replaceChildren(...info.map(t => make('p', { className: 'card-meta', textContent: t })));
      extra.replaceChildren(...(row.children.length ? [make('h3', { className: 'section-label', textContent: 'Rekomendasi terkait' }), row] : []));
    } catch { /* info tambahan opsional; detail utama tetap tampil */ }
    return done;
  };
})();

// Hero, player, dan filter hasil pencarian
(() => {
  const $ = id => document.getElementById(id);
  const make = (tag, props) => Object.assign(document.createElement(tag), props);

  // Hero: genre, durasi, favorit, tombol geser
  const fav = make('button', { type: 'button', className: 'btn-info' });
  $('heroSection').querySelector('.hero-actions').append(fav);
  const paint = item => {
    const type = item.media_type || (item.title ? 'movie' : 'tv');
    fav.textContent = isInWatchlist(item.id, type) ? 'Di Watchlist' : '+ Watchlist';
    return type;
  };
  const renderOriginal = window.renderHeroItem;
  window.renderHeroItem = async idx => {
    renderOriginal(idx);
    const item = heroItems[idx];
    if (!item) return;
    const type = paint(item);
    fav.onclick = e => {
      toggleWatchlistCard(e, item.id, type, item.title || item.name, getPosterUrl(item.poster_path) || '',
        getYear(item.release_date || item.first_air_date), (item.vote_average || 0).toFixed(1));
      paint(item);
    };
    try {
      const d = await tmdb(`/${type}/${item.id}`);
      if (heroItems[heroIndex] !== item) return;
      const minutes = d.runtime || d.episode_run_time?.[0];
      for (const text of [(d.genres || []).slice(0, 3).map(g => g.name).join(', '), minutes ? minutes + ' menit' : '']) {
        if (text) $('heroMeta').append(make('span', { textContent: text }));
      }
    } catch { /* meta tambahan opsional */ }
  };
  for (const [label, step, cls] of [['‹', -1, 'x-prev'], ['›', 1, 'x-next']]) {
    $('heroSection').append(make('button', { type: 'button', className: 'x-arrow ' + cls, textContent: label,
      ariaLabel: step < 0 ? 'Slide sebelumnya' : 'Slide berikutnya',
      onclick: () => { const n = Math.min(heroItems.length, 6); if (n) goHero((heroIndex + step + n) % n); } }));
  }

  // Daftar episode di bawah player
  const eps = make('div', { className: 'x-eps', hidden: true });
  $('sourceBar').after(eps);
  const sourceOriginal = window.loadSourceAuto;
  let shown = '';
  const episodes = async (id, season, current) => {
    const key = id + ':' + season;
    if (shown !== key) {
      shown = key; eps.replaceChildren();
      try {
        const data = await tmdb(`/tv/${id}/season/${season}`);
        if (shown !== key) return;
        eps.replaceChildren(...(data.episodes || []).filter(x => x.episode_number > 0).map(x => {
          const b = make('button', { type: 'button', textContent: x.episode_number, title: x.name || '' });
          b.onclick = () => openPlayer(id, 'tv', $('playerTitle').textContent.replace(/\s*[-–—·|]?\s*S\d+.*$/i, ''), season, x.episode_number);
          return b;
        }));
      } catch { shown = ''; }
    }
    for (const b of eps.children) b.classList.toggle('on', Number(b.textContent) === Number(playerCurrentEpisode || current));
  };
  window.loadSourceAuto = (id, type, season, episode, idx) => {
    eps.hidden = type !== 'tv';
    if (type === 'tv') episodes(id, season, episode);
    return sourceOriginal(id, type, season, episode, idx);
  };

  // Filter hasil pencarian: jenis dan tahun
  const bar = make('div', { className: 'filter-bar' });
  const kind = make('select', { ariaLabel: 'Jenis konten' }), year = make('select', { ariaLabel: 'Tahun' });
  [['', 'Semua jenis'], ['Film', 'Film'], ['Series', 'Serial TV']].forEach(([v, t]) => kind.add(new Option(t, v)));
  const none = make('p', { className: 'card-meta', textContent: 'Tidak ada hasil untuk filter ini.', hidden: true });
  for (const s of [kind, year]) { const w = make('div', { className: 'filter-select-wrap' }); w.append(s); bar.append(w); }
  $('searchGrid').before(bar, none);
  const apply = () => {
    const cards = [...$('searchGrid').querySelectorAll('.card')];
    let visible = 0;
    for (const c of cards) {
      const ok = (!kind.value || c.querySelector('.card-type-badge')?.textContent === kind.value)
        && (!year.value || c.querySelector('.card-meta span:last-child')?.textContent === year.value);
      c.hidden = !ok; visible += ok;
    }
    none.hidden = !cards.length || visible > 0;
  };
  kind.onchange = year.onchange = apply;
  new MutationObserver(() => {
    const years = [...$('searchGrid').querySelectorAll('.card-meta span:last-child')].map(x => x.textContent).filter(y => /^\d{4}$/.test(y));
    year.replaceChildren(new Option('Semua tahun', ''), ...[...new Set(years)].sort().reverse().map(y => new Option(y, y)));
    apply();
  }).observe($('searchGrid'), { childList: true });
})();

// Logo judul & trailer hero, Top 10, Lanjutkan Menonton, tab detail
(() => {
  const $ = id => document.getElementById(id);
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  const api = async (path, params = {}) => {
    const r = await fetch('/api/tmdb?' + new URLSearchParams({ path, ...params }), { signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  };
  const img = (path, size) => `https://image.tmdb.org/t/p/${size}${path}`;
  const trailer = async (type, id) => {
    const d = await api(`/${type}/${id}/videos`, { language: 'en-US' });
    const list = d.results.filter(v => v.site === 'YouTube' && /^[\w-]{6,20}$/.test(v.key));
    return (list.find(v => v.type === 'Trailer') || list[0])?.key;
  };
  const frame = (key, extra) => make('iframe', { title: 'Trailer', allow: 'autoplay; fullscreen; encrypted-media', allowFullscreen: true,
    src: `https://www.youtube-nocookie.com/embed/${key}?autoplay=1&rel=0&playsinline=1${extra}` });

  // Hero
  const renderPrev = window.renderHeroItem;
  let timer, video;
  const stop = () => { clearTimeout(timer); video?.remove(); video = null; };
  window.renderHeroItem = async idx => {
    stop();
    const title = $('heroTitle');
    renderPrev(idx);
    const item = heroItems[idx];
    if (!item) return;
    const type = item.media_type || (item.title ? 'movie' : 'tv');
    const wide = matchMedia('(min-width:900px) and (prefers-reduced-motion:no-preference)').matches;
    if (wide && !navigator.connection?.saveData) timer = setTimeout(async () => {
      try {
        const key = await trailer(type, item.id);
        if (!key || heroItems[heroIndex] !== item || !$('homePage').classList.contains('active') || document.querySelector('.modal.open') || scrollY > 200) return;
        stop(); video = frame(key, '&mute=1&controls=0'); video.className = 'x-hero-video';
        $('heroBg').after(video);
      } catch { /* gambar tetap tampil */ }
    }, 3500);
    try {
      const d = await api(`/${type}/${item.id}/images`, { include_image_language: 'id,en' });
      const logo = d.logos?.find(l => l.file_path.endsWith('.png'));
      if (!logo || heroItems[heroIndex] !== item) return;
      title.replaceChildren(make('img', { className: 'x-logo', src: img(logo.file_path, 'w500'), alt: item.title || item.name }));
    } catch { /* judul teks tetap tampil */ }
  };
  new MutationObserver(() => { if (document.querySelector('.modal.open')) stop(); })
    .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });

  new MutationObserver(() => { if (!$('homePage').classList.contains('active')) stop(); })
    .observe($('homePage'), { attributes: true, attributeFilter: ['class'] });

  // Top 10
  const top = make('div', { className: 'row-section' }), head = make('div', { className: 'row-header' }),
    row = make('div', { className: 'cards-slider x-top' });
  head.append(make('h2', { className: 'row-title', textContent: 'Top 10 Film Minggu Ini' }));
  top.append(head, row);
  $('historySection').after(top);
  api('/trending/movie/week').then(d => {
    row.replaceChildren(...d.results.slice(0, 10).map((x, i) => {
      const wrap = make('div', { className: 'x-rank' });
      wrap.innerHTML = createCard(x, 'movie');
      wrap.prepend(make('b', { textContent: i + 1 }));
      return wrap;
    }));
  }).catch(() => { top.hidden = true; });

  // Lanjutkan Menonton: gambar landscape
  const history = $('historyRow');
  const landscape = () => {
    let list = [];
    try { list = JSON.parse(localStorage.getItem('ng_history') || '[]'); } catch { return; }
    [...history.children].forEach(async (el, i) => {
      const h = list[i];
      if (!h || el.dataset.wide) return;
      el.dataset.wide = 1;
      try {
        const d = await api(`/${h.type}/${h.id}`);
        const pic = el.querySelector('img');
        if (d.backdrop_path && pic) { el.classList.add('x-wide'); pic.src = img(d.backdrop_path, 'w500'); }
      } catch { /* pakai poster */ }
    });
  };
  new MutationObserver(landscape).observe(history, { childList: true });
  landscape();

  // Detail: tombol trailer + tab
  const openPrev = window.openDetail;
  const tabs = make('div', { className: 'x-tabs' });
  $('modalActions').after(tabs);
  const player = make('div', { className: 'x-trailer' });
  tabs.before(player);
  const close = window.closeModal;
  window.closeModal = () => { player.replaceChildren(); close(); };
  window.openDetail = async (id, type) => {
    player.replaceChildren(); tabs.replaceChildren();
    await openPrev(id, type);
    const same = () => currentDetailItem?.id === id && currentDetailItem?.type === type;
    if (!same()) return;
    const extra = $('modalCast').nextElementSibling;
    const panels = [type === 'tv' && ['Episode', $('episodeSection')], ['Pemain', $('modalCast')], ['Serupa', extra]].filter(Boolean);
    const show = n => panels.forEach(([, el], i) => { el.classList.toggle('x-off', i !== n); tabs.children[i].classList.toggle('on', i === n); });
    tabs.replaceChildren(...panels.map(([label], i) => make('button', { type: 'button', textContent: label, onclick: () => show(i) })));
    show(0);
    try {
      const key = await trailer(type, id);
      if (!key || !same()) return;
      const b = make('button', { type: 'button', className: 'btn-info', textContent: 'Tonton Trailer',
        onclick: () => player.replaceChildren(frame(key, '')) });
      $('modalActions').append(b);
    } catch { /* tanpa trailer */ }
  };
})();

(() => {
  const hero = document.getElementById('heroSection');
  let x = 0;
  hero.addEventListener('touchstart', e => { x = e.touches[0].clientX; }, { passive: true });
  hero.addEventListener('touchend', e => {
    const d = e.changedTouches[0].clientX - x, n = Math.min(heroItems.length, 6);
    if (Math.abs(d) > 50 && n) goHero((heroIndex + (d < 0 ? 1 : -1) + n) % n);
  }, { passive: true });
})();

// Slider banner
(() => {
  const track = document.querySelector('.x-track'), dots = document.querySelector('.x-dots');
  if (!track) return;
  const slides = [...track.children];
  const at = () => Math.round(track.scrollLeft / (track.clientWidth || 1));
  const go = i => track.scrollTo({ left: i * track.clientWidth, behavior: 'smooth' });
  slides.forEach((slide, i) => {
    const dot = Object.assign(document.createElement('button'), { type: 'button', ariaLabel: 'Banner ' + (i + 1), onclick: () => go(i) });
    dots.append(dot);
    if (slide.dataset.go) slide.onclick = e => { e.preventDefault(); window.showCategory(slide.dataset.go); scrollTo({ top: 0 }); };
  });
  const paint = () => [...dots.children].forEach((d, i) => d.classList.toggle('on', i === at()));
  track.addEventListener('scroll', paint, { passive: true }); paint();
  let hold = 0;
  for (const type of ['pointerdown', 'touchstart', 'focusin', 'mousemove']) track.addEventListener(type, () => { hold = Date.now(); }, { passive: true });
  if (matchMedia('(prefers-reduced-motion:no-preference)').matches) {
    setInterval(() => { if (!document.hidden && track.clientWidth && Date.now() - hold > 8000) go((at() + 1) % slides.length); }, 5000);
  }
})();

// Sembunyikan sinopsis kosong di hero
(() => {
  const desc = document.getElementById('heroDesc');
  const check = () => { desc.hidden = desc.textContent === 'Deskripsi tidak tersedia.'; };
  new MutationObserver(check).observe(desc, { childList: true }); check();
})();

// Sembunyikan "Layar penuh" di perangkat yang tidak mendukungnya
(() => {
  const m = document.getElementById('playerModal');
  if (!m.requestFullscreen && !m.webkitRequestFullscreen) document.getElementById('fsBtn').hidden = true;
})();
