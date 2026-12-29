import type { ElyaDesktopMedia } from '../sdk/elya-mini-app'
import { Panel } from './panel'
import { el, report } from './dom'
import { t } from './i18n'

type Session = ElyaDesktopMedia['sessions'][number]

// TRAE / GPT-6 / 模型 ID 无法确认：音乐页和开始菜单共用有界封面生命周期；切歌、离开或过期结果都会释放图片。
export class Artwork {
  private key = ''
  private generation = 0
  private objectUrl: string | undefined
  constructor(private readonly panel: Panel, private readonly paint: (image?: HTMLImageElement) => void) {
    panel.cleanup(() => { ++this.generation; this.release() })
  }
  private release() {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl)
    this.objectUrl = undefined
  }
  update(session?: Session) {
    const key = session ? JSON.stringify([session.id, session.revision]) : ''
    if (key === this.key) return
    this.key = key
    const generation = ++this.generation
    this.release(); this.paint()
    if (session && this.panel.rt.supports('media.artwork')) void this.load(session, generation)
  }
  private async load(session: Session, generation: number) {
    let objectUrl: string | undefined
    const active = () => this.panel.alive && generation === this.generation
    try {
      const art = await this.panel.rt.call('media.artwork', { id: session.id, revision: session.revision })
      if (!active() || !art) return
      let url: string
      if (art.image) url = `data:${art.image.mime};base64,${art.image.dataBase64}`
      else if (art.sourceUrl) {
        if (!this.panel.rt.api.network) throw new Error('WEB_PET_PERMISSION_DENIED')
        const result = await this.panel.rt.api.network.fetch({ url: art.sourceUrl, responseType: 'blob' })
        if (!active()) return
        if (result.status !== 200 || !result.blob?.type.startsWith('image/')) throw new Error('WEB_PET_DESKTOP_FAILED')
        if (result.blob.size > 8 * 1024 * 1024) throw new Error('WEB_PET_DESKTOP_LIMIT')
        url = objectUrl = URL.createObjectURL(result.blob)
      } else return
      const image = el('img'); image.alt = t('artwork'); image.src = url
      await image.decode()
      if (!active()) return
      this.objectUrl = objectUrl; objectUrl = undefined
      this.paint(image)
    } catch (error) { if (active()) report(error) }
    finally { if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }
}

export function artworkTint(image: HTMLImageElement): string | undefined {
  const canvas = el('canvas'); canvas.width = canvas.height = 16
  const context = canvas.getContext('2d'); if (!context) return
  context.drawImage(image, 0, 0, 16, 16)
  const pixels = context.getImageData(0, 0, 16, 16).data
  let red = 0, green = 0, blue = 0, count = 0
  for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3] > 128 && Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) - Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) > 35) {
    red += pixels[i]; green += pixels[i + 1]; blue += pixels[i + 2]; count++
  }
  if (!count) return
  const color = [red, green, blue].map(value => Math.round(value / count))
  const lift = Math.max(0, 210 - Math.max(...color))
  return `rgb(${color.map(value => Math.min(255, value + lift)).join(' ')})`
}
