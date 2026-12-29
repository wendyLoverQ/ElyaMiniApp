import type { ElyaDesktopAudio, ElyaDesktopMedia } from '../../sdk/elya-mini-app'
import { Panel } from '../panel'
import { el, range, report, select } from '../dom'
import { glyph, iconButton } from '../icons'
import { t } from '../i18n'
import { object } from '../store'

type Session = ElyaDesktopMedia['sessions'][number]
type Line = { at: number; text: string }
const stamp = (ms: number) => { const s = Math.floor(Math.max(0, ms) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

export async function media(p: Panel) {
  let session: Session | undefined
  let sampledAt = performance.now()
  let selected = ''
  let trackKey = ''
  let generation = 0
  let artUrl: string | undefined
  let lines: Line[] = []
  let plain = ''
  let displayedLine = -2
  const art = el('div', 'album-art', glyph('music', 32))
  const title = el('h2'), artist = el('p', 'artist'), album = el('small', 'muted')
  const transport = el('div', 'transport'), volume = el('div', 'media-volume')
  const lyricCurrent = el('strong'), lyricNext = el('small')
  const lyrics = el('div', 'lyrics', lyricCurrent, lyricNext)
  const seek = range(0, async positionMs => {
    if (!session) return
    const result = await p.rt.call('media.control', { id: session.id, action: 'seek', positionMs })
    if (!result.accepted) throw new Error('WEB_PET_DESKTOP_FAILED')
    session = { ...session, positionMs }; sampledAt = performance.now()
  }, 100)
  seek.setAttribute('aria-label', t('duration'))
  const wave = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); wave.setAttribute('viewBox', '0 0 504 17'); wave.setAttribute('preserveAspectRatio', 'none'); wave.setAttribute('aria-hidden', 'true')
  const createPath = (stroke: string, width: string) => { const path = document.createElementNS(wave.namespaceURI, 'path'); path.setAttribute('fill', 'none'); path.setAttribute('stroke', stroke); path.setAttribute('stroke-width', width); path.setAttribute('stroke-linecap', 'round'); wave.append(path); return path }
  const remaining = createPath('#ffffff30', '3'), played = createPath('var(--accent)', '3'), thumb = createPath('#fff', '4')
  const elapsed = el('span'), rest = el('span')
  const timeline = el('div', 'seek-track', wave, seek)
  const selector = el('div')
  const player = el('div', 'now-playing', art, el('div', 'track-info', title, artist, album), el('div', 'media-right', transport, volume))
  const blank = el('div', 'media-empty', glyph('music', 34), el('p', '', t('noMusic')))
  p.root.append(blank, player, timeline, el('div', 'seek-times', elapsed, rest), lyrics, selector)
  const position = () => !session ? 0 : Math.min(session.durationMs, session.positionMs + (session.state === 'playing' ? performance.now() - sampledAt : 0))
  const tick = () => {
    if (!session) return
    const ms = position(), ratio = session.durationMs > 0 ? ms / session.durationMs : 0, x = ratio * 504
    elapsed.textContent = stamp(ms); rest.textContent = `−${stamp(session.durationMs - ms)}`
    if (document.activeElement !== seek) seek.value = String(ms)
    remaining.setAttribute('d', `M${x} 8.5H504`)
    const points: string[] = []
    const phase = session.state === 'playing' ? performance.now() / 1400 * Math.PI * 2 : 0
    for (let i = 0; i <= x; i += 1) points.push(`${i === 0 ? 'M' : 'L'}${i.toFixed(1)} ${(8.5 + Math.sin(i / 17 * Math.PI * 2 - phase) * 3.2).toFixed(2)}`)
    played.setAttribute('d', points.join('')); thumb.setAttribute('d', `M${x} 3V14`)
    let index = -1
    for (let i = 0; i < lines.length && lines[i].at <= ms; i++) index = i
    if (index !== displayedLine) { displayedLine = index; lyricCurrent.textContent = lines[index]?.text ?? (lines.length ? '' : plain || t('lyricsUnavailable')); lyricNext.textContent = lines[index + 1]?.text ?? '' }
  }
  const loadLyrics = async (current: Session, token: number) => {
    lines = []; plain = ''; displayedLine = -2
    if (!p.rt.api.network || !current.title || !current.artist) return
    const query = new URLSearchParams({ track_name: current.title, artist_name: current.artist, album_name: current.album, duration: String(Math.round(current.durationMs / 1000)) })
    try {
      const result = await p.rt.api.network.fetch({ url: `https://lrclib.net/api/get?${query}` })
      if (!p.alive || token !== generation || result.status === 404) return
      if (result.status !== 200) return
      const data: unknown = JSON.parse(result.body)
      if (!object(data)) return
      const raw = typeof data.syncedLyrics === 'string' ? data.syncedLyrics.slice(0, 100000) : ''
      for (const line of raw.split('\n')) {
        const matches = [...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)]
        const text = line.replace(/\[[^\]]*\]/g, '').trim()
        for (const match of matches) lines.push({ at: (Number(match[1]) * 60 + Number(match[2])) * 1000, text })
      }
      lines.sort((a, b) => a.at - b.at)
      plain = typeof data.plainLyrics === 'string' ? data.plainLyrics.split('\n').find(line => line.trim()) ?? '' : ''
      displayedLine = -2; tick()
    } catch { if (token === generation) { plain = ''; displayedLine = -2 } }
  }
  const loadArt = async (current: Session, token: number) => {
    art.replaceChildren(glyph('music', 32)); p.root.style.removeProperty('--accent')
    if (artUrl) { URL.revokeObjectURL(artUrl); artUrl = undefined }
    if (!p.rt.supports('media.artwork')) return
    try {
      const result = await p.rt.call('media.artwork', { id: current.id, revision: current.revision })
      if (!p.alive || token !== generation) return
      let url: string | undefined
      if (result?.image) url = `data:${result.image.mime};base64,${result.image.dataBase64}`
      else if (result?.sourceUrl && p.rt.api.network) {
        const response = await p.rt.api.network.fetch({ url: result.sourceUrl, responseType: 'blob' })
        if (!p.alive || token !== generation) return
        if (response.status === 200 && response.blob?.type.startsWith('image/')) { artUrl = URL.createObjectURL(response.blob); url = artUrl }
      }
      if (!url) return
      const image = el('img'); image.alt = t('artwork'); image.src = url
      image.addEventListener('load', () => {
        if (!p.alive || token !== generation) return
        try {
          const canvas = el('canvas'); canvas.width = canvas.height = 16
          const ctx = canvas.getContext('2d'); if (!ctx) return
          ctx.drawImage(image, 0, 0, 16, 16)
          const pixels = ctx.getImageData(0, 0, 16, 16).data
          let red = 0, green = 0, blue = 0, count = 0
          for (let i = 0; i < pixels.length; i += 4) if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) - Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) > 35) { red += pixels[i]; green += pixels[i + 1]; blue += pixels[i + 2]; count++ }
          if (count) { const color = [red, green, blue].map(value => Math.round(value / count)); const lift = Math.max(0, 210 - Math.max(...color)); p.root.style.setProperty('--accent', `rgb(${color.map(value => Math.min(255, value + lift)).join(' ')})`) }
        } catch { /* Native artwork can still be displayed without extracting a tint. */ }
      })
      art.replaceChildren(image)
    } catch (error) { if (p.alive && token === generation) report(error) }
  }
  const paint = (snapshot: ElyaDesktopMedia) => {
    const next = snapshot.sessions.find(item => item.id === selected) ?? snapshot.sessions.find(item => item.state === 'playing') ?? snapshot.sessions[0]
    blank.hidden = !!next; player.hidden = timeline.hidden = lyrics.hidden = elapsed.parentElement!.hidden = !next
    if (!next) { if (session) ++generation; session = undefined; trackKey = ''; selector.replaceChildren(); return }
    session = next; selected = next.id; sampledAt = performance.now()
    title.textContent = next.title || next.app; artist.textContent = next.artist; album.textContent = next.album
    const command = async (action: 'play' | 'pause' | 'next' | 'previous') => { if (!(await p.rt.call('media.control', { id: next.id, action })).accepted) throw new Error('WEB_PET_DESKTOP_FAILED'); paint(await p.rt.call('media.get', {})) }
    transport.replaceChildren(...(['previous', next.state === 'playing' ? 'pause' : 'play', 'next'] as const).map(action => {
      const button = iconButton(action, () => command(action), action, action === 'play' || action === 'pause' ? 'transport-primary' : '')
      button.disabled = !next.commands.includes(action); return button
    }))
    seek.max = String(Math.max(1, next.durationMs)); seek.disabled = !next.commands.includes('seek')
    const key = `${next.id}:${next.title}:${next.artist}:${next.album}`
    if (key !== trackKey) { trackKey = key; const token = ++generation; void loadArt(next, token); void loadLyrics(next, token) }
    if (!selector.contains(document.activeElement)) {
      selector.replaceChildren()
      if (snapshot.sessions.length > 1) { const choice = select(snapshot.sessions.map(item => item.id), id => snapshot.sessions.find(item => item.id === id)!.app, selected, value => { selected = value; paint(snapshot) }); choice.className = 'media-session'; selector.append(choice) }
    }
    tick()
  }
  const paintAudio = (snapshot: ElyaDesktopAudio) => {
    if (volume.contains(document.activeElement)) return
    const device = snapshot.devices.find(item => item.isDefault)
    volume.replaceChildren()
    if (!device || !device.canSetVolume || device.volume === null) return
    const slider = range(device.volume, async value => { if (!(await p.rt.call('audio.setDevice', { id: device.id, volume: value })).applied) throw new Error('WEB_PET_DESKTOP_FAILED') }); slider.setAttribute('aria-label', t('volume'))
    volume.append(glyph(device.muted ? 'muted' : 'volume', 12), slider)
  }
  const timer = window.setInterval(tick, p.rt.api.settings.reduceMotion === true ? 250 : 50)
  p.cleanup(() => { ++generation; clearInterval(timer); if (artUrl) URL.revokeObjectURL(artUrl) })
  paint(await p.rt.call('media.get', {})); await p.watch('media.get', paint)
  if (p.rt.supports('audio.get')) { paintAudio(await p.rt.call('audio.get', {})); await p.watch('audio.get', paintAudio) }
}
