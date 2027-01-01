import { stories } from './library.js'

const find = selector => document.querySelector(selector)
const range = find('input')
const play = find('#play')
const counter = find('time')
const status = find('output')
const prev = find('#prev')
const next = find('#next')
const pageIndex = find('#index')
const main = find('main')
const cover = find('#cover')
const contents = find('#contents')
const footer = find('footer')
const ink = find('#ink')
const shelf = find('#shelf')
const home = find('#home')
let story
let pages
let entries
const number = i => String(i).padStart(2, '0')
const clock = t => Math.floor(t / 60) + ':' + number(Math.floor(t % 60))
let current = -1
let voice = null

function sync() {
  const stopped = voice.paused || voice.ended
  play.textContent = stopped ? '▶' : 'Ⅱ'
  play.ariaLabel = stopped ? '播放' : '暂停'
  range.disabled = !Number.isFinite(voice.duration)
  range.max = range.disabled ? 1 : voice.duration
  range.value = voice.currentTime
  counter.textContent = clock(voice.currentTime) + ' / ' + (range.disabled ? '–:––' : clock(voice.duration))
}

async function startVoice(track) {
  try {
    await track.play()
  } catch (error) {
    if (track === voice && error.name !== 'AbortError') {
      status.textContent = '旁白播放失败'
      sync()
    }
  }
}

function stopVoice() {
  const last = voice
  voice = null
  if (last) {
    last.pause()
    last.removeAttribute('src')
    last.load()
  }
}

function setContents(open) {
  contents.hidden = !open
  main.hidden = open
  footer.hidden = open
  pageIndex.setAttribute('aria-expanded', String(open))
}

function showShelf() {
  stopVoice()
  current = -1
  main.hidden = footer.hidden = contents.hidden = cover.hidden = home.hidden = true
  pageIndex.setAttribute('aria-expanded', 'false')
  find('#book').textContent = document.title
  find('#period').textContent = '书架　·　' + stories.length + ' 卷'
  shelf.hidden = false
}

function selectStory(selected) {
  story = selected
  pages = selected.pages
  entries = pages.map((page, index) => {
    const item = document.createElement('button')
    item.textContent = number(index+1) + '　' + page.title
    item.onclick = () => show(index)
    return item
  })
  find('#entries').replaceChildren(...entries)
  find('#entries').scrollTop = 0
  find('#period').textContent = selected.period
  find('#volume').textContent = '全卷 · ' + pages.length + ' 页'
  find('h1').textContent = selected.title
  find('#front').src = pages[0].image
  showCover()
}

function showCover() {
  stopVoice()
  current = -1
  main.hidden = footer.hidden = contents.hidden = true
  shelf.hidden = true
  cover.hidden = home.hidden = false
  find('#book').textContent = document.title
}

function show(index) {
  const page = pages[index]
  if (!page) return
  stopVoice()
  current = index
  const last = current === pages.length - 1
  cover.hidden = true
  setContents(false)
  status.textContent = last ? '卷终' : ''
  find('#book').textContent = story.title
  find('#date').textContent = page.date
  find('h2').textContent = page.title
  ink.alt = page.description
  ink.src = page.image
  find('#prose').replaceChildren(...page.paragraphs.map(text => {
    const p = document.createElement('p')
    p.textContent = text
    return p
  }))
  prev.disabled = index === 0
  next.textContent = last ? '封面' : '→'
  next.ariaLabel = last ? '返回封面' : '下一页'
  main.ariaLabel = page.title + "，" + page.description + next.ariaLabel
  pageIndex.textContent = number(index+1) + ' / ' + number(pages.length)
  entries.forEach((item, i) => item.setAttribute('aria-current', i === index ? 'page' : 'false'))
  const track = new Audio()
  voice = track
  for (const event of ['loadedmetadata','timeupdate','play','pause','ended']) {
    track.addEventListener(event, () => { if (voice === track) sync() })
  }
  track.onerror = () => { if (voice === track) status.textContent = '旁白载入失败' }
  track.src = page.audio
  sync()
  startVoice(track)
  main.animate([{opacity:0.3},{opacity:1}], {duration:220})
}

function advance() {
  if (current === pages.length-1) showCover()
  else show(current+1)
}

for (const volume of stories) {
  const item = document.createElement('button')
  item.className = 'volume'
  const binding = document.createElement('span')
  const art = document.createElement('img')
  art.src = volume.cover
  art.alt = ''
  art.draggable = false
  binding.append(art)
  const title = document.createElement('strong')
  title.textContent = volume.title
  const period = document.createElement('small')
  period.textContent = volume.period
  item.append(binding, title, period)
  item.onclick = () => selectStory(volume)
  shelf.append(item)
}
home.onclick = showShelf

play.onclick = () => {
  if (voice.paused) startVoice(voice)
  else voice.pause()
}
range.oninput = () => { voice.currentTime = range.valueAsNumber }
ink.onerror = () => { status.textContent = '插画载入失败' }
find('#start').onclick = () => show(0)
main.onclick = advance
main.onkeydown = event => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    if (!event.repeat) advance()
  }
}
prev.onclick = () => show(current-1)
next.onclick = advance
pageIndex.onclick = () => {
  voice.pause()
  setContents(true)
}
find('#back').onclick = () => setContents(false)
showShelf()
