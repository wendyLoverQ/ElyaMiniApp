(() => {
  'use strict'

  const STORAGE_KEY = 'sprout-companion-state-v1'
  const DEFAULT_STATE = Object.freeze({
    version: 2,
    mood: 76,
    energy: 82,
    fullness: 68,
    hydration: 72,
    affection: 20,
    health: 100,
    asleep: false,
    lastInteractionAt: Date.now(),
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

  const meters = Object.fromEntries(['mood', 'energy', 'fullness', 'hydration', 'affection', 'health'].map((name) => {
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
  let idleTimer = 0
  let noticeTimer = 0
  let bubbleTimer = 0
  let localMessage = null
  let hostBubble = null
  let bubbleMode = 'app'
  let voiceEnabled = true
  let speaking = false
  let saveTimer = 0
  let frameTimer = 0
  let animationToken = 0
  let cancelAnimation = null
  let isVisible = true
  let pointerDownAt = 0
  let activePointerButton = -1
  let raised = false
  let raisedPhase = 0
  let dragActive = false
  let suppressNextClick = false
  let walkToken = 0
  let working = false
  let hostMotionActive = false
  let motionStopTask = Promise.resolve()
  let touchAction = null
  let lastDragPoint = null
  let dockedEdge = null
  let sideRiseActive = false
  let normalCount = 0
  let repositionActive = true
  let speechPlayback = { active: false, remainingSeconds: null }
  let chatStatus = 'idle'
  const lastStroke = { count: 0, switches: 0, left: null, head: null, at: -Infinity }
  const graphBindings = new Map()
  const hasHostDragLifecycle = typeof runtime?.onDragGesture === 'function'

  if (!window.VPET_ACTION_CATALOG?.sequences || !window.VPET_MOVEMENT_CATALOG?.sequences || !window.VPET_MOVEMENT_CATALOG?.graphs) throw new Error('VPet 动作目录未加载')
  const animations = { ...window.VPET_ACTION_CATALOG.sequences, ...window.VPET_MOVEMENT_CATALOG.sequences }

  const clamp = (value) => Math.max(0, Math.min(100, value))

  const graphTypes = {
    default: 'Default', 'touch-head': 'Touch_Head', 'touch-body': 'Touch_Body',
    'raised-dynamic': 'Raised_Dynamic', raised: 'Raised_Static', sleep: 'Sleep', say: 'Say',
    startup: 'StartUP', shutdown: 'Shutdown', 'state-one': 'StateONE', 'state-two': 'StateTWO',
    'switch-up': 'Switch_Up', 'switch-down': 'Switch_Down', 'switch-hunger': 'Switch_Hunger',
    'switch-thirsty': 'Switch_Thirsty', work: 'Work',
    'side-left': 'SideHide_Left_Main', 'side-right': 'SideHide_Right_Main',
    'side-left-rise': 'SideHide_Left_Rise', 'side-right-rise': 'SideHide_Right_Rise'
  }

  // TRAE / GPT-6 / model ID unavailable: select original graph families and re-evaluate state at every animation phase.
  function actionSequence(name) {
    if (animations[name]) return name
    const match = /^(.*)-(start|loop|end)$/.exec(name)
    const prefix = match ? match[1] : name
    const phase = match ? match[2] : 'single'
    const type = prefix.startsWith('idle-') ? 'Idel' : graphTypes[prefix]
    const graphs = window.VPET_ACTION_CATALOG.graphs[type]
    if (!graphs) throw new TypeError(`未知动作类型: ${name}`)
    let family = prefix.startsWith('idle-') ? prefix.slice(5) : graphBindings.get(prefix)
    if (!family || phase === 'start') {
      const names = Object.keys(graphs)
      family = prefix.startsWith('idle-') ? prefix.slice(5) : names[Math.floor(Math.random() * names.length)]
      graphBindings.set(prefix, family)
    }
    if (!graphs[family]) throw new TypeError(`未知动作组: ${type}/${family}`)
    const candidates = behavior.graphCandidates(graphs[family], behavior.modeFromState(state), phase, prefix.startsWith('idle-') || prefix.startsWith('state-'))
    return candidates.length ? candidates[Math.floor(Math.random() * candidates.length)] : null
  }

  // TRAE / GPT-6 / 模型 ID 无法确认：替换动画也必须结清上一动作的等待，成功回调只在正常结束触发。
  function playAnimation(name, loop = true, onComplete = null, onCancel = null) {
    const sequence = actionSequence(name)
    const token = ++animationToken
    window.clearTimeout(frameTimer)
    cancelAnimation?.()
    cancelAnimation = onCancel
    if (sequence === null) {
      queueMicrotask(() => {
        if (token !== animationToken) return
        cancelAnimation = null
        onComplete?.()
      })
      return
    }
    const durations = animations[sequence]
    let index = 0
    const next = () => {
      if (token !== animationToken) return
      const duration = durations[index]
      animationImage.src = `assets/${sequence}-${String(index).padStart(3, '0')}-${duration}.png`
      frameTimer = window.setTimeout(() => {
        index += 1
        if (index >= durations.length) {
          if (!loop) {
            cancelAnimation = null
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
    return new Promise((resolve) => playAnimation(name, false, () => resolve(true), () => resolve(false)))
  }

  function setRuleStatus(text) {
    ruleStatus.textContent = `规则：${text}`
  }

  function playBaseAnimation() {
    activeState = state.asleep ? 'sleeping' : dockedEdge ? 'docked' : working ? 'working' : 'idle'
    if (state.asleep) playActionChain('sleep')
    else if (dockedEdge) playLoop(`side-${dockedEdge}`)
    else if (working) playActionChain('work')
    else {
      const token = walkToken
      playAnimation('default', false, () => {
        if (token !== walkToken) return
        normalCount++
        playBaseAnimation()
      })
    }
  }

  function playLoop(prefix) {
    if (actionSequence(`${prefix}-loop`) === null) {
      showNotice(`当前状态未提供循环动画：${prefix}`, 5000)
      return
    }
    const token = walkToken
    playAnimation(`${prefix}-loop`, false, () => {
      if (token === walkToken) playLoop(prefix)
    })
  }

  function playActionChain(prefix) {
    const token = walkToken
    playAnimation(`${prefix}-start`, false, () => {
      if (token === walkToken) playLoop(prefix)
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
      meters[name].value.textContent = String(Math.round(state[name]))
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
    app.classList.toggle('is-ill', behavior.modeFromState(state) === behavior.modes.ill)
    stateLabel.textContent = describeState()
    renderStats()
  }

  function validatedState(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value) || value.version !== 2) {
      throw new TypeError('保存数据格式无效')
    }
    for (const key of ['mood', 'energy', 'fullness', 'hydration', 'affection', 'health', 'lastInteractionAt', 'updatedAt']) {
      if (typeof value[key] !== 'number' || !Number.isFinite(value[key])) {
        throw new TypeError(`保存字段无效: ${key}`)
      }
    }
    if (typeof value.asleep !== 'boolean') throw new TypeError('保存字段无效: asleep')
    return {
      version: 2,
      mood: clamp(value.mood),
      energy: clamp(value.energy),
      fullness: clamp(value.fullness),
      hydration: clamp(value.hydration),
      affection: clamp(value.affection),
      health: clamp(value.health),
      asleep: value.asleep,
      lastInteractionAt: value.lastInteractionAt,
      updatedAt: value.updatedAt
    }
  }

  function applyElapsedTime() {
    const now = Date.now()
    const elapsed = Math.max(0, now - state.updatedAt)
    if (elapsed > 0) behavior.advanceState(state, elapsed / 300000, now, working)
  }

  function snapshot() {
    applyElapsedTime()
    return { ...state }
  }

  async function persist() {
    window.clearTimeout(saveTimer)
    saveTimer = 0
    if (!runtime?.storage) return
    const next = snapshot()
    await runtime.storage.set(STORAGE_KEY, next)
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
    touchAction = null
    if (hostMotionActive) {
      hostMotionActive = false
      motionStopTask = runtime.placement.stopMotion()
      motionStopTask.catch((error) => showNotice(`停止移动失败（${runtimeErrorCode(error)}）`, 5000))
    }
    window.clearTimeout(actionTimer)
    graphBindings.clear()
    for (const name of ['is-head-pat', 'is-body-pat', 'is-happy', 'is-walking', 'is-host-walking', 'is-talking', 'is-working', 'is-climbing']) app.classList.remove(name)
    playBaseAnimation()
    app.classList.toggle('is-working', working)
    render()
  }

  function setAction(name, duration, message = '') {
    if (raised) return false
    normalCount = 0
    if ((name === 'is-head-pat' || name === 'is-body-pat') && touchAction?.name === name) {
      if (touchAction.phase === 'loop') touchAction.continue = true
      if (message) showLocalMessage(message)
      return true
    }
    clearActionClasses()
    app.classList.add(name)
    activeState = name.replace('is-', '')
    const animationPrefix = {
      'is-head-pat': 'touch-head',
      'is-body-pat': 'touch-body',
      'is-happy': 'touch-body',
      'is-talking': 'say'
    }[name]
    if (animationPrefix) {
      const token = walkToken
      const action = { name, phase: 'start', continue: false }
      touchAction = action
      void (async () => {
        if (!await playAnimationOnce(`${animationPrefix}-start`) || token !== walkToken) return
        if (actionSequence(`${animationPrefix}-loop`) !== null) {
          do {
            action.phase = 'loop'
            action.continue = false
            if (!await playAnimationOnce(`${animationPrefix}-loop`) || token !== walkToken) return
          } while (action.continue || (name === 'is-talking' && (speaking ||
            (speechPlayback.active && (speechPlayback.remainingSeconds === null || speechPlayback.remainingSeconds > 2)) ||
            chatStatus === 'responding')))
        }
        action.phase = 'end'
        if (!await playAnimationOnce(`${animationPrefix}-end`) || token !== walkToken) return
        touchAction = null
        app.classList.remove(name)
        playBaseAnimation()
        render()
        runtime?.invalidateInteractionSurface?.()
      })().catch((error) => showNotice(`动作失败（${runtimeErrorCode(error)}）`, 5000))
    }
    if (message) showLocalMessage(message)
    runtime?.invalidateInteractionSurface?.()
    if (!animationPrefix) actionTimer = window.setTimeout(() => {
        app.classList.remove(name)
        activeState = state.asleep ? 'sleeping' : 'idle'
        playBaseAnimation()
        render()
        runtime?.invalidateInteractionSurface?.()
    }, duration)
    return true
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
    applyTouchAttributes()
    setAction('is-head-pat', 1500, '摸头很舒服，再摸一下吧。')
    render()
    scheduleSave()
  }

  function touchBody() {
    if (!ready || suppressNextClick) return
    if (dockedEdge) {
      void exitSideHide('点击角色').catch((error) => showNotice(`侧挂回正失败（${runtimeErrorCode(error)}）`, 5000))
      return
    }
    applyTouchAttributes()
    setAction('is-body-pat', 1600, '嘿嘿，有点痒。')
    render()
    scheduleSave()
  }

  function applyTouchAttributes() {
    applyElapsedTime()
    state.lastInteractionAt = Date.now()
    if (state.energy >= 10 && state.mood < 100) {
      state.energy = clamp(state.energy - 2)
      state.mood = clamp(state.mood + 1)
    }
  }

  function originalPointer(point) {
    return { x: point.x * 500 / 420, y: (point.y - 112) * 500 / 420 }
  }

  function updateRaisedMotion(point) {
    const mode = behavior.modeFromState(state)
    const anchor = behavior.raisePoint(mode)
    const local = originalPointer(point)
    const x = local.x - anchor.x, y = local.y - anchor.y
    if (Math.abs(x) + Math.abs(y) > 20 && raisedPhase >= 1) raisedPhase = 0
  }

  function startRaised(point = lastDragPoint) {
    if (!ready || raised || !point || !behavior.canRaise(originalPointer(point), behavior.modeFromState(state))) return
    raised = true
    raisedPhase = 0
    suppressNextClick = true
    dockedEdge = null
    sideRiseActive = false
    app.classList.remove('is-docked')
    clearActionClasses()
    app.classList.add('is-raised')
    activeState = 'raised'
    const token = walkToken
    void (async () => {
      await motionStopTask
      if (token !== walkToken || !raised) return
      const anchor = behavior.raisePoint(behavior.modeFromState(state))
      runtime?.setDragAnchor({ x: anchor.x * 420 / 500, y: 112 + anchor.y * 420 / 500 })
      while (token === walkToken && raised) {
        const animation = raisedPhase < 3 ? 'raised-dynamic' : raisedPhase === 3 ? 'raised-start' : 'raised-loop'
        raisedPhase = Math.min(4, raisedPhase + 1)
        if (!await playAnimationOnce(animation)) return
      }
    })().catch((error) => showNotice(`提起失败（${runtimeErrorCode(error)}）`, 5000))
    showLocalMessage('被提起来啦——')
    runtime?.invalidateInteractionSurface?.()
  }

  async function stopRaised(cancelled = false) {
    if (!raised) return
    raised = false
    runtime?.setDragAnchor(null)
    app.classList.remove('is-raised')
    clearActionClasses()
    const token = walkToken
    try {
      if (runtime?.placement) repositionActive = !behavior.positionOutside(await runtime.placement.get())
      if (!cancelled && await evaluateSideHide('松开提起')) return
      if (token !== walkToken) return
      if (await playAnimationOnce('raised-end') && token === walkToken) playBaseAnimation()
      runtime?.invalidateInteractionSurface?.()
    } finally {
      suppressNextClick = false
    }
  }

  function pointerDown(event) {
    activePointerButton = event.button
    if (event.button !== 0 || !ready) return
    const bounds = app.getBoundingClientRect()
    lastDragPoint = { x: (event.clientX - bounds.left) * 420 / bounds.width, y: (event.clientY - bounds.top) * 560 / bounds.height }
    if (!hasHostDragLifecycle) pointerDownAt = window.setTimeout(startRaised, 300)
  }

  function pointerUp() {
    window.clearTimeout(pointerDownAt)
    pointerDownAt = 0
    if (!hasHostDragLifecycle) void stopRaised().catch((error) => showNotice(`松开提起失败（${runtimeErrorCode(error)}）`, 5000))
    activePointerButton = -1
  }

  function stroke(event) {
    if (!ready || event.buttons !== 0 || state.asleep || working || raised) return
    const bounds = pet.getBoundingClientRect()
    const point = { x: (event.clientX - bounds.left) * 500 / bounds.width, y: (event.clientY - bounds.top) * 500 / bounds.height }
    const zone = behavior.wave(lastStroke, point, performance.now(), activeState === 'idle',
      touchAction?.name === 'is-head-pat' ? 'head' : touchAction?.name === 'is-body-pat' ? 'body' : null)
    if (zone === 'head') touchHead()
    else if (zone === 'body') touchBody()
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
    if (state.asleep) working = false
    clearActionClasses()
    if (state.asleep) playAnimation('sleep-start', false, () => playAnimation('sleep-loop'))
    else playAnimation('sleep-end', false, () => playAnimation('default'))
    render()
    showLocalMessage(state.asleep ? '晚安，我先充一会儿电。' : '伸个懒腰，醒来啦！')
    scheduleSave()
  }

  function movementSequence(graph, mode, phase) {
    const candidates = behavior.graphCandidates(window.VPET_MOVEMENT_CATALOG.graphs[graph], mode, phase)
    if (!candidates.length) throw new Error(`移动动画未提供: ${graph}/${behavior.modeName(mode)}/${phase}`)
    return candidates[Math.floor(Math.random() * candidates.length)]
  }

  // TRAE / GPT-6 / model ID unavailable: original 125ms movement ticks continue through a compatible graph's A phase.
  async function runMoveGraph(firstMove, options = {}) {
    const placement = runtime?.placement
    if (!placement?.animateBy) throw new Error('Host-managed placement is unavailable')
    const requestToken = walkToken
    await motionStopTask
    let current = await placement.get()
    if (requestToken !== walkToken) return false
    const mode = behavior.modeFromState(state)
    const naturallyTriggered = behavior.triggered(firstMove, current, mode)
    if (!naturallyTriggered && options.force !== true) {
      setRuleStatus(`${firstMove.id} 未满足 Mode/TriggerType`)
      return false
    }
    clearActionClasses()
    normalCount = 0
    const token = walkToken
    let move = firstMove
    let moving = false
    let pump = Promise.resolve()
    let pumpError = null
    const stopPump = async () => {
      moving = false
      if (hostMotionActive && token === walkToken) {
        hostMotionActive = false
        motionStopTask = placement.stopMotion()
      }
      await motionStopTask
      await pump
      if (pumpError) throw pumpError
    }
    const startPump = (rule) => {
      moving = true
      hostMotionActive = true
      pump = (async () => {
        while (moving && token === walkToken) {
          const zoom = current.width / 500
          const result = await placement.animateBy({
            x: rule.speedX * zoom, y: rule.speedY * zoom,
            duration: rule.interval, easing: 'linear', boundary: 'none'
          })
          if (result.motion === 'cancelled') {
            if (moving && token === walkToken) clearActionClasses()
            return
          }
          current = result
        }
      })().catch((error) => {
        pumpError = error
        if (token === walkToken) clearActionClasses()
      })
    }
    try {
      while (token === walkToken) {
      const currentMode = behavior.modeFromState(state)
      const graphMode = (move.modeType & currentMode) !== 0 ? currentMode : move.modeType === 2 ? behavior.modes.happy : move.modeType === 8 ? behavior.modes.poor : behavior.modes.normal
      setRuleStatus(`${options.force && !naturallyTriggered ? '手动' : '自然'}触发 ${move.id}`)
      app.classList.remove('is-climbing', 'is-walking')
      app.classList.add(move.graph.startsWith('climb') ? 'is-climbing' : 'is-walking', 'is-host-walking')
      activeState = move.graph.startsWith('climb') ? 'climbing' : 'walking'
      if (!await playAnimationOnce(movementSequence(move.graph, graphMode, 'start')) || token !== walkToken) return false
      if (moving) await stopPump()
      if (token !== walkToken) return false
      current = await placement.get()
      if (token !== walkToken) return false
      if (move.locate) {
        const extent = move.locate === 'top' || move.locate === 'bottom' ? current.height : current.width
        current = await placement.dock({ edge: move.locate, visibleExtent: Math.max(1, extent - move.locateLength * current.width / 500), offset: 0 })
      }
      if (token !== walkToken) return false
      startPump(move)
      let walkLength = 0
      while (token === walkToken) {
        current = await placement.get()
        if (token !== walkToken) break
        if (!behavior.checked(move, current) || !behavior.shouldContinue(move.distance, walkLength++, Math.random())) break
        if (!await playAnimationOnce(movementSequence(move.graph, behavior.modeFromState(state), 'loop'))) break
      }
      if (pumpError) throw pumpError
      if (token !== walkToken) return false
      current = await placement.get()
      if (token !== walkToken) return false
      const nextMoves = Math.floor(Math.random() * 5) <= 1 ? behavior.compatibleMoves(move, current, behavior.modeFromState(state)) : []
      if (nextMoves.length) {
        move = nextMoves[Math.floor(Math.random() * nextMoves.length)]
        continue
      }
      await stopPump()
      if (token !== walkToken) return false
      current = await placement.get()
      if (token !== walkToken) return false
      if (repositionActive) {
        const delta = behavior.resetDelta(current)
        if (delta.x !== 0 || delta.y !== 0) current = await placement.moveBy({ ...delta, boundary: 'none' })
      }
      if (token !== walkToken) return false
      repositionActive = !behavior.positionOutside(current)
      setRuleStatus(`${move.id} 结束：${walkLength} 次循环`)
      if (!await playAnimationOnce(movementSequence(move.graph, behavior.modeFromState(state), 'end')) || token !== walkToken) return false
      app.classList.remove('is-walking', 'is-host-walking', 'is-climbing')
      playBaseAnimation()
      render()
      await evaluateSideHide('移动结束', token)
      return true
      }
      return false
    } finally {
      await stopPump()
    }
  }

  async function runRandomMove(forceGraph = null, token = walkToken) {
    const placement = runtime?.placement
    if (!placement) throw new Error('Host placement is unavailable')
    const current = await placement.get()
    if (token !== walkToken) return false
    const mode = behavior.modeFromState(state)
    let available = behavior.availableMoves(current, mode)
    if (forceGraph) available = available.filter((move) => move.graph === forceGraph)
    if (available.length === 0) {
      setRuleStatus(`没有满足 Mode/TriggerType 的${forceGraph ?? '移动'}；L${current.edgeDistances.left} R${current.edgeDistances.right} T${current.edgeDistances.top} B${current.edgeDistances.bottom}`)
      return false
    }
    const move = available[Math.floor(Math.random() * available.length)]
    return runMoveGraph(move)
  }

  function walk() {
    if (state.asleep) return
    clearActionClasses()
    const token = walkToken
    showLocalMessage('去桌面那边看看。')
    runRandomMove(null, token).then((moved) => {
      if (!moved && token === walkToken) showLocalMessage('这里没有满足移动条件的方向。')
    }).catch((error) => {
      clearActionClasses()
      showNotice(`桌面移动失败（${runtimeErrorCode(error)}）`, 5000)
    })
    state.energy = clamp(state.energy - 3)
    state.mood = clamp(state.mood + 2)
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
    clearActionClasses()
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
      setRuleStatus('攀爬未触发：需要靠近侧边或顶边，并满足缩放后的移动方向距离')
      showLocalMessage('这里没有满足攀爬条件的边缘。')
      return
    }
    await runMoveGraph(available[Math.floor(Math.random() * available.length)])
  }

  function stopWork() {
    if (!working) return
    working = false
    clearActionClasses()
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
    if (state.asleep || behavior.modeFromState(state) === behavior.modes.ill || state.energy < 18 || state.fullness < 12 || state.hydration < 12) {
      clearActionClasses()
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

  async function enterSideHide(edge, reason, expectedToken = walkToken) {
    const placement = runtime?.placement
    if (!placement?.dock || !placement?.undock) {
      showNotice('侧边隐藏需要宿主停靠能力')
      return false
    }
    if (dockedEdge === edge) return true
    if (expectedToken !== walkToken) return false
    clearActionClasses()
    const token = walkToken
    await motionStopTask
    const current = await placement.get()
    if (token !== walkToken) return false
    const prefix = `side-${edge}`
    await placement.dock({ edge, visibleExtent: Math.max(1, current.width * 281 / 500), offset: 0 })
    if (token !== walkToken) return false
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
    clearActionClasses()
    const token = walkToken
    dockedEdge = null
    sideRiseActive = false
    await runtime.placement.undock()
    if (token !== walkToken || !await playAnimationOnce(`side-${edge}-end`) || token !== walkToken) return false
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
    const edge = dockedEdge
    const rise = `side-${edge}-rise`
    playAnimation(`${rise}-end`, false, () => {
      if (dockedEdge === edge && !sideRiseActive) playAnimation(`side-${edge}-loop`)
    })
    setRuleStatus('指针离开触发探头缩回')
  }

  async function evaluateSideHide(reason, token = walkToken) {
    if (!runtime?.placement) return false
    const current = await runtime.placement.get()
    if (token !== walkToken) return false
    const threshold = current.width / 10
    const edge = behavior.sideHideEdge(current, threshold)
    if (!edge) {
      dockedEdge = null
      sideRiseActive = false
      app.classList.remove('is-docked')
      playBaseAnimation()
      render()
      setRuleStatus(`${reason}未越界：阈值 ${Math.round(threshold)}；L${current.edgeDistances.left} R${current.edgeDistances.right}`)
      return false
    }
    return enterSideHide(edge, reason, token)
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
    if (!runtime?.showHostMessage) {
      showNotice('浏览器预览中无法连接 Elya 消息与语音')
      return
    }
    speaking = true
    setAction('is-talking', 0)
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
    if (raised) return
    const tag = String(event?.tag ?? '')
    if (tag === 'idle' || tag === 'neutral') clearActionClasses()
    else if (tag === 'think' || tag === 'curious' || tag === 'confused') setAction('is-body-pat', 900, '嗯……让我想一想。')
    else if (['happy', 'excited', 'playful', 'relieved', 'dance'].includes(tag)) setAction('is-happy', 1000)
    else if (['sad', 'worried', 'annoyed', 'angry', 'scared', 'embarrassed', 'shy'].includes(tag)) setAction('is-body-pat', 850)
    else clearActionClasses()
  }

  async function runStateChain(forceStateTwo = false) {
    clearActionClasses()
    normalCount = 0
    const token = walkToken
    activeState = 'state-one'
    setRuleStatus('进入 StateONE A→B 层级')
    if (!await playAnimationOnce('state-one-start') || token !== walkToken) return
    while (token === walkToken) {
      let loops = 0
      while (Math.floor(Math.random() * ++loops) <= 10) {
        if (token !== walkToken || !await playAnimationOnce('state-one-loop')) return
      }
      if (token !== walkToken) return
      const entersStateTwo = forceStateTwo || Math.floor(Math.random() * (2 + normalCount)) === 0
      forceStateTwo = false
      if (!entersStateTwo) {
        if (await playAnimationOnce('state-one-end') && token === walkToken) {
          playBaseAnimation()
          render()
        }
        return
      }
      normalCount++
      activeState = 'state-two'
      setRuleStatus(`StateONE → StateTWO，第 ${normalCount} 次`)
      if (!await playAnimationOnce('state-two-start') || token !== walkToken) return
      loops = 0
      while (Math.floor(Math.random() * ++loops) <= 10) {
        if (token !== walkToken || !await playAnimationOnce('state-two-loop')) return
      }
      if (token !== walkToken || !await playAnimationOnce('state-two-end') || token !== walkToken) return
      activeState = 'state-one'
      setRuleStatus('StateTWO → StateONE，继续循环判定')
    }
  }

  async function runIdleGraph(prefix, duration) {
    clearActionClasses()
    normalCount = 0
    const token = walkToken
    activeState = prefix
    if (!await playAnimationOnce(`${prefix}-start`) || token !== walkToken) return
    let loops = 0
    while (Math.floor(Math.random() * ++loops) <= duration) {
      if (token !== walkToken || !await playAnimationOnce(`${prefix}-loop`)) return
    }
    if (token !== walkToken || !await playAnimationOnce(`${prefix}-end`) || token !== walkToken) return
    playBaseAnimation()
    render()
  }

  async function randomIdleGraph() {
    const mode = behavior.modeFromState(state)
    const candidates = Object.entries(window.VPET_ACTION_CATALOG.graphs.Idel)
      .filter(([, graph]) => behavior.graphCandidates(graph, mode, 'start', true).length ||
        behavior.graphCandidates(graph, mode, 'single', true).length)
    if (!candidates.length) return false
    const [family, graph] = candidates[Math.floor(Math.random() * candidates.length)]
    if (behavior.graphCandidates(graph, mode, 'start', true).length) {
      await runIdleGraph(`idle-${family}`, ['boring', 'squat'].includes(family) ? 20 : 10)
    } else {
      clearActionClasses()
      normalCount = 0
      const token = walkToken
      activeState = `idle-${family}`
      if (await playAnimationOnce(`idle-${family}`) && token === walkToken) playBaseAnimation()
    }
    return true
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
      if (ready) {
        applyElapsedTime()
        if (working && behavior.modeFromState(state) === behavior.modes.ill) stopWork()
        render()
        scheduleSave()
      }
      if (ready && !dragActive && !state.asleep && ['idle', 'working'].includes(activeState)) {
        const roll = behavior.idleRoll(normalCount, working)
        let task
        if (roll <= 2) task = runRandomMove()
        else if (roll <= 5) task = randomIdleGraph()
        else if (roll === 6) task = runStateChain()
        else if (roll === 7) task = runIdleGraph('sleep', 20)
        if (task) task.catch((error) => showNotice(`自动动作失败（${runtimeErrorCode(error)}）`, 5000))
      }
      scheduleIdle()
    }, 15000)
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
      clearActionClasses()
      if (type === 'paused') persist().catch((error) => showNotice(`暂停保存失败（${runtimeErrorCode(error)}）`, 5000))
    }
  }

  head.addEventListener('pointerup', () => { if (activePointerButton === 0 && !raised) touchHead() })
  body.addEventListener('pointerup', () => { if (activePointerButton === 0 && !raised) touchBody() })
  head.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') touchHead() })
  body.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') touchBody() })
  pet.addEventListener('pointermove', stroke)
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
    runtime.onPresentationChange?.(() => {
      if (!raised) clearActionClasses()
      updateBubbleAnchor()
    })
    runtime.onReaction?.(react)
    runtime.onLifecycle?.(lifecycle)
    runtime.onPetStatus?.((status) => {
      if (status === 'interacting' && !raised) stateLabel.textContent = '正和你互动'
      else render()
    })
    runtime.onDragGesture?.((event) => {
      lastDragPoint = { x: event.x, y: event.y }
      if (event.phase === 'start') {
        dragActive = true
        normalCount = 0
        state.lastInteractionAt = Date.now()
        dockedEdge = null
        sideRiseActive = false
        app.classList.remove('is-docked')
        window.clearTimeout(pointerDownAt)
        const startPoint = { ...lastDragPoint }
        if (behavior.canRaise(originalPointer(startPoint), behavior.modeFromState(state))) {
          pointerDownAt = window.setTimeout(() => {
            if (dragActive) startRaised(lastDragPoint)
          }, 300)
        }
      } else if (event.phase === 'move') {
        if (raised) updateRaisedMotion(lastDragPoint)
      } else if (event.phase === 'end') {
        dragActive = false
        window.clearTimeout(pointerDownAt)
        pointerDownAt = 0
        void (raised ? stopRaised(event.cancelled) : event.cancelled ? Promise.resolve(false) : evaluateSideHide('拖动结束'))
          .catch((error) => showNotice(`边缘判定失败（${runtimeErrorCode(error)}）`, 5000))
      }
    })
    runtime.onChatStatus?.((status) => {
      chatStatus = status
      if (status === 'thinking') setAction('is-body-pat', 1000)
      else if (status === 'responding' && touchAction?.name !== 'is-talking') setAction('is-talking', 0)
    })
    runtime.onSpeechPlayback((playback) => {
      speechPlayback = playback
      if (playback.active && touchAction?.name !== 'is-talking') setAction('is-talking', 0)
    })
    runtime.onDispose?.(() => {
      window.clearTimeout(idleTimer)
      ready = false
      runtime.setDragAnchor(null)
      hostMotionActive = false
      clearActionClasses()
      animationToken++
      window.clearTimeout(frameTimer)
      cancelAnimation?.()
      cancelAnimation = null
      return persist()
    })
  }

  async function initialize() {
    if (runtime) {
      await runtime.whenReady()
      if (runtime.placement) await runtime.placement.setBounds({ x: 0, y: 112, width: 420, height: 420 })
    }
    await restore()
  }

  initialize().then(() => {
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
