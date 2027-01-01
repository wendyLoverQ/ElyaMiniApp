import { stories } from './library.js'

const find = selector => document.querySelector(selector)
const range = find('footer input')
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
const gallery = find('#gallery')
const expand = find('#expand')
const pan = find('#pan')
const position = find('#position')
const landscape = find('#landscape')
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

function frame(img, volume, page, src = page.image) {
  const { focus } = page
  img.parentElement.classList.toggle('illustration', !!focus && !volume.scroll)
  img.parentElement.classList.toggle('detail', !!focus)
  if (focus) {
    const [width, fullHeight] = page.dimensions ?? volume.dimensions
    const [x, y, height] = focus
    img.style.height = fullHeight / height * 100 + '%'
    img.style.transform = 'translate(' + (-100 * x / width) + '%, ' + (-100 * y / fullHeight) + '%)'
  } else {
    img.style.removeProperty('height')
    img.style.removeProperty('transform')
  }
  img.src = src
}

function moveScroll(value) {
  position.value = value
  landscape.style.transform = 'translateX(' + (-100 * position.valueAsNumber) + '%)'
  landscape.style.left = 100 * position.valueAsNumber + '%'
}

function unfold(open) {
  gallery.hidden = !open
  main.hidden = open
  expand.textContent = open ? '合卷' : '展卷'
  expand.setAttribute('aria-expanded', String(open))
  if (open) {
    const x = pages[current].focus[0]
    const [width, height] = story.dimensions
    const span = height * pan.clientWidth / pan.clientHeight
    moveScroll((x - span / 2) / (width - span))
  }
}

position.oninput = () => moveScroll(position.valueAsNumber)
expand.onclick = () => unfold(gallery.hidden)
pan.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0) return
  pan.setPointerCapture(event.pointerId)
  const start = event.clientX
  const value = position.valueAsNumber
  pan.onpointermove = e => {
    if (e.pointerId === event.pointerId) moveScroll(value + (start - e.clientX) / (landscape.offsetWidth - pan.clientWidth))
  }
}
pan.onlostpointercapture = () => { pan.onpointermove = null }

function setContents(open) {
  unfold(false)
  contents.hidden = !open
  main.hidden = open
  footer.hidden = open
  pageIndex.setAttribute('aria-expanded', String(open))
}

function showShelf() {
  unfold(false)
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
  frame(find('#front'), story, story.frontispiece ?? pages[0])
  expand.hidden = !story.scroll
  if (story.scroll) {
    landscape.src = story.scroll
    landscape.alt = story.title
  }
  const notes = find('aside')
  notes.hidden = !story.notes
  notes.replaceChildren(...(story.notes || []).map(line => {
    const row = document.createElement('div')
    row.textContent = line
    return row
  }))
  showCover()
}

function showCover() {
  unfold(false)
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
  frame(ink, story, page)
  const caption = find('figcaption')
  caption.hidden = !page.caption
  caption.textContent = page.caption || ''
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
  art.alt = ''
  art.draggable = false
  binding.append(art)
  frame(art, volume, volume.frontispiece ?? volume.pages[0], volume.cover)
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
