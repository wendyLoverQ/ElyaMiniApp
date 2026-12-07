(() => {
  'use strict'

  const STORAGE_KEY = 'sprout-companion-state-v1'
  const DEFAULT_STATE = Object.freeze({
    version: 1,
    mood: 76,
    energy: 82,
    fullness: 68,
    hydration: 72,
    affection: 20,
    asleep: false,
    updatedAt: Date.now()
  })

  const app = document.querySelector('#app')
  const pet = document.querySelector('#pet-motion')
  const animationImage = document.querySelector('#pet-animation')
  const scene = document.querySelector('#scene')
  const head = document.querySelector('#vpet-head-hit')
  const body = document.querySelector('#vpet-body-hit')
  const toolbar = document.querySelector('#toolbar')
  const panel = document.querySelector('#panel')
  const closePanel = document.querySelector('#close-panel')
  const notice = document.querySelector('#notice')
  const localBubble = document.querySelector('#local-bubble')
  const speakButton = document.querySelector('button[data-action="hello"]')
  const stateLabel = document.querySelector('#state-label')
  const ruleStatus = document.querySelector('#rule-status')
  const runtime = window.elyaPet
  const behavior = window.VPET_BEHAVIOR_RULES

  const meters = Object.fromEntries(['mood', 'energy', 'fullness', 'hydration', 'affection'].map((name) => {
    const meter = document.querySelector(`#${name}`)
    const value = document.querySelector(`#${name}-value`)
    if (!(meter instanceof HTMLMeterElement) || !(value instanceof HTMLElement)) {
      throw new Error(`芽芽状态控件缺失: ${name}`)
    }
    return [name, { meter, value }]
  }))

  if (!(app instanceof HTMLElement) || !(pet instanceof HTMLElement) || !(animationImage instanceof HTMLImageElement) ||
      !(scene instanceof HTMLElement) || !(head instanceof HTMLElement) || !(body instanceof HTMLElement) || !(toolbar instanceof HTMLElement) ||
      !(panel instanceof HTMLElement) || !(closePanel instanceof HTMLButtonElement) ||
      !(notice instanceof HTMLOutputElement) || !(localBubble instanceof HTMLElement) || !(speakButton instanceof HTMLButtonElement) ||
      !(stateLabel instanceof HTMLElement) || !(ruleStatus instanceof HTMLOutputElement) || !behavior) {
    throw new Error('芽芽桌伴页面结构不完整')
  }

  let state = { ...DEFAULT_STATE }
  let ready = false
  let activeState = 'idle'
  let actionTimer = 0
  let secondaryActionTimer = 0
  let idleTimer = 0
  let noticeTimer = 0
  let bubbleTimer = 0
  let localMessage = null
  let hostBubble = null
  let bubbleMode = 'app'
  let voiceEnabled = true
  let speaking = false
  let saveTimer = 0
  let motionSyncTimer = 0
  let frameTimer = 0
  let animationToken = 0
  let isVisible = true
  let pointerDownAt = 0
  let activePointerButton = -1
  let raised = false
  let suppressNextClick = false
  let walkToken = 0
  let working = false
  let dockedEdge = null
  let sideRiseActive = false
  let lastStroke = { zone: '', x: 0, y: 0, distance: 0, at: 0 }
  const hasHostDragLifecycle = typeof runtime?.onDragGesture === 'function'

  const animations = window.VPET_ACTION_CATALOG?.sequences
  if (!animations || typeof animations !== 'object') throw new Error('VPet 动作目录未加载')

  const clamp = (value) => Math.max(0, Math.min(100, Math.round(value)))

  function playAnimation(name, loop = true, onComplete = null) {
    const durations = animations[name]
    if (!durations) throw new TypeError(`未知动画: ${name}`)
    const token = ++animationToken
    window.clearTimeout(frameTimer)
    let index = 0
    const next = () => {
      if (token !== animationToken) return
      const duration = durations[index]
      animationImage.src = `assets/${name}-${String(index).padStart(3, '0')}-${duration}.png`
      frameTimer = window.setTimeout(() => {
        index += 1
        if (index >= durations.length) {
          if (!loop) {
            onComplete?.()
            return
          }
          index = 0
        }
        next()
      }, duration)
    }
    next()
  }

  function playAnimationOnce(name) {
    return new Promise((resolve) => playAnimation(name, false, resolve))
  }

  function sequenceDuration(name) {
    return animations[name].reduce((total, duration) => total + duration, 0)
  }

  function setRuleStatus(text) {
    ruleStatus.textContent = `规则：${text}`
  }

  function playBaseAnimation() {
    playAnimation(state.asleep ? 'sleep-loop' : 'default')
  }

  function playActionChain(prefix) {
    playAnimation(`${prefix}-start`, false, () => playAnimation(`${prefix}-loop`))
  }

  function finishAction(name, prefix) {
    playAnimation(`${prefix}-end`, false, () => {
      if (name) app.classList.remove(name)
      activeState = state.asleep ? 'sleeping' : 'idle'
      playBaseAnimation()
      render()
      runtime?.invalidateInteractionSurface?.()
    })
  }

  function runtimeErrorCode(error) {
    return error && typeof error === 'object' && 'code' in error ? String(error.code) : 'UNKNOWN'
  }

  function showNotice(text, timeout = 3600) {
    window.clearTimeout(noticeTimer)
    notice.textContent = text
    notice.hidden = false
    runtime?.invalidateInteractionSurface?.()
    noticeTimer = window.setTimeout(() => {
      notice.hidden = true
      runtime?.invalidateInteractionSurface?.()
    }, timeout)
  }

  // TRAE / GPT-6 / 模型 ID 无法确认：自带气泡承接可选宿主显示投影；宿主消息优先，日常提示保留自身寿命。
  function renderBubble() {
    const text = bubbleMode === 'app' && hostBubble !== null ? hostBubble.text : localMessage
    localBubble.textContent = text ?? ''
    localBubble.hidden = text === null
    runtime?.invalidateInteractionSurface?.()
  }

  function showLocalMessage(text, timeout = 2200) {
    window.clearTimeout(bubbleTimer)
    localMessage = text
    renderBubble()
    bubbleTimer = window.setTimeout(() => {
      localMessage = null
      renderBubble()
    }, timeout)
  }

  // TRAE / GPT-6 / 模型 ID 无法确认：只清除程序自身提示，不抢占宿主管理的聊天消息和语音。
  function hideLocalMessage() {
    window.clearTimeout(bubbleTimer)
    localMessage = null
    renderBubble()
  }

  // TRAE / GPT-6 / 模型 ID 无法确认：资源设置选择是否接入自绘，并独立控制宿主语音。
  function applyPresentationSettings(settings) {
    const mode = settings.bubbleMode === undefined ? 'app' : settings.bubbleMode
    const voice = settings.voiceEnabled === undefined ? true : settings.voiceEnabled
    if (!['app', 'host', 'off'].includes(mode) || typeof voice !== 'boolean') throw new TypeError('VPet 消息显示设置无效')
    if (mode !== bubbleMode) hostBubble = null
    bubbleMode = mode
    voiceEnabled = voice
    runtime.setHostPresentation({ bubble: mode !== 'off', voice, bubbleOwner: mode === 'app' ? 'app' : 'host' })
    speakButton.disabled = speaking || (mode === 'off' && !voice)
    renderBubble()
  }

  function renderStats() {
    for (const name of Object.keys(meters)) {
      meters[name].meter.value = state[name]
      meters[name].value.textContent = String(state[name])
    }
  }

  function describeState() {
    if (state.asleep) return '安稳休息中'
    if (working) return '认真写字工作'
    if (dockedEdge) return `躲在${dockedEdge === 'left' ? '左' : '右'}边观察`
    if (activeState === 'walking') return '好奇地散步'
    if (activeState === 'talking') return '正在和你说话'
    if (state.energy < 25) return '有一点困了'
    if (state.fullness < 25) return '肚子咕咕叫'
    if (state.hydration < 25) return '有一点口渴'
    if (state.mood > 82) return '心情闪闪发亮'
    return '悠闲待机中'
  }

  function render() {
    app.classList.toggle('is-sleeping', state.asleep)
    stateLabel.textContent = describeState()
    renderStats()
  }

  function validatedState(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value) || value.version !== 1) {
      throw new TypeError('保存数据格式无效')
    }
    for (const key of ['mood', 'energy', 'fullness', 'affection', 'updatedAt']) {
      if (typeof value[key] !== 'number' || !Number.isFinite(value[key])) {
        throw new TypeError(`保存字段无效: ${key}`)
      }
    }
    if (typeof value.asleep !== 'boolean') throw new TypeError('保存字段无效: asleep')
    return {
      version: 1,
      mood: clamp(value.mood),
      energy: clamp(value.energy),
      fullness: clamp(value.fullness),
      hydration: clamp(typeof value.hydration === 'number' && Number.isFinite(value.hydration) ? value.hydration : DEFAULT_STATE.hydration),
      affection: clamp(value.affection),
      asleep: value.asleep,
      updatedAt: value.updatedAt
    }
  }

  function applyElapsedTime() {
    const elapsedHours = Math.min(24, Math.max(0, Date.now() - state.updatedAt) / 3600000)
    if (elapsedHours <= 0) return
    state.fullness = clamp(state.fullness - elapsedHours * 2.4)
    state.hydration = clamp(state.hydration - elapsedHours * 3.2)
    state.energy = clamp(state.energy + elapsedHours * (state.asleep ? 9 : -1.2))
    state.mood = clamp(state.mood - (state.fullness < 25 ? elapsedHours * 2 : 0))
    state.updatedAt = Date.now()
  }

  function snapshot() {
    return { ...state, updatedAt: Date.now() }
  }

  async function persist() {
    window.clearTimeout(saveTimer)
    saveTimer = 0
    if (!runtime?.storage) return
    const next = snapshot()
    await runtime.storage.set(STORAGE_KEY, next)
    state.updatedAt = next.updatedAt
  }

  function scheduleSave() {
    window.clearTimeout(saveTimer)
    saveTimer = window.setTimeout(() => {
      persist().catch((error) => showNotice(`状态保存失败（${runtimeErrorCode(error)}）`, 5000))
    }, 700)
  }

  async function restore() {
    if (!runtime?.storage) {
      state = { ...DEFAULT_STATE, updatedAt: Date.now() }
      showNotice('浏览器预览模式：托管存储与宿主动作未连接', 5000)
      return
    }
    const stored = await runtime.storage.get(STORAGE_KEY)
    state = stored === undefined ? { ...DEFAULT_STATE, updatedAt: Date.now() } : validatedState(stored)
    applyElapsedTime()
  }

  function clearActionClasses() {
    walkToken += 1
    working = false
    window.clearTimeout(actionTimer)
    window.clearTimeout(secondaryActionTimer)
    for (const name of ['is-head-pat', 'is-body-pat', 'is-happy', 'is-walking', 'is-host-walking', 'is-talking', 'is-working', 'is-climbing']) app.classList.remove(name)
    activeState = state.asleep ? 'sleeping' : 'idle'
    playBaseAnimation()
    render()
  }

  function setAction(name, duration, message = '') {
    if (state.asleep && name !== 'is-talking') return false
    clearActionClasses()
    app.classList.add(name)
    activeState = name.replace('is-', '')
    const animationPrefix = {
      'is-head-pat': 'touch-head',
      'is-body-pat': 'touch-body',
      'is-happy': 'touch-body',
      'is-talking': 'say'
    }[name]
    if (animationPrefix) playActionChain(animationPrefix)
    if (message) showLocalMessage(message)
    runtime?.invalidateInteractionSurface?.()
    actionTimer = window.setTimeout(() => {
      if (animationPrefix) finishAction(name, animationPrefix)
      else {
        app.classList.remove(name)
        activeState = state.asleep ? 'sleeping' : 'idle'
        playBaseAnimation()
        render()
        runtime?.invalidateInteractionSurface?.()
      }
    }, duration)
    return true
  }

  function syncMotion(duration) {
    window.clearInterval(motionSyncTimer)
    const started = performance.now()
    motionSyncTimer = window.setInterval(() => {
      runtime?.invalidateInteractionSurface?.()
      updateBubbleAnchor()
      if (performance.now() - started >= duration) window.clearInterval(motionSyncTimer)
    }, 80)
  }

  function updateBubbleAnchor() {
    if (!runtime?.setBubbleAnchor) return
    const headBox = head.getBoundingClientRect()
    const sceneBox = app.getBoundingClientRect()
    runtime.setBubbleAnchor({
      x: Math.max(0, Math.min(420, headBox.left - sceneBox.left + headBox.width / 2)),
      y: Math.max(0, Math.min(560, headBox.top - sceneBox.top + 8))
    })
  }

  function touchHead() {
    if (!ready || suppressNextClick) return
    if (dockedEdge) {
      void exitSideHide('点击角色').catch((error) => showNotice(`侧挂回正失败（${runtimeErrorCode(error)}）`, 5000))
      return
    }
    if (state.asleep) {
      state.asleep = false
      state.energy = clamp(state.energy + 2)
      playAnimation('sleep-end', false, () => playAnimation('default'))
      showLocalMessage('唔……早安。')
    } else {
      state.mood = clamp(state.mood + 3)
      state.energy = clamp(state.energy - 1)
      state.affection = clamp(state.affection + 1)
      setAction('is-head-pat', 1500, '摸头很舒服，再摸一下吧。')
    }
    render()
    scheduleSave()
  }

  function touchBody() {
    if (!ready || suppressNextClick) return
    if (dockedEdge) {
      void exitSideHide('点击角色').catch((error) => showNotice(`侧挂回正失败（${runtimeErrorCode(error)}）`, 5000))
      return
    }
    if (state.asleep) {
      showLocalMessage('芽芽翻了个身，又睡着了。')
      return
    }
    state.mood = clamp(state.mood + 2)
    state.energy = clamp(state.energy - 1)
    state.affection = clamp(state.affection + 1)
    setAction('is-body-pat', 1600, '嘿嘿，有点痒。')
    render()
    scheduleSave()
  }

  function startRaised() {
    if (!ready || state.asleep || raised) return
    raised = true
    suppressNextClick = true
    clearActionClasses()
    app.classList.add('is-raised')
    activeState = 'raised'
    playAnimation('raised-dynamic', false, () => playActionChain('raised'))
    showLocalMessage('被提起来啦——')
    runtime?.invalidateInteractionSurface?.()
  }

  function stopRaised() {
    if (!raised) return
    raised = false
    app.classList.remove('is-raised')
    activeState = 'idle'
    playAnimation('raised-end', false, playBaseAnimation)
    runtime?.invalidateInteractionSurface?.()
    window.setTimeout(() => { suppressNextClick = false }, 80)
  }

  function pointerDown(event) {
    activePointerButton = event.button
    if (event.button !== 0 || !ready) return
    if (!hasHostDragLifecycle) pointerDownAt = window.setTimeout(startRaised, 340)
  }

  function pointerUp() {
    window.clearTimeout(pointerDownAt)
    pointerDownAt = 0
    stopRaised()
    activePointerButton = -1
  }

  function stroke(zone, event) {
    if (!ready || event.buttons !== 0 || state.asleep) return
    const now = performance.now()
    const dx = event.clientX - lastStroke.x
    const dy = event.clientY - lastStroke.y
    if (lastStroke.zone !== zone || now - lastStroke.at > 1100) lastStroke.distance = 0
    lastStroke.zone = zone
    lastStroke.x = event.clientX
    lastStroke.y = event.clientY
    lastStroke.at = now
    lastStroke.distance += Math.hypot(dx, dy)
    if (lastStroke.distance > 115) {
      lastStroke.distance = 0
      if (zone === 'head') touchHead()
      else touchBody()
    }
  }

  function toggleToolbar(event) {
    event.preventDefault()
    if (!ready) return
    clearActionClasses()
    hideLocalMessage()
    panel.hidden = true
    toolbar.hidden = !toolbar.hidden
    runtime?.invalidateInteractionSurface?.()
  }

  function toggleSleep() {
    const wasAsleep = state.asleep
    state.asleep = !wasAsleep
    clearActionClasses()
    if (state.asleep) playAnimation('sleep-start', false, () => playAnimation('sleep-loop'))
    else playAnimation('sleep-end', false, () => playAnimation('default'))
    render()
    showLocalMessage(state.asleep ? '晚安，我先充一会儿电。' : '伸个懒腰，醒来啦！')
    scheduleSave()
  }

  function finishWalk(token, prefix) {
    if (token !== walkToken) return
    playAnimation(`${prefix}-end`, false, () => {
      if (token !== walkToken) return
      app.classList.remove('is-walking', 'is-host-walking')
      activeState = 'idle'
      playBaseAnimation()
      render()
    })
  }

  function fallbackWalk(token) {
    playActionChain('walk-right')
    actionTimer = window.setTimeout(() => {
      if (token !== walkToken) return
      playAnimation('walk-right-end', false, () => playActionChain('walk-left'))
    }, 1250)
    secondaryActionTimer = window.setTimeout(() => finishWalk(token, 'walk-left'), 2450)
    syncMotion(2850)
  }

  async function runMoveGraph(move, options = {}) {
    const placement = runtime?.placement
    if (!placement?.animateBy) throw new Error('Host-managed placement is unavailable')
    const token = options.token ?? ++walkToken
    let current = await placement.get()
    const mode = behavior.modeFromState(state)
    const naturallyTriggered = behavior.triggered(move, current, mode)
    if (!naturallyTriggered && options.force !== true) {
      setRuleStatus(`${move.id} 未满足 TriggerType；L${current.edgeDistances.left} R${current.edgeDistances.right} T${current.edgeDistances.top} B${current.edgeDistances.bottom}`)
      return false
    }
    setRuleStatus(`${options.force === true && !naturallyTriggered ? '强制' : '自然'}触发 ${move.id}`)
    clearActionClasses()
    walkToken = token
    app.classList.add(move.graph.startsWith('climb') ? 'is-climbing' : 'is-walking', 'is-host-walking')
    activeState = move.graph.startsWith('climb') ? 'climbing' : 'walking'
    await playAnimationOnce(`${move.graph}-start`)
    if (token !== walkToken) return false
    if (move.locate) {
      const visibleExtent = Math.max(1, current.width - move.locateLength * Math.max(0.1, current.width / 500))
      current = await placement.dock({ edge: move.locate, visibleExtent, offset: 0 })
    }
    const loopName = `${move.graph}-loop`
    const loopDuration = sequenceDuration(loopName)
    let walkLength = 0
    let loops = 0
    while (token === walkToken && loops < 24 && behavior.checked(move, current) && behavior.shouldContinue(move.distance, walkLength, Math.random())) {
      const deltaFactor = loopDuration / move.interval
      await Promise.all([
        playAnimationOnce(loopName),
        placement.animateBy({ x: move.speedX * deltaFactor, y: move.speedY * deltaFactor, duration: loopDuration, easing: 'linear' })
      ])
      current = await placement.get()
      walkLength += 1
      loops += 1
    }
    if (token !== walkToken) return false
    setRuleStatus(`${move.id} 结束：循环 ${loops} 次；L${current.edgeDistances.left} R${current.edgeDistances.right} T${current.edgeDistances.top} B${current.edgeDistances.bottom}`)
    await playAnimationOnce(`${move.graph}-end`)
    if (move.locate) await placement.undock()
    app.classList.remove('is-walking', 'is-host-walking', 'is-climbing')
    activeState = 'idle'
    playBaseAnimation()
    render()
    await evaluateSideHide('移动结束')
    return true
  }

  async function runRandomMove(forceGraph = null, token = ++walkToken) {
    const placement = runtime?.placement
    if (!placement) throw new Error('Host placement is unavailable')
    const current = await placement.get()
    const mode = behavior.modeFromState(state)
    let available = behavior.availableMoves(current, mode)
    if (forceGraph) available = available.filter((move) => move.graph === forceGraph)
    if (available.length === 0) {
      setRuleStatus(`没有满足 Mode/TriggerType 的${forceGraph ?? '移动'}；L${current.edgeDistances.left} R${current.edgeDistances.right} T${current.edgeDistances.top} B${current.edgeDistances.bottom}`)
      return false
    }
    const move = available[Math.floor(Math.random() * available.length)]
    return runMoveGraph(move, { token })
  }

  function walk() {
    if (state.asleep) return
    clearActionClasses()
    const token = ++walkToken
    app.classList.add('is-walking')
    activeState = 'walking'
    showLocalMessage('去桌面那边看看。')
    runRandomMove(null, token).then((moved) => {
      if (!moved && token === walkToken) fallbackWalk(token)
    }).catch((error) => {
      if (token !== walkToken) return
      showNotice(`桌面移动失败（${runtimeErrorCode(error)}），改为原地散步`, 5000)
      fallbackWalk(token)
    })
    state.energy = clamp(state.energy - 3)
    state.mood = clamp(state.mood + 2)
    syncMotion(2850)
    render()
    scheduleSave()
  }

  function snack() {
    if (state.asleep) {
      showLocalMessage('点心先放在旁边吧……')
      return
    }
    state.fullness = clamp(state.fullness + 14)
    state.mood = clamp(state.mood + 3)
    state.affection = clamp(state.affection + 1)
    setAction('is-happy', 900, '脆脆的，好吃！')
    render()
    scheduleSave()
  }

  function drink() {
    if (state.asleep) return
    state.hydration = clamp(state.hydration + 18)
    state.mood = clamp(state.mood + 2)
    playAnimation('switch-up', false, playBaseAnimation)
    showLocalMessage('喝到水啦。')
    render()
    scheduleSave()
  }

  async function climb() {
    if (state.asleep || !runtime?.placement?.animateBy) {
      showNotice('攀爬需要宿主托管平滑移动')
      return
    }
    const current = await runtime.placement.get()
    const mode = behavior.modeFromState(state)
    const available = behavior.availableMoves(current, mode).filter((move) => move.graph.startsWith('climb'))
    if (available.length === 0) {
      setRuleStatus(`攀爬未触发：需要靠近左右边缘且距移动方向边缘至少 200px`)
      showLocalMessage('这里没有满足攀爬条件的边缘。')
      return
    }
    await runMoveGraph(available[Math.floor(Math.random() * available.length)])
  }

  function stopWork() {
    if (!working) return
    working = false
    playAnimation('work-end', false, () => {
      app.classList.remove('is-working')
      activeState = 'idle'
      playBaseAnimation()
      render()
    })
    state.energy = clamp(state.energy - 5)
    state.fullness = clamp(state.fullness - 3)
    state.hydration = clamp(state.hydration - 4)
    state.mood = clamp(state.mood + 4)
    scheduleSave()
  }

  function toggleWork() {
    if (working) {
      stopWork()
      return
    }
    if (state.asleep || state.energy < 18 || state.fullness < 12 || state.hydration < 12) {
      playAnimation(state.hydration < 12 ? 'switch-thirsty' : state.fullness < 12 ? 'switch-hunger' : 'switch-down', false, playBaseAnimation)
      showLocalMessage('现在状态不适合工作。')
      return
    }
    clearActionClasses()
    working = true
    app.classList.add('is-working')
    activeState = 'working'
    playActionChain('work')
    showLocalMessage('开始认真写字。再点一次结束工作。')
    render()
  }

  async function enterSideHide(edge, reason) {
    const placement = runtime?.placement
    if (!placement?.dock || !placement?.undock) {
      showNotice('侧边隐藏需要宿主停靠能力')
      return false
    }
    if (dockedEdge === edge) return true
    clearActionClasses()
    const current = await placement.get()
    const prefix = `side-${edge}`
    await placement.dock({ edge, visibleExtent: Math.max(1, current.width * 281 / 500), offset: 0 })
    dockedEdge = edge
    sideRiseActive = false
    app.classList.add('is-docked')
    activeState = 'docked'
    playActionChain(prefix)
    setRuleStatus(`${reason}触发 ${edge === 'left' ? '左' : '右'}侧隐藏`)
    render()
    return true
  }

  async function exitSideHide(reason) {
    if (!dockedEdge || !runtime?.placement?.undock) return false
    const edge = dockedEdge
    dockedEdge = null
    sideRiseActive = false
    await runtime.placement.undock()
    await playAnimationOnce(`side-${edge}-end`)
    app.classList.remove('is-docked')
    activeState = 'idle'
    playBaseAnimation()
    setRuleStatus(`${reason}触发侧挂回正`)
    render()
    return true
  }

  function enterSideRise() {
    if (!dockedEdge || sideRiseActive) return
    sideRiseActive = true
    const prefix = `side-${dockedEdge}-rise`
    playActionChain(prefix)
    setRuleStatus('指针进入触发侧边探头')
  }

  function leaveSideRise() {
    if (!dockedEdge || !sideRiseActive) return
    sideRiseActive = false
    const rise = `side-${dockedEdge}-rise`
    playAnimation(`${rise}-end`, false, () => playAnimation(`side-${dockedEdge}-loop`))
    setRuleStatus('指针离开触发探头缩回')
  }

  async function evaluateSideHide(reason) {
    if (dockedEdge || !runtime?.placement) return false
    const current = await runtime.placement.get()
    const threshold = current.width / 10
    const edge = behavior.sideHideEdge(current, threshold)
    if (!edge) {
      setRuleStatus(`${reason}未越界：阈值 ${Math.round(threshold)}；L${current.edgeDistances.left} R${current.edgeDistances.right}`)
      return false
    }
    return enterSideHide(edge, reason)
  }

  async function toggleDock() {
    if (dockedEdge) return exitSideHide('工具栏')
    const current = await runtime?.placement?.get()
    if (!current) {
      showNotice('侧边隐藏需要宿主停靠能力')
      return false
    }
    const edge = current.edgeDistances.left <= current.edgeDistances.right ? 'left' : 'right'
    return enterSideHide(edge, '工具栏')
  }

  async function hello() {
    if (speaking || (bubbleMode === 'off' && !voiceEnabled)) return
    setAction('is-talking', 2300)
    if (!runtime?.showHostMessage) {
      showNotice('浏览器预览中无法连接 Elya 消息与语音')
      return
    }
    speaking = true
    speakButton.disabled = true
    try {
      const result = await runtime.showHostMessage({
        text: state.mood >= 70 ? '今天也一起悠闲地待一会儿吧！' : '摸摸头，我会慢慢打起精神。',
        presentation: voiceEnabled ? (bubbleMode === 'off' ? 'voice' : 'bubble-and-voice') : 'bubble'
      })
      if (!result.accepted) showNotice(`宿主消息未展示（${result.reason}）`)
    } catch (error) {
      showNotice(`宿主消息失败（${runtimeErrorCode(error)}）`, 5000)
    } finally {
      speaking = false
      speakButton.disabled = bubbleMode === 'off' && !voiceEnabled
      runtime?.invalidateInteractionSurface?.()
    }
  }

  async function openChat() {
    if (!runtime?.requestHostAction) {
      showNotice('浏览器预览中无法打开 Elya 聊天')
      return
    }
    try {
      await runtime.requestHostAction('open-chat')
      toolbar.hidden = true
      runtime.invalidateInteractionSurface?.()
    } catch (error) {
      showNotice(`无法打开聊天（${runtimeErrorCode(error)}）`, 5000)
    }
  }

  function farewell() {
    clearActionClasses()
    activeState = 'shutdown'
    playAnimation('shutdown', false, () => {
      activeState = 'idle'
      playBaseAnimation()
      render()
    })
    showLocalMessage('下次再一起玩。')
  }

  function toolbarAction(event) {
    const button = event.target.closest('button[data-action]')
    if (!(button instanceof HTMLButtonElement) || !ready) return
    const action = button.dataset.action
    if (action === 'status') {
      panel.hidden = !panel.hidden
      render()
    } else if (action === 'snack') snack()
    else if (action === 'drink') drink()
    else if (action === 'walk') walk()
    else if (action === 'climb') void climb().catch((error) => showNotice(`攀爬失败（${runtimeErrorCode(error)}）`, 5000))
    else if (action === 'work') toggleWork()
    else if (action === 'dock') void toggleDock().catch((error) => showNotice(`侧边停靠失败（${runtimeErrorCode(error)}）`, 5000))
    else if (action === 'sleep') toggleSleep()
    else if (action === 'hello') void hello()
    else if (action === 'chat') void openChat()
    else if (action === 'farewell') farewell()
    runtime?.invalidateInteractionSurface?.()
  }

  function react(event) {
    const tag = String(event?.tag ?? '')
    if (tag === 'idle' || tag === 'neutral') clearActionClasses()
    else if (tag === 'think' || tag === 'curious' || tag === 'confused') setAction('is-body-pat', 900, '嗯……让我想一想。')
    else if (['happy', 'excited', 'playful', 'relieved', 'dance'].includes(tag)) setAction('is-happy', 1000)
    else if (['sad', 'worried', 'annoyed', 'angry', 'scared', 'embarrassed', 'shy'].includes(tag)) setAction('is-body-pat', 850)
    else clearActionClasses()
  }

  async function runStateChain(forceStateTwo = false) {
    clearActionClasses()
    const token = ++walkToken
    activeState = 'state-one'
    setRuleStatus('进入 StateONE A→B 层级')
    await playAnimationOnce('state-one-start')
    let stateOneLoops = 0
    while (token === walkToken && stateOneLoops < 30) {
      await playAnimationOnce('state-one-loop')
      stateOneLoops += 1
      if (stateOneLoops > 10 && Math.floor(Math.random() * stateOneLoops) > 10) break
    }
    if (token !== walkToken) return
    const entersStateTwo = forceStateTwo || Math.random() < 0.5
    if (entersStateTwo) {
      activeState = 'state-two'
      setRuleStatus(`StateONE 循环 ${stateOneLoops} 次后进入 StateTWO`)
      await playAnimationOnce('state-two-start')
      let stateTwoLoops = 0
      while (token === walkToken && stateTwoLoops < 30) {
        await playAnimationOnce('state-two-loop')
        stateTwoLoops += 1
        if (stateTwoLoops > 10 && Math.floor(Math.random() * stateTwoLoops) > 10) break
      }
      if (token !== walkToken) return
      await playAnimationOnce('state-two-end')
      await playAnimationOnce('state-one-loop')
      setRuleStatus(`StateTWO 循环 ${stateTwoLoops} 次并返回 StateONE`)
    }
    await playAnimationOnce('state-one-end')
    if (token !== walkToken) return
    activeState = 'idle'
    playBaseAnimation()
    render()
  }

  function runRuleTest(event) {
    const button = event.target.closest('button[data-rule-test]')
    if (!(button instanceof HTMLButtonElement) || !ready) return
    const test = button.dataset.ruleTest
    let task
    if (test === 'move') task = runRandomMove()
    else if (test === 'dock-left' || test === 'dock-right') task = enterSideHide(test.endsWith('left') ? 'left' : 'right', '验收按钮')
    else if (test === 'state-chain') task = runStateChain(true)
    else {
      const move = behavior.moves.find((candidate) => candidate.id === test)
      if (move) task = runMoveGraph(move, { force: true })
    }
    if (task && typeof task.catch === 'function') task.catch((error) => showNotice(`规则验收失败（${runtimeErrorCode(error)}）`, 5000))
  }

  function scheduleIdle() {
    window.clearTimeout(idleTimer)
    if (!isVisible) return
    idleTimer = window.setTimeout(() => {
      if (ready && !state.asleep && activeState === 'idle' && toolbar.hidden && panel.hidden) {
        const roll = Math.random()
        if (state.hydration < 22) {
          clearActionClasses()
          activeState = 'thirsty'
          playAnimation('switch-thirsty', false, playBaseAnimation)
          showLocalMessage('想喝一点水……')
        } else if (state.fullness < 22) {
          clearActionClasses()
          activeState = 'hungry'
          playAnimation('switch-hunger', false, playBaseAnimation)
          showLocalMessage('肚子咕咕叫了。')
        } else if (roll < .23) {
          clearActionClasses()
          activeState = 'idle-yawn'
          playAnimation('idle-yawn', false)
          actionTimer = window.setTimeout(() => {
            activeState = 'idle'
            playBaseAnimation()
          }, 2250)
        } else if (roll < .39) {
          clearActionClasses()
          activeState = 'idle-boring'
          playActionChain('idle-boring')
          actionTimer = window.setTimeout(() => finishAction('', 'idle-boring'), 3000)
        } else if (roll < .52) {
          clearActionClasses()
          activeState = 'idle-squat'
          playActionChain('idle-squat')
          actionTimer = window.setTimeout(() => finishAction('', 'idle-squat'), 4200)
        } else if (roll < .78) {
          void runStateChain().catch((error) => showNotice(`状态链失败（${runtimeErrorCode(error)}）`, 5000))
        } else if (roll < .9) walk()
        else setAction('is-happy', 900)
      }
      scheduleIdle()
    }, 7000 + Math.random() * 6000)
  }

  function lifecycle(value) {
    const type = String(value?.type ?? '')
    if (type === 'shown' || type === 'resumed') {
      isVisible = true
      app.classList.remove('is-paused')
      scheduleIdle()
    } else if (type === 'hidden' || type === 'paused') {
      isVisible = false
      app.classList.add('is-paused')
      window.clearTimeout(idleTimer)
      if (type === 'paused') persist().catch((error) => showNotice(`暂停保存失败（${runtimeErrorCode(error)}）`, 5000))
    }
  }

  head.addEventListener('pointerup', () => { if (activePointerButton === 0 && !raised) touchHead() })
  body.addEventListener('pointerup', () => { if (activePointerButton === 0 && !raised) touchBody() })
  head.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') touchHead() })
  body.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') touchBody() })
  head.addEventListener('pointermove', (event) => stroke('head', event))
  body.addEventListener('pointermove', (event) => stroke('body', event))
  pet.addEventListener('pointerdown', pointerDown)
  pet.addEventListener('pointerenter', enterSideRise)
  pet.addEventListener('pointerleave', leaveSideRise)
  window.addEventListener('pointerup', pointerUp)
  window.addEventListener('pointercancel', pointerUp)
  scene.addEventListener('contextmenu', toggleToolbar)
  toolbar.addEventListener('click', toolbarAction)
  panel.addEventListener('click', runRuleTest)
  closePanel.addEventListener('click', () => {
    panel.hidden = true
    runtime?.invalidateInteractionSurface?.()
  })
  localBubble.addEventListener('click', () => {
    if (window.getSelection()?.toString().trim()) return
    if (bubbleMode === 'app' && hostBubble !== null) runtime.dismissHostBubble(hostBubble.messageId)
    else hideLocalMessage()
  })
  document.addEventListener('pointerdown', (event) => {
    if (!toolbar.hidden && !toolbar.contains(event.target) && !scene.contains(event.target)) {
      toolbar.hidden = true
      panel.hidden = true
      runtime?.invalidateInteractionSurface?.()
    }
  })

  if (runtime) {
    runtime.onHostBubble((bubble) => {
      hostBubble = bubble
      renderBubble()
    })
    runtime.onSettingsChange(applyPresentationSettings)
    runtime.onPresentationChange?.(() => updateBubbleAnchor())
    runtime.onReaction?.(react)
    runtime.onLifecycle?.(lifecycle)
    runtime.onPetStatus?.((status) => {
      if (status === 'interacting' && !raised) stateLabel.textContent = '正和你互动'
      else render()
    })
    runtime.onDragGesture?.((event) => {
      if (event.phase === 'start') {
        window.clearTimeout(pointerDownAt)
        pointerDownAt = window.setTimeout(startRaised, 260)
      } else if (event.phase === 'move') {
        window.clearTimeout(pointerDownAt)
        pointerDownAt = 0
        startRaised()
      } else if (event.phase === 'end') {
        window.clearTimeout(pointerDownAt)
        pointerDownAt = 0
        stopRaised()
        void evaluateSideHide('拖动结束').catch((error) => showNotice(`边缘判定失败（${runtimeErrorCode(error)}）`, 5000))
      }
    })
    runtime.onChatStatus?.((status) => {
      if (status === 'thinking') setAction('is-body-pat', 1000)
      else if (status === 'responding') setAction('is-talking', 1800)
    })
    runtime.onDispose?.(() => {
      window.clearTimeout(idleTimer)
      window.clearInterval(motionSyncTimer)
      return persist()
    })
  }

  restore().then(() => {
    ready = true
    app.classList.remove('is-restoring')
    render()
    playAnimation('startup', false, playBaseAnimation)
    updateBubbleAnchor()
    runtime?.invalidateInteractionSurface?.()
    scheduleIdle()
  }).catch((error) => {
    app.classList.remove('is-restoring')
    showNotice(`状态读取失败（${runtimeErrorCode(error)}），互动已停用`, 0)
  })
})()
