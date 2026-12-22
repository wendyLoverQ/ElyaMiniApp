// 谱面由同一份曲目事件推导：旋律决定音高走向的轨道，鼓点决定节奏轨道，
// 两档难度只改变密度、长按与同时音符上限，保证画面与音乐天然同步。

export const DIFFICULTIES = ['standard', 'expert'];

const CONFIG = {
  standard: { minGap: 0.22, holdSeconds: 0.55, useArp: false, useHat: false, maxSimultaneous: 1, maxPerSecond: 4.2 },
  expert: { minGap: 0.16, holdSeconds: 0.34, useArp: true, useHat: true, maxSimultaneous: 2, maxPerSecond: 8.2 },
};

function pitchLane(midi, low, high) {
  if (high <= low) return 1;
  const ratio = (midi - low) / (high - low);
  return Math.min(3, Math.max(0, Math.round(ratio * 3)));
}

function barOf(time, barDur) {
  return Math.floor(time / barDur + 1e-6);
}

export function buildChart(composition, difficulty) {
  const config = CONFIG[difficulty];
  if (!config) throw new Error(`UNKNOWN_DIFFICULTY:${difficulty}`);
  const { events, duration, barDur, stepDur } = composition;

  const leadMidis = events.filter((event) => event.role === 'lead').map((event) => event.midi);
  if (!leadMidis.length) throw new Error('CHART_WITHOUT_MELODY');
  const low = Math.min(...leadMidis);
  const high = Math.max(...leadMidis);

  const candidates = [];
  let arpIndex = 0;
  for (const event of events) {
    if (event.role === 'lead') {
      candidates.push({
        t: event.t,
        lane: pitchLane(event.midi, low, high),
        hold: event.dur >= config.holdSeconds,
        duration: event.dur,
        priority: 3,
        source: 'lead',
      });
    } else if (event.role === 'snare') {
      candidates.push({ t: event.t, lane: barOf(event.t, barDur) % 2 === 0 ? 1 : 3, priority: 2.2, source: 'snare' });
    } else if (event.role === 'kick') {
      candidates.push({ t: event.t, lane: barOf(event.t, barDur) % 2 === 0 ? 0 : 2, priority: 2, source: 'kick' });
    } else if (event.role === 'arp' && config.useArp) {
      const slot = Math.round(event.t / stepDur);
      if (slot % 2 !== 0) continue;
      candidates.push({ t: event.t, lane: arpIndex % 4, priority: 1.4, source: 'arp' });
      arpIndex += 1;
    } else if (event.role === 'hat' && config.useHat) {
      const slot = Math.round(event.t / stepDur);
      if (slot % 4 !== 2) continue;
      candidates.push({ t: event.t, lane: (arpIndex += 1) % 4, priority: 1, source: 'hat' });
    }
  }

  candidates.sort((a, b) => a.t - b.t || b.priority - a.priority);

  const notes = [];
  const laneFreeAt = [-Infinity, -Infinity, -Infinity, -Infinity];
  const laneBusyUntil = [-Infinity, -Infinity, -Infinity, -Infinity];
  const recent = [];

  for (const candidate of candidates) {
    if (candidate.t < 1.2 || candidate.t > duration - 0.9) continue;
    while (recent.length && recent[0] <= candidate.t - 1) recent.shift();
    if (recent.length >= config.maxPerSecond) continue;

    let simultaneous = 0;
    for (let i = notes.length - 1; i >= 0 && notes[i].t > candidate.t - 0.09; i -= 1) simultaneous += 1;
    if (simultaneous >= config.maxSimultaneous) continue;

    const fits = (lane) => candidate.t - laneFreeAt[lane] >= config.minGap
      && candidate.t >= laneBusyUntil[lane] + config.minGap * 0.5;
    const order = [candidate.lane, candidate.lane + 1, candidate.lane - 1, candidate.lane + 2, candidate.lane - 2];
    let lane = -1;
    for (const option of order) {
      if (option < 0 || option > 3) continue;
      if (fits(option)) { lane = option; break; }
    }
    if (lane < 0) continue;

    const wantsHold = Boolean(candidate.hold) && candidate.duration >= 0.3;
    const end = wantsHold ? Math.min(candidate.t + Math.min(candidate.duration, 2.2), duration - 0.4) : 0;
    const hold = wantsHold && end - candidate.t >= 0.3;

    notes.push({ id: notes.length, lane, t: candidate.t, hold, end: hold ? end : 0, source: candidate.source });
    laneFreeAt[lane] = candidate.t;
    laneBusyUntil[lane] = hold ? end + 0.06 : candidate.t;
    recent.push(candidate.t);
  }

  if (notes.length < 60) throw new Error('CHART_TOO_SPARSE');

  const taps = notes.filter((note) => !note.hold).length;
  const holds = notes.length - taps;
  const endTime = notes.reduce((max, note) => Math.max(max, note.hold ? note.end : note.t), 0) + 1.5;

  return {
    difficulty,
    notes,
    duration,
    endTime,
    counts: { notes: notes.length, taps, holds },
    totalUnits: taps + holds * 2,
  };
}
