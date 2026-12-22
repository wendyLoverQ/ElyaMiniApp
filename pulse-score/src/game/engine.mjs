// 判定核心：Perfect/Good/Miss、连击、准确率与得分。时间参数统一使用音频时钟
// 换算出的歌曲时间（秒），与动画帧无关。长按分为头判与尾判两个判定单位。

export const WINDOW = { perfect: 0.045, good: 0.1 };

export function gradeOf(accuracy, miss, totalUnits) {
  if (totalUnits > 0 && miss === 0 && accuracy >= 0.999) return 'SSS';
  if (accuracy >= 0.97) return 'S';
  if (accuracy >= 0.93) return 'A';
  if (accuracy >= 0.86) return 'B';
  if (accuracy >= 0.75) return 'C';
  return 'D';
}

export class Engine {
  constructor(chart) {
    this.chart = chart;
    this.notes = chart.notes.map((note) => ({ ...note, head: null, tail: null, holding: false }));
    this.byLane = [[], [], [], []];
    for (const note of this.notes) this.byLane[note.lane].push(note);
    this.cursors = [0, 0, 0, 0];
    this.scan = 0;
    this.active = [null, null, null, null];
    this.totalUnits = chart.totalUnits;
    this.judgedUnits = 0;
    this.perfect = 0;
    this.good = 0;
    this.miss = 0;
    this.combo = 0;
    this.maxCombo = 0;
  }

  apply(kind) {
    if (kind === 'miss') {
      this.miss += 1;
      this.combo = 0;
    } else {
      if (kind === 'perfect') this.perfect += 1;
      else this.good += 1;
      this.combo += 1;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    }
    this.judgedUnits += 1;
  }

  press(lane, time) {
    if (this.active[lane]) return { kind: 'held', lane, note: this.active[lane] };
    const list = this.byLane[lane];
    let cursor = this.cursors[lane];
    while (cursor < list.length && (list[cursor].head !== null || list[cursor].t < time - WINDOW.good - 0.5)) cursor += 1;
    this.cursors[lane] = cursor;

    let best = null;
    let bestError = Infinity;
    for (let i = cursor; i < list.length; i += 1) {
      const note = list[i];
      if (note.t > time + WINDOW.good) break;
      if (note.head !== null) continue;
      const error = Math.abs(time - note.t);
      if (error <= WINDOW.good && error < bestError) {
        best = note;
        bestError = error;
      }
    }
    if (!best) return { kind: 'empty', lane };

    const kind = bestError <= WINDOW.perfect ? 'perfect' : 'good';
    best.head = kind;
    this.apply(kind);
    if (best.hold) {
      best.holding = true;
      this.active[lane] = best;
    }
    return { kind, lane, note: best, part: 'head' };
  }

  release(lane, time) {
    const note = this.active[lane];
    if (!note) return null;
    this.active[lane] = null;
    note.holding = false;
    if (!note.hold) return null;
    if (time >= note.end - WINDOW.good) {
      const error = Math.abs(time - note.end);
      const kind = error <= WINDOW.perfect ? 'perfect' : 'good';
      note.tail = kind;
      this.apply(kind);
      return { kind, lane, note, part: 'tail' };
    }
    note.tail = 'miss';
    this.apply('miss');
    return { kind: 'miss', lane, note, part: 'tail' };
  }

  // 暂停时解除物理按住：尾判按按住到期处理，暂停本身不扣分，
  // 同时释放轨道，避免恢复后被上一根长按占住、按不出下一个音符。
  releaseHeld() {
    const results = [];
    for (let lane = 0; lane < 4; lane += 1) {
      const note = this.active[lane];
      if (!note) continue;
      this.active[lane] = null;
      note.holding = false;
      note.tail = 'perfect';
      this.apply('perfect');
      results.push({ kind: 'perfect', lane, note, part: 'tail' });
    }
    return results;
  }

  update(time) {
    const results = [];
    for (let lane = 0; lane < 4; lane += 1) {
      const note = this.active[lane];
      if (note && time >= note.end) {
        this.active[lane] = null;
        note.holding = false;
        note.tail = 'perfect';
        this.apply('perfect');
        results.push({ kind: 'perfect', lane, note, part: 'tail' });
      }
    }
    while (this.scan < this.notes.length) {
      const note = this.notes[this.scan];
      if (note.head !== null) {
        this.scan += 1;
        continue;
      }
      if (time <= note.t + WINDOW.good) break;
      note.head = 'miss';
      this.apply('miss');
      results.push({ kind: 'miss', lane: note.lane, note, part: 'head' });
      if (note.hold) {
        note.tail = 'miss';
        this.apply('miss');
        results.push({ kind: 'miss', lane: note.lane, note, part: 'tail' });
      }
      this.scan += 1;
    }
    return results;
  }

  get weighted() {
    return this.perfect + this.good * 0.6;
  }

  get accuracy() {
    return this.judgedUnits ? this.weighted / this.judgedUnits : 1;
  }

  get score() {
    if (!this.totalUnits) return 0;
    return Math.round(900000 * (this.weighted / this.totalUnits) + 100000 * (this.maxCombo / this.totalUnits));
  }

  get done() {
    return this.judgedUnits >= this.totalUnits;
  }

  summary() {
    const weighted = this.weighted;
    const accuracy = this.totalUnits ? weighted / this.totalUnits : 0;
    const score = this.score;
    return {
      score,
      accuracy,
      maxCombo: this.maxCombo,
      perfect: this.perfect,
      good: this.good,
      miss: this.miss,
      judged: this.judgedUnits,
      totalUnits: this.totalUnits,
      grade: gradeOf(accuracy, this.miss, this.totalUnits),
      fullCombo: this.miss === 0 && this.totalUnits > 0,
      allPerfect: this.totalUnits > 0 && this.perfect === this.totalUnits,
    };
  }
}
