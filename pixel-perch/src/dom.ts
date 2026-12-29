import { t, type TextKey } from './i18n'
export type Child = Node | string | number | null | undefined | false
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Child[]): HTMLElementTagNameMap[K] { const node = document.createElement(tag); node.className = className; for (const child of children) if (child !== null && child !== undefined && child !== false) node.append(child instanceof Node ? child : document.createTextNode(String(child))); return node }
export function hit<T extends HTMLElement>(node: T, type: 'drag' | 'interactive' = 'interactive') { node.dataset.elyaHit = type; return node }
let toastTimer = 0
export function toast(message: string) { const node = document.getElementById('toast')!; node.textContent = message; node.classList.add('visible'); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => node.classList.remove('visible'), 7000) }
// Codex / GPT-6 / 模型 ID 无法确认：后台和操作异常只记录错误类别与调用栈，不展示给桌宠，也不记录用户输入。
export function report(error: unknown) {
  const detail = error instanceof Error ? error.message : String(error)
  const code = detail.match(/WEB_PET_[A-Z_]+/)?.[0] ?? (error instanceof Error ? error.name : 'Error')
  console.error('[PixelPerch]', code, error instanceof Error ? error.stack?.split('\n').slice(1, 4).join('\n') : '')
}
export function button(key: TextKey | string, action: () => void | Promise<unknown>, className = '', literal = false) { const node = hit(el('button', className, literal ? key : t(key as TextKey))); node.type = 'button'; node.addEventListener('click', () => { if (node.disabled) return; node.disabled = true; Promise.resolve().then(action).catch(report).finally(() => { node.disabled = false }) }); return node }
export function input(type: string, placeholder = '', value = '') { const n = hit(el('input')); n.type = type; n.placeholder = placeholder; n.value = value; return n }
export function select<T extends string>(values: readonly T[], label: (v: T) => string, value: T, onChange?: (value: T) => Promise<unknown> | void) { const n = hit(el('select')); for (const v of values) { const opt = el('option', '', label(v)); opt.value = v; n.append(opt) } n.value = value; if (onChange) n.addEventListener('change', () => Promise.resolve().then(() => onChange(n.value as T)).catch(report)); return n }
export function field(label: TextKey, control: HTMLElement) { return el('label', 'field', el('span', 'caption', t(label)), control) }
export function note(key: TextKey) { return el('p', 'muted note', t(key)) }
export function empty() { return el('p', 'empty', t('empty')) }
export function row(title: string, detail: string, ...actions: Child[]) { return el('article', 'row', el('div', 'row-text', el('strong', '', title), el('small', 'muted', detail)), el('div', 'actions', ...actions)) }
export function range(value: number, onChange: (value: number) => Promise<unknown>, max = 1) { const n = input('range'); n.min = '0'; n.max = String(max); n.step = String(max === 1 ? 0.01 : 1); n.value = String(value); n.addEventListener('change', () => onChange(Number(n.value)).catch(report)); return n }
export function percent(value: number | null) { return value === null ? t('unknown') : `${Math.round(value)}%` }
export function confirmed(key: TextKey, explanation: TextKey, action: () => Promise<unknown>) { let armedUntil = 0; return button(key, () => { if (Date.now() > armedUntil) { armedUntil = Date.now() + 5000; toast(t(explanation)); return } armedUntil = 0; return action() }, 'danger') }
