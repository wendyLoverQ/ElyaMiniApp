import { button } from './dom'
import { t, type TextKey } from './i18n'

// TRAE / GPT-6 / 模型 ID 无法确认：沿用原作 panels/mod.rs 与各面板的 Segoe Fluent Icons 字形。
const symbols: Record<string, number> = {
  music: 0xe8d6, ai: 0xe99a, calendar: 0xe787, tasks: 0xe73a, notes: 0xe70b,
  widgets: 0xeca5, convert: 0xe90f, shelf: 0xe7b8, processes: 0xe9d9,
  usage: 0xe823, clipboard: 0xe77f, notifications: 0xea8f, controls: 0xe713, settings: 0xe713,
  play: 0xe768, pause: 0xe769, previous: 0xe892, next: 0xe893, volume: 0xe995, muted: 0xe74f,
  add: 0xe710, remove: 0xe74d, close: 0xe711, left: 0xe76b, right: 0xe76c, expand: 0xe70d, collapse: 0xe70e,
  pin: 0xe718, unpin: 0xe77a, copy: 0xe8c8, refresh: 0xe72c, files: 0xe8b7, image: 0xeb9f,
  audio: 0xe8d6, documents: 0xe8a5, wifi: 0xe701, bluetooth: 0xe702, brightness: 0xe706,
  battery: 0xe83f, charging: 0xea93, stop: 0xe711, start: 0xe782, account: 0xe77b, lock: 0xe72e,
  power: 0xe7e8, more: 0xe712, check: 0xe73e, apps: 0xe71d, sound: 0xe7f5,
}
const paths: Record<string, string> = {
  music: 'M9 18V5l11-3v13M9 9l11-3M9 18c0 2-6 4-6 1s6-4 6-1m11-3c0 2-6 4-6 1s6-4 6-1',
  search: 'M16.5 16.5 22 22M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0',
  ai: 'M12 2v3M6 5h12a2 2 0 0 1 2 2v5H4V7a2 2 0 0 1 2-2M8 8v1m8-1v1M4 16h16c0 8-16 8-16 0Z',
  calendar: 'M5 3h14a3 3 0 0 1 3 3v14H2V6a3 3 0 0 1 3-3M2 8h20M7 12h1m4 0h1m4 0h1M7 16h1m4 0h1m4 0h1',
  tasks: 'M2 2h20v20H2ZM6 11l4 4 8-9',
  notes: 'M4 3h16a2 2 0 0 1 2 2v9l-8 8H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M14 22v-6a2 2 0 0 1 2-2h6',
  widgets: 'M2 2h7v7H2Zm13 0h7v7h-7ZM2 15h7v7H2Zm13 0h7v7h-7Z',
  convert: 'M14 3a6 6 0 0 0-7 7L2 17a3 3 0 0 0 5 5l7-8a6 6 0 0 0 7-7l-5 4-3-3 4-5Z',
  shelf: 'M2 2h20v6H2Zm2 6v13h16V8M9 12h6',
  processes: 'M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2M3 13h4l3-7 4 13 3-6h4',
  usage: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 5v8h6',
  clipboard: 'M9 4H4v18h5M10 2h8v4h-8ZM9 8h13v14H9Z',
  notifications: 'M5 9a7 7 0 0 1 14 0v6l2 3H3l2-3ZM9 21h6',
  controls: 'M9 3l1-2h4l1 3 3 1 3-1 2 4-2 2v4l2 2-2 4-3-1-3 1-1 3h-4l-1-3-3-1-3 1-2-4 2-2v-4L1 8l2-4 3 1ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  play: 'm8 4 12 8-12 8Z', pause: 'M8 5v14M16 5v14', previous: 'm12 5-10 7 10 7Zm10 0-10 7 10 7Z', next: 'm2 5 10 7-10 7Zm10 0 10 7-10 7Z',
  volume: 'M3 9h4l5-5v16l-5-5H3ZM16 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14', muted: 'M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m0-6-6 6',
  add: 'M12 4v16M4 12h16', remove: 'M4 6h16M9 3h6M6 6l1 16h10l1-16M10 9v9m4-9v9', close: 'm5 5 14 14M19 5 5 19',
  left: 'm15 5-7 7 7 7', right: 'm9 5 7 7-7 7', expand: 'm5 9 7 7 7-7', collapse: 'm5 15 7-7 7 7', pin: 'm8 3 10 0-2 6 4 4H6l4-4ZM13 13v9',
  unpin: 'm8 3 10 0-2 6 4 4H6l4-4ZM13 13v9M2 2l20 20', copy: 'M8 8h14v14H8ZM4 16H2V2h14v2', refresh: 'M20 8A9 9 0 1 0 21 15M20 2v6h-6',
  files: 'M3 5h7l2 3h9v13H3Z', image: 'M3 3h18v18H3Zm1 15 5-6 4 4 3-3 5 5M16 7h.01', audio: 'M5 5v14M10 2v20M15 7v10M20 4v16', video: 'M2 5h14v14H2Zm14 5 6-4v12l-6-4',
  documents: 'M5 2h9l5 5v15H5Zm9 0v6h5M9 12h6m-6 4h6', wifi: 'M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8 16a6 6 0 0 1 8 0M12 20h.01',
  bluetooth: 'm6 5 12 12-6 5V2l6 5L6 19', brightness: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  battery: 'M2 6h18v12H2Zm18 4h2v4M5 9v6m3-6v6m3-6v6m3-6v6', charging: 'm13 2-8 12h7l-1 8 8-12h-7Z',
  timer: 'M9 2h6m-3 0v3M21 14a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 8v6l3 2', clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 5v8h6',
  stop: 'M5 5h14v14H5Z', reset: 'M4 8a9 9 0 1 1-1 7M4 2v6h6', keepAwake: 'M3 8h14v13H3Zm14 0h3c5 0 5 8-3 8M6 2v3m5-3v3',
  desktop: 'M3 4h18v13H3ZM12 17v4m-5 0h10', deviceList: 'M6 9l6 6 6-6',
  dock: 'M2 10h20v12H2ZM5 13v5m5-5v5m5-5v5m4-5v5', start: 'M3 3h8v8H3Zm10 0h8v8h-8ZM3 13h8v8H3Zm10 0h8v8h-8Z',
  power: 'M12 2v10M6 5a10 10 0 1 0 12 0', account: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M3 22c0-11 18-11 18 0', lock: 'M4 10h16v12H4Zm3 0V7a5 5 0 0 1 10 0v3',
  cloud: 'M6 19a5 5 0 0 1-1-10 7 7 0 0 1 13-2 6 6 0 0 1 0 12Z', drive: 'M4 3h16l2 17H2ZM3 15h18M16 18h2', sound: 'M3 9h4l5-5v16l-5-5H3ZM16 8c3 2 3 6 0 8',
  more: 'M5 12h.01M12 12h.01M19 12h.01', check: 'm4 12 5 5L20 6', link: 'm10 14 4-4M8 16l-2 2a4 4 0 0 1-6-6l6-6a4 4 0 0 1 6 0m4 2 2-2a4 4 0 0 1 6 6l-6 6a4 4 0 0 1-6 0',
}
export function glyph(name: string, size = 18) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', String(size)); svg.setAttribute('height', String(size)); svg.setAttribute('aria-hidden', 'true')
  if (symbols[name]) {
    const text = document.createElementNS(svg.namespaceURI, 'text')
    text.setAttribute('x', '12'); text.setAttribute('y', '12'); text.setAttribute('text-anchor', 'middle'); text.setAttribute('dominant-baseline', 'central')
    text.setAttribute('class', 'fluent-symbol'); text.setAttribute('fill', 'currentColor'); text.textContent = String.fromCodePoint(symbols[name])
    svg.append(text); return svg
  }
  svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '1.5'); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round')
  const path = document.createElementNS(svg.namespaceURI, 'path'); path.setAttribute('d', paths[name] ?? paths.controls); svg.append(path)
  return svg
}
export function iconButton(key: TextKey, action: () => void | Promise<unknown>, icon: string = key, className = '') {
  const node = button(key, action, `icon-button ${className}`); node.replaceChildren(glyph(icon)); node.title = t(key); node.setAttribute('aria-label', t(key)); return node
}
