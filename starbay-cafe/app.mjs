// 星湾咖啡馆 · Renderer 交互与呈现。业务状态由 sim.mjs 计算，本文件只负责呈现、
// 输入与用 window.elyaPet.storage 保存快照。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
import {
  STATIONS, RECIPES, SEATS, DECOR, SEAT_UPGRADES, UPGRADES, SPEED_FACTOR,
  DOOR, SCENE, START_COINS, DAILY_GIFT, recipeById, guestById, decorById, recipesOf,
} from './data.mjs';
import {
  SAVE_KEY, createState, hydrate, serialize, isUnlocked, levelOf, durationFor,
  stationJob, jobForCustomer, customerById, startJob, serveCustomer, advance, setPaused,
  buyUpgrade, buyDecor, buySeat, claimGoal, rollDaily, localDate,
} from './sim.mjs';
import { t, setLocale, currentLocale } from './i18n.mjs';
import { sceneSvg, guestFigure, recipeArt, stationArt } from './scene.mjs';

const $ = id => document.getElementById(id);
const host = window.elyaPet;

const ICONS = {
  cup: '<path d="M5 8h11v5a5 5 0 0 1-10 0Z"/><path d="M16 9h2a2.2 2.2 0 0 1 0 4.4h-2"/><path d="M6 21h13"/><path d="M8 5c0-1.3 1-1.7 1-3"/>',
  coin: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5v9M9.6 10h4.8M9.6 13.6h4.8"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.6"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v18H6.5A2.5 2.5 0 0 0 4 23Z"/><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v18h4.5A2.5 2.5 0 0 1 20 23Z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 1 1 3.7 2.2c-.7.4-1.1 1-1.1 1.8v.4"/><path d="M12 17.2h.01"/>',
  pause: '<path d="M9.5 5v14M14.5 5v14"/>',
  play: '<path d="M8 4.5 19.5 12 8 19.5Z"/>',
  sound: '<path d="M4 10v4h3l4 3V7l-4 3Z"/><path d="M15.4 8.6a5 5 0 0 1 0 6.8M18 6a8 8 0 0 1 0 12"/>',
  mute: '<path d="M4 10v4h3l4 3V7l-4 3Z"/><path d="m16 9.5 4 5M20 9.5l-4 5"/>',
  close: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="2.4"/><path d="M8.4 10V7.4a3.6 3.6 0 0 1 7.2 0V10"/>',
  seat: '<path d="M6.5 12V6.5a2 2 0 0 1 4 0V12"/><path d="M6.5 12h8a3.5 3.5 0 0 1 3.5 3.5v4"/><path d="M6.5 19.5h4"/>',
  heart: '<path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9Z"/>',
  heartFilled: '<path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9Z" fill="currentColor"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4.2l3 1.9"/>',
  arrow: '<path d="M5 12h13M13 6.5 18.5 12 13 17.5"/>',
  check: '<path d="m5.5 12.5 4 4 9-9"/>',
  sparkle: '<path d="M12 3.5 13.6 9 19 10.6 13.6 12.2 12 17.7 10.4 12.2 5 10.6 10.4 9Z"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

let state = null;
let phase = 'loading';
let ready = false;
let saveStatus = 'saved';
let saveBlocked = false;
let pendingSnapshot = null;
let writing = null;
let saveTimer = null;
let finalFlush = false;
let activeStation = 'espresso';
let selectedCustomer = null;
let hostVisible = true;
let systemAwake = true;
let reducedMotion = false;
let showHints = true;
let audio = null;
let audioWarned = false;
let lastFrame = performance.now();
let lastUi = 0;
let lastDailyCheck = 0;
let lastPurchaseAt = 0;
let pointerPress = null;
let suppressClick = false;
let toastTimer = null;
const toastQueue = [];
const guestEls = new Map();
const ticketEls = new Map();
const stationEls = new Map();
const tabEls = new Map();
let recipeEls = [];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const pct = (value, total) => `${(value / total) * 100}%`;
const seconds = ms => Math.max(0, Math.ceil(ms / 1000));
const guestName = id => t(`guest_${id}`);
const recipeName = id => t(`recipe_${id}`);
const stationName = id => t(`station_${id}`);

function byId(list, key) {
  return list.find(item => item.id === key);
}

function localizeStatic() {
  document.documentElement.lang = currentLocale();
  document.querySelectorAll('[data-text]').forEach(el => { el.textContent = t(el.dataset.text); });
}

function paintChrome() {
  $('brand-mark').innerHTML = icon('cup');
  $('coin-glyph').innerHTML = icon('coin');
  $('shop-icon').innerHTML = icon('book');
  $('help-button').innerHTML = icon('help');
  $('empty-art').innerHTML = icon('cup');
  document.querySelector('.welcome-mark').innerHTML = icon('cup');
  $('goal-close').innerHTML = icon('close');
  document.querySelectorAll('[data-close]').forEach(button => {
    button.innerHTML = icon('close');
    button.addEventListener('click', () => { const dialog = $(button.dataset.close); if (dialog?.open) dialog.close(); });
  });
}

function setSaveStatus(next) {
  saveStatus = next;
  const button = $('save-status');
  const labels = { saved: t('saveSaved'), saving: t('saveSaving'), failed: t('saveFailed') };
  button.textContent = labels[next] || labels.saved;
  button.classList.toggle('is-saving', next === 'saving');
  button.classList.toggle('is-failed', next === 'failed');
  button.setAttribute('aria-label', next === 'failed' ? t('saveRetryAria') : labels[next]);
}

async function writePending() {
  do {
    if (!pendingSnapshot || saveBlocked) return;
    const snapshot = pendingSnapshot;
    pendingSnapshot = null;
    try {
      await host.storage.set(SAVE_KEY, snapshot);
    } catch (error) {
      saveBlocked = true;
      setSaveStatus('failed');
      toast(`${t('saveError')} (${error.code || error.message || 'WRITE_FAILED'})`);
      return;
    }
  } while (finalFlush && pendingSnapshot);
  if (!pendingSnapshot) setSaveStatus('saved');
}

function drainSave() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  if (!writing) {
    writing = writePending().finally(() => {
      writing = null;
      if (pendingSnapshot && !saveBlocked) {
        if (finalFlush) void drainSave();
        else saveTimer = setTimeout(() => { saveTimer = null; void drainSave(); }, 900);
      }
    });
  }
  return writing;
}

function persist(immediate = false) {
  if (!ready || !state || phase !== 'playing') return Promise.resolve();
  pendingSnapshot = serialize(state, Date.now());
  if (saveBlocked) return Promise.resolve();
  setSaveStatus('saving');
  if (immediate) return drainSave();
  if (!saveTimer && !writing) saveTimer = setTimeout(() => { saveTimer = null; void drainSave(); }, 700);
  return writing || Promise.resolve();
}

function toast(message) {
  if (!message) return;
  toastQueue.push(message);
  if (!toastTimer) showNextToast();
}

function showNextToast() {
  const message = toastQueue.shift();
  const el = $('toast');
  if (!message) { toastTimer = null; el.hidden = true; return; }
  el.textContent = message;
  el.hidden = false;
  toastTimer = setTimeout(() => { toastTimer = null; showNextToast(); }, 2800);
}

function announce(message) {
  $('announcer').textContent = message;
}

function playNotes(frequencies, duration = 0.16, gainValue = 0.035) {
  if (!state?.sound) return;
  const play = () => {
    for (let index = 0; index < frequencies.length; index += 1) {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const start = audio.currentTime + index * 0.09;
      oscillator.type = 'sine';
      oscillator.frequency.value = frequencies[index];
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(gainValue, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + duration);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    }
  };
  try {
    audio ||= new AudioContext();
    if (audio.state === 'suspended') {
      audio.resume().then(() => {
        try { play(); } catch (error) { warnAudio(); }
      }).catch(warnAudio);
      return;
    }
    play();
  } catch (error) {
    warnAudio();
  }
}

function warnAudio() {
  if (audioWarned) return;
  audioWarned = true;
  toast(t('soundError'));
}

function sound(kind) {
  if (!state?.sound) return;
  if (kind === 'door') playNotes([659.25, 783.99], 0.22, 0.025);
  else if (kind === 'start') playNotes([392, 523.25], 0.12, 0.02);
  else if (kind === 'ready') playNotes([523.25, 659.25, 783.99], 0.18, 0.03);
  else if (kind === 'coin') playNotes([880, 1174.66], 0.16, 0.028);
  else if (kind === 'buy') playNotes([261.63, 349.23], 0.2, 0.03);
  else if (kind === 'goal') playNotes([523.25, 659.25, 783.99, 1046.5], 0.22, 0.03);
  else if (kind === 'leave') playNotes([329.63, 261.63], 0.18, 0.018);
}

function applySettings(snapshot = {}) {
  reducedMotion = snapshot.reducedMotion === true || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  showHints = snapshot.showHints !== false;
  document.documentElement.dataset.motion = reducedMotion ? 'reduced' : 'full';
  if (state) renderView();
}

/* ---------------- 场景与 DOM 构建 ---------------- */

function buildScene() {
  $('scene-svg').innerHTML = sceneSvg;
}

function applyScene() {
  if (!state) return;
  const svg = document.querySelector('.scene-art');
  if (!svg) return;
  svg.querySelectorAll('.seat').forEach((seat, index) => seat.classList.toggle('is-open', index < state.seats));
  for (const item of DECOR) {
    svg.querySelector(`.decor-${item.id}`)?.classList.toggle('is-owned', state.decor.includes(item.id));
  }
}

function buildStations() {
  const layer = $('station-layer');
  layer.innerHTML = '';
  stationEls.clear();
  for (const station of STATIONS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'station-hotspot';
    button.dataset.station = station.id;
    button.innerHTML = `
      <span class="steam" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="station-ready-cup" aria-hidden="true">${recipeArt('cup', '#c9a25f')}</span>
      <span class="station-progress" aria-hidden="true"><i></i></span>
      <span class="station-chip"><span class="dot"></span><span class="name"></span><span class="lvl"></span></span>`;
    button.style.left = pct(station.spot.x, SCENE.width);
    button.style.top = pct(station.spot.y, SCENE.height);
    button.style.width = pct(station.spot.w, SCENE.width);
    button.style.height = pct(station.spot.h, SCENE.height);
    button.addEventListener('click', () => onStationClick(station.id));
    layer.append(button);
    stationEls.set(station.id, button);
  }
}

function buildTabs() {
  const hostEl = $('station-tabs');
  hostEl.innerHTML = '';
  tabEls.clear();
  for (const station of STATIONS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'station-tab';
    button.dataset.station = station.id;
    button.setAttribute('role', 'tab');
    button.innerHTML = `${stationArt(station.id)}<span class="tab-name"></span><span class="lvl"></span><span class="tab-dot"></span>`;
    button.addEventListener('click', () => setActiveStation(station.id));
    hostEl.append(button);
    tabEls.set(station.id, button);
  }
}

function buildRecipeCards() {
  const grid = $('recipe-grid');
  grid.innerHTML = '';
  recipeEls = [];
  for (const recipe of recipesOf(activeStation)) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'recipe-card';
    card.dataset.recipe = recipe.id;
    card.innerHTML = `
      <span class="recipe-top">
        <span class="recipe-icon" style="--tint:${recipe.tint}">${recipeArt(recipe.art, recipe.tint)}</span>
        <span class="recipe-lock" aria-hidden="true">${icon('lock')}</span>
      </span>
      <span class="recipe-name"></span>
      <span class="recipe-note"></span>
      <span class="recipe-meta"></span>
      <span class="recipe-state"></span>
      <span class="recipe-progress" aria-hidden="true"><i></i></span>`;
    card.addEventListener('click', () => onRecipeClick(recipe.id));
    grid.append(card);
    recipeEls.push({
      recipe,
      card,
      name: card.querySelector('.recipe-name'),
      note: card.querySelector('.recipe-note'),
      meta: card.querySelector('.recipe-meta'),
      state: card.querySelector('.recipe-state'),
      progress: card.querySelector('.recipe-progress'),
      progressFill: card.querySelector('.recipe-progress i'),
      lock: card.querySelector('.recipe-lock'),
    });
  }
}

function createGuest(customer) {
  const guest = guestById.get(customer.guestId);
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'guest is-new';
  el.dataset.customer = customer.id;
  el.innerHTML = `
    <span class="guest-bubble">
      <span class="bubble-top"><b class="bubble-guest"></b><span class="bubble-price"></span></span>
      <span class="bubble-order"><span class="order-icon"></span><span class="order-name"></span></span>
      <span class="bubble-patience"><i></i></span>
      <span class="bubble-status"></span>
    </span>
    <span class="guest-figure">${guestFigure(guest)}</span>`;
  el.style.left = pct(DOOR.x, SCENE.width);
  el.style.top = pct(DOOR.y, SCENE.height);
  el.style.zIndex = '180';
  el.addEventListener('click', () => selectCustomer(customer.id));
  $('guest-layer').append(el);
  requestAnimationFrame(() => {
    el.classList.remove('is-new');
    positionGuest(el, customer.seat);
  });
  return el;
}

function positionGuest(el, seatIndex) {
  const seat = SEATS[seatIndex];
  if (!seat) return;
  el.style.left = pct(seat.feet.x, SCENE.width);
  el.style.top = pct(seat.feet.y, SCENE.height);
  el.style.zIndex = String(100 + Math.round(seat.feet.y));
}

function syncGuests() {
  if (!state) return;
  for (const customer of state.customers) {
    let el = guestEls.get(customer.id);
    if (!el) {
      el = createGuest(customer);
      guestEls.set(customer.id, el);
    } else if (!el.classList.contains('is-new')) {
      positionGuest(el, customer.seat);
    }
    const job = jobForCustomer(state, customer.id);
    const bubble = el.querySelector('.guest-bubble');
    const ratio = clamp(customer.patienceMs / customer.patienceMax, 0, 1);
    el.querySelector('.bubble-guest').textContent = guestName(customer.guestId);
    el.querySelector('.bubble-price').textContent = t('priceLabel', { n: customer.price });
    const orderIcon = el.querySelector('.order-icon');
    if (orderIcon.dataset.recipe !== customer.recipeId) {
      orderIcon.dataset.recipe = customer.recipeId;
      const recipe = recipeById.get(customer.recipeId);
      orderIcon.innerHTML = recipeArt(recipe.art, recipe.tint);
    }
    el.querySelector('.order-name').textContent = recipeName(customer.recipeId);
    el.querySelector('.bubble-patience i').style.transform = `scaleX(${ratio})`;
    bubble.classList.toggle('is-ready', !!job && job.remainingMs === 0);
    bubble.classList.toggle('is-brewing', !!job && job.remainingMs > 0);
    el.querySelector('.bubble-status').textContent = job
      ? (job.remainingMs > 0 ? t('brewingLeft', { s: seconds(job.remainingMs) }) : t('readyLabel'))
      : t('patienceLeft', { s: seconds(customer.patienceMs) });
    el.classList.toggle('is-selected', selectedCustomer === customer.id);
    el.setAttribute('aria-label', t('ticketAria', { guest: guestName(customer.guestId), recipe: recipeName(customer.recipeId), s: seconds(customer.patienceMs) }));
  }
  for (const [id, el] of guestEls) {
    if (!state.customers.some(customer => customer.id === id)) {
      el.remove();
      guestEls.delete(id);
    }
  }
}

function createTicket(customer) {
  const guest = guestById.get(customer.guestId);
  const el = document.createElement('div');
  el.className = 'ticket';
  el.tabIndex = 0;
  el.setAttribute('role', 'group');
  el.innerHTML = `
    <span class="ticket-avatar"></span>
    <span class="ticket-main">
      <span class="ticket-line"><b></b><span></span></span>
      <span class="ticket-bar"><i></i></span>
    </span>
    <button class="ticket-action" type="button"></button>`;
  const avatar = el.querySelector('.ticket-avatar');
  avatar.textContent = guestName(guest.id).slice(0, 1);
  avatar.style.setProperty('--avatar', guest.coat);
  el.addEventListener('click', () => selectCustomer(customer.id));
  el.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectCustomer(customer.id); } });
  const action = el.querySelector('.ticket-action');
  action.addEventListener('click', event => { event.stopPropagation(); onTicketAction(customer.id); });
  return {
    el,
    guest: el.querySelector('.ticket-line b'),
    recipe: el.querySelector('.ticket-line span'),
    bar: el.querySelector('.ticket-bar'),
    barFill: el.querySelector('.ticket-bar i'),
    action,
  };
}

function syncTickets() {
  const ordered = [...state.customers].sort((a, b) => a.patienceMs - b.patienceMs);
  $('orders-count').textContent = ordered.length ? t('ordersCount', { n: ordered.length }) : '';
  $('empty-orders').classList.toggle('is-shown', ordered.length === 0);
  for (const customer of ordered) {
    let entry = ticketEls.get(customer.id);
    if (!entry) {
      entry = createTicket(customer);
      ticketEls.set(customer.id, entry);
    }
    entry.guest.textContent = guestName(customer.guestId);
    entry.recipe.textContent = recipeName(customer.recipeId);
    const ratio = clamp(customer.patienceMs / customer.patienceMax, 0, 1);
    entry.barFill.style.transform = `scaleX(${ratio})`;
    entry.bar.classList.toggle('is-low', ratio < 0.3);
    const job = jobForCustomer(state, customer.id);
    if (!job) {
      const recipe = recipeById.get(customer.recipeId);
      const busy = stationJob(state, recipe.station);
      if (busy) {
        entry.action.textContent = busy.remainingMs > 0
          ? t('stationBusy', { s: seconds(busy.remainingMs) })
          : t('recipeStationBusy');
        entry.action.className = 'ticket-action is-wait';
        entry.action.disabled = true;
      } else {
        entry.action.textContent = t('makeIt');
        entry.action.className = 'ticket-action';
        entry.action.disabled = false;
      }
    } else if (job.remainingMs > 0) {
      entry.action.textContent = `${seconds(job.remainingMs)}s`;
      entry.action.className = 'ticket-action is-wait';
      entry.action.disabled = true;
    } else {
      entry.action.textContent = t('serve');
      entry.action.className = 'ticket-action is-serve';
      entry.action.disabled = false;
    }
    entry.el.classList.toggle('is-ready', !!job && job.remainingMs === 0);
    entry.el.classList.toggle('is-selected', selectedCustomer === customer.id);
    entry.el.setAttribute('aria-label', t('ticketAria', { guest: guestName(customer.guestId), recipe: recipeName(customer.recipeId), s: seconds(customer.patienceMs) }));
    entry.action.setAttribute('aria-label', t('serveAria', { recipe: recipeName(customer.recipeId), guest: guestName(customer.guestId) }));
  }
  for (const [id, entry] of ticketEls) {
    if (!state.customers.some(customer => customer.id === id)) {
      entry.el.remove();
      ticketEls.delete(id);
    }
  }
  const list = $('ticket-list');
  ordered.forEach((customer, index) => {
    const el = ticketEls.get(customer.id)?.el;
    if (el && list.children[index] !== el) list.insertBefore(el, list.children[index] || null);
  });
}

function updateStations() {
  for (const station of STATIONS) {
    const el = stationEls.get(station.id);
    if (!el) continue;
    const job = stationJob(state, station.id);
    const level = levelOf(state, station.id);
    el.querySelector('.station-chip .name').textContent = stationName(station.id);
    el.querySelector('.station-chip .lvl').textContent = `Lv${level}`;
    el.classList.toggle('is-busy', !!job && job.remainingMs > 0);
    el.classList.toggle('is-ready', !!job && job.remainingMs === 0);
    el.classList.toggle('is-active', activeStation === station.id);
    el.querySelector('.station-progress i').style.width = job ? `${Math.round((1 - job.remainingMs / job.durationMs) * 100)}%` : '0%';
    const status = job
      ? (job.remainingMs > 0 ? t('stationBusy', { s: seconds(job.remainingMs) }) : t('stationReady'))
      : (recipesOf(station.id).some(recipe => isUnlocked(state, recipe)) ? t('stationIdle') : t('stationLocked'));
    el.setAttribute('aria-label', t('stationAria', { station: stationName(station.id), state: status }));
  }
  for (const station of STATIONS) {
    const tab = tabEls.get(station.id);
    if (!tab) continue;
    const job = stationJob(state, station.id);
    tab.querySelector('.tab-name').textContent = stationName(station.id);
    tab.querySelector('.lvl').textContent = `Lv${levelOf(state, station.id)}`;
    tab.classList.toggle('is-active', activeStation === station.id);
    tab.classList.toggle('is-busy', !!job && job.remainingMs > 0);
    tab.classList.toggle('is-ready', !!job && job.remainingMs === 0);
    tab.setAttribute('aria-selected', String(activeStation === station.id));
  }
}

function updateRecipeCards() {
  for (const entry of recipeEls) {
    const { recipe, card } = entry;
    const unlocked = isUnlocked(state, recipe);
    const job = stationJob(state, recipe.station);
    const waiting = state.customers.filter(customer => customer.recipeId === recipe.id);
    entry.name.textContent = recipeName(recipe.id);
    entry.note.textContent = t(`note_${recipe.id}`);
    const level = levelOf(state, recipe.station);
    const brewSeconds = Math.round(durationFor(state, recipe) / 1000);
    entry.meta.textContent = t('recipeMeta', { s: brewSeconds, price: recipe.price });
    entry.lock.style.display = unlocked ? 'none' : 'block';
    card.classList.toggle('is-locked', !unlocked);
    card.classList.toggle('is-muted', unlocked && !waiting.length && !(job && job.recipeId === recipe.id));
    const ready = job && job.recipeId === recipe.id && job.remainingMs === 0;
    const brewing = job && job.recipeId === recipe.id && job.remainingMs > 0;
    card.classList.toggle('is-ready', !!ready);
    entry.progress.style.display = brewing ? 'block' : 'none';
    entry.progressFill.style.width = brewing ? `${Math.round((1 - job.remainingMs / job.durationMs) * 100)}%` : '0%';
    let label, stateClass, disabled;
    if (!unlocked) {
      label = t('recipeLocked', { level: recipe.level });
      stateClass = 'recipe-state is-lock';
      disabled = true;
    } else if (ready) {
      label = t('recipeServe');
      stateClass = 'recipe-state is-serve';
      disabled = false;
    } else if (brewing) {
      label = t('recipeBrewing', { s: seconds(job.remainingMs) });
      stateClass = 'recipe-state is-brew';
      disabled = true;
    } else if (job) {
      label = t('recipeStationBusy');
      stateClass = 'recipe-state';
      disabled = true;
    } else if (!waiting.length) {
      label = t('recipeNoOrder');
      stateClass = 'recipe-state';
      disabled = true;
    } else {
      label = t('recipeMake');
      stateClass = 'recipe-state';
      disabled = false;
    }
    entry.state.textContent = label;
    entry.state.className = stateClass;
    card.setAttribute('aria-disabled', String(disabled));
    card.setAttribute('aria-label', t('recipeAria', {
      recipe: recipeName(recipe.id),
      s: brewSeconds,
      price: recipe.price,
      state: label,
    }));
    card.dataset.level = String(level);
  }
}

function updateChrome() {
  $('coin-value').textContent = String(state.coins);
  $('coin-pill').setAttribute('aria-label', t('coinsAria', { n: state.coins }));
  $('day-label').textContent = t('dayLabel', { n: state.streak.days });
  const done = Math.min(state.daily.served, state.daily.goal);
  $('goal-chip-text').textContent = t('goalChip', { done, goal: state.daily.goal });
  $('goal-chip').setAttribute('aria-label', t('goalAria', { done, goal: state.daily.goal }));
  $('goal-chip').style.setProperty('--goal', `${Math.round((done / state.daily.goal) * 100)}%`);
  $('goal-chip').classList.toggle('is-ready', state.daily.served >= state.daily.goal && !state.daily.claimed);
  $('sound-button').innerHTML = icon(state.sound ? 'sound' : 'mute');
  $('sound-button').setAttribute('aria-label', state.sound ? t('soundOn') : t('soundOff'));
  $('pause-button').innerHTML = icon(state.paused ? 'play' : 'pause');
  $('pause-button').setAttribute('aria-label', state.paused ? t('pauseResume') : t('pauseAria'));
  $('shop-button').setAttribute('aria-label', t('shopAria'));
  $('help-button').setAttribute('aria-label', t('helpAria'));
  document.querySelector('.scene').setAttribute('aria-label', t('sceneAria'));
}

function updateFooter() {
  const readyJob = state.jobs.find(job => job.remainingMs === 0);
  const hasOrders = state.customers.length > 0;
  let hint = t('hintLine');
  if (state.paused) hint = t('hintPaused');
  else if (readyJob) hint = t('hintReady');
  else if (!hasOrders) hint = t('hintNoOrders');
  else if (recipeEls.length && !recipeEls.some(entry => state.customers.some(customer => customer.recipeId === entry.recipe.id))) hint = t('hintStationEmpty');
  $('hint-line').textContent = hint;
  const sceneHint = $('scene-hint');
  sceneHint.textContent = hint;
  sceneHint.hidden = !showHints || state.paused;
  $('today-stats').textContent = t('todayStats', { served: state.daily.served, goal: state.daily.goal, earned: state.daily.earned });
  setSaveStatus(saveStatus);
}

function updatePause() {
  const cover = $('pause-cover');
  cover.hidden = !state.paused;
  if (state.paused) {
    $('pause-stats').textContent = t('pauseStats', { served: state.daily.served, earned: state.daily.earned });
  }
}

function invalidateHitSurface() {
  host?.invalidateInteractionSurface?.();
}

// 弹层打开时启用全屏输入遮罩，避免宿主把背景点击传给桌面或下层游戏。
function updateShade() {
  const anyOpen = [...document.querySelectorAll('dialog')].some(dialog => dialog.open);
  const shade = $('shade');
  if (shade.hidden !== !anyOpen) {
    shade.hidden = !anyOpen;
    invalidateHitSurface();
  }
}

function updateGoalPop() {
  const pop = $('goal-pop');
  if (pop.hidden) return;
  const done = Math.min(state.daily.served, state.daily.goal);
  $('goal-line').textContent = `${t('goalText', { goal: state.daily.goal })} · ${done}/${state.daily.goal}`;
  $('goal-bar').style.width = `${Math.round((done / state.daily.goal) * 100)}%`;
  $('goal-reward-line').textContent = t('goalReward', { reward: state.daily.reward });
  $('goal-gift').textContent = t('goalGift', { gift: DAILY_GIFT });
  const button = $('goal-claim');
  button.disabled = state.daily.claimed || state.daily.served < state.daily.goal;
  button.textContent = state.daily.claimed
    ? t('goalClaimed')
    : (state.daily.served >= state.daily.goal ? t('goalClaim') : t('goalUnfinished', { n: state.daily.goal - state.daily.served }));
}

function renderView() {
  if (!state) return;
  updateChrome();
  updateStations();
  updateRecipeCards();
  syncTickets();
  syncGuests();
  updateFooter();
  updatePause();
  updateGoalPop();
}

/* ---------------- 交互 ---------------- */

function setActiveStation(stationId) {
  if (!STATIONS.some(station => station.id === stationId)) return;
  const changed = activeStation !== stationId;
  activeStation = stationId;
  if (changed) buildRecipeCards();
  renderView();
}

function selectCustomer(customerId) {
  const customer = customerById(state, customerId);
  if (!customer) return;
  selectedCustomer = customerId;
  const recipe = recipeById.get(customer.recipeId);
  setActiveStation(recipe.station);
  renderView();
}

function onStationClick(stationId) {
  if (phase !== 'playing') return;
  if (state.paused) { toast(t('hintPaused')); return; }
  const job = stationJob(state, stationId);
  if (job && job.remainingMs === 0) { serve(job.customerId); return; }
  setActiveStation(stationId);
}

function onTicketAction(customerId) {
  if (phase !== 'playing') return;
  if (state.paused) { toast(t('hintPaused')); return; }
  const job = jobForCustomer(state, customerId);
  if (job) {
    if (job.remainingMs === 0) serve(customerId);
    return;
  }
  const customer = customerById(state, customerId);
  if (!customer) return;
  const recipe = recipeById.get(customer.recipeId);
  if (stationJob(state, recipe.station)) { toast(t('recipeStationBusy')); return; }
  const result = startJob(state, customerId, Date.now());
  if (result.error === 'station-busy') toast(t('recipeStationBusy'));
  else if (result.error === 'paused') toast(t('hintPaused'));
  else if (result.error) toast(t('recipeNoOrder'));
  else {
    sound('start');
    persist();
    renderView();
  }
}

function onRecipeClick(recipeId) {
  if (phase !== 'playing') return;
  if (state.paused) { toast(t('hintPaused')); return; }
  const recipe = recipeById.get(recipeId);
  if (!recipe) return;
  if (!isUnlocked(state, recipe)) {
    toast(t('recipeLockedHint', { station: stationName(recipe.station), level: recipe.level }));
    return;
  }
  const job = stationJob(state, recipe.station);
  if (job) {
    if (job.recipeId === recipe.id) {
      if (job.remainingMs === 0) serve(job.customerId);
      return;
    }
    toast(t('recipeStationBusy'));
    return;
  }
  const waiting = state.customers.filter(customer => customer.recipeId === recipe.id);
  if (!waiting.length) { toast(t('recipeNoOrder')); return; }
  waiting.sort((a, b) => a.patienceMs - b.patienceMs);
  const result = startJob(state, waiting[0].id, Date.now());
  if (result.error === 'station-busy') toast(t('recipeStationBusy'));
  else if (result.error === 'paused') toast(t('hintPaused'));
  else if (result.error) toast(t('recipeNoOrder'));
  else {
    sound('start');
    persist();
    renderView();
  }
}

function serve(customerId) {
  if (phase !== 'playing' || state.paused) return;
  const customer = customerById(state, customerId);
  const job = jobForCustomer(state, customerId);
  if (!customer || !job || job.remainingMs > 0) return;
  const result = serveCustomer(state, customerId, Date.now());
  if (result.error) return;
  const guest = guestById.get(result.guestId);
  departToEnjoyment(customer, result, guest);
  flyCup(result.station, result.seat, result.recipeId);
  floatText(result.seat, `+${result.total}`);
  floatHeart(result.seat);
  toast(t('toastServe', { guest: guestName(result.guestId), n: result.total }));
  announce(t('toastServe', { guest: guestName(result.guestId), n: result.total }));
  sound('coin');
  selectedCustomer = null;
  persist();
  renderView();
}

function departToEnjoyment(customer, result, guest) {
  const el = guestEls.get(customer.id);
  if (!el) return;
  guestEls.delete(customer.id);
  el.classList.add('is-enjoying');
  el.style.pointerEvents = 'none';
  el.querySelector('.guest-figure').innerHTML = guestFigure(guest, { holding: true });
  setTimeout(() => {
    if (!el.isConnected) return;
    el.classList.add('is-leaving');
    el.style.left = pct(DOOR.x, SCENE.width);
    el.style.top = pct(DOOR.y, SCENE.height);
    setTimeout(() => el.remove(), 1000);
  }, 1800);
}

function leaveGuest(customerId) {
  if (selectedCustomer === customerId) selectedCustomer = null;
  const el = guestEls.get(customerId);
  if (!el) return;
  guestEls.delete(customerId);
  el.classList.add('is-leaving');
  el.style.left = pct(DOOR.x, SCENE.width);
  el.style.top = pct(DOOR.y, SCENE.height);
  setTimeout(() => el.remove(), 1100);
}

function sceneRect() {
  return $('scene').getBoundingClientRect();
}

function stationPoint(stationId) {
  const station = byId(STATIONS, stationId);
  return { x: station.spot.x + station.spot.w / 2, y: station.spot.y + station.spot.h / 2 };
}

function seatPoint(seatId) {
  const seat = SEATS[seatId];
  return { x: seat.feet.x, y: seat.feet.y - 54 };
}

function flyCup(stationId, seatId, recipeId) {
  if (reducedMotion) return;
  const rect = sceneRect();
  const from = stationPoint(stationId);
  const to = seatPoint(seatId);
  const scaleX = rect.width / SCENE.width;
  const scaleY = rect.height / SCENE.height;
  const recipe = recipeById.get(recipeId);
  const cup = document.createElement('span');
  cup.className = 'fx-cup';
  cup.innerHTML = recipeArt(recipe.art, recipe.tint);
  cup.style.left = `${from.x * scaleX}px`;
  cup.style.top = `${from.y * scaleY}px`;
  cup.style.transform = 'translate(-50%, -50%)';
  $('fx-layer').append(cup);
  const animation = cup.animate([
    { transform: 'translate(-50%, -50%) scale(.65)', opacity: 0 },
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.18 },
    { transform: `translate(calc(-50% + ${(to.x - from.x) * scaleX}px), calc(-50% + ${(to.y - from.y) * scaleY}px)) scale(1)`, opacity: 1 },
  ], { duration: 620, easing: 'cubic-bezier(.35,.05,.2,1)', fill: 'forwards' });
  animation.onfinish = () => cup.remove();
}

function floatText(seatId, text) {
  const rect = sceneRect();
  const point = seatPoint(seatId);
  const el = document.createElement('span');
  el.className = 'fx-text';
  el.textContent = text;
  el.style.left = `${(point.x / SCENE.width) * rect.width}px`;
  el.style.top = `${(point.y / SCENE.height) * rect.height}px`;
  $('fx-layer').append(el);
  el.addEventListener('animationend', () => el.remove());
}

function floatHeart(seatId) {
  const rect = sceneRect();
  const point = seatPoint(seatId);
  const el = document.createElement('span');
  el.className = 'fx-heart';
  el.innerHTML = icon('heartFilled');
  el.style.left = `${(point.x / SCENE.width) * rect.width}px`;
  el.style.top = `${(point.y / SCENE.height) * rect.height - 10}px`;
  $('fx-layer').append(el);
  el.addEventListener('animationend', () => el.remove());
}

function togglePause(force) {
  if (phase !== 'playing') return;
  const next = typeof force === 'boolean' ? force : !state.paused;
  setPaused(state, next, Date.now());
  if (next) sound('start');
  renderView();
  void persist(true);
}

function openShop() {
  if (phase !== 'playing') return;
  renderShop();
  $('shop-dialog').showModal();
  updateShade();
}

function openHelp() {
  if (phase !== 'playing') return;
  $('help-dialog').showModal();
  updateShade();
}

function updateWelcomeText() {
  $('welcome-gift').textContent = t('welcomeGift', { coins: START_COINS });
  $('welcome-note').textContent = t('welcomeNote', { gift: DAILY_GIFT });
}

function openWelcome() {
  updateWelcomeText();
  $('welcome-dialog').showModal();
  updateShade();
}

/* ---------------- 店铺手册 ---------------- */

let shopTab = 'menu';

function renderShop() {
  if (!state) return;
  $('shop-balance').textContent = t('shopBalance', { n: state.coins });
  const tabs = $('shop-tabs');
  tabs.innerHTML = '';
  for (const key of ['menu', 'equip', 'decor', 'seats']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = t({ menu: 'shopMenu', equip: 'shopEquip', decor: 'shopDecor', seats: 'shopSeats' }[key]);
    button.classList.toggle('is-active', shopTab === key);
    button.addEventListener('click', () => { shopTab = key; renderShop(); });
    tabs.append(button);
  }
  const body = $('shop-body');
  body.innerHTML = '';
  if (shopTab === 'menu') body.append(renderMenuTab());
  else if (shopTab === 'equip') body.append(renderEquipTab());
  else if (shopTab === 'decor') body.append(renderDecorTab());
  else body.append(renderSeatsTab());
  $('shop-stats').textContent = t('shopStats', { served: state.totals.served, earned: state.totals.earned, days: state.streak.days });
  $('shop-missed').textContent = t('shopStatsMissed', { n: state.totals.missed });
}

function shopRow({ art, tint, title, subtitle, lines = [], action }) {
  const row = document.createElement('div');
  row.className = 'shop-row';
  row.innerHTML = `
    <span class="shop-icon" style="--tint:${tint || 'var(--caramel)'}">${art}</span>
    <div>
      <div class="shop-name"><span class="name"></span></div>
      <div class="shop-sub"></div>
    </div>
    <div class="shop-side"></div>`;
  row.querySelector('.name').textContent = title;
  const sub = row.querySelector('.shop-sub');
  const subParts = [subtitle, ...lines].filter(Boolean);
  subParts.forEach((text, index) => {
    if (index) sub.append(document.createElement('br'));
    sub.append(document.createTextNode(text));
  });
  const side = row.querySelector('.shop-side');
  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'shop-action';
    button.textContent = action.label;
    button.disabled = !!action.disabled;
    if (action.onClick) button.addEventListener('click', action.onClick);
    side.append(button);
  } else {
    const label = document.createElement('span');
    label.className = 'shop-action is-plain';
    label.textContent = '';
    side.append(label);
  }
  return row;
}

function renderMenuTab() {
  const fragment = document.createDocumentFragment();
  for (const station of STATIONS) {
    const group = document.createElement('div');
    group.className = 'shop-group';
    group.textContent = stationName(station.id);
    fragment.append(group);
    for (const recipe of recipesOf(station.id)) {
      const unlocked = isUnlocked(state, recipe);
      const secondsValue = Math.round(durationFor(state, recipe) / 1000);
      fragment.append(shopRow({
        art: recipeArt(recipe.art, recipe.tint),
        tint: recipe.tint,
        title: recipeName(recipe.id),
        subtitle: t(`note_${recipe.id}`),
        lines: [unlocked
          ? `${t('recipeMeta', { s: secondsValue, price: recipe.price })} · ${t('menuOwned')}`
          : `${t('recipeMeta', { s: secondsValue, price: recipe.price })} · ${t('menuLocked', { level: recipe.level })}`],
        action: {
          label: unlocked ? t('menuOwned') : t('menuLocked', { level: recipe.level }),
          disabled: true,
        },
      }));
    }
  }
  return fragment;
}

function renderEquipTab() {
  const fragment = document.createDocumentFragment();
  for (const station of STATIONS) {
    const level = levelOf(state, station.id);
    const next = UPGRADES[station.id][level - 1];
    const nextRecipes = RECIPES.filter(recipe => recipe.station === station.id && recipe.level === level + 1);
    const percent = Math.round(SPEED_FACTOR[level - 1] * 100);
    const lines = [t('equipSpeed', { percent })];
    if (nextRecipes.length) lines.push(t('equipUnlocks', { recipes: nextRecipes.map(recipe => recipeName(recipe.id)).join(t('listSeparator')) }));
    let action;
    if (!next) {
      action = { label: t('equipMax'), disabled: true };
    } else {
      const shortage = next.cost - state.coins;
      action = {
        label: shortage > 0 ? t('lacking', { n: shortage }) : t('equipUpgrade', { cost: next.cost }),
        disabled: shortage > 0,
        onClick: shortage > 0 ? null : () => purchase('equip', station.id),
      };
    }
    fragment.append(shopRow({
      art: stationArt(station.id),
      tint: '#4f7d76',
      title: stationName(station.id),
      subtitle: t('equipLevel', { level }),
      lines,
      action,
    }));
  }
  return fragment;
}

function renderDecorTab() {
  const fragment = document.createDocumentFragment();
  for (const item of DECOR) {
    const owned = state.decor.includes(item.id);
    const shortage = item.cost - state.coins;
    fragment.append(shopRow({
      art: icon('sparkle'),
      tint: '#b0723f',
      title: t(`decor_${item.id}`),
      subtitle: t(`note_${item.id}`),
      lines: [t('decorTipLine', { n: item.tip }), t('decorArrivalLine', { n: item.arrival })],
      action: owned
        ? { label: t('decorOwned'), disabled: true }
        : {
          label: shortage > 0 ? t('lacking', { n: shortage }) : t('decorBuy', { cost: item.cost }),
          disabled: shortage > 0,
          onClick: shortage > 0 ? null : () => purchase('decor', item.id),
        },
    }));
  }
  return fragment;
}

function renderSeatsTab() {
  const fragment = document.createDocumentFragment();
  fragment.append(shopRow({
    art: icon('seat'),
    tint: '#7f9a8d',
    title: t('seatsNow', { n: state.seats }),
    subtitle: '',
    lines: [],
    action: { label: t('seatsNow', { n: state.seats }), disabled: true },
  }));
  for (const entry of SEAT_UPGRADES) {
    const current = entry.seats <= state.seats;
    const isNext = entry.seats === state.seats + 1;
    const shortage = entry.cost - state.coins;
    fragment.append(shopRow({
      art: icon('seat'),
      tint: '#7f9a8d',
      title: t('seatsNext', { n: entry.seats }),
      subtitle: '',
      lines: [t('costLine', { cost: entry.cost })],
      action: current
        ? { label: t('seatsDone'), disabled: true }
        : {
          label: isNext ? (shortage > 0 ? t('lacking', { n: shortage }) : t('seatsBuy', { cost: entry.cost })) : t('seatsNext', { n: entry.seats }),
          disabled: !isNext || shortage > 0,
          onClick: isNext && shortage <= 0 ? () => purchase('seats') : null,
        },
    }));
  }
  return fragment;
}

function purchase(kind, id) {
  if (!state) return;
  const now = Date.now();
  // 双击或连点同一按钮时避免连续购买两级；只接受一次成功扣费。编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
  if (now - lastPurchaseAt < 700) return;
  let result;
  let message;
  if (kind === 'equip') {
    result = buyUpgrade(state, id);
    if (!result.error) {
      message = t('toastUpgrade', { station: stationName(id), level: result.level });
      const unlocked = RECIPES.filter(recipe => recipe.station === id && recipe.level === result.level);
      if (unlocked.length) message += ` · ${t('equipUnlocks', { recipes: unlocked.map(recipe => recipeName(recipe.id)).join(t('listSeparator')) })}`;
    }
  } else if (kind === 'decor') {
    result = buyDecor(state, id);
    if (!result.error) message = t('toastDecor', { decor: t(`decor_${id}`) });
  } else {
    result = buySeat(state);
    if (!result.error) message = t('toastSeat', { n: result.seats });
  }
  if (result.error === 'coins') {
    const cost = kind === 'equip' ? UPGRADES[id]?.[levelOf(state, id) - 1]?.cost : kind === 'decor' ? decorById.get(id)?.cost : SEAT_UPGRADES.find(entry => entry.seats === state.seats + 1)?.cost;
    toast(t('toastNoCoins', { n: Math.max(0, (cost || 0) - state.coins) }));
    return;
  }
  if (result.error) return;
  lastPurchaseAt = now;
  toast(message);
  sound('buy');
  applyScene();
  buildRecipeCards();
  renderShop();
  renderView();
  persist(true);
}

/* ---------------- 目标 ---------------- */

function toggleGoalPop(force) {
  const pop = $('goal-pop');
  const next = typeof force === 'boolean' ? force : pop.hidden;
  pop.hidden = !next;
  if (next) updateGoalPop();
  invalidateHitSurface();
}

function claimDailyGoal() {
  if (!state) return;
  const result = claimGoal(state, Date.now());
  if (result.error === 'claimed') { updateGoalPop(); return; }
  if (result.error === 'unfinished') { updateGoalPop(); return; }
  if (result.error) return;
  toast(t('toastGoal', { n: result.reward }));
  announce(t('toastGoal', { n: result.reward }));
  sound('goal');
  renderView();
  void persist(true);
}

/* ---------------- 加载与存档 ---------------- */

function hideCovers() {
  $('loading').hidden = true;
  $('read-error').hidden = true;
  invalidateHitSurface();
}

function showLoadingError(key, error) {
  phase = 'error';
  localizeStatic();
  $('loading-text').textContent = t(key);
  if (error?.code) $('loading-text').textContent += ` (${error.code})`;
  $('loading').hidden = false;
  invalidateHitSurface();
}

function showReadError(error) {
  phase = 'error';
  state = null;
  localizeStatic();
  $('loading').hidden = true;
  $('read-error').hidden = false;
  $('read-code').textContent = t('readDetail', { code: error?.code || error?.message || 'READ_FAILED' });
  invalidateHitSurface();
}

async function loadGame() {
  phase = 'loading';
  $('read-error').hidden = true;
  $('loading').hidden = false;
  let raw;
  try {
    raw = await host.storage.get(SAVE_KEY);
  } catch (error) {
    showReadError(error);
    return;
  }
  if (raw === undefined) {
    state = createState(Date.now());
    startPlaying({ welcome: true });
    void persist(true);
    return;
  }
  const restored = hydrate(raw, Date.now());
  if (!restored) {
    showReadError({ code: 'INVALID_SAVE' });
    return;
  }
  state = restored.state;
  startPlaying({ report: restored.report });
}

function startPlaying({ welcome = false, report = null } = {}) {
  phase = 'playing';
  ready = true;
  hideCovers();
  activeStation = 'espresso';
  applyScene();
  buildTabs();
  buildStations();
  buildRecipeCards();
  renderView();
  renderShop();
  updateShade();
  invalidateHitSurface();
  lastFrame = performance.now();
  if (report) {
    if (report.gift) toast(t('toastGift', { n: report.gift }));
    if (report.newDay) toast(t('toastNewDay'));
    if (report.ready) toast(t('toastOfflineReady', { n: report.ready }));
    if (report.gift || report.newDay) void persist();
  }
  if (welcome || !state.onboarded) openWelcome();
}

function freshStart() {
  state = createState(Date.now());
  saveBlocked = false;
  pendingSnapshot = null;
  for (const el of [...guestEls.values()]) el.remove();
  guestEls.clear();
  ticketEls.forEach(entry => entry.el.remove());
  ticketEls.clear();
  $('fresh-dialog').close();
  $('read-error').hidden = true;
  startPlaying({ welcome: true });
  void persist(true);
}

/* ---------------- 事件循环 ---------------- */

function checkDailyRollover() {
  const nowMs = Date.now();
  if (nowMs - lastDailyCheck < 15000) return;
  lastDailyCheck = nowMs;
  if (state.daily.date === localDate(nowMs)) return;
  const report = rollDaily(state, nowMs);
  if (report.gift) toast(t('toastGift', { n: report.gift }));
  if (report.newDay) toast(t('toastNewDay'));
  if (report.gift || report.newDay) sound('goal');
  renderView();
  void persist(true);
}

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'arrived') sound('door');
    else if (event.type === 'ready') {
      toast(t('toastReady', { recipe: recipeName(event.recipeId) }));
      announce(t('toastReady', { recipe: recipeName(event.recipeId) }));
      sound('ready');
    } else if (event.type === 'left') {
      leaveGuest(event.customerId);
      toast(t('toastLeft', { guest: guestName(event.guestId) }));
      sound('leave');
    }
  }
  if (events.length) {
    renderView();
    void persist();
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const delta = Math.min(2000, Math.max(0, now - lastFrame));
  lastFrame = now;
  if (!state || phase !== 'playing') return;
  checkDailyRollover();
  const active = !state.paused && hostVisible && systemAwake && !document.hidden;
  if (!active) return;
  if (delta > 0) {
    const events = advance(state, Date.now(), delta);
    handleEvents(events);
  }
  if (now - lastUi > 120) {
    lastUi = now;
    renderView();
  }
}

/* ---------------- 启动 ---------------- */

function wireUi() {
  $('goal-chip').addEventListener('click', () => toggleGoalPop());
  $('goal-close').addEventListener('click', () => toggleGoalPop(false));
  $('goal-claim').addEventListener('click', claimDailyGoal);
  $('shop-button').addEventListener('click', openShop);
  $('help-button').addEventListener('click', openHelp);
  $('pause-button').addEventListener('click', () => togglePause());
  $('resume-button').addEventListener('click', () => togglePause(false));
  $('sound-button').addEventListener('click', () => {
    if (!state) return;
    state.sound = !state.sound;
    renderView();
    if (state.sound) sound('start');
    void persist();
  });
  $('save-status').addEventListener('click', () => {
    if (saveStatus !== 'failed') return;
    saveBlocked = false;
    setSaveStatus('saving');
    void persist(true).then(() => { if (!saveBlocked) setSaveStatus('saved'); });
  });
  $('welcome-start').addEventListener('click', () => {
    $('welcome-dialog').close();
    state.onboarded = true;
    sound('start');
    void persist(true);
  });
  $('welcome-guide').addEventListener('click', () => {
    state.onboarded = true;
    $('welcome-dialog').close();
    openHelp();
    void persist();
  });
  $('welcome-dialog').addEventListener('close', () => {
    if (state && !state.onboarded) {
      state.onboarded = true;
      void persist();
    }
  });
  $('read-retry').addEventListener('click', () => { void loadGame(); });
  $('read-fresh').addEventListener('click', () => { $('fresh-dialog').showModal(); updateShade(); });
  $('fresh-cancel').addEventListener('click', () => $('fresh-dialog').close());
  $('fresh-confirm').addEventListener('click', freshStart);
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('toggle', updateShade);
  }
  // 按下后移动超过 7px 视为拖动，抑制随后的 click，避免拖窗、拖卡片或滚动菜单时误接单/误制作/误扣费。
  document.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    pointerPress = { id: event.pointerId, x: event.clientX, y: event.clientY };
    suppressClick = false;
  }, true);
  document.addEventListener('pointermove', event => {
    if (!pointerPress || event.pointerId !== pointerPress.id) return;
    const dx = event.clientX - pointerPress.x;
    const dy = event.clientY - pointerPress.y;
    if (dx * dx + dy * dy > 49) suppressClick = true;
  }, true);
  document.addEventListener('pointerup', event => {
    if (pointerPress?.id === event.pointerId) pointerPress = null;
    if (suppressClick) setTimeout(() => { suppressClick = false; }, 350);
  }, true);
  document.addEventListener('pointercancel', () => { pointerPress = null; suppressClick = false; }, true);
  document.addEventListener('lostpointercapture', event => {
    if (pointerPress?.id === event.pointerId) pointerPress = null;
  }, true);
  window.addEventListener('blur', () => { pointerPress = null; suppressClick = false; });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { pointerPress = null; suppressClick = false; }
  });
  // 目标浮层打开时，第一次点外部只关闭浮层，不把同一击传给订单、客人或工位。
  document.addEventListener('click', event => {
    if (suppressClick) {
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    const pop = $('goal-pop');
    if (pop.hidden) return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target || target.closest('#goal-pop') || target.closest('#goal-chip')) return;
    toggleGoalPop(false);
    if (target.closest('.scene') || target.closest('.dock')) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (!state) return;
    if (document.hidden) { void persist(true); }
    else { lastFrame = performance.now(); }
  });
  host?.onDispose?.(() => {
    finalFlush = true;
    if (state) pendingSnapshot = serialize(state, Date.now());
    void drainSave();
  });
  host?.onPermissionsChange?.(() => {});
  host?.setHostPresentation?.({ bubble: false, voice: false });
  setInterval(() => {
    if (ready && state && phase === 'playing' && !saveBlocked && (state.customers.length || state.jobs.length)) {
      void persist();
    }
  }, 8000);
}

async function boot() {
  buildScene();
  paintChrome();
  wireUi();
  localizeStatic();
  setSaveStatus('saved');
  if (!host) { showLoadingError('hostMissing'); return; }
  try {
    host.onLocaleChange?.(tag => {
      setLocale(tag);
      localizeStatic();
      if (state) {
        renderView();
        renderShop();
      }
      if ($('welcome-dialog').open) updateWelcomeText();
    });
    host.onSettingsChange?.(snapshot => applySettings(snapshot));
    applySettings(host.settings || {});
    host.onLifecycle?.(event => {
      if (event.type === 'hidden' || event.type === 'paused') {
        hostVisible = false;
        if (event.type === 'paused') systemAwake = false;
        if (state) void persist(true);
      } else if (event.type === 'shown' || event.type === 'resumed') {
        hostVisible = true;
        if (event.type === 'resumed') systemAwake = true;
        lastFrame = performance.now();
        if (state) renderView();
      }
    });
    await host.whenReady();
    if (host.protocolVersion !== 2) { showLoadingError('protocolMissing'); return; }
    setLocale(host.locale);
    localizeStatic();
    ready = true;
    await loadGame();
    requestAnimationFrame(frame);
  } catch (error) {
    showLoadingError(error?.code === 'WEB_PET_HANDSHAKE_TIMEOUT' ? 'loadingFailed' : 'loadingFailed', error);
  }
}

void boot();
