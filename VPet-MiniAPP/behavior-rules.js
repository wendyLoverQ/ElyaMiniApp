(() => {
  'use strict'

  const direction = Object.freeze({
    left: 1,
    right: 2,
    top: 4,
    bottom: 8,
    leftGreater: 16,
    rightGreater: 32,
    topGreater: 64,
    bottomGreater: 128
  })

  const modes = Object.freeze({ happy: 2, normal: 4, poor: 8, ill: 16 })

  const moves = Object.freeze([
    Object.freeze({ id: 'climb-left-up', graph: 'climb-left', modeType: 14, locate: 'left', locateLength: 145, triggerType: 65, trigger: { left: 100, top: 200 }, checkType: 64, check: { top: 100 }, speedX: 0, speedY: -10, interval: 125, distance: 7 }),
    Object.freeze({ id: 'climb-left-down', graph: 'climb-left', modeType: 14, locate: 'left', locateLength: 145, triggerType: 129, trigger: { left: 100, bottom: 200 }, checkType: 128, check: { bottom: 100 }, speedX: 0, speedY: 10, interval: 125, distance: 7 }),
    Object.freeze({ id: 'climb-right-up', graph: 'climb-right', modeType: 14, locate: 'right', locateLength: 185, triggerType: 66, trigger: { right: 100, top: 200 }, checkType: 64, check: { top: 100 }, speedX: 0, speedY: -10, interval: 125, distance: 7 }),
    Object.freeze({ id: 'climb-right-down', graph: 'climb-right', modeType: 14, locate: 'right', locateLength: 185, triggerType: 130, trigger: { right: 100, bottom: 200 }, checkType: 128, check: { bottom: 100 }, speedX: 0, speedY: 10, interval: 125, distance: 7 }),
    Object.freeze({ id: 'climb-top-left', graph: 'climb-top-left', modeType: 14, locate: 'top', locateLength: 150, triggerType: 20, trigger: { top: 100, left: 200 }, checkType: 16, check: { left: 100 }, speedX: -8, speedY: 0, interval: 125, distance: 10 }),
    Object.freeze({ id: 'climb-top-right', graph: 'climb-top-right', modeType: 14, locate: 'top', locateLength: 150, triggerType: 36, trigger: { top: 100, right: 200 }, checkType: 32, check: { right: 100 }, speedX: 8, speedY: 0, interval: 125, distance: 10 }),
    Object.freeze({ id: 'fall-left', graph: 'fall-left', modeType: 14, locate: null, locateLength: 0, triggerType: 144, trigger: { bottom: 200, left: 200 }, checkType: 144, check: { bottom: 100, left: 100 }, speedX: -14, speedY: 10, interval: 125, distance: 7 }),
    Object.freeze({ id: 'fall-right', graph: 'fall-right', modeType: 14, locate: null, locateLength: 0, triggerType: 160, trigger: { bottom: 200, right: 200 }, checkType: 160, check: { bottom: 100, right: 100 }, speedX: 14, speedY: 10, interval: 125, distance: 7 }),
    Object.freeze({ id: 'walk-left', graph: 'walk-left', modeType: 12, locate: null, locateLength: 0, triggerType: 16, trigger: { left: 200 }, checkType: 16, check: { left: 100 }, speedX: -14, speedY: 0, interval: 125, distance: 7 }),
    Object.freeze({ id: 'walk-right', graph: 'walk-right', modeType: 12, locate: null, locateLength: 0, triggerType: 32, trigger: { right: 200 }, checkType: 32, check: { right: 100 }, speedX: 14, speedY: 0, interval: 125, distance: 7 }),
    Object.freeze({ id: 'walk-left-faster', graph: 'walk-left-faster', modeType: 2, locate: null, locateLength: 0, triggerType: 16, trigger: { left: 200 }, checkType: 16, check: { left: 100 }, speedX: -20, speedY: 0, interval: 125, distance: 5 }),
    Object.freeze({ id: 'walk-left-slow', graph: 'walk-left-slow', modeType: 8, locate: null, locateLength: 0, triggerType: 16, trigger: { left: 200 }, checkType: 16, check: { left: 100 }, speedX: -10, speedY: 0, interval: 125, distance: 5 }),
    Object.freeze({ id: 'walk-right-faster', graph: 'walk-right-faster', modeType: 2, locate: null, locateLength: 0, triggerType: 32, trigger: { right: 200 }, checkType: 32, check: { right: 100 }, speedX: 20, speedY: 0, interval: 125, distance: 5 }),
    Object.freeze({ id: 'walk-right-slow', graph: 'walk-right-slow', modeType: 8, locate: null, locateLength: 0, triggerType: 32, trigger: { right: 200 }, checkType: 32, check: { right: 100 }, speedX: 10, speedY: 0, interval: 125, distance: 5 }),
    Object.freeze({ id: 'crawl-left', graph: 'crawl-left', modeType: 14, locate: null, locateLength: 0, triggerType: 16, trigger: { left: 200 }, checkType: 16, check: { left: 100 }, speedX: -10, speedY: 0, interval: 125, distance: 8 }),
    Object.freeze({ id: 'crawl-right', graph: 'crawl-right', modeType: 14, locate: null, locateLength: 0, triggerType: 32, trigger: { right: 200 }, checkType: 32, check: { right: 100 }, speedX: 10, speedY: 0, interval: 125, distance: 8 })
  ])

  function passes(type, limits, edges) {
    if (type === 0) return true
    if ((type & direction.left) !== 0 && edges.left > limits.left) return false
    if ((type & direction.right) !== 0 && edges.right > limits.right) return false
    if ((type & direction.top) !== 0 && edges.top > limits.top) return false
    if ((type & direction.bottom) !== 0 && edges.bottom > limits.bottom) return false
    if ((type & direction.leftGreater) !== 0 && edges.left < limits.left) return false
    if ((type & direction.rightGreater) !== 0 && edges.right < limits.right) return false
    if ((type & direction.topGreater) !== 0 && edges.top < limits.top) return false
    if ((type & direction.bottomGreater) !== 0 && edges.bottom < limits.bottom) return false
    return true
  }

  function modeFromState(state) {
    const healthThreshold = 60 - (state.mood >= 80 ? 12 : 0) - (state.affection >= 80 ? 12 : state.affection >= 40 ? 6 : 0)
    if (state.health <= healthThreshold / 2) return modes.ill
    if (state.health <= healthThreshold) return modes.poor
    const feelingThreshold = .90 - (state.affection >= 80 ? .20 : state.affection >= 40 ? .10 : 0)
    if (state.mood / 100 >= feelingThreshold) return modes.happy
    if (state.mood / 100 <= feelingThreshold / 2) return modes.poor
    return modes.normal
  }

  // TRAE / GPT-6 / model ID unavailable: independently audited MainLogic.FunctionSpend needs/health subset.
  function advanceState(state, timePass, now, working, random = Math.random) {
    const clamp = (value) => Math.max(0, Math.min(100, value))
    const add = (key, value) => { state[key] = clamp(state[key] + value) }
    const needs = (key, value) => {
      const debt = Math.min(0, state[key] + value)
      add(key, value)
      add('affection', debt / 2)
    }
    const freeMinutes = Math.max(0, now - state.lastInteractionAt) / 60000
    const moodDrop = freeMinutes < 1 ? 0 : Math.min(Math.sqrt(freeMinutes) * timePass / 4, 100 / 800)
    if (state.asleep) {
      add('energy', timePass * 2)
      add('fullness', timePass)
      if (state.fullness <= 25) add('fullness', timePass)
      else if (state.fullness >= 75) add('health', timePass * 2)
      add('hydration', timePass)
      if (state.hydration >= 25) add('hydration', timePass)
      else if (state.hydration >= 75) add('health', timePass * 2)
      state.lastInteractionAt = now
    } else if (working) {
      let food = timePass, drink = timePass, health = -2
      if (state.energy > 25 + food * .3 + drink * .3) {
        add('energy', -(food + drink) * .3)
        food *= .7
        drink *= .7
      }
      for (const [key, need] of [['fullness', food], ['hydration', drink]]) {
        if (state[key] <= 25) {
          needs(key, -need / 2)
          if (state.energy >= need) add('energy', -need)
          health -= 2
        } else {
          needs(key, -need)
          if (state[key] >= 60) health += 1 + Math.floor(random() * 2)
        }
      }
      if (health > 0) add('health', health * timePass)
      needs('mood', -moodDrop)
    } else {
      let health = -2
      for (const key of ['fullness', 'hydration']) {
        if (state[key] >= 50) {
          needs(key, -timePass)
          add('energy', timePass)
          if (state[key] >= 75) health += 1 + Math.floor(random() * 2)
        } else if (state[key] <= 25) {
          add('health', -random() * timePass)
          health -= 2
        }
      }
      if (health > 0) add('health', health * timePass)
      needs('fullness', -timePass)
      needs('hydration', -timePass)
      needs('mood', -moodDrop)
    }
    if (state.mood >= 75) {
      if (state.mood >= 90) add('affection', timePass)
      add('health', timePass)
    } else if (state.mood <= 25) add('affection', -timePass)
    state.updatedAt = now
  }

  function modeName(mode) {
    return Object.keys(modes).find((name) => modes[name] === mode)
  }

  // TRAE / GPT-6 / model ID unavailable: original GraphCore state-priority selection, without protocol/data adaptation.
  function graphCandidates(graph, mode, phase, findList = false) {
    if (!graph) return []
    const order = ['happy', 'normal', 'poor', 'ill']
    const index = order.indexOf(modeName(mode))
    const exact = graph[order[index]]?.[phase] ?? []
    if (exact.length) return exact
    if (mode === modes.ill && !findList) return []
    if (index + 1 < 3 && graph[order[index + 1]]?.[phase]?.length) return graph[order[index + 1]][phase]
    if (index - 1 >= (findList ? 0 : 1) && graph[order[index - 1]]?.[phase]?.length) return graph[order[index - 1]][phase]
    return order.filter((name) => findList || name !== 'ill').flatMap((name) => graph[name]?.[phase] ?? [])
  }

  function idleRoll(count, working, random = Math.random) {
    const range = Math.max(20, 200 - count)
    return Math.floor(random() * (working ? 2 * range + 20 : range))
  }

  function raisePoint(mode) {
    return mode === modes.ill ? { x: 225, y: 115 } : { x: 290, y: 128 }
  }

  function canRaise(point, mode) {
    const top = mode === modes.ill ? 200 : 50
    const height = mode === modes.ill ? 300 : 200
    return point.x >= 0 && point.x <= 500 && point.y >= top && point.y <= top + height
  }

  // TRAE / GPT-6 / model ID unavailable: original two-second, left/right alternation counter in 500-unit coordinates.
  function wave(previous, point, now, idle, matchingTouch) {
    if (now - previous.at > 2000) Object.assign(previous, { count: 0, switches: 0, left: null, head: null })
    previous.at = now
    const head = point.y < 200
    if (previous.head !== null && previous.head !== head) {
      if (previous.switches++ > 150) previous.at = -Infinity
      return null
    }
    previous.head = head
    let active = false
    if (point.x < 200 && previous.left !== true) { previous.left = true; active = true }
    if (point.x > 300 && previous.left !== false) { previous.left = false; active = true }
    if (active && previous.count++ > 4 && (previous.count >= 10 || idle || matchingTouch === (head ? 'head' : 'body'))) return head ? 'head' : 'body'
    return null
  }

  function positionOutside(placement) {
    const edges = placement.edgeDistances
    return (edges.top < -.25 * placement.height && edges.bottom < placement.workArea.height) ||
      (edges.bottom < -.25 * placement.height && edges.top < placement.workArea.height) ||
      (edges.left < -.25 * placement.width && edges.right < placement.workArea.width) ||
      (edges.right < -.25 * placement.width && edges.left < placement.workArea.width)
  }

  function resetDelta(placement) {
    const edges = placement.edgeDistances
    let x = 0, y = 0
    if (edges.top < -.25 * placement.height && edges.bottom < placement.workArea.height) y = -edges.top
    else if (edges.bottom < -.25 * placement.height && edges.top < placement.workArea.height) y = edges.bottom
    if (edges.left < -.25 * placement.width && edges.right < placement.workArea.width) x = -edges.left
    else if (edges.right < -.25 * placement.width && edges.left < placement.workArea.width) x = edges.right
    return { x, y }
  }

  function originalEdges(placement) {
    const zoom = placement.width / 500
    return Object.fromEntries(Object.entries(placement.edgeDistances).map(([edge, distance]) => [edge, distance / zoom]))
  }

  function triggered(move, placement, mode) {
    return (move.modeType & mode) !== 0 && passes(move.triggerType, move.trigger, originalEdges(placement))
  }

  function checked(move, placement) {
    return passes(move.checkType, move.check, originalEdges(placement))
  }

  function availableMoves(placement, mode) {
    return moves.filter((move) => triggered(move, placement, mode))
  }

  function sideHideEdge(placement, threshold) {
    if (placement.edgeDistances.left < -threshold) return 'left'
    if (placement.edgeDistances.right < -threshold) return 'right'
    return null
  }

  function shouldContinue(distance, walkLength, randomValue) {
    if (walkLength <= 0) return true
    return Math.floor(randomValue * walkLength) < distance
  }

  // TRAE / GPT-6 / 模型 ID 无法确认：对应 GraphHelper.Move.GetCompatibilityMove 的同向/反向评分。
  function compatibleMoves(previous, placement, mode) {
    return availableMoves(placement, mode).filter((move) => {
      let score = 0
      for (const axis of ['speedX', 'speedY']) {
        if (previous[axis] !== 0 && move[axis] !== 0) score += Math.sign(previous[axis]) === Math.sign(move[axis]) ? 1 : -1
      }
      return score >= 0
    })
  }

  window.VPET_BEHAVIOR_RULES = Object.freeze({
    direction, modes, moves, modeFromState, modeName, advanceState, graphCandidates, idleRoll,
    raisePoint, canRaise, wave, positionOutside, resetDelta,
    triggered, checked, availableMoves, compatibleMoves, sideHideEdge, shouldContinue
  })
})()
