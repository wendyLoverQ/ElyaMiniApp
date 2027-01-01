/*
 * Elya Mini App bridge for Mirava.
 *
 * index.html + app.js are an unmodified copy of https://mirava.deed.page/ (author: @Edwardbkkh).
 * This file is the only Elya-specific code. It:
 *   1. hides web-only debris (deed.page badge, report-abuse link, share-to-X buttons) and
 *      stops the logo from navigating to x.com;
 *   2. removes the painted scene and page background, so only the character (drawn on the
 *      alpha-enabled WebGL canvas) and the page's own panels remain on a transparent window;
 *   3. restores the page's `mirava:*` localStorage keys from host storage, then loads app.js,
 *      and mirrors every later `mirava:*` write back to host storage;
 *   4. publishes the interaction surface: the character silhouette and the page's panels are
 *      interactive, the page's non-control panels (logo, stats card, counters, wardrobe header)
 *      drag the window, and every other transparent pixel is click-through.
 */
(function () {
  'use strict'

  var KEY = 'mirava.localStorage'
  var PREFIX = 'mirava:'
  // Page chrome that holds no controls: dragging these moves the Elya window.
  var DRAG_ELEMENTS = ['#brand', '#vit', '#cnt', '#edh', '#tech']
  // Controls that sit inside a drag panel and must stay clickable.
  var KEEP_INTERACTIVE = ['#edmin']
  // Page panels outside the character that must receive clicks.
  var PANEL_ELEMENTS = ['#ed', '#acts', '#cust', '#intro', '#gate']
  // Silhouette sampling grid (the character canvas is downscaled to this many cells).
  var ROWS = 32
  var COLS = 44
  var SAMPLE_ALPHA = 40
  var SAMPLE_MS = 160

  var pet = window.elyaPet
  var timer = 0
  var restoring = false
  var surfaceFrame = 0
  var lastSample = -Infinity
  var silhouette = null
  var sampleCanvas = null
  var sampleContext = null
  var glReported = false

  /* ---------- 1/2. remove web-only debris, background and scene ---------- */

  var style = document.createElement('style')
  style.id = 'elya-bridge-style'
  style.textContent =
    'a[data-deed-badge],a[data-deed-report],#share2,#share3{display:none!important}' +
    'html,body{background:transparent!important}' +
    '#bg{display:none!important}'
  document.head.appendChild(style)
  var brand = document.getElementById('brand')
  if (brand) {
    brand.removeAttribute('href')
    brand.removeAttribute('target')
  }

  /* ---------- 3. localStorage: real when available, in-memory shim otherwise ---------- */

  var ls = null
  try {
    ls = window.localStorage
    ls.getItem(KEY)
  } catch (err) {
    ls = null
    console.error('[mirava-bridge] localStorage unavailable, using in-memory storage', err)
  }

  if (ls === null) {
    var mem = {}
    ls = {
      get length() { return Object.keys(mem).length },
      key: function (i) { return Object.keys(mem)[i] ?? null },
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null },
      setItem: function (k, v) { mem[k] = String(v); mirror() },
      removeItem: function (k) { delete mem[k]; mirror() },
      clear: function () { mem = {}; mirror() }
    }
    Object.defineProperty(window, 'localStorage', { configurable: true, enumerable: true, get: function () { return ls } })
  } else {
    var setItem = Storage.prototype.setItem
    var removeItem = Storage.prototype.removeItem
    var clear = Storage.prototype.clear
    Storage.prototype.setItem = function (k, v) {
      var result = setItem.call(this, k, v)
      if (this === ls && String(k).indexOf(PREFIX) === 0) mirror()
      return result
    }
    Storage.prototype.removeItem = function (k) {
      var result = removeItem.call(this, k)
      if (this === ls && String(k).indexOf(PREFIX) === 0) mirror()
      return result
    }
    Storage.prototype.clear = function () {
      var result = clear.call(this)
      if (this === ls) mirror()
      return result
    }
  }

  function snapshot() {
    var out = {}
    try {
      for (var i = 0; i < ls.length; i++) {
        var k = ls.key(i)
        if (typeof k === 'string' && k.indexOf(PREFIX) === 0) out[k] = ls.getItem(k)
      }
    } catch (err) {
      console.error('[mirava-bridge] reading localStorage failed', err)
    }
    return out
  }

  function mirror() {
    if (!pet || restoring) return
    if (timer) clearTimeout(timer)
    timer = setTimeout(flush, 300)
  }

  function flush() {
    timer = 0
    if (!pet) return
    pet.storage.set(KEY, snapshot()).catch(function (err) {
      console.error('[mirava-bridge] host storage write failed', err)
    })
  }

  /* ---------- 4a. character silhouette (alpha of the WebGL canvas) ---------- */

  // Downscale the character canvas to a COLS x ROWS image and read its alpha channel: the
  // page's WebGL canvas already outputs alpha 0 everywhere the character is not drawn.
  function sampleSilhouette() {
    var canvas = document.getElementById('gl')
    if (!canvas || canvas.width === 0 || canvas.height === 0) return
    if (sampleCanvas === null) {
      sampleCanvas = document.createElement('canvas')
      sampleCanvas.width = COLS
      sampleCanvas.height = ROWS
      sampleContext = sampleCanvas.getContext('2d', { willReadFrequently: true })
    }
    if (!sampleContext) {
      if (!glReported) console.error('[mirava-bridge] 2D sampling context unavailable; character is not clickable')
      glReported = true
      silhouette = null
      return
    }
    sampleContext.clearRect(0, 0, COLS, ROWS)
    sampleContext.drawImage(canvas, 0, 0, COLS, ROWS)
    var headCanvas = document.getElementById('hc')
    if (headCanvas && headCanvas.width > 0) sampleContext.drawImage(headCanvas, 0, 0, COLS, ROWS)
    var data = sampleContext.getImageData(0, 0, COLS, ROWS).data
    var cells = new Uint8Array(ROWS * COLS)
    for (var i = 0; i < cells.length; i++) {
      if (data[i * 4 + 3] > SAMPLE_ALPHA) cells[i] = 1
    }
    silhouette = cells
  }

  // Runs on every animation frame after the page's own frame (registered once app.js has
  // started) and resamples a few times per second, because the character bounces and moves
  // inside the window. The surface is published right after each sample while the frame is
  // still current.
  function silhouetteLoop(timestamp) {
    requestAnimationFrame(silhouetteLoop)
    if (document.hidden || timestamp - lastSample < SAMPLE_MS) return
    lastSample = timestamp
    try {
      sampleSilhouette()
      publishSurface()
    } catch (err) {
      console.error('[mirava-bridge] silhouette sampling failed', err)
    }
  }

  /* ---------- 4b. interaction surface ---------- */

  // Same visibility rules the host applies to its automatic collection: overlays that are
  // merely transparent (intro / unlock dialogs) must not count as panels.
  function isHitVisible(element) {
    if (getComputedStyle(element).pointerEvents === 'none') return false
    for (var node = element; node && node.nodeType === 1; node = node.parentElement) {
      if (node.hasAttribute('hidden') || node.hasAttribute('inert')) return false
      var style = getComputedStyle(node)
      if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse' || Number(style.opacity) === 0) return false
    }
    return true
  }

  function measure(selector) {
    var element = document.querySelector(selector)
    if (!element || !isHitVisible(element)) return null
    var bounds = element.getBoundingClientRect()
    if (bounds.width <= 0 || bounds.height <= 0) return null
    return { x: bounds.left, y: bounds.top, w: bounds.width, h: bounds.height }
  }

  function region(r, action, hostGestures) {
    var out = { shape: 'rect', action: action, x: r.x, y: r.y, width: r.w, height: r.h }
    if (hostGestures) out.hostGestures = hostGestures
    return out
  }

  function inside(r, x, y) {
    return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h
  }

  function clipped(r, W, H) {
    var x0 = Math.max(0, r.x)
    var y0 = Math.max(0, r.y)
    return { x: x0, y: y0, w: Math.min(W, r.x + r.w) - x0, h: Math.min(H, r.y + r.h) - y0 }
  }

  function visibleRects(selectors, W, H) {
    var out = []
    for (var i = 0; i < selectors.length; i++) {
      var r = measure(selectors[i])
      if (r && r.x < W && r.y < H && r.x + r.w > 0 && r.y + r.h > 0) out.push(r)
    }
    return out
  }

  function uniqueSorted(values) {
    return values.filter(function (v, idx) { return values.indexOf(v) === idx }).sort(function (p, q) { return p - q })
  }

  function publishSurface() {
    surfaceFrame = 0
    if (!pet || typeof pet.setInteractionSurface !== 'function') return
    var W = window.innerWidth
    var H = window.innerHeight
    var drags = visibleRects(DRAG_ELEMENTS, W, H)
    var panels = visibleRects(PANEL_ELEMENTS, W, H)
    var keep = visibleRects(KEEP_INTERACTIVE, W, H)

    // Partition the viewport along every panel edge and every silhouette grid line. Each cell is
    // then either entirely inside a given rect or entirely outside it, so regions never overlap:
    // drags win over nothing (they are carved out), panels and the character are interactive,
    // and every other cell stays click-through.
    var xs = [0, W]
    var ys = [0, H]
    var all = drags.concat(panels)
    for (var i = 0; i < all.length; i++) {
      if (all[i].x > 0 && all[i].x < W) xs.push(all[i].x)
      if (all[i].x + all[i].w > 0 && all[i].x + all[i].w < W) xs.push(all[i].x + all[i].w)
      if (all[i].y > 0 && all[i].y < H) ys.push(all[i].y)
      if (all[i].y + all[i].h > 0 && all[i].y + all[i].h < H) ys.push(all[i].y + all[i].h)
    }
    if (silhouette) {
      for (var c = 1; c < COLS; c++) xs.push(Math.round(c * W / COLS))
      for (var r = 1; r < ROWS; r++) ys.push(Math.round(r * H / ROWS))
    }
    xs = uniqueSorted(xs)
    ys = uniqueSorted(ys)

    var regions = []
    for (var d = 0; d < drags.length; d++) {
      regions.push(region(clipped(drags[d], W, H), 'drag', ['move', 'scale-wheel']))
    }
    for (var xi = 0; xi < xs.length - 1; xi++) {
      for (var yi = 0; yi < ys.length - 1; yi++) {
        var cell = { x: xs[xi], y: ys[yi], w: xs[xi + 1] - xs[xi], h: ys[yi + 1] - ys[yi] }
        var cx = cell.x + cell.w / 2
        var cy = cell.y + cell.h / 2
        var covered = false
        for (var z = 0; z < drags.length; z++) if (inside(drags[z], cx, cy)) { covered = true; break }
        if (covered) continue
        var hit = false
        for (var p = 0; p < panels.length; p++) if (inside(panels[p], cx, cy)) { hit = true; break }
        if (!hit && silhouette) {
          var row = Math.min(ROWS - 1, Math.floor(cy * ROWS / H))
          var col = Math.min(COLS - 1, Math.floor(cx * COLS / W))
          hit = silhouette[row * COLS + col] === 1
        }
        if (hit) regions.push(region(cell, 'interactive'))
      }
    }
    for (var n = 0; n < keep.length; n++) regions.push(region(clipped(keep[n], W, H), 'interactive'))

    try {
      pet.setInteractionSurface({ width: W, height: H, regions: regions })
    } catch (err) {
      console.error('[mirava-bridge] setInteractionSurface failed', err)
    }
  }

  function scheduleSurface() {
    if (surfaceFrame) return
    surfaceFrame = requestAnimationFrame(publishSurface)
  }

  /* ---------- boot ---------- */

  function loadApp() {
    var script = document.createElement('script')
    script.src = 'app.js'
    script.onerror = function () { console.error('[mirava-bridge] app.js failed to load') }
    // The silhouette loop must run after the page's own animation frame, so it is started
    // only once app.js has executed and registered its loop first.
    script.onload = function () { requestAnimationFrame(silhouetteLoop) }
    document.body.appendChild(script)
    // The page slides its wardrobe drawer in with CSS transitions, which fire no
    // mutation or resize event, so re-measure shortly after start and on every transition.
    window.addEventListener('load', scheduleSurface)
    document.addEventListener('transitionend', scheduleSurface, true)
    document.addEventListener('animationend', scheduleSurface, true)
    ;[120, 600, 1800].forEach(function (ms) { setTimeout(scheduleSurface, ms) })
  }

  window.addEventListener('resize', scheduleSurface)
  if (typeof MutationObserver === 'function') {
    new MutationObserver(scheduleSurface).observe(document.body, {
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden'],
      childList: true
    })
  }
  if (typeof ResizeObserver === 'function') {
    var sizeObserver = new ResizeObserver(scheduleSurface)
    sizeObserver.observe(document.documentElement)
  }
  scheduleSurface()

  if (!pet) {
    loadApp()
    return
  }

  if (typeof pet.onDispose === 'function') pet.onDispose(flush)

  Promise.resolve()
    .then(function () { return pet.whenReady() })
    .then(function () {
      if (typeof pet.setHostPresentation === 'function') pet.setHostPresentation({ bubble: false, voice: false })
      return pet.storage.get(KEY)
    })
    .then(function (saved) {
      restoring = true
      try {
        if (saved && typeof saved === 'object') {
          for (var k in saved) {
            if (typeof saved[k] === 'string' && k.indexOf(PREFIX) === 0) ls.setItem(k, saved[k])
          }
        }
      } finally {
        restoring = false
      }
    })
    .then(loadApp, function (err) {
      console.error('[mirava-bridge] host storage restore failed', err)
      loadApp()
    })
})()
