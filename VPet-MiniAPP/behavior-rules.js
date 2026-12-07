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

  const modes = Object.freeze({ happy: 2, normal: 4, poor: 8 })

  const moves = Object.freeze([
    Object.freeze({ id: 'climb-left-up', graph: 'climb-left', modeType: 14, locate: 'left', locateLength: 145, triggerType: 65, trigger: { left: 100, top: 200 }, checkType: 64, check: { top: 100 }, speedX: 0, speedY: -10, interval: 125, distance: 7 }),
    Object.freeze({ id: 'climb-left-down', graph: 'climb-left', modeType: 14, locate: 'left', locateLength: 145, triggerType: 129, trigger: { left: 100, bottom: 200 }, checkType: 128, check: { bottom: 100 }, speedX: 0, speedY: 10, interval: 125, distance: 7 }),
    Object.freeze({ id: 'climb-right-up', graph: 'climb-right', modeType: 14, locate: 'right', locateLength: 185, triggerType: 66, trigger: { right: 100, top: 200 }, checkType: 64, check: { top: 100 }, speedX: 0, speedY: -10, interval: 125, distance: 7 }),
    Object.freeze({ id: 'climb-right-down', graph: 'climb-right', modeType: 14, locate: 'right', locateLength: 185, triggerType: 130, trigger: { right: 100, bottom: 200 }, checkType: 128, check: { bottom: 100 }, speedX: 0, speedY: 10, interval: 125, distance: 7 }),
    Object.freeze({ id: 'walk-left', graph: 'walk-left', modeType: 12, locate: null, locateLength: 0, triggerType: 16, trigger: { left: 200 }, checkType: 16, check: { left: 100 }, speedX: -14, speedY: 0, interval: 125, distance: 7 }),
    Object.freeze({ id: 'walk-right', graph: 'walk-right', modeType: 12, locate: null, locateLength: 0, triggerType: 32, trigger: { right: 200 }, checkType: 32, check: { right: 100 }, speedX: 14, speedY: 0, interval: 125, distance: 7 })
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
    if (state.mood >= 80 && state.energy >= 35 && state.fullness >= 30 && state.hydration >= 30) return modes.happy
    if (state.mood < 35 || state.energy < 25 || state.fullness < 25 || state.hydration < 25) return modes.poor
    return modes.normal
  }

  function triggered(move, placement, mode) {
    return (move.modeType & mode) !== 0 && passes(move.triggerType, move.trigger, placement.edgeDistances)
  }

  function checked(move, placement) {
    return passes(move.checkType, move.check, placement.edgeDistances)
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

  window.VPET_BEHAVIOR_RULES = Object.freeze({ direction, modes, moves, modeFromState, triggered, checked, availableMoves, sideHideEdge, shouldContinue })
})()
