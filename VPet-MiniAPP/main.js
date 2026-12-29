(() => {
  'use strict'

  const STORAGE_KEY = 'sprout-companion-state-v1'
  const DEFAULT_STATE = Object.freeze({
    version: 3,
    mode: 'normal',
    asleep: false,
    activity: null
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
  const appearance = window.VPET_APPEARANCE_CATALOG
  const activityList = document.querySelector('#activity-list')
  const propList = document.querySelector('#prop-list')
  const foodImage = document.querySelector('#food-prop')
  const frontImage = document.querySelector('#food-front')
  const backImage = document.querySelector('#food-back')
  const i18n = window.VPET_I18N

  if (!(app instanceof HTMLElement) || !(pet instanceof HTMLElement) || !(animationImage instanceof HTMLImageElement) ||
      !(scene instanceof HTMLElement) || !(head instanceof HTMLElement) || !(body instanceof HTMLElement) || !(toolbar instanceof HTMLElement) ||
      !(panel instanceof HTMLElement) || !(closePanel instanceof HTMLButtonElement) ||
      !(notice instanceof HTMLOutputElement) || !(localBubble instanceof HTMLElement) || !(speakButton instanceof HTMLButtonElement) ||
      !(stateLabel instanceof HTMLElement) || !(ruleStatus instanceof HTMLOutputElement) || !behavior || !appearance || !i18n ||
      !(activityList instanceof HTMLElement) || !(propList instanceof HTMLElement) ||
      !(foodImage instanceof HTMLImageElement) || !(frontImage instanceof HTMLImageElement) || !(backImage instanceof HTMLImageElement)) {
    throw new Error('芽芽桌伴页面结构不完整')
  }

  let state = { ...DEFAULT_STATE }
  const t = (key) => i18n.text(key)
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
  let eventSpeech = false
  let lastHostMessageAt = -Infinity
  let bubblePointer = null
  let saveTimer = 0
  let frameTimer = 0
  let animationToken = 0
  let cancelAnimation = null
  let isVisible = true
  let paused = false
  let musicPlayback = { active: false, remainingSeconds: null }
  let foodTimer = 0
  let foodFrame = 0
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

  const graphTypes = {
    default: 'Default', 'touch-head': 'Touch_Head', 'touch-body': 'Touch_Body',
    'raised-dynamic': 'Raised_Dynamic', raised: 'Raised_Static', sleep: 'Sleep', say: 'Say',
    startup: 'StartUP', shutdown: 'Shutdown', 'state-one': 'StateONE', 'state-two': 'StateTWO',
    'switch-up': 'Switch_Up', 'switch-down': 'Switch_Down', 'switch-hunger': 'Switch_Hunger',
    'switch-thirsty': 'Switch_Thirsty', work: 'Work', pinch: 'Common', think: 'Common',
    music: 'Common', birthday: 'Common', levelup: 'Common',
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
    const commonFamily = { pinch: 'pinch', think: 'think', music: 'music', birthday: 'bday', levelup: 'levelup', startup: 'startup' }[prefix]
    let family = commonFamily ?? (type === 'Work' && state.activity ? appearance.activities.find((activity) => activity.id === state.activity)?.graph :
      prefix.startsWith('idle-') ? prefix.slice(5) : graphBindings.get(prefix))
    if (!family || phase === 'start') {
      const names = Object.keys(graphs)
      family = commonFamily ?? (type === 'Work' && state.activity ? appearance.activities.find((activity) => activity.id === state.activity).graph :
        prefix.startsWith('idle-') ? prefix.slice(5) : names[Math.floor(Math.random() * names.length)])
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
      if (paused) return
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
    if (paused || !ready) return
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
    const code = /[（(]([A-Z_]+)[）)]/.exec(text)?.[1]
    notice.textContent = i18n.isChinese ? text : `${t('failure')}${code ? ` (${code})` : ''}`
    notice.hidden = false
    runtime?.invalidateInteractionSurface?.()
    if (timeout <= 0) return
    noticeTimer = window.setTimeout(() => {
      notice.hidden = true
      runtime?.invalidateInteractionSurface?.()
    }, timeout)
  }

  // TRAE / GPT-6 / 模型 ID 无法确认：只以应用内 CSS 矩形定位气泡，长正文向下让位并保留滚动阅读。
  function layoutLocalBubble() {
    if (localBubble.hidden) return
    const appBox = app.getBoundingClientRect()
    const headBox = head.getBoundingClientRect()
    if (appBox.width <= 0 || appBox.height <= 0) return
    const scaleX = appBox.width / app.clientWidth, scaleY = appBox.height / app.clientHeight
    const anchorX = (headBox.left - appBox.left + headBox.width / 2) / scaleX
    const anchorY = (headBox.top - appBox.top + 8) / scaleY
    localBubble.style.left = `${Math.max(16, Math.min(app.clientWidth - localBubble.offsetWidth - 16, anchorX - localBubble.offsetWidth / 2))}px`
    localBubble.style.top = `${Math.max(16, Math.min(app.clientHeight - localBubble.offsetHeight - 16, anchorY - localBubble.offsetHeight - 16))}px`
    runtime?.invalidateInteractionSurface?.()
  }

  // TRAE / GPT-6 / 模型 ID 无法确认：宿主投影沿用宿主寿命，同一条消息更新布局时不重置选区与阅读位置。
  function renderBubble() {
    const text = bubbleMode === 'app' && hostBubble !== null ? hostBubble.text : localMessage
    if (localBubble.textContent !== (text ?? '')) {
      localBubble.textContent = text ?? ''
      localBubble.scrollTop = 0
    }
    localBubble.hidden = text === null
    layoutLocalBubble()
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
    updateSpeakButton()
    renderBubble()
  }

  function describeState() {
    if (paused) return t('paused')
    if (state.asleep) return t('sleeping')
    if (working) return i18n.activity(state.activity)
    if (dockedEdge) return t('hidden')
    if (activeState === 'walking') return t('walking')
    if (activeState === 'talking') return t('talking')
    return t('idle')
  }

  function render() {
    app.classList.toggle('is-sleeping', state.asleep)
    app.classList.toggle('is-ill', state.mode === 'ill')
    stateLabel.textContent = describeState()
  }

  function validatedState(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value) || value.version !== 3 ||
      !Object.hasOwn(behavior.modes, value.mode) || typeof value.asleep !== 'boolean' ||
      (value.activity !== null && !appearance.activities.some((activity) => activity.id === value.activity)) ||
      (value.asleep && value.activity !== null)) throw new TypeError('VPET_APPEARANCE_SNAPSHOT_UNSUPPORTED')
    return { version: 3, mode: value.mode, asleep: value.asleep, activity: value.activity }
  }

  function snapshot() {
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
      state = { ...DEFAULT_STATE }
      showNotice('浏览器预览模式：托管存储与宿主动作未连接', 5000)
      return
    }
    const stored = await runtime.storage.get(STORAGE_KEY)
    state = stored === undefined ? { ...DEFAULT_STATE } : validatedState(stored)
    working = state.activity !== null
  }

  function clearActionClasses() {
    clearFoodAnimation()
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
    if (raised || paused || !ready) return false
    normalCount = 0
    if ((name === 'is-head-pat' || name === 'is-body-pat') && touchAction?.name === name) {
      if (touchAction.phase === 'loop') touchAction.continue = true
      if (message) void showDialogue(message)
      return true
    }
    clearActionClasses()
    app.classList.add(name)
    activeState = name.replace('is-', '')
    const animationPrefix = {
      'is-head-pat': 'touch-head',
      'is-body-pat': 'touch-body',
      'is-happy': 'touch-body',
      'is-talking': 'say',
      'is-pinching': 'pinch',
      'is-thinking': 'think',
      'is-dancing': 'music',
      'is-birthday': 'birthday',
      'is-celebrating': 'levelup'
    }[name]
    if (animationPrefix) {
      const token = walkToken
      const action = { name, phase: 'start', continue: false }
      touchAction = action
      void (async () => {
        const single = actionSequence(animationPrefix)
        if (single !== null && actionSequence(`${animationPrefix}-start`) === null) {
          if (await playAnimationOnce(single) && token === walkToken) {
            touchAction = null
            app.classList.remove(name)
            playBaseAnimation()
            render()
          }
          return
        }
        if (!await playAnimationOnce(`${animationPrefix}-start`) || token !== walkToken) return
        if (actionSequence(`${animationPrefix}-loop`) !== null) {
          do {
            action.phase = 'loop'
            action.continue = false
            if (!await playAnimationOnce(`${animationPrefix}-loop`) || token !== walkToken) return
          } while (action.continue || (name === 'is-thinking' && chatStatus === 'thinking') ||
            (name === 'is-dancing' && musicPlayback.active && !speechPlayback.active) || (name === 'is-talking' && (speaking ||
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
    if (message) void showDialogue(message)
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
    layoutLocalBubble()
    if (!runtime?.setBubbleAnchor) return
    const headBox = head.getBoundingClientRect()
    const sceneBox = app.getBoundingClientRect()
    runtime.setBubbleAnchor({
      x: Math.max(0, Math.min(420, headBox.left - sceneBox.left + headBox.width / 2)),
      y: Math.max(0, Math.min(560, headBox.top - sceneBox.top + 8))
    })
  }

  function touchHead() {
    if (!ready || paused || suppressNextClick) return
    if (dockedEdge) {
      void exitSideHide('点击角色').catch((error) => showNotice(`侧挂回正失败（${runtimeErrorCode(error)}）`, 5000))
      return
    }
    applyTouchAttributes()
    setAction('is-head-pat', 1500, state.asleep ? 'sleepTouch' : 'head')
    render()
    scheduleSave()
  }

  function touchBody() {
    if (!ready || paused || suppressNextClick) return
    if (dockedEdge) {
      void exitSideHide('点击角色').catch((error) => showNotice(`侧挂回正失败（${runtimeErrorCode(error)}）`, 5000))
      return
    }
    applyTouchAttributes()
    setAction('is-body-pat', 1600, state.asleep ? 'sleepTouch' : 'body')
    render()
    scheduleSave()
  }

  function applyTouchAttributes() {
    normalCount = 0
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
    if (!ready || paused || raised || !point || !behavior.canRaise(originalPointer(point), behavior.modeFromState(state))) return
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
    void showDialogue('pickup')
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
    if (!ready || paused || event.buttons !== 0 || state.asleep || working || raised) return
    const bounds = pet.getBoundingClientRect()
    const point = { x: (event.clientX - bounds.left) * 500 / bounds.width, y: (event.clientY - bounds.top) * 500 / bounds.height }
    const zone = behavior.wave(lastStroke, point, performance.now(), activeState === 'idle',
      touchAction?.name === 'is-head-pat' ? 'head' : touchAction?.name === 'is-body-pat' ? 'body' : null)
    if (zone === 'head') touchHead()
    else if (zone === 'body') touchBody()
  }

  function toggleToolbar(event) {
    event.preventDefault()
    if (!ready || paused) return
    clearActionClasses()
    hideLocalMessage()
    panel.hidden = true
    toolbar.hidden = !toolbar.hidden
    runtime?.invalidateInteractionSurface?.()
  }

  function toggleSleep() {
    const wasAsleep = state.asleep
    state.asleep = !wasAsleep
    if (state.asleep) { working = false; state.activity = null }
    clearActionClasses()
    if (state.asleep) playAnimation('sleep-start', false, () => playAnimation('sleep-loop'))
    else playAnimation('sleep-end', false, () => playAnimation('default'))
    render()
    void showDialogue(state.asleep ? 'sleep' : 'wake')
    scheduleSave()
  }

  // TRAE / GPT-6 / model ID unavailable: menu activities are persistent visual loops, without stats or timers.
  function renderActivities() {
    activityList.replaceChildren()
    for (const activity of appearance.activities) {
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.activity = activity.id
      button.textContent = i18n.activity(activity.id)
      button.setAttribute('aria-pressed', String(state.activity === activity.id))
      activityList.append(button)
    }
  }

  function selectActivity(id) {
    if (!ready || paused) return
    const activity = appearance.activities.find((candidate) => candidate.id === id)
    if (!activity) throw new TypeError('VPET_UNKNOWN_ACTIVITY')
    const graph = window.VPET_ACTION_CATALOG.graphs.Work[activity.graph]
    if (!behavior.graphCandidates(graph, behavior.modeFromState(state), 'loop').length) {
      showNotice(t('unavailable'))
      return
    }
    state.asleep = false
    state.activity = id
    working = true
    clearActionClasses()
    panel.hidden = true
    render()
    void showDialogue('work')
    scheduleSave()
    runtime?.invalidateInteractionSurface()
  }

  function showProps(graph) {
    panel.hidden = false
    activityList.hidden = true
    propList.hidden = false
    propList.replaceChildren()
    for (const prop of appearance.props.filter((candidate) => candidate.graph.toLowerCase() === graph)) {
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.prop = prop.id
      const image = document.createElement('img')
      image.src = prop.icon
      image.alt = ''
      const label = document.createElement('span')
      label.textContent = prop.name
      button.append(image, label)
      propList.append(button)
    }
    runtime?.invalidateInteractionSurface()
  }

  function clearFoodAnimation() {
    window.clearTimeout(foodTimer)
    window.cancelAnimationFrame(foodFrame)
    foodTimer = 0
    foodFrame = 0
    foodImage.hidden = true
    frontImage.hidden = true
    backImage.hidden = true
    animationImage.hidden = false
  }

  // TRAE / GPT-6 / model ID unavailable: source FoodAnimation supplies back/prop/front layers and frame geometry.
  function playFood(prop) {
    if (!ready || paused || raised) return
    const graphs = window.VPET_ACTION_CATALOG.foodGraphs[prop.graph.toLowerCase()]
    const mode = behavior.modeName(behavior.modeFromState(state))
    const graph = graphs?.[mode]
    if (!graph) { showNotice(t('unavailable')); return }
    const selectLayer = (name) => {
      const candidates = behavior.graphCandidates(window.VPET_ACTION_CATALOG.graphs.Common[name], behavior.modeFromState(state), 'single')
      return candidates.length ? candidates[Math.floor(Math.random() * candidates.length)] : null
    }
    const back = selectLayer(graph.back), front = selectLayer(graph.front)
    if (!back && !front) { showNotice(t('unavailable')); return }
    clearActionClasses()
    const token = walkToken
    animationToken++
    window.clearTimeout(frameTimer)
    cancelAnimation?.()
    cancelAnimation = null
    animationImage.hidden = true
    panel.hidden = true
    activeState = prop.graph
    foodImage.src = prop.icon
    const start = performance.now()
    const duration = graph.frames.reduce((sum, frame) => sum + frame[0], 0)
    const paintLayer = (image, sequence, elapsed) => {
      image.hidden = sequence === null
      if (sequence === null) return
      const durations = animations[sequence]
      let index = 0, remaining = elapsed
      while (index < durations.length - 1 && remaining >= durations[index]) { remaining -= durations[index]; index++ }
      image.src = `assets/${sequence}-${String(index).padStart(3, '0')}-${durations[index]}.png`
    }
    const paint = () => {
      if (token !== walkToken || paused) return
      const elapsed = Math.min(performance.now() - start, duration)
      paintLayer(backImage, back, elapsed)
      paintLayer(frontImage, front, elapsed)
      let remaining = elapsed, index = 0
      while (index < graph.frames.length - 1 && remaining >= graph.frames[index][0]) { remaining -= graph.frames[index][0]; index++ }
      const frame = graph.frames[index]
      foodImage.hidden = frame.length === 1
      if (frame.length > 1) {
        const width = frame[3] * .84, angle = (frame[4] ?? 0) * Math.PI / 180
        const layoutOffset = width * (Math.abs(Math.cos(angle)) + Math.abs(Math.sin(angle)) - 1) / 2
        foodImage.style.left = `${frame[1] * .84 + layoutOffset}px`
        foodImage.style.top = `${frame[2] * .84 + layoutOffset}px`
        foodImage.style.width = `${width}px`
        foodImage.style.height = `${width}px`
        foodImage.style.transform = `rotate(${frame[4] ?? 0}deg)`
        foodImage.style.opacity = String(frame[5] ?? 1)
      }
      foodFrame = window.requestAnimationFrame(paint)
    }
    paint()
    void showDialogue(prop.graph.toLowerCase())
    foodTimer = window.setTimeout(() => {
      if (token !== walkToken) return
      clearFoodAnimation()
      playBaseAnimation()
      render()
    }, duration)
    runtime?.invalidateInteractionSurface()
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
    if (!placement || !runtime.permissions.includes('hostInteraction') || paused) return false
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
    void showDialogue('walk')
    runRandomMove(null, token).then((moved) => {
      if (!moved && token === walkToken) showLocalMessage(i18n.dialogue('moveUnavailable'))
    }).catch((error) => {
      clearActionClasses()
      showNotice(`桌面移动失败（${runtimeErrorCode(error)}）`, 5000)
    })
    render()
    scheduleSave()
  }

  function snack() {
    showProps('eat')
  }

  function drink() {
    showProps('drink')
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
      showLocalMessage(i18n.dialogue('climbUnavailable'))
      return
    }
    await runMoveGraph(available[Math.floor(Math.random() * available.length)])
  }

  function stopWork() {
    if (!working) return
    const sequence = actionSequence('work-end')
    working = false
    state.activity = null
    clearActionClasses()
    if (sequence) playAnimation(sequence, false, () => {
      app.classList.remove('is-working')
      activeState = 'idle'
      playBaseAnimation()
      render()
    })
    scheduleSave()
  }

  function toggleWork() {
    if (working) {
      stopWork()
      return
    }
    panel.hidden = false
    activityList.hidden = false
    propList.hidden = true
    renderActivities()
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

  function updateSpeakButton() {
    speakButton.disabled = speaking || speechPlayback.active || (bubbleMode === 'off' && !voiceEnabled)
  }

  // TRAE / GPT-6 / 模型 ID 无法确认：固定台词共用宿主 TTS、文字开关和冷却；抚摸不排队，语音不替换触发动作。
  async function showDialogue(event, preserveAction = true) {
    if (!ready || paused || !isVisible || speaking || speechPlayback.active || chatStatus === 'thinking' ||
      chatStatus === 'responding' || (bubbleMode === 'off' && !voiceEnabled)) return
    if (!runtime?.showHostMessage) {
      showNotice('浏览器预览中无法连接 Elya 消息与语音')
      return
    }
    const now = performance.now()
    if (now - lastHostMessageAt < runtime.protocol.limits.hostMessage.minIntervalMs) return
    lastHostMessageAt = now
    speaking = true
    eventSpeech = preserveAction
    if (!preserveAction) setAction('is-talking', 0)
    updateSpeakButton()
    try {
      const result = await runtime.showHostMessage({
        text: i18n.dialogue(event),
        presentation: voiceEnabled ? (bubbleMode === 'off' ? 'voice' : 'bubble-and-voice') : 'bubble'
      })
      if (!result.accepted) showNotice(`宿主消息未展示（${result.reason}）`)
    } catch (error) {
      showNotice(`宿主消息失败（${runtimeErrorCode(error)}）`, 5000)
    } finally {
      speaking = false
      if (!speechPlayback.active) eventSpeech = false
      updateSpeakButton()
      runtime?.invalidateInteractionSurface?.()
    }
  }

  async function hello() {
    await showDialogue('hello', false)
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
    void showDialogue('farewell')
  }

  function toolbarAction(event) {
    const button = event.target.closest('button[data-action]')
    if (!(button instanceof HTMLButtonElement) || !ready || paused) return
    const action = button.dataset.action
    if (action === 'status') {
      panel.hidden = !panel.hidden
      activityList.hidden = false
      propList.hidden = true
      renderActivities()
      render()
    } else if (action === 'snack') snack()
    else if (action === 'drink') drink()
    else if (action === 'walk') walk()
    else if (action === 'climb') void climb().catch((error) => showNotice(`攀爬失败（${runtimeErrorCode(error)}）`, 5000))
    else if (action === 'work') toggleWork()
    else if (action === 'gift') showProps('gift')
    else if (action === 'pinch') setAction('is-pinching', 0, 'pinch')
    else if (action === 'birthday') setAction('is-birthday', 0, 'birthday')
    else if (action === 'celebrate') setAction('is-celebrating', 0, 'celebrate')
    else if (action === 'dance') setAction('is-dancing', 0)
    else if (action === 'dock') void toggleDock().catch((error) => showNotice(`侧边停靠失败（${runtimeErrorCode(error)}）`, 5000))
    else if (action === 'sleep') toggleSleep()
    else if (action === 'hello') void hello()
    else if (action === 'chat') void openChat()
    else if (action === 'farewell') farewell()
    runtime?.invalidateInteractionSurface?.()
  }

  function react(event) {
    if (raised || paused || !ready) return
    const tag = String(event?.tag ?? '')
    if (tag === 'idle' || tag === 'neutral') clearActionClasses()
    else if (tag === 'think' || tag === 'curious' || tag === 'confused') setAction('is-thinking', 0)
    else if (tag === 'dance') setAction('is-dancing', 0)
    else if (['happy', 'excited', 'playful', 'relieved'].includes(tag)) setAction('is-happy', 1000)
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
      if (ready) render()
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
      paused = false
      app.classList.remove('is-paused')
      clearActionClasses()
      if (speechPlayback.active) setAction('is-talking', 0)
      else if (musicPlayback.active) setAction('is-dancing', 0)
      scheduleIdle()
    } else if (type === 'hidden' || type === 'paused') {
      isVisible = false
      paused = true
      window.clearTimeout(pointerDownAt)
      pointerDownAt = 0
      raised = false
      dragActive = false
      suppressNextClick = false
      runtime?.setDragAnchor(null)
      app.classList.remove('is-raised')
      app.classList.add('is-paused')
      window.clearTimeout(idleTimer)
      clearActionClasses()
      animationToken++
      window.clearTimeout(frameTimer)
      cancelAnimation?.()
      cancelAnimation = null
      render()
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
  activityList.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-activity]')
    if (button) selectActivity(button.dataset.activity)
  })
  propList.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-prop]')
    if (!button) return
    const prop = appearance.props.find((candidate) => candidate.id === button.dataset.prop)
    if (prop) playFood(prop)
  })
  document.querySelector('#mode-list').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-mode]')
    if (!button || !ready || paused) return
    state.mode = button.dataset.mode
    clearActionClasses()
    renderActivities()
    render()
    scheduleSave()
  })
  document.querySelector('#vpet-pinch-hit').addEventListener('pointerup', (event) => {
    if (event.button === 0 && ready && !paused) setAction('is-pinching', 0, 'pinch')
  })
  document.querySelector('#vpet-pinch-hit').addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setAction('is-pinching', 0, 'pinch') }
  })
  closePanel.addEventListener('click', () => {
    panel.hidden = true
    runtime?.invalidateInteractionSurface?.()
  })
  // TRAE / GPT-6 / 模型 ID 无法确认：滚动条和拖动选字不触发关闭；普通点击仍可关闭当前消息。
  localBubble.addEventListener('pointerdown', (event) => {
    bubblePointer = { x: event.clientX, y: event.clientY, scrollTop: localBubble.scrollTop }
  })
  localBubble.addEventListener('click', (event) => {
    if (window.getSelection()?.toString().trim()) return
    if (!bubblePointer || Math.hypot(event.clientX - bubblePointer.x, event.clientY - bubblePointer.y) > 4 ||
      localBubble.scrollTop !== bubblePointer.scrollTop) return
    const bounds = localBubble.getBoundingClientRect()
    const scrollbarWidth = localBubble.offsetWidth - localBubble.clientWidth - 4
    if (scrollbarWidth > 0 && event.clientX >= bounds.right - (scrollbarWidth + 2) * bounds.width / localBubble.offsetWidth) return
    if (bubbleMode === 'app' && hostBubble !== null) runtime.dismissHostBubble(hostBubble.messageId)
    else hideLocalMessage()
  })
  const bubbleResizeObserver = new ResizeObserver(layoutLocalBubble)
  for (const element of [app, head, localBubble]) bubbleResizeObserver.observe(element)
  document.addEventListener('pointerdown', (event) => {
    if (!toolbar.hidden && !toolbar.contains(event.target) && !scene.contains(event.target)) {
      toolbar.hidden = true
      panel.hidden = true
      runtime?.invalidateInteractionSurface?.()
    }
  })

  if (runtime) {
    runtime.onLocaleChange((locale) => {
      i18n.setLocale(locale)
      if (ready) { renderActivities(); render() }
      runtime.invalidateInteractionSurface()
    })
    runtime.onPermissionsChange((permissions) => {
      for (const button of toolbar.querySelectorAll('[data-action]')) {
        if (['walk', 'climb', 'dock'].includes(button.dataset.action)) button.disabled = !permissions.includes('hostInteraction')
        else if (button.dataset.action === 'chat') button.disabled = !permissions.includes('hostInteraction')
      }
      if (!permissions.includes('hostInteraction')) {
        hostMotionActive = false
        dockedEdge = null
        sideRiseActive = false
        app.classList.remove('is-docked')
        if (ready) clearActionClasses()
      }
      if (ready && permissions.includes('hostInteraction')) {
        runtime.placement.setBounds({ x: 0, y: 112, width: 420, height: 420 })
          .catch((error) => showNotice(`位置区域更新失败（${runtimeErrorCode(error)}）`, 5000))
      }
    })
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
      if (status === 'thinking' || status === 'responding') eventSpeech = false
      if (status === 'thinking') setAction('is-thinking', 0)
      else if (status === 'responding' && touchAction?.name !== 'is-talking') setAction('is-talking', 0)
    })
    runtime.onSpeechPlayback((playback) => {
      speechPlayback = playback
      if (playback.active && !eventSpeech && touchAction?.name !== 'is-talking') setAction('is-talking', 0)
      if (!playback.active && !speaking) eventSpeech = false
      updateSpeakButton()
    })
    runtime.onMusicPlayback((playback) => {
      musicPlayback = playback
      if (playback.active && !speechPlayback.active && touchAction?.name !== 'is-dancing') setAction('is-dancing', 0)
    })
    runtime.onDispose?.(() => {
      bubbleResizeObserver.disconnect()
      window.clearTimeout(idleTimer)
      ready = false
      runtime.setDragAnchor(null)
      hostMotionActive = false
      clearActionClasses()
      animationToken++
      window.clearTimeout(frameTimer)
      cancelAnimation?.()
      cancelAnimation = null
      return persist().catch((error) => showNotice(`状态保存失败（${runtimeErrorCode(error)}）`, 5000))
    })
  }

  async function initialize() {
    if (runtime) {
      await runtime.whenReady()
      i18n.setLocale(runtime.locale)
      if (runtime.permissions.includes('hostInteraction')) await runtime.placement.setBounds({ x: 0, y: 112, width: 420, height: 420 })
    }
    else i18n.setLocale('zh-CN')
    await restore()
  }

  initialize().then(() => {
    ready = true
    app.classList.remove('is-restoring')
    render()
    renderActivities()
    if (!paused) playAnimation('startup', false, playBaseAnimation)
    updateBubbleAnchor()
    runtime?.invalidateInteractionSurface?.()
    scheduleIdle()
  }).catch((error) => {
    app.classList.remove('is-restoring')
    showNotice(`状态读取失败（${runtimeErrorCode(error)}），互动已停用`, 0)
  })
})()
