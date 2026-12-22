// 原创曲目数据：三首曲子的旋律、和声与鼓点全部由本文件描述，并在本地用
// WebAudio 合成。没有任何录音、采样包、远程音频或第三方素材。

const NOTE_BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function midiOf(name) {
  const match = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!match) throw new Error(`BAD_NOTE_NAME:${name}`);
  const accidental = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0;
  return (Number(match[3]) + 1) * 12 + NOTE_BASE[match[1]] + accidental;
}

const NEON_PULSE = {
  id: 'neon-pulse',
  title: { 'zh-CN': '霓虹脉冲', 'zh-TW': '霓虹脈衝', en: 'Neon Pulse' },
  genre: { 'zh-CN': '合成器浪潮 · A 小调', 'zh-TW': '合成器浪潮 · A 小調', en: 'Synthwave · A minor' },
  bpm: 128,
  chords: {
    Am: { tones: ['A3', 'C4', 'E4'], bass: 'A2' },
    F: { tones: ['F3', 'A3', 'C4'], bass: 'F2' },
    C: { tones: ['G3', 'C4', 'E4'], bass: 'C3' },
    G: { tones: ['G3', 'B3', 'D4'], bass: 'G2' },
    Dm: { tones: ['A3', 'D4', 'F4'], bass: 'D3' },
    Em: { tones: ['G3', 'B3', 'E4'], bass: 'E2' },
  },
  sections: [
    { name: 'intro', bars: 2, chords: ['Am', 'F'], drums: 'intro', pad: 'pad', arp: 'eighth' },
    { name: 'verse', bars: 8, chords: ['Am', 'F', 'C', 'G'], drums: 'verse', bass: 'pulse', pad: 'pad', lead: 'verseA', leadB: 'verseB' },
    { name: 'pre', bars: 4, chords: ['Dm', 'Em', 'F', 'G'], drums: 'pre', bass: 'pulse', pad: 'pad', lead: 'pre', fill: true },
    { name: 'chorus', bars: 8, chords: ['F', 'C', 'G', 'Am'], drums: 'chorus', bass: 'pulse', pad: 'pad', lead: 'chorusA', leadB: 'chorusB', arp: 'sixteenth', crash: true },
    { name: 'break', bars: 2, chords: ['Am', 'F'], drums: 'break', pad: 'pad', arp: 'sixteenth' },
    { name: 'chorus2', bars: 8, chords: ['F', 'C', 'G', 'Am'], drums: 'chorus', bass: 'pulse', pad: 'pad', lead: 'chorusB', leadB: 'chorusA', arp: 'sixteenth', crash: true },
    { name: 'outro', bars: 2, chords: ['Am', 'F'], drums: 'outro', pad: 'pad' },
  ],
  drumPatterns: {
    intro: { hat: 'x.x.x.x.x.x.x.x.', kick: '........x.......' },
    verse: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.' },
    pre: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.' },
    chorus: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', openhat: '..............x.' },
    break: { kick: 'x.......x.......' },
    outro: { kick: 'x...x...x.......', snare: '....x...........', hat: '..x...x.........' },
  },
  bassPatterns: {
    pulse: { gain: 0.3, entries: [[0, 0, 1.7], [2, 0, 1.7], [4, 12, 1.7], [6, 0, 1.7], [8, 0, 1.7], [10, 0, 1.7], [12, 12, 1.7], [14, 7, 1.7]] },
  },
  chordPatterns: {
    pad: { inst: 'pad', gain: 0.13, entries: [[0, 16]] },
  },
  arpPatterns: {
    eighth: { step: 2, order: [0, 1, 2, 1], octave: 24, inst: 'bell', gain: 0.055 },
    sixteenth: { step: 1, order: [0, 1, 2, 1], octave: 24, inst: 'pluck', gain: 0.055 },
  },
  lead: {
    verseA: [
      [0, 0, 'E5', 0.75], [0, 0.75, 'D5', 0.25], [0, 1, 'C5', 0.5], [0, 1.75, 'D5', 0.25],
      [0, 2, 'E5', 1], [0, 3, 'A4', 0.5], [0, 3.5, 'C5', 0.5],
      [1, 0, 'F5', 1.5], [1, 1.5, 'E5', 0.5], [1, 2, 'C5', 0.75], [1, 2.75, 'D5', 0.25], [1, 3, 'E5', 1],
      [2, 0, 'G5', 0.5], [2, 0.5, 'E5', 0.5], [2, 1, 'C5', 1], [2, 2, 'D5', 0.5],
      [2, 2.5, 'E5', 0.5], [2, 3, 'G5', 0.5], [2, 3.5, 'E5', 0.5],
      [3, 0, 'D5', 1], [3, 1, 'B4', 0.5], [3, 1.5, 'D5', 0.5], [3, 2, 'G5', 1.5], [3, 3.5, 'F5', 0.5],
    ],
    verseB: [
      [0, 0, 'A5', 0.5], [0, 0.5, 'E5', 0.5], [0, 1, 'C5', 0.5], [0, 1.5, 'D5', 0.5],
      [0, 2, 'E5', 0.5], [0, 2.5, 'G5', 0.5], [0, 3, 'A5', 1],
      [1, 0, 'F5', 1], [1, 1, 'A5', 0.5], [1, 1.5, 'G5', 0.5], [1, 2, 'F5', 0.5], [1, 2.5, 'E5', 0.5], [1, 3, 'C5', 1],
      [2, 0, 'E5', 0.5], [2, 0.5, 'G5', 0.5], [2, 1, 'C6', 1], [2, 2, 'B5', 0.5], [2, 2.5, 'G5', 0.5], [2, 3, 'E5', 1],
      [3, 0, 'D5', 0.5], [3, 0.5, 'E5', 0.5], [3, 1, 'G5', 1], [3, 2, 'A5', 1], [3, 3, 'B5', 1],
    ],
    pre: [
      [0, 0, 'D5', 0.5], [0, 0.5, 'F5', 0.5], [0, 1, 'A5', 0.5], [0, 1.5, 'F5', 0.5],
      [0, 2, 'D5', 0.5], [0, 2.5, 'F5', 0.5], [0, 3, 'A5', 0.5], [0, 3.5, 'C6', 0.5],
      [1, 0, 'B5', 0.5], [1, 0.5, 'G5', 0.5], [1, 1, 'E5', 1], [1, 2, 'G5', 0.5], [1, 2.5, 'B5', 0.5], [1, 3, 'E5', 1],
      [2, 0, 'F5', 0.5], [2, 0.5, 'A5', 0.5], [2, 1, 'C6', 1], [2, 2, 'A5', 0.5], [2, 2.5, 'F5', 0.5], [2, 3, 'A5', 1],
      [3, 0, 'G5', 0.5], [3, 0.5, 'B5', 0.5], [3, 1, 'D6', 1], [3, 2, 'B5', 0.5], [3, 2.5, 'G5', 0.5], [3, 3, 'D5', 1],
    ],
    chorusA: [
      [0, 0, 'A5', 1], [0, 1, 'G5', 0.5], [0, 1.5, 'F5', 0.5], [0, 2, 'A5', 1], [0, 3, 'C6', 1],
      [1, 0, 'G5', 1], [1, 1, 'E5', 0.5], [1, 1.5, 'G5', 0.5], [1, 2, 'C6', 1.5], [1, 3.5, 'B5', 0.5],
      [2, 0, 'A5', 1], [2, 1, 'G5', 0.5], [2, 1.5, 'D5', 0.5], [2, 2, 'G5', 1], [2, 3, 'A5', 0.5], [2, 3.5, 'B5', 0.5],
      [3, 0, 'C6', 1.5], [3, 1.5, 'B5', 0.5], [3, 2, 'A5', 1], [3, 3, 'E5', 1],
    ],
    chorusB: [
      [0, 0, 'F5', 0.5], [0, 0.5, 'A5', 0.5], [0, 1, 'C6', 1], [0, 2, 'A5', 0.5], [0, 2.5, 'G5', 0.5], [0, 3, 'F5', 1],
      [1, 0, 'E5', 0.5], [1, 0.5, 'G5', 0.5], [1, 1, 'C6', 1], [1, 2, 'B5', 0.5], [1, 2.5, 'G5', 0.5], [1, 3, 'E5', 1],
      [2, 0, 'G5', 0.5], [2, 0.5, 'B5', 0.5], [2, 1, 'D6', 1], [2, 2, 'B5', 0.5], [2, 2.5, 'A5', 0.5], [2, 3, 'G5', 1],
      [3, 0, 'E5', 0.5], [3, 0.5, 'A5', 0.5], [3, 1, 'C6', 1.5], [3, 2.5, 'B5', 0.5], [3, 3, 'A5', 1],
    ],
  },
};

const LUNAR_RAIN = {
  id: 'lunar-rain',
  title: { 'zh-CN': '月面雨', 'zh-TW': '月面雨', en: 'Lunar Rain' },
  genre: { 'zh-CN': '月面慢放 · D 大调', 'zh-TW': '月面慢放 · D 大調', en: 'Downtempo · D major' },
  bpm: 96,
  chords: {
    Dmaj7: { tones: ['D3', 'F#3', 'A3', 'C#4'], bass: 'D2' },
    Bm7: { tones: ['B2', 'D3', 'F#3', 'A3'], bass: 'B1' },
    Gmaj7: { tones: ['G2', 'B2', 'D3', 'F#3'], bass: 'G2' },
    A7: { tones: ['A2', 'C#3', 'E3', 'G3'], bass: 'A2' },
    'F#m7': { tones: ['F#2', 'A2', 'C#3', 'E3'], bass: 'F#2' },
    Em7: { tones: ['E2', 'G2', 'B2', 'D3'], bass: 'E2' },
  },
  sections: [
    { name: 'intro', bars: 2, chords: ['Dmaj7', 'Bm7'], drums: 'intro', pad: 'keys', arp: 'bell' },
    { name: 'verse', bars: 8, chords: ['Dmaj7', 'Bm7', 'Gmaj7', 'A7'], drums: 'verse', bass: 'half', pad: 'keys', lead: 'verseA', leadB: 'verseB' },
    { name: 'chorus', bars: 8, chords: ['Gmaj7', 'A7', 'F#m7', 'Bm7'], drums: 'chorus', bass: 'half', pad: 'keys', lead: 'chorusA', leadB: 'chorusB', arp: 'bell', crash: true },
    { name: 'verse2', bars: 4, chords: ['Dmaj7', 'Bm7', 'Gmaj7', 'A7'], drums: 'verse', bass: 'half', pad: 'keys', lead: 'verseA' },
    { name: 'chorus2', bars: 8, chords: ['Gmaj7', 'A7', 'F#m7', 'Bm7'], drums: 'chorus', bass: 'half', pad: 'keys', lead: 'chorusA', leadB: 'chorusB', arp: 'bell', crash: true },
    { name: 'outro', bars: 2, chords: ['Dmaj7', 'Bm7'], drums: 'outro', pad: 'keys' },
  ],
  drumPatterns: {
    intro: { hat: 'x...x...x...x...', kick: 'x...............' },
    verse: { kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', rim: '..............x.' },
    chorus: { kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', rim: '..........x.....' },
    outro: { hat: 'x...............', kick: 'x...............' },
  },
  bassPatterns: {
    half: { gain: 0.24, entries: [[0, 0, 6.5], [8, 7, 6.5]] },
  },
  chordPatterns: {
    keys: { inst: 'rhodes', gain: 0.15, octave: 12, entries: [[0, 9.5], [10, 6]] },
  },
  arpPatterns: {
    bell: { step: 2, order: [0, 2, 1, 3], octave: 24, inst: 'bell', gain: 0.055 },
  },
  lead: {
    verseA: [
      [0, 0, 'F#4', 1.5], [0, 1.5, 'A4', 0.5], [0, 2, 'B4', 1], [0, 3, 'A4', 1],
      [1, 0, 'F#4', 2], [1, 2, 'D4', 1], [1, 3, 'E4', 1],
      [2, 0, 'B4', 1], [2, 1, 'A4', 1], [2, 2, 'G4', 1.5], [2, 3.5, 'A4', 0.5],
      [3, 0, 'E4', 2], [3, 2, 'C#4', 1], [3, 3, 'E4', 1],
    ],
    verseB: [
      [0, 0, 'A4', 1], [0, 1, 'F#4', 0.5], [0, 1.5, 'E4', 0.5], [0, 2, 'F#4', 2],
      [1, 0, 'D4', 1], [1, 1, 'F#4', 1], [1, 2, 'A4', 1.5], [1, 3.5, 'B4', 0.5],
      [2, 0, 'D5', 1], [2, 1, 'B4', 0.5], [2, 1.5, 'A4', 0.5], [2, 2, 'G4', 1], [2, 3, 'F#4', 1],
      [3, 0, 'E4', 1.5], [3, 1.5, 'C#4', 0.5], [3, 2, 'A3', 2],
    ],
    chorusA: [
      [0, 0, 'D5', 1], [0, 1, 'B4', 0.5], [0, 1.5, 'D5', 0.5], [0, 2, 'G5', 1.5], [0, 3.5, 'F#5', 0.5],
      [1, 0, 'E5', 1], [1, 1, 'C#5', 1], [1, 2, 'A4', 1.5], [1, 3.5, 'B4', 0.5],
      [2, 0, 'C#5', 1], [2, 1, 'E5', 0.5], [2, 1.5, 'F#5', 0.5], [2, 2, 'A5', 1.5], [2, 3.5, 'F#5', 0.5],
      [3, 0, 'E5', 2], [3, 2, 'D5', 1.5], [3, 3.5, 'B4', 0.5],
    ],
    chorusB: [
      [0, 0, 'B4', 1], [0, 1, 'D5', 1], [0, 2, 'G5', 2],
      [1, 0, 'F#5', 1], [1, 1, 'E5', 1], [1, 2, 'C#5', 1], [1, 3, 'E5', 1],
      [2, 0, 'F#5', 1], [2, 1, 'A5', 1], [2, 2, 'F#5', 1.5], [2, 3.5, 'E5', 0.5],
      [3, 0, 'D5', 2], [3, 2, 'B4', 1], [3, 3, 'D5', 1],
    ],
  },
};

const IRON_GARDEN = {
  id: 'iron-garden',
  title: { 'zh-CN': '钢铁花园', 'zh-TW': '鋼鐵花園', en: 'Iron Garden' },
  genre: { 'zh-CN': '碎拍电子 · E 小调', 'zh-TW': '碎拍電子 · E 小調', en: 'Breakbeat · E minor' },
  bpm: 150,
  chords: {
    Em: { tones: ['E3', 'G3', 'B3'], bass: 'E2' },
    C: { tones: ['C3', 'E3', 'G3'], bass: 'C2' },
    G: { tones: ['G3', 'B3', 'D4'], bass: 'G2' },
    D: { tones: ['D3', 'F#3', 'A3'], bass: 'D2' },
    Am: { tones: ['A3', 'C4', 'E4'], bass: 'A2' },
    Bm: { tones: ['B3', 'D4', 'F#4'], bass: 'B2' },
  },
  sections: [
    { name: 'intro', bars: 2, chords: ['Em', 'C'], drums: 'intro', pad: 'stab', arp: 'pulse' },
    { name: 'verse', bars: 8, chords: ['Em', 'C', 'G', 'D'], drums: 'verse', bass: 'drive', pad: 'stab', lead: 'verseA', leadB: 'verseB' },
    { name: 'chorus', bars: 8, chords: ['C', 'D', 'Em', 'Em'], drums: 'chorus', bass: 'drive', pad: 'stab', lead: 'chorusA', leadB: 'chorusB', arp: 'pulse', crash: true, fill: true },
    { name: 'break', bars: 2, chords: ['Am', 'Bm'], drums: 'break', arp: 'pulse' },
    { name: 'verse2', bars: 4, chords: ['Em', 'C', 'G', 'D'], drums: 'verse', bass: 'drive', pad: 'stab', lead: 'verseA' },
    { name: 'chorus2', bars: 12, chords: ['C', 'D', 'Em', 'Em'], drums: 'chorus', bass: 'drive', pad: 'stab', lead: 'chorusA', leadB: 'chorusB', arp: 'pulse', crash: true, fill: true },
    { name: 'outro', bars: 2, chords: ['Em', 'C'], drums: 'outro', pad: 'stab' },
  ],
  drumPatterns: {
    intro: { hat: 'x.x.x.x.x.x.x.x.', kick: 'x...............' },
    verse: { kick: 'x.....x.x.....x.', snare: '....x.......x...', hat: 'X.x.X.x.X.x.X.x.' },
    chorus: { kick: 'x.....x.x.....x.', snare: '....x.......x...', hat: 'X.x.X.x.X.x.X.x.', openhat: '..............x.' },
    break: { kick: 'x.......x.......' },
    outro: { kick: 'x.....x.........', hat: 'X.x.X...........' },
  },
  bassPatterns: {
    drive: { gain: 0.28, entries: [[0, 0, 1.7], [2, 0, 1.7], [4, 12, 1.7], [6, 0, 1.7], [8, 0, 1.7], [10, 12, 1.7], [12, 0, 1.7], [14, 7, 1.7]] },
  },
  chordPatterns: {
    stab: { inst: 'stab', gain: 0.15, entries: [[2, 1.4], [6, 1.4], [10, 1.4], [14, 1.4]] },
  },
  arpPatterns: {
    pulse: { step: 1, order: [0, 1, 2, 1], octave: 12, inst: 'pluck', gain: 0.05 },
  },
  lead: {
    verseA: [
      [0, 0, 'E5', 0.5], [0, 0.5, 'G5', 0.5], [0, 1, 'A5', 0.5], [0, 1.5, 'G5', 0.5],
      [0, 2, 'E5', 0.5], [0, 2.5, 'D5', 0.5], [0, 3, 'E5', 1],
      [1, 0, 'C5', 0.5], [1, 0.5, 'E5', 0.5], [1, 1, 'G5', 0.5], [1, 1.5, 'E5', 0.5], [1, 2, 'D5', 1], [1, 3, 'C5', 1],
      [2, 0, 'B4', 0.5], [2, 0.5, 'D5', 0.5], [2, 1, 'G5', 1], [2, 2, 'A5', 0.5], [2, 2.5, 'G5', 0.5], [2, 3, 'D5', 1],
      [3, 0, 'E5', 1], [3, 1, 'D5', 0.5], [3, 1.5, 'B4', 0.5], [3, 2, 'A4', 2],
    ],
    verseB: [
      [0, 0, 'E5', 0.25], [0, 0.25, 'G5', 0.25], [0, 0.5, 'B5', 0.5], [0, 1, 'A5', 0.5], [0, 1.5, 'G5', 0.5],
      [0, 2, 'E5', 0.5], [0, 2.5, 'G5', 0.5], [0, 3, 'B5', 1],
      [1, 0, 'C6', 0.5], [1, 0.5, 'B5', 0.5], [1, 1, 'G5', 0.5], [1, 1.5, 'E5', 0.5], [1, 2, 'G5', 1], [1, 3, 'E5', 1],
      [2, 0, 'D5', 0.5], [2, 0.5, 'G5', 0.5], [2, 1, 'B5', 1.5], [2, 2.5, 'A5', 0.5], [2, 3, 'G5', 1],
      [3, 0, 'F#5', 0.5], [3, 0.5, 'A5', 0.5], [3, 1, 'D6', 1], [3, 2, 'C6', 1], [3, 3, 'A5', 1],
    ],
    chorusA: [
      [0, 0, 'G5', 0.5], [0, 0.5, 'A5', 0.5], [0, 1, 'C6', 1], [0, 2, 'B5', 0.5], [0, 2.5, 'A5', 0.5], [0, 3, 'G5', 1],
      [1, 0, 'F#5', 0.5], [1, 0.5, 'A5', 0.5], [1, 1, 'D6', 1], [1, 2, 'C6', 0.5], [1, 2.5, 'A5', 0.5], [1, 3, 'F#5', 1],
      [2, 0, 'E5', 0.5], [2, 0.5, 'G5', 0.5], [2, 1, 'B5', 1], [2, 2, 'A5', 0.5], [2, 2.5, 'G5', 0.5], [2, 3, 'E5', 1],
      [3, 0, 'D5', 0.5], [3, 0.5, 'E5', 0.5], [3, 1, 'G5', 2],
    ],
    chorusB: [
      [0, 0, 'C6', 0.5], [0, 0.5, 'B5', 0.5], [0, 1, 'G5', 1], [0, 2, 'E5', 0.5], [0, 2.5, 'G5', 0.5], [0, 3, 'C6', 1],
      [1, 0, 'D6', 0.5], [1, 0.5, 'C6', 0.5], [1, 1, 'A5', 1], [1, 2, 'F#5', 0.5], [1, 2.5, 'A5', 0.5], [1, 3, 'D6', 1],
      [2, 0, 'E5', 0.5], [2, 0.5, 'G5', 0.5], [2, 1, 'B5', 1.5], [2, 2.5, 'A5', 0.5], [2, 3, 'G5', 1],
      [3, 0, 'B5', 0.5], [3, 0.5, 'A5', 0.5], [3, 1, 'G5', 0.5], [3, 1.5, 'E5', 0.5], [3, 2, 'D5', 2],
    ],
  },
};

export const SONGS = [NEON_PULSE, LUNAR_RAIN, IRON_GARDEN];

const DRUM_ROLE = { kick: 'kick', snare: 'snare', hat: 'hat', openhat: 'openhat', clap: 'clap', rim: 'rim', crash: 'crash' };

// 把曲目结构展开成按秒排序的音频事件，同时保留谱面推导所需的角色与段落信息。
export function composeSong(song) {
  const stepDur = 60 / song.bpm / 4;
  const barDur = stepDur * 16;
  const beatDur = stepDur * 4;
  const bars = [];
  for (const section of song.sections) {
    for (let i = 0; i < section.bars; i += 1) {
      const chordName = section.chords[i % section.chords.length];
      bars.push({ index: bars.length, section, sectionBar: i, chordName, chord: song.chords[chordName] });
    }
  }
  const events = [];
  const emit = (event) => events.push(event);

  for (const bar of bars) {
    const { section } = bar;
    const t0 = bar.index * barDur;
    const at = (step) => t0 + step * stepDur;

    const drums = section.drums ? song.drumPatterns[section.drums] : null;
    if (drums) {
      for (const [inst, pattern] of Object.entries(drums)) {
        const role = DRUM_ROLE[inst];
        for (let i = 0; i < 16; i += 1) {
          const symbol = pattern[i];
          if (symbol !== 'x' && symbol !== 'X') continue;
          emit({ t: at(i), inst, role, section: section.name, gain: symbol === 'X' ? 1.2 : 1 });
        }
      }
      if (section.fill && bar.sectionBar === section.bars - 1) {
        for (let i = 12; i < 16; i += 1) {
          emit({ t: at(i), inst: 'snare', role: 'snare', section: section.name, gain: 0.55 + (i - 12) * 0.12 });
        }
      }
    }
    if (section.crash && bar.sectionBar === 0) {
      emit({ t: t0, inst: 'crash', role: 'crash', section: section.name, gain: 0.75 });
    }

    const bassPattern = section.bass ? song.bassPatterns[section.bass] : null;
    if (bassPattern) {
      for (const [step, degree, durSteps] of bassPattern.entries) {
        emit({
          t: at(step), dur: durSteps * stepDur, inst: 'bass', role: 'bass',
          midi: midiOf(bar.chord.bass) + degree, gain: bassPattern.gain, section: section.name,
        });
      }
    }

    const chordPattern = section.pad ? song.chordPatterns[section.pad] : null;
    if (chordPattern) {
      const tones = bar.chord.tones.map((name) => midiOf(name) + (chordPattern.octave || 0));
      for (const [step, durSteps] of chordPattern.entries) {
        emit({
          t: at(step), dur: durSteps * stepDur, inst: chordPattern.inst, role: 'chord',
          midis: tones, gain: chordPattern.gain, section: section.name,
        });
      }
    }

    const arpPattern = section.arp ? song.arpPatterns[section.arp] : null;
    if (arpPattern) {
      const tones = bar.chord.tones.map((name) => midiOf(name) + (arpPattern.octave || 0));
      for (let step = 0; step < 16; step += arpPattern.step) {
        const slot = step / arpPattern.step;
        const tone = tones[arpPattern.order[slot % arpPattern.order.length] % tones.length];
        emit({
          t: at(step), dur: stepDur * 1.6, inst: arpPattern.inst, role: 'arp',
          midi: tone, gain: arpPattern.gain, section: section.name,
        });
      }
    }

    const phraseName = section.leadB
      ? (Math.floor(bar.sectionBar / 4) % 2 === 0 ? section.lead : section.leadB)
      : section.lead;
    if (phraseName) {
      const phrase = song.lead[phraseName];
      const localBar = bar.sectionBar % 4;
      for (const [phraseBar, beat, note, beats] of phrase) {
        if (phraseBar !== localBar) continue;
        emit({
          t: t0 + beat * beatDur, dur: beats * beatDur, inst: 'lead', role: 'lead',
          midi: midiOf(note), gain: section.name.startsWith('chorus') ? 0.17 : 0.16, section: section.name,
        });
      }
    }
  }

  events.sort((a, b) => a.t - b.t || (a.midi || 0) - (b.midi || 0));
  return { song, bars, events, barDur, stepDur, beatDur, duration: bars.length * barDur };
}

export function formatDuration(seconds) {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
