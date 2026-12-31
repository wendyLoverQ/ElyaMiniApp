import story from './jingkang/story.js'

const find = selector => document.querySelector(selector)
const range = find('input')
const play = find('#play')
const counter = find('time')
const message = find('output')
const prev = find('#prev')
const next = find('#next')
let current = 0
let voice
const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')

function sync() {
  const stopped = voice.paused || voice.ended
  play.textContent = stopped ? '▶' : 'Ⅱ'
  play.ariaLabel = stopped ? '播放' : '暂停'
  range.disabled = !Number.isFinite(voice.duration)
  range.max = range.disabled ? 1 : voice.duration
  range.value = voice.currentTime
  counter.textContent = clock(voice.currentTime) + ' / ' + (range.disabled ? '–:––' : clock(voice.duration))
}

function show(index) {
  const page = story.pages[index]
  if (!page) return
  voice?.pause()
  voice = null
  current = index
  message.textContent = ''
  find('#date').textContent = page.date
  find('h1').textContent = page.title
  find('#ink').src = page.image
  find('#prose').replaceChildren(...page.paragraphs.map(text => {
    const p = document.createElement('p')
    p.textContent = text
    return p
  }))
  prev.disabled = index === 0
  next.disabled = index === story.pages.length - 1
  tabs.forEach((tab, i) => tab.setAttribute('aria-current', i === index ? 'page' : 'false'))
  find('#record').hidden = !page.audio
  if (page.audio) {
    const track = voice = new Audio()
    for (const event of ['loadedmetadata','timeupdate','play','pause','ended']) {
      track.addEventListener(event, () => { if (voice === track) sync() })
    }
    track.onerror = () => { if (voice === track) message.textContent = '旁白载入失败' }
    track.src = page.audio
    sync()
  }
  find('main').animate([{opacity:0.25},{opacity:1}], {duration:240})
}

play.onclick = async () => {
  const track = voice
  if (!track.paused) return track.pause()
  message.textContent = ''
  try {
    await track.play()
  } catch (error) {
    if (track === voice && error.name !== 'AbortError') message.textContent = '旁白播放失败'
  }
}
range.oninput = () => { voice.currentTime = range.valueAsNumber }
find('#ink').onerror = () => { message.textContent = '插画载入失败' }
find('#book').textContent = story.title
find('#period').textContent = story.period
const tabs = story.pages.map((page, index) => {
  const tab = document.createElement('button')
  tab.textContent = String(index+1).padStart(2, '0')
  tab.title = page.title
  tab.onclick = () => show(index)
  find('#pages').append(tab)
  return tab
})
prev.onclick = () => show(current-1)
next.onclick = () => show(current+1)
show(0)
