// 星湾咖啡馆 · 营业模拟与存档恢复（纯逻辑，不接触 DOM）。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
import {
  SCHEMA, SAVE_VERSION, START_COINS, DAILY_GIFT, GOAL_GUESTS, GOAL_REWARD,
  ARRIVAL_BASE, ARRIVAL_SPREAD, START_SEATS, MAX_SEATS, MAX_LEVEL, SPEED_FACTOR,
  STATIONS, RECIPES, GUESTS, SEATS, UPGRADES, SEAT_UPGRADES, DECOR,
  recipeById, guestById, decorById,
} from './data.mjs';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export { SAVE_KEY } from './data.mjs';

export function localDate(now = Date.now()) {
  const date = new Date(now);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function isYesterday(candidate, today) {
  if (!DATE_PATTERN.test(candidate || '') || !DATE_PATTERN.test(today)) return false;
  const date = new Date(`${today}T12:00:00`);
  date.setDate(date.getDate() - 1);
  return localDate(date.getTime()) === candidate;
}

function nextSequence(state) {
  state.sequence = (Number.isInteger(state.sequence) ? state.sequence : 0) + 1;
  return state.sequence;
}

export function levelOf(state, stationId) {
  return Math.min(MAX_LEVEL, Math.max(1, state.stations[stationId] || 1));
}

export function isUnlocked(state, recipe) {
  return !!recipe && recipe.level <= levelOf(state, recipe.station);
}

export function unlockedRecipes(state) {
  return RECIPES.filter(recipe => isUnlocked(state, recipe));
}

export function durationFor(state, recipe) {
  return Math.round(recipe.seconds * 1000 * SPEED_FACTOR[levelOf(state, recipe.station) - 1]);
}

export function stationJob(state, stationId) {
  return state.jobs.find(job => job.station === stationId) || null;
}

export function jobForCustomer(state, customerId) {
  return state.jobs.find(job => job.customerId === customerId) || null;
}

export function customerById(state, customerId) {
  return state.customers.find(customer => customer.id === customerId) || null;
}

export function decorTip(state) {
  return state.decor.reduce((sum, id) => sum + (decorById.get(id)?.tip || 0), 0);
}

export function arrivalInterval(state, rnd = Math.random) {
  const arrivals = state.decor.reduce((sum, id) => sum + (decorById.get(id)?.arrival || 0), 0);
  return Math.round((ARRIVAL_BASE + rnd() * ARRIVAL_SPREAD) * (1 - Math.min(0.16, arrivals / 100)));
}

export function tipFor(state, customer) {
  const ratio = customer.patienceMax > 0 ? Math.min(1, Math.max(0, customer.patienceMs / customer.patienceMax)) : 0;
  return 1 + Math.floor(ratio * 4) + decorTip(state);
}

export function createState(now = Date.now()) {
  const today = localDate(now);
  return {
    schema: SCHEMA,
    version: SAVE_VERSION,
    coins: START_COINS,
    stations: { espresso: 1, brew: 1, cold: 1, oven: 1 },
    decor: [],
    seats: START_SEATS,
    customers: [],
    jobs: [],
    daily: { date: today, served: 0, earned: 0, goal: GOAL_GUESTS, reward: GOAL_REWARD, claimed: false },
    totals: { served: 0, earned: 0, missed: 0, bestTip: 0 },
    streak: { days: 1, lastDate: today },
    giftDate: today,
    arrivalMs: 6500,
    paused: false,
    sound: true,
    onboarded: false,
    sequence: 0,
    updatedAt: now,
  };
}

function freeSeats(state) {
  const taken = new Set(state.customers.map(customer => customer.seat));
  return SEATS.filter(seat => seat.id < state.seats && !taken.has(seat.id)).map(seat => seat.id);
}

export function spawnGuest(state, now = Date.now(), rnd = Math.random) {
  const seats = freeSeats(state);
  if (!seats.length) return null;
  const unlocked = unlockedRecipes(state);
  if (!unlocked.length) return null;
  const guest = GUESTS[Math.min(GUESTS.length - 1, Math.floor(rnd() * GUESTS.length))];
  const fresh = unlocked.filter(recipe => !state.customers.some(customer => customer.recipeId === recipe.id));
  const pool = fresh.length ? fresh : unlocked;
  const liked = pool.filter(recipe => guest.favorite.includes(recipe.kind));
  const source = liked.length && rnd() < 0.78 ? liked : pool;
  const recipe = source[Math.min(source.length - 1, Math.floor(rnd() * source.length))];
  const patienceMs = Math.round(guest.patience * 1000 * (0.92 + rnd() * 0.16));
  const customer = {
    id: `c${nextSequence(state)}`,
    guestId: guest.id,
    recipeId: recipe.id,
    price: recipe.price,
    seat: seats[0],
    patienceMs,
    patienceMax: patienceMs,
    joinedAt: now,
  };
  state.customers.push(customer);
  return customer;
}

export function startJob(state, customerId, now = Date.now()) {
  if (state.paused) return { error: 'paused' };
  const customer = customerById(state, customerId);
  if (!customer) return { error: 'no-customer' };
  if (jobForCustomer(state, customerId)) return { error: 'already' };
  const recipe = recipeById.get(customer.recipeId);
  if (!recipe) return { error: 'no-recipe' };
  if (!isUnlocked(state, recipe)) return { error: 'locked' };
  if (stationJob(state, recipe.station)) return { error: 'station-busy' };
  const durationMs = durationFor(state, recipe);
  const job = {
    id: `j${nextSequence(state)}`,
    station: recipe.station,
    recipeId: recipe.id,
    customerId,
    durationMs,
    remainingMs: durationMs,
    deadline: now + durationMs,
  };
  state.jobs.push(job);
  return { job };
}

export function serveCustomer(state, customerId, now = Date.now()) {
  const customer = customerById(state, customerId);
  if (!customer) return { error: 'no-customer' };
  const job = jobForCustomer(state, customerId);
  if (!job) return { error: 'no-job' };
  if (job.remainingMs > 0 || job.deadline != null) return { error: 'not-ready' };
  const tip = tipFor(state, customer);
  const total = customer.price + tip;
  state.coins += total;
  state.daily.served += 1;
  state.daily.earned += total;
  state.totals.served += 1;
  state.totals.earned += total;
  state.totals.bestTip = Math.max(state.totals.bestTip, tip);
  state.customers.splice(state.customers.indexOf(customer), 1);
  state.jobs.splice(state.jobs.indexOf(job), 1);
  return {
    price: customer.price,
    tip,
    total,
    seat: customer.seat,
    guestId: customer.guestId,
    recipeId: customer.recipeId,
    station: job.station,
  };
}

export function advance(state, now, deltaMs) {
  const events = [];
  if (state.paused || !(deltaMs > 0)) return events;

  for (const job of state.jobs) {
    if (job.remainingMs <= 0) continue;
    if (job.deadline == null) job.deadline = now + job.remainingMs;
    if (now >= job.deadline) {
      job.remainingMs = 0;
      job.deadline = null;
      events.push({ type: 'ready', jobId: job.id, customerId: job.customerId, station: job.station, recipeId: job.recipeId });
    } else {
      job.remainingMs = Math.max(0, job.deadline - now);
    }
  }

  const brewing = new Map(state.jobs.map(job => [job.customerId, job]));
  const leaving = [];
  for (const customer of state.customers) {
    const job = brewing.get(customer.id);
    if (job && job.remainingMs > 0) continue;
    customer.patienceMs = Math.max(0, customer.patienceMs - deltaMs);
    if (customer.patienceMs === 0) leaving.push(customer);
  }
  for (const customer of leaving) {
    state.customers.splice(state.customers.indexOf(customer), 1);
    const job = jobForCustomer(state, customer.id);
    if (job) state.jobs.splice(state.jobs.indexOf(job), 1);
    state.totals.missed += 1;
    events.push({ type: 'left', customerId: customer.id, guestId: customer.guestId, recipeId: customer.recipeId });
  }

  if (state.customers.length < state.seats) {
    state.arrivalMs = Math.max(0, state.arrivalMs - deltaMs);
    if (state.arrivalMs === 0) {
      const customer = spawnGuest(state, now);
      state.arrivalMs = arrivalInterval(state);
      if (customer) events.push({ type: 'arrived', customerId: customer.id, seat: customer.seat });
    }
  } else {
    state.arrivalMs = 0;
  }
  return events;
}

export function setPaused(state, paused, now = Date.now()) {
  if (state.paused === paused) return;
  state.paused = paused;
  for (const job of state.jobs) {
    if (paused) {
      if (job.deadline != null) {
        job.remainingMs = Math.max(0, Math.min(job.durationMs, job.deadline - now));
        job.deadline = null;
      }
    } else if (job.remainingMs > 0) {
      job.deadline = now + job.remainingMs;
    }
  }
}

export function buyUpgrade(state, stationId) {
  const level = levelOf(state, stationId);
  const entry = UPGRADES[stationId]?.[level - 1];
  if (!entry) return { error: 'max-level' };
  if (state.coins < entry.cost) return { error: 'coins' };
  state.coins -= entry.cost;
  state.stations[stationId] = level + 1;
  return { level: level + 1, cost: entry.cost };
}

export function buyDecor(state, decorId) {
  const item = decorById.get(decorId);
  if (!item) return { error: 'unknown' };
  if (state.decor.includes(decorId)) return { error: 'owned' };
  if (state.coins < item.cost) return { error: 'coins' };
  state.coins -= item.cost;
  state.decor.push(decorId);
  return { item };
}

export function buySeat(state) {
  const entry = SEAT_UPGRADES.find(option => option.seats === state.seats + 1);
  if (!entry) return { error: 'max-seats' };
  if (state.coins < entry.cost) return { error: 'coins' };
  state.coins -= entry.cost;
  state.seats = entry.seats;
  state.arrivalMs = Math.min(state.arrivalMs, 4000);
  return { seats: state.seats, cost: entry.cost };
}

export function claimGoal(state, now = Date.now()) {
  const today = localDate(now);
  if (state.daily.date !== today) return { error: 'stale' };
  if (state.daily.claimed) return { error: 'claimed' };
  if (state.daily.served < state.daily.goal) return { error: 'unfinished' };
  state.daily.claimed = true;
  state.coins += state.daily.reward;
  return { reward: state.daily.reward };
}

export function rollDaily(state, now = Date.now()) {
  const today = localDate(now);
  const report = { newDay: false, gift: 0, streakDays: state.streak.days };
  if (state.daily.date !== today) {
    state.daily = { date: today, served: 0, earned: 0, goal: GOAL_GUESTS, reward: GOAL_REWARD, claimed: false };
    report.newDay = true;
  }
  if (state.giftDate !== today) {
    state.coins += DAILY_GIFT;
    state.giftDate = today;
    report.gift = DAILY_GIFT;
  }
  if (state.streak.lastDate !== today) {
    state.streak.days = isYesterday(state.streak.lastDate, today) ? state.streak.days + 1 : 1;
    state.streak.lastDate = today;
  }
  report.streakDays = state.streak.days;
  return report;
}

export function serialize(state, now = Date.now()) {
  return { ...structuredClone(state), updatedAt: now };
}

const isObject = value => typeof value === 'object' && value !== null && !Array.isArray(value);
const isFiniteNumber = value => typeof value === 'number' && Number.isFinite(value);
const isDateString = value => typeof value === 'string' && DATE_PATTERN.test(value);

function readCustomer(raw, state, seenSeats) {
  if (!isObject(raw) || typeof raw.id !== 'string' || raw.id.length === 0 || raw.id.length > 32) return null;
  if (!guestById.has(raw.guestId)) return null;
  const recipe = recipeById.get(raw.recipeId);
  if (!recipe || !isUnlocked(state, recipe)) return null;
  if (!isFiniteNumber(raw.price) || raw.price <= 0) return null;
  if (!isFiniteNumber(raw.patienceMs) || raw.patienceMs < 0) return null;
  if (!isFiniteNumber(raw.patienceMax) || raw.patienceMax <= 0 || raw.patienceMs > raw.patienceMax) return null;
  if (!Number.isInteger(raw.seat) || raw.seat < 0 || raw.seat >= state.seats || seenSeats.has(raw.seat)) return null;
  seenSeats.add(raw.seat);
  return {
    id: raw.id,
    guestId: raw.guestId,
    recipeId: raw.recipeId,
    price: raw.price,
    seat: raw.seat,
    patienceMs: raw.patienceMs,
    patienceMax: raw.patienceMax,
    joinedAt: isFiniteNumber(raw.joinedAt) ? raw.joinedAt : 0,
  };
}

function readJob(raw, state, customerIds, stations) {
  if (!isObject(raw) || typeof raw.id !== 'string' || raw.id.length === 0 || raw.id.length > 32) return null;
  if (!STATIONS.some(station => station.id === raw.station) || stations.has(raw.station)) return null;
  const recipe = recipeById.get(raw.recipeId);
  if (!recipe || recipe.station !== raw.station) return null;
  if (typeof raw.customerId !== 'string' || !customerIds.has(raw.customerId)) return null;
  if (!isFiniteNumber(raw.durationMs) || raw.durationMs <= 0) return null;
  if (!isFiniteNumber(raw.remainingMs) || raw.remainingMs < 0 || raw.remainingMs > raw.durationMs) return null;
  if (raw.deadline != null && !isFiniteNumber(raw.deadline)) return null;
  stations.add(raw.station);
  return {
    id: raw.id,
    station: raw.station,
    recipeId: raw.recipeId,
    customerId: raw.customerId,
    durationMs: raw.durationMs,
    remainingMs: raw.remainingMs,
    deadline: raw.deadline == null ? null : raw.deadline,
  };
}

export function hydrate(raw, now = Date.now()) {
  if (!isObject(raw) || raw.schema !== SCHEMA || raw.version !== SAVE_VERSION) return null;
  if (!isFiniteNumber(raw.updatedAt) || raw.updatedAt <= 0) return null;
  if (!isFiniteNumber(raw.coins) || raw.coins < 0) return null;
  if (!isObject(raw.stations)) return null;
  if (!Number.isInteger(raw.seats) || raw.seats < START_SEATS || raw.seats > MAX_SEATS) return null;
  if (!Array.isArray(raw.customers) || !Array.isArray(raw.jobs) || !Array.isArray(raw.decor)) return null;
  if (raw.customers.length > raw.seats || raw.jobs.length > STATIONS.length) return null;
  if (!isObject(raw.daily) || !isDateString(raw.daily.date)) return null;
  if (!isFiniteNumber(raw.daily.served) || raw.daily.served < 0 || !isFiniteNumber(raw.daily.earned) || raw.daily.earned < 0) return null;
  if (typeof raw.daily.claimed !== 'boolean') return null;
  if (!isObject(raw.totals) || ['served', 'earned', 'missed', 'bestTip'].some(key => !isFiniteNumber(raw.totals[key]) || raw.totals[key] < 0)) return null;
  if (!isObject(raw.streak) || !Number.isInteger(raw.streak.days) || raw.streak.days < 1 || !isDateString(raw.streak.lastDate)) return null;
  if (raw.giftDate != null && !isDateString(raw.giftDate)) return null;
  if (!isFiniteNumber(raw.arrivalMs) || raw.arrivalMs < 0 || raw.arrivalMs > 120000) return null;
  if (typeof raw.paused !== 'boolean' || typeof raw.sound !== 'boolean' || typeof raw.onboarded !== 'boolean') return null;
  if (!Number.isInteger(raw.sequence) || raw.sequence < 0) return null;

  const stations = {};
  for (const station of STATIONS) {
    const level = raw.stations[station.id];
    if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) return null;
    stations[station.id] = level;
  }

  const state = {
    schema: SCHEMA,
    version: SAVE_VERSION,
    coins: raw.coins,
    stations,
    decor: [],
    seats: raw.seats,
    customers: [],
    jobs: [],
    daily: {
      date: raw.daily.date,
      served: raw.daily.served,
      earned: raw.daily.earned,
      goal: GOAL_GUESTS,
      reward: GOAL_REWARD,
      claimed: raw.daily.claimed,
    },
    totals: {
      served: raw.totals.served,
      earned: raw.totals.earned,
      missed: raw.totals.missed,
      bestTip: raw.totals.bestTip,
    },
    streak: { days: raw.streak.days, lastDate: raw.streak.lastDate },
    giftDate: raw.giftDate,
    arrivalMs: raw.arrivalMs,
    paused: raw.paused,
    sound: raw.sound,
    onboarded: raw.onboarded,
    sequence: raw.sequence,
    updatedAt: raw.updatedAt,
  };

  const seenSeats = new Set();
  const seenCustomers = new Set();
  for (const entry of raw.customers) {
    const customer = readCustomer(entry, state, seenSeats);
    if (!customer || seenCustomers.has(customer.id)) return null;
    seenCustomers.add(customer.id);
    state.customers.push(customer);
  }
  const customerIds = new Set(state.customers.map(customer => customer.id));
  const customerRecipes = new Map(state.customers.map(customer => [customer.id, customer.recipeId]));
  const usedStations = new Set();
  const usedCustomers = new Set();
  for (const entry of raw.jobs) {
    const job = readJob(entry, state, customerIds, usedStations);
    if (!job || usedCustomers.has(job.customerId)) return null;
    if (customerRecipes.get(job.customerId) !== job.recipeId) return null;
    usedCustomers.add(job.customerId);
    state.jobs.push(job);
  }
  const seenDecor = new Set();
  for (const id of raw.decor) {
    if (typeof id !== 'string' || !decorById.has(id) || seenDecor.has(id)) return null;
    seenDecor.add(id);
    state.decor.push(id);
  }

  const report = { gift: 0, newDay: false, streakDays: state.streak.days, ready: 0, awayMs: Math.max(0, now - raw.updatedAt) };
  const daily = rollDaily(state, now);
  report.gift = daily.gift;
  report.newDay = daily.newDay;
  report.streakDays = daily.streakDays;

  for (const job of state.jobs) {
    if (job.deadline != null) {
      if (now >= job.deadline) {
        job.remainingMs = 0;
        job.deadline = null;
        report.ready += 1;
      } else {
        job.remainingMs = Math.max(0, Math.min(job.durationMs, job.deadline - now));
        job.deadline = null;
      }
    } else if (job.remainingMs <= 0 && !state.paused) {
      job.deadline = null;
      report.ready += 1;
    }
  }
  state.updatedAt = now;
  return { state, report };
}
