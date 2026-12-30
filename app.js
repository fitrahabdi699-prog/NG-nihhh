// ================================
//   NG NONTON — MAIN APP JS
//   By Setya Adi Hutama
// ================================

// ===== TMDB CONFIG =====
const TMDB_IMG = 'https://image.tmdb.org/t/p';
const TMDB_LANG = 'id-ID';

// ===== PLAYER SOURCES (3 sumber, disembunyikan dari user) =====
// Source URLs are resolved by the server; playback URLs remain visible in Network.
const STREAM_SOURCES = {movie: Array.from({length:15}, (_, i) => `Sumber ${i+1}`), tv: Array.from({length:15}, (_, i) => `Sumber ${i+1}`)};
// Pesan status saat mencari sumber
const SOURCE_STATUS_MSGS = [
  'Sedang memilih sumber terbaik...',
  'Mencoba sumber lain...',
  'Mengalihkan ke sumber cadangan...',
];
let sourceRetryTimer = null;

// ===== STATE =====
let currentPage = 'home';
let heroItems = [];
let heroIndex = 0;
let heroTimer = null;
let currentDetailItem = null;
let currentDetailType = null;
let currentCategoryType = 'movie';
let currentCategoryPage = 1;
let currentSeason = 1;
let playerSourceIndex = 0;
let playerAutoSwitching = false;
let playerCurrentId = null;
let playerCurrentType = null;
let playerCurrentSeason = 1;
let playerCurrentEpisode = 1;
let watchlist = JSON.parse(localStorage.getItem('ng_watchlist') || '[]');
let genres = { movie: [], tv: [] };
let searchDebounce = null;

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

function initApp() {
  applyAdblock();
  renderHistory();
  window.addEventListener('scroll', () => {
    document.getElementById('navbar').classList.toggle('scrolled', window.scrollY > 60);
  });
  fetchGenres().then(() => loadHome());
}

// ===== API HELPERS =====
async function tmdb(endpoint, params = {}) {
  const url = new URL('/api/tmdb', window.location.origin);
  url.searchParams.set('path', endpoint);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`TMDB Error: ${res.status}`);
  return res.json();
}

async function fetchGenres() {
  try {
    const [movieGenres, tvGenres] = await Promise.all([
      tmdb('/genre/movie/list'),
      tmdb('/genre/tv/list')
    ]);
    genres.movie = movieGenres.genres || [];
    genres.tv = tvGenres.genres || [];
  } catch (e) { console.error('fetchGenres error:', e); }
}

function getPosterUrl(path, size = 'w342') {
  return path ? `${TMDB_IMG}/${size}${path}` : null;
}
function getBackdropUrl(path, size = 'w1280') {
  return path ? `${TMDB_IMG}/${size}${path}` : null;
}
function getYear(dateStr) { return dateStr ? dateStr.substring(0, 4) : '—'; }

// ===== HOME =====
async function loadHome() {
  try {
    const [trending, popularTV, topRated, nowPlaying] = await Promise.all([
      tmdb('/trending/movie/week'),
      tmdb('/tv/popular'),
      tmdb('/movie/top_rated'),
      tmdb('/movie/now_playing')
    ]);
    heroItems = (trending.results || []).slice(0, 6);
    setupHero();
    renderSlider('trendingMovies', trending.results || [], 'movie');
    renderSlider('popularSeries', popularTV.results || [], 'tv');
    renderSlider('topRated', topRated.results || [], 'movie');
    renderSlider('nowPlaying', nowPlaying.results || [], 'movie');
  } catch (e) {
    console.error('loadHome error:', e);
    showToast('Gagal memuat konten. Periksa koneksi.', 'error');
  }
}

function setupHero() {
  if (!heroItems.length) return;
  renderHeroItem(heroIndex);
  const ind = document.getElementById('heroIndicators');
  ind.innerHTML = heroItems.slice(0, 6).map((_, i) =>
    `<div class="indicator ${i === 0 ? 'active' : ''}" onclick="goHero(${i})"></div>`
  ).join('');
  clearInterval(heroTimer);
  heroTimer = setInterval(() => {
    heroIndex = (heroIndex + 1) % Math.min(heroItems.length, 6);
    renderHeroItem(heroIndex);
    updateIndicators();
  }, 6000);
}

function renderHeroItem(idx) {
  const item = heroItems[idx];
  if (!item) return;
  const bg = getBackdropUrl(item.backdrop_path) || getBackdropUrl(item.poster_path);
  if (bg) document.getElementById('heroBg').style.backgroundImage = `url('${bg}')`;
  document.getElementById('heroTitle').textContent = item.title || item.name || '';
  document.getElementById('heroDesc').textContent = item.overview || 'Deskripsi tidak tersedia.';

  const rating = (item.vote_average || 0).toFixed(1);
  const year = getYear(item.release_date || item.first_air_date);
  const lang = item.original_language ? item.original_language.toUpperCase() : '';

  document.getElementById('heroMeta').innerHTML = `
    <span class="rating">
      <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
      ${rating}
    </span>
    <span class="meta-dot"></span>
    <span>${year}</span>
    ${lang ? `<span class="meta-dot"></span><span>${lang}</span>` : ''}
  `;
}

function goHero(idx) {
  heroIndex = idx;
  renderHeroItem(idx);
  updateIndicators();
  clearInterval(heroTimer);
  heroTimer = setInterval(() => {
    heroIndex = (heroIndex + 1) % Math.min(heroItems.length, 6);
    renderHeroItem(heroIndex);
    updateIndicators();
  }, 6000);
}
function updateIndicators() {
  document.querySelectorAll('.indicator').forEach((el, i) => {
    el.classList.toggle('active', i === heroIndex);
  });
}
function watchHero() {
  const item = heroItems[heroIndex];
  if (!item) return;
  openPlayer(item.id, item.media_type || 'movie', item.title || item.name, 1, 1);
}
function openDetailHero() {
  const item = heroItems[heroIndex];
  if (!item) return;
  openDetail(item.id, item.media_type === 'tv' ? 'tv' : 'movie');
}

// ===== RENDER SLIDER =====
function renderSlider(containerId, items, type) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = items.map(item => createCard(item, type)).join('');
}

// SVG ICONS
const ICON_PLAY = `<svg width="16" height="16" viewBox="0 0 24 24" fill="white"><polygon points="5 3 19 12 5 21 5 3"/></svg>`;
const ICON_BOOKMARK = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
const ICON_BOOKMARK_FILLED = `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
const ICON_STAR = `<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;

function createCard(item, type) {
  const poster = getPosterUrl(item.poster_path);
  const title = item.title || item.name || 'Unknown';
  const year = getYear(item.release_date || item.first_air_date);
  const rating = (item.vote_average || 0).toFixed(1);
  const wl = isInWatchlist(item.id, type);

  return `
    <div class="card" onclick="openDetail(${item.id}, '${type}')">
      ${poster
        ? `<img class="card-poster" src="${poster}" alt="${escapeHtml(title)}" loading="lazy" onerror="this.parentElement.querySelector('.card-poster-placeholder').style.display='flex';this.style.display='none'">`
        : ''
      }
      <div class="card-poster-placeholder" style="display:${poster ? 'none' : 'flex'}">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
      </div>
      <div class="card-overlay">
        <div class="card-play-btn">${ICON_PLAY}</div>
      </div>
      <div class="card-type-badge">${type === 'tv' ? 'Series' : 'Film'}</div>
      <button class="card-watchlist-btn ${wl ? 'saved' : ''}"
        onclick="toggleWatchlistCard(event, ${item.id}, '${type}', '${escapeHtml(title)}', '${poster || ''}', '${year}', '${rating}')"
        title="${wl ? 'Hapus dari watchlist' : 'Simpan ke watchlist'}">
        ${wl ? ICON_BOOKMARK_FILLED : ICON_BOOKMARK}
      </button>
      <div class="card-body">
        <a class="card-title seo-card-link" href="/${type === 'tv' ? 'series' : 'film'}/${item.id}-${String(title).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100) || 'detail'}" onclick="event.stopPropagation(); event.preventDefault(); openDetail(${item.id}, '${type}')">${escapeHtml(title)}</a>
        <div class="card-meta">
          <span class="card-rating">${ICON_STAR} ${rating}</span>
          <span>${year}</span>
        </div>
      </div>
    </div>
  `;
}

// ===== DETAIL MODAL =====
async function openDetail(id, type) {
  currentDetailItem = { id, type };
  currentDetailType = type;
  const modal = document.getElementById('detailModal');
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';

  document.getElementById('modalPoster').innerHTML = `<div class="modal-poster-placeholder"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg></div>`;
  document.getElementById('modalTitle').textContent = 'Memuat...';
  document.getElementById('modalMeta').innerHTML = '';
  document.getElementById('modalOverview').textContent = '';
  document.getElementById('modalBadges').innerHTML = '';
  document.getElementById('modalActions').innerHTML = '';
  document.getElementById('modalCast').innerHTML = '';
  document.getElementById('episodeSection').style.display = 'none';

  try {
    const [detail, credits] = await Promise.all([
      tmdb(`/${type}/${id}`, { append_to_response: 'videos' }),
      tmdb(`/${type}/${id}/credits`)
    ]);

    if (!currentDetailItem || currentDetailItem.id !== id || currentDetailItem.type !== type) return;
    const title = detail.title || detail.name || '';
    currentDetailItem.title = title;
    const poster = getPosterUrl(detail.poster_path, 'w500');
    const year = getYear(detail.release_date || detail.first_air_date);
    const rating = (detail.vote_average || 0).toFixed(1);
    const runtime = detail.runtime
      ? `${Math.floor(detail.runtime / 60)}j ${detail.runtime % 60}m`
      : detail.number_of_seasons ? `${detail.number_of_seasons} Season` : '';
    const overview = detail.overview || 'Deskripsi tidak tersedia.';
    const genreList = (detail.genres || []).slice(0, 3);
    const cast = (credits.cast || []).slice(0, 8);
    const wl = isInWatchlist(id, type);

    document.getElementById('modalPoster').innerHTML = poster
      ? `<img src="${poster}" alt="${escapeHtml(title)}" style="width:100%;height:100%;object-fit:cover">`
      : `<div class="modal-poster-placeholder"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg></div>`;

    document.getElementById('modalBadges').innerHTML = [
      `<span class="badge badge-year">${year}</span>`,
      ...genreList.map(g => `<span class="badge badge-genre">${g.name}</span>`)
    ].join('');

    document.getElementById('modalTitle').textContent = title;

    document.getElementById('modalMeta').innerHTML = `
      <span class="star">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        ${rating}
      </span>
      ${runtime ? `<span class="meta-item"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> ${runtime}</span>` : ''}
      ${detail.original_language ? `<span class="meta-item"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg> ${detail.original_language.toUpperCase()}</span>` : ''}
      ${detail.status ? `<span class="meta-item">${detail.status}</span>` : ''}
    `;

    document.getElementById('modalOverview').textContent = overview;

    document.getElementById('modalActions').innerHTML = `
      <button class="btn-play" onclick="openPlayer(${id}, '${type}', '${escapeHtml(title).replace(/'/g, "\\'")}', 1, 1)">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
        Tonton Sekarang
      </button>
      <button class="btn-watchlist" id="wlBtn" onclick="toggleWatchlistModal(${id}, '${type}', '${escapeHtml(title).replace(/'/g, "\\'")}', '${poster || ''}', '${year}', '${rating}')">
        ${wl
          ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg> Tersimpan`
          : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg> Simpan`
        }
      </button>
    `;

    if (cast.length) {
      document.getElementById('modalCast').innerHTML = `
        <p class="section-label">Pemain Utama</p>
        <div class="cast-list">
          ${cast.map(c => {
            const img = c.profile_path ? `${TMDB_IMG}/w92${c.profile_path}` : '';
            return `
              <div class="cast-item">
                ${img
                  ? `<img class="cast-avatar" src="${img}" alt="${escapeHtml(c.name)}" loading="lazy">`
                  : `<div class="cast-avatar" style="display:flex;align-items:center;justify-content:center;"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>`
                }
                <span class="cast-name">${escapeHtml(c.name)}</span>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    if (type === 'tv') {
      document.getElementById('episodeSection').style.display = 'block';
      document.getElementById('seasonSelector').innerHTML = '';
      document.getElementById('episodeList').innerHTML = '<p>Daftar season tidak tersedia.</p>';
    }
    if (type === 'tv' && detail.seasons) {
      const seasons = detail.seasons.filter(s => s.season_number > 0);
      if (seasons.length) {
        document.getElementById('episodeSection').style.display = 'block';
        currentSeason = seasons[0].season_number;
        renderSeasonButtons(seasons, id);
        loadEpisodes(id, currentSeason);
      }
    }

  } catch (e) {
    console.error('openDetail error:', e);
    document.getElementById('modalTitle').textContent = 'Gagal memuat detail';
    showToast('Gagal memuat detail konten', 'error');
  }
}

function renderSeasonButtons(seasons, id) {
  document.getElementById('seasonSelector').innerHTML = seasons.map(s => `
    <button class="season-btn ${s.season_number === currentSeason ? 'active' : ''}"
      onclick="selectSeason(${s.season_number}, ${id})">Season ${s.season_number}</button>
  `).join('');
}

async function selectSeason(num, id) {
  currentSeason = num;
  document.querySelectorAll('.season-btn').forEach(b => {
    b.classList.toggle('active', b.textContent.trim() === `Season ${num}`);
  });
  loadEpisodes(id, num);
}

let episodeListVersion = 0;
async function loadEpisodes(id, season) {
  const version = ++episodeListVersion;
  const list = document.getElementById('episodeList');
  list.innerHTML = '<p style="color:var(--text3);font-size:13px;padding:8px 0">Memuat episode...</p>';
  try {
    const data = await tmdb(`/tv/${id}/season/${season}`);
    if (version !== episodeListVersion || currentSeason !== season || currentDetailItem?.id !== id) return;
    const episodes = data.episodes || [];
    if (!episodes.length) {
      list.innerHTML = '<p style="color:var(--text3);font-size:13px">Episode tidak tersedia</p>';
      return;
    }
    list.replaceChildren(...episodes.filter(ep => ep.episode_number > 0).map(ep => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'episode-item';
      const num = document.createElement('span'); num.className = 'ep-num'; num.textContent = ep.episode_number;
      const info = document.createElement('span'); info.className = 'ep-info';
      const title = document.createElement('span'); title.className = 'ep-title'; title.textContent = ep.name || `Episode ${ep.episode_number}`;
      info.append(title);
      if (ep.runtime) { const time = document.createElement('span'); time.className = 'ep-runtime'; time.textContent = `${ep.runtime} menit`; info.append(time); }
      button.append(num, info);
      button.onclick = () => openPlayer(id, 'tv', currentDetailItem?.title || 'Series', season, ep.episode_number);
      return button;
    }));
  } catch (e) {
    if (version !== episodeListVersion || currentSeason !== season || currentDetailItem?.id !== id) return;
    list.innerHTML = '<p style="color:var(--text3);font-size:13px">Gagal memuat episode</p>';
  }
}

function closeModal() {
  currentDetailItem = null;
  document.getElementById('detailModal').classList.remove('open');
  document.body.style.overflow = '';
}

// ===== PLAYER =====
function openPlayer(id, type, title, season = 1, episode = 1) {
  closeModal();
  playerSourceIndex = Math.min(Number(localStorage.getItem('ng_source')) || 0, STREAM_SOURCES[type].length - 1);
  playerAutoSwitching = false;
  playerCurrentId = id;
  playerCurrentType = type;
  playerCurrentSeason = season;
  playerCurrentEpisode = episode;
  if (sourceRetryTimer) { clearTimeout(sourceRetryTimer); sourceRetryTimer = null; }

  const modal = document.getElementById('playerModal');
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
  document.getElementById('playerTitle').textContent = title + (type === 'tv' ? ` — S${season} E${episode}` : '');

  updateSeriesNav(id, type, season, episode, title);
  saveHistory(id, type, season, episode);
  updateSourceBar(playerSourceIndex);
  loadSourceAuto(id, type, season, episode, playerSourceIndex);
}

// Update tampilan source bar (nama sumber, counter, disable tombol)
function updateSourceBar(idx) {
  const sources = STREAM_SOURCES[playerCurrentType] || STREAM_SOURCES.movie;
  const nameEl    = document.getElementById('sourceNameEl');
  const counterEl = document.getElementById('sourceCounterEl');
  const prevBtn   = document.getElementById('sourcePrevBtn');
  const nextBtn   = document.getElementById('sourceNextBtn');
  if (nameEl) nameEl.textContent = sources[idx] || '—';
  if (counterEl) counterEl.textContent = `${idx + 1}/${sources.length}`;
  if (prevBtn) prevBtn.disabled = idx <= 0;
  if (nextBtn) nextBtn.disabled = idx >= sources.length - 1;
  const choices = document.getElementById('sourceChoices');
  if (choices) {
    choices.replaceChildren(...sources.map((name, i) => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'source-choice';
      button.textContent = name; button.setAttribute('aria-pressed', String(i === idx));
      button.onclick = () => { if (i !== playerSourceIndex) switchSource(i - playerSourceIndex); };
      return button;
    }));
  }
}

// Manual switch: arah = -1 (prev) atau +1 (next)
function switchSource(dir) {
  const sources = STREAM_SOURCES[playerCurrentType] || STREAM_SOURCES.movie;
  const newIdx = playerSourceIndex + dir;
  if (newIdx < 0 || newIdx >= sources.length || playerCurrentId == null) return;
  playerSourceIndex = newIdx;
  if (dir) localStorage.setItem('ng_source', newIdx);
  playerAutoSwitching = false;
  sourceSuccessFlag = false;
  clearSourceTimers();
  updateSourceBar(newIdx);
  loadSourceAuto(playerCurrentId, playerCurrentType, playerCurrentSeason, playerCurrentEpisode, newIdx);
}

// Tracker: apakah sudah terima sinyal sukses dari iframe saat ini
let sourceSuccessFlag = false;

function setPlayerStatus(text, sub) {
  const statusEl = document.getElementById('playerLoadingText');
  const subEl    = document.getElementById('playerLoadingSubText');
  if (statusEl) statusEl.textContent = text;
  if (subEl)    subEl.textContent    = sub || '';
}

function setPlayerError() {
  const loading = document.getElementById('playerLoading');
  if (loading) loading.classList.remove('hidden');

  const ringWrap = document.querySelector('.loader-ring-wrap');
  if (ringWrap) {
    ringWrap.innerHTML = `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path d="M15 9l-6 6M9 9l6 6"/></svg>`;
  }

  const statusEl = document.getElementById('playerLoadingText');
  const subEl    = document.getElementById('playerLoadingSubText');
  if (statusEl) statusEl.textContent = 'Konten tidak tersedia di semua sumber';
  if (subEl) subEl.innerHTML = `Coba ganti sumber secara manual pakai tombol ← → di bawah, atau tutup player.<br>
    <button onclick="closePlayer()" style="margin-top:14px;padding:8px 20px;background:rgba(255,255,255,0.08);color:#fff;border:1px solid rgba(255,255,255,0.15);border-radius:8px;cursor:pointer;font-size:13px;font-weight:600;">
      Tutup Player
    </button>`;
}

function resetPlayerRing() {
  const ringWrap = document.querySelector('.loader-ring-wrap');
  if (ringWrap) {
    ringWrap.innerHTML = `
      <div class="loader-ring"></div>
      <div class="loader-ring-2"></div>
      <div class="loader-dot"></div>
    `;
  }
}

function clearSourceTimers() {
  if (sourceRetryTimer) { clearTimeout(sourceRetryTimer); sourceRetryTimer = null; }
}

let sourceRequestVersion = 0;
async function loadSourceAuto(id, type, season, episode, idx) {
  const requestVersion = ++sourceRequestVersion;
  const sources = STREAM_SOURCES[type] || STREAM_SOURCES.movie;
  const frame = document.getElementById('playerFrame');
  const loading = document.getElementById('playerLoading');
  clearSourceTimers();
  if (frame._loadHandler) {
    frame.removeEventListener('load', frame._loadHandler);
    frame._loadHandler = null;
  }
  if (frame._msgCleanups) {
    frame._msgCleanups.forEach(fn => window.removeEventListener('message', fn));
    frame._msgCleanups = [];
  }
  if (idx >= sources.length) { setPlayerError(); return; }
  sourceSuccessFlag = false;
  resetPlayerRing();
  loading.classList.remove('hidden');
  setPlayerStatus('Memuat sumber...', `Sumber ${idx + 1} dari ${sources.length}`);
  const src = sources[idx];
  let url;
  try {
    const params = new URLSearchParams({type, id:String(id), season:String(season), episode:String(episode), index:String(idx)});
    const response = await fetch('/api/sources?' + params, {signal:AbortSignal.timeout(10000)});
    if (response.status === 404 && idx === 0) {
      if (requestVersion === sourceRequestVersion) {
        playerSourceIndex = 1;
        updateSourceBar(1);
        return loadSourceAuto(id, type, season, episode, 1);
      }
      return;
    }
    if (!response.ok) throw new Error('Source unavailable');
    const data = await response.json();
    if (requestVersion !== sourceRequestVersion || !document.getElementById('playerModal').classList.contains('open')) return;
    url = data.url;
    if (typeof url !== 'string' || !url.startsWith('https://')) throw new Error('Invalid source');
  } catch {
    if (requestVersion === sourceRequestVersion) { loading.classList.add('hidden'); showToast('Sumber gagal dimuat. Coba sumber lain.', 'error'); }
    return;
  }
  const expectedOrigin = new URL(url).origin;
  frame.src = 'about:blank';
  // A cross-origin iframe load does not prove playback succeeded.
  const onFrameLoad = () => {
    if (frame.src === 'about:blank') return;
    frame.removeEventListener('load', onFrameLoad);
    frame._loadHandler = null;
    clearSourceTimers();
    loading.classList.add('hidden');
  };
  frame._loadHandler = onFrameLoad;
  frame.addEventListener('load', onFrameLoad);
  const onMessage = (e) => {
    if (e.source !== frame.contentWindow || e.origin !== expectedOrigin) return;
    // Do not interpret arbitrary messages as successful playback.
  };
  window.addEventListener('message', onMessage);
  frame._msgCleanups = [onMessage];
  frame.src = url;
  // If loading stalls, let the viewer choose another source.
  sourceRetryTimer = setTimeout(() => {
    if (loading.classList.contains('hidden')) return;
    loading.classList.add('hidden');
    showToast('Sumber lambat. Coba sumber lain.', 'error');
  }, 12000);
}

// (duplicate switchSource removed — handled by the one above)

function closePlayer() {
  ++seriesNavVersion;
  ++sourceRequestVersion;
  clearSourceTimers();
  sourceSuccessFlag = false;
  const frame = document.getElementById('playerFrame');
  if (frame._loadHandler) { frame.removeEventListener('load', frame._loadHandler); frame._loadHandler = null; }
  if (frame._msgCleanups) { frame._msgCleanups.forEach(fn => window.removeEventListener('message', fn)); frame._msgCleanups = []; }
  frame.src = 'about:blank';
  document.getElementById('playerModal').classList.remove('open');
  document.body.style.overflow = '';
  document.getElementById('playerLoading').classList.remove('hidden');
  resetPlayerRing();
  setPlayerStatus('Sedang memilih sumber terbaik...', 'Harap tunggu sebentar');
}

// ===== CATEGORY =====
async function showCategory(type) {
  currentCategoryType = type;
  currentCategoryPage = 1;
  setActivePage('categoryPage');
  setActiveNav(type === 'movie' ? 'navMovies' : 'navSeries');
  document.getElementById('categoryTitle').textContent = type === 'movie' ? 'Semua Film' : 'Semua Series';

  const genreFilter = document.getElementById('genreFilter');
  genreFilter.innerHTML = `<option value="">Semua Genre</option>` +
    (genres[type] || []).map(g => `<option value="${g.id}">${g.name}</option>`).join('');

  await loadCategoryPage();
}

async function loadCategoryPage() {
  const type = currentCategoryType;
  const genreId = document.getElementById('genreFilter')?.value || '';
  const sort = document.getElementById('sortFilter')?.value || 'popularity.desc';
  const grid = document.getElementById('categoryGrid');

  grid.innerHTML = Array(12).fill(0).map(() => `
    <div class="skeleton-card">
      <div class="skeleton-poster"></div>
      <div class="skeleton-body">
        <div class="skeleton-line"></div>
        <div class="skeleton-line short"></div>
      </div>
    </div>
  `).join('');

  try {
    const params = { sort_by: sort, page: currentCategoryPage };
    if (genreId) params.with_genres = genreId;
    const data = await tmdb(`/discover/${type}`, params);
    const items = data.results || [];
    const totalPages = Math.min(data.total_pages || 1, 20);
    grid.innerHTML = items.map(item => createCard(item, type)).join('');
    renderPagination(currentCategoryPage, totalPages);
  } catch (e) {
    grid.innerHTML = '<p style="padding:40px;color:var(--text2)">Gagal memuat konten</p>';
  }
}

function filterCategory() { currentCategoryPage = 1; loadCategoryPage(); }

function renderPagination(current, total) {
  const container = document.getElementById('categoryPagination');
  const pages = [];
  for (let i = Math.max(1, current - 2); i <= Math.min(total, current + 2); i++) pages.push(i);
  container.innerHTML = [
    current > 1 ? `<button class="page-btn" onclick="goPage(${current - 1})">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M19 12H5M12 19l-7-7 7-7"/></svg> Prev</button>` : '',
    ...pages.map(p => `<button class="page-btn ${p === current ? 'active' : ''}" onclick="goPage(${p})">${p}</button>`),
    current < total ? `<button class="page-btn" onclick="goPage(${current + 1})">Next
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button>` : ''
  ].join('');
}

function goPage(page) {
  currentCategoryPage = page;
  loadCategoryPage();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ===== SEARCH =====
function handleSearch(e) {
  if (e.key === 'Enter') { doSearch(); return; }
  clearTimeout(searchDebounce);
  searchDebounce = setTimeout(() => {
    if (document.getElementById('searchInput').value.trim().length >= 2) doSearch();
  }, 500);
}

async function doSearch() {
  const q = document.getElementById('searchInput').value.trim();
  if (!q) return;
  setActivePage('searchPage');
  setActiveNav(null);
  document.getElementById('searchQuery').textContent = q;
  const grid = document.getElementById('searchGrid');
  grid.innerHTML = '<p style="padding:40px;color:var(--text2)">Mencari...</p>';

  try {
    const data = await tmdb('/search/multi', { query: q });
    const items = (data.results || []).filter(i => i.media_type !== 'person');
    if (!items.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          <div class="empty-icon-wrap">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          </div>
          <h3>Tidak ditemukan</h3>
          <p>Coba kata kunci yang berbeda</p>
        </div>
      `;
      return;
    }
    grid.innerHTML = items.map(item => createCard(item, item.media_type || 'movie')).join('');
  } catch (e) {
    grid.innerHTML = '<p style="padding:40px;color:var(--text2)">Gagal mencari</p>';
  }
}

// ===== WATCHLIST =====
function isInWatchlist(id, type) {
  return watchlist.some(i => i.id === id && i.type === type);
}
function toggleWatchlistCard(e, id, type, title, poster, year, rating) {
  e.stopPropagation();
  const idx = watchlist.findIndex(i => i.id === id && i.type === type);
  if (idx > -1) {
    watchlist.splice(idx, 1);
    e.currentTarget.innerHTML = ICON_BOOKMARK;
    e.currentTarget.classList.remove('saved');
    showToast(`"${title}" dihapus dari watchlist`);
  } else {
    watchlist.push({ id, type, title, poster, year, rating });
    e.currentTarget.innerHTML = ICON_BOOKMARK_FILLED;
    e.currentTarget.classList.add('saved');
    showToast(`"${title}" disimpan ke watchlist`, 'success');
  }
  saveWatchlist();
}
function toggleWatchlistModal(id, type, title, poster, year, rating) {
  const idx = watchlist.findIndex(i => i.id === id && i.type === type);
  const btn = document.getElementById('wlBtn');
  if (idx > -1) {
    watchlist.splice(idx, 1);
    btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg> Simpan`;
    showToast('Dihapus dari watchlist');
  } else {
    watchlist.push({ id, type, title, poster, year, rating });
    btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg> Tersimpan`;
    showToast('Disimpan ke watchlist', 'success');
  }
  saveWatchlist();
}
function saveWatchlist() { localStorage.setItem('ng_watchlist', JSON.stringify(watchlist)); }
function showWatchlist() {
  setActivePage('watchlistPage');
  setActiveNav('navWatchlist');
  const grid = document.getElementById('watchlistGrid');
  const empty = document.getElementById('watchlistEmpty');
  if (!watchlist.length) {
    grid.innerHTML = '';
    empty.style.display = 'flex';
    return;
  }
  empty.style.display = 'none';
  grid.innerHTML = watchlist.map(item => createCard(item, item.type)).join('');
}

// ===== NAVIGATION =====
function showHome() { setActivePage('homePage'); setActiveNav('navHome'); }
function setActivePage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function setActiveNav(id) {
  document.querySelectorAll('.nav-link').forEach(el => el.classList.remove('active'));
  if (id) { const el = document.getElementById(id); if (el) el.classList.add('active'); }
}

// ===== TOAST =====
function showToast(msg, type = '') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast ${type} show`;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 3000);
}

// ===== UTILS =====
function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (document.getElementById('playerModal').classList.contains('open')) closePlayer();
    else if (document.getElementById('detailModal').classList.contains('open')) closeModal();
  }
});
// ===== BLOKIR IKLAN (pop-up & redirect) =====
let adblock = localStorage.getItem('ng_adblock') !== 'off';
function applyAdblock() {
  const f = document.getElementById('playerFrame');
  const native = location.hostname === 'appassets.androidplatform.net';
  if (native) {
    f.removeAttribute('sandbox');
    fetch('/__adblock?on=' + (adblock ? '1' : '0')).catch(console.error);
  } else if (adblock) {
    f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-presentation');
  } else f.removeAttribute('sandbox');
  document.getElementById('adBtn').textContent = adblock ? 'Blokir iklan: aktif' : 'Blokir iklan: mati';
}
function toggleAdblock() {
  adblock = !adblock;
  localStorage.setItem('ng_adblock', adblock ? 'on' : 'off');
  applyAdblock();
  if (document.getElementById('playerModal').classList.contains('open') && playerCurrentId != null) {
    loadSourceAuto(playerCurrentId, playerCurrentType, playerCurrentSeason, playerCurrentEpisode, playerSourceIndex);
  }
  showToast(adblock ? 'Blokir iklan aktif' : 'Blokir iklan dimatikan');
}

// ===== LANJUTKAN MENONTON =====
const readHistory = () => JSON.parse(localStorage.getItem('ng_history') || '[]');
async function saveHistory(id, type, s, e) {
  try {
    const d = await tmdb(`/${type}/${id}`);
    const item = { id, type, s, e, title: d.title || d.name, poster_path: d.poster_path,
      vote_average: d.vote_average, release_date: d.release_date || d.first_air_date };
    const list = [item, ...readHistory().filter(x => !(x.id === id && x.type === type))].slice(0, 20);
    localStorage.setItem('ng_history', JSON.stringify(list));
    renderHistory();
  } catch (err) { console.error('saveHistory', err); }
}
function renderHistory() {
  const list = readHistory();
  document.getElementById('historySection').hidden = !list.length;
  const row = document.getElementById('historyRow');
  row.innerHTML = list.map(x => createCard(x, x.type)).join('');
  [...row.children].forEach((card, i) => {
    const x = list[i];
    if (x.type === 'tv') card.querySelector('.card-type-badge').textContent = `S${x.s} E${x.e}`;
    card.onclick = () => openPlayer(x.id, x.type, x.title, x.s, x.e);
  });
}
function clearHistory() { localStorage.removeItem('ng_history'); renderHistory(); }

// ===== PINTASAN KEYBOARD: "/" cari, Esc tutup =====
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (document.getElementById('playerModal').classList.contains('open')) closePlayer();
    else closeModal();
  } else if (e.key === '/' && e.target.tagName !== 'INPUT') {
    e.preventDefault();
    document.getElementById('searchInput').focus();
  }
});

// Series navigation: metadata from TMDB, not the embedded player.
let seriesNavVersion = 0;
let seriesSeasons = [];
let seriesTitle = '';
let seriesEpisodeCache = {};
async function updateSeriesNav(id, type, season, episode, title) {
  const version = ++seriesNavVersion;
  const nav = document.getElementById('seriesNav');
  nav.hidden = true;
  if (type !== 'tv') return;
  seriesTitle = title;
  const seasonSel = document.getElementById('playerSeasonSelect');
  const epSel = document.getElementById('playerEpisodeSelect');
  const prev = document.getElementById('prevEpisodeBtn');
  const next = document.getElementById('nextEpisodeBtn');
  nav.hidden = false;
  document.getElementById('seriesNow').textContent = `S${season} · E${episode}`;
  seasonSel.disabled = false;
  seasonSel.replaceChildren(new Option('Memuat...', ''));
  epSel.replaceChildren(new Option('Memuat...', ''));
  prev.disabled = next.disabled = true;
  const valid = () => version === seriesNavVersion && document.getElementById('playerModal').classList.contains('open');
  const episodes = async (n) => {
    const key = `${id}:${n}`;
    if (!seriesEpisodeCache[key]) {
      const data = await tmdb(`/tv/${id}/season/${n}`);
      seriesEpisodeCache[key] = (data.episodes || []).filter(e => e.episode_number > 0).sort((a,b) => a.episode_number-b.episode_number);
    }
    return seriesEpisodeCache[key];
  };
  const go = (s, e) => {
    if (!valid()) return;
    openPlayer(id, 'tv', seriesTitle, s, e);
  };
  const fill = async (n, selected) => {
    epSel.disabled = true;
    prev.disabled = next.disabled = true;
    const list = await episodes(n);
    if (!valid() || Number(seasonSel.value) !== n) return;
    epSel.replaceChildren(...list.map(e => new Option(`Episode ${e.episode_number}`, String(e.episode_number))));
    if (selected && list.some(e => e.episode_number === selected)) epSel.value = String(selected);
    epSel.disabled = !list.length;
    const update = () => {
      const e = Number(epSel.value), i = list.findIndex(x => x.episode_number === e);
      const si = seriesSeasons.indexOf(n);
      prev.disabled = i < 0 || (i === 0 && si <= 0);
      next.disabled = i < 0 || (i === list.length - 1 && si === seriesSeasons.length - 1);
      prev.onclick = async () => {
        if (i > 0) go(n, list[i-1].episode_number);
        else if (si > 0) { try { const a = await episodes(seriesSeasons[si-1]); if (a.length) go(seriesSeasons[si-1], a[a.length-1].episode_number); } catch { showToast('Gagal memuat episode', 'error'); } }
      };
      next.onclick = async () => {
        if (i >= 0 && i < list.length-1) go(n, list[i+1].episode_number);
        else if (si < seriesSeasons.length-1) { try { const a = await episodes(seriesSeasons[si+1]); if (a.length) go(seriesSeasons[si+1], a[0].episode_number); } catch { showToast('Gagal memuat episode', 'error'); } }
      };
    };
    epSel.onchange = () => { if (epSel.value) go(n, Number(epSel.value)); };
    update();
  };
  try {
    const detail = await tmdb(`/tv/${id}`);
    if (!valid()) return;
    seriesTitle = detail.name || seriesTitle;
    seriesSeasons = (detail.seasons || []).map(s => s.season_number).filter(n => n > 0).sort((a,b) => a-b);
    seasonSel.replaceChildren(...seriesSeasons.map(n => new Option(`Season ${n}`, String(n))));
    seasonSel.value = String(season);
    seasonSel.onchange = async () => {
      const n = Number(seasonSel.value);
      if (!n) return;
      try {
        const list = await episodes(n);
        if (valid() && Number(seasonSel.value) === n && list.length) go(n, list[0].episode_number);
        else if (valid() && !list.length) showToast('Episode tidak tersedia', 'error');
      } catch { showToast('Gagal memuat episode', 'error'); }
    };
    await fill(season, episode);
  } catch (e) {
    if (valid()) {
      seasonSel.replaceChildren(new Option('Gagal memuat', ''));
      epSel.replaceChildren(new Option('Tidak tersedia', ''));
      seasonSel.disabled = epSel.disabled = true;
      showToast('Gagal memuat daftar episode. Tutup dan coba lagi.', 'error');
    }
  }
}
