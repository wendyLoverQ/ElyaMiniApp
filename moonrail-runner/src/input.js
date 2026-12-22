// 月轨跑酷 · 指针归属、单次动作与拖动后的点击抑制。
// 编写：TRAE / GPT-6 / 模型 ID 无法确认
export class Input {
  constructor(stage, { canPlay, action, unlock }) {
    this.stage = stage;
    this.canPlay = canPlay;
    this.action = action;
    this.unlock = unlock;
    this.swipe = null;
    this.presses = new Map();
    this.clicks = new Map();
    this.events = new AbortController();
    const listen = (node, type, handler, capture = false) => {
      node.addEventListener(type, handler, { capture, signal: this.events.signal });
    };

    listen(document, 'keydown', (event) => {
      if (event.repeat && (event.key === 'Enter' || event.key === ' ') && event.target.closest?.('button')) {
        event.preventDefault();
      }
    }, true);
    listen(document, 'pointerdown', (event) => {
      for (const [id, press] of this.clicks) if (press.ended) this.clicks.delete(id);
      const target = event.target.closest?.('button, #sheetBackdrop');
      if (event.button !== 0 || event.defaultPrevented || !target) return;
      this.unlock();
      this.clicks.set(event.pointerId, {
        target, x: event.clientX, y: event.clientY, ended: false,
        moved: !event.isPrimary && !target.classList.contains('game-btn'),
      });
    }, true);
    listen(document, 'pointermove', (event) => this.trackClick(event), true);
    listen(document, 'pointerup', (event) => {
      this.trackClick(event);
      const press = this.clicks.get(event.pointerId);
      if (press) press.ended = true;
    }, true);
    listen(document, 'pointercancel', (event) => this.clicks.delete(event.pointerId), true);
    listen(document, 'click', (event) => {
      const target = event.target.closest?.('button, #sheetBackdrop');
      if (!target || event.detail === 0) return;
      const press = this.clicks.get(event.pointerId);
      this.clicks.delete(event.pointerId);
      if (!press || !press.ended || press.moved || press.target !== target ||
          target.closest('[hidden], [inert]') || target.disabled) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);

    listen(stage, 'pointerdown', (event) => {
      if (event.button !== 0 || event.defaultPrevented || !this.canPlay() || this.swipe) return;
      event.preventDefault();
      this.unlock();
      stage.setPointerCapture(event.pointerId);
      this.swipe = { pointerId: event.pointerId, ...this.point(event), used: false };
    });
    listen(stage, 'pointermove', (event) => {
      if (event.buttons === 0) this.endSwipe(event.pointerId);
      else this.moveSwipe(event);
    });
    listen(stage, 'pointerup', (event) => {
      this.moveSwipe(event);
      this.endSwipe(event.pointerId);
    });
    listen(stage, 'pointercancel', (event) => this.endSwipe(event.pointerId));
    listen(stage, 'lostpointercapture', (event) => this.endSwipe(event.pointerId));

    for (const [id, name] of [['laneLeft', 'left'], ['laneRight', 'right'], ['jumpBtn', 'jump'], ['slideBtn', 'slide']]) {
      const node = document.getElementById(id);
      listen(node, 'pointerdown', (event) => {
        if (event.button !== 0 || event.defaultPrevented || !this.canPlay()) return;
        event.preventDefault();
        node.setPointerCapture(event.pointerId);
        const alreadyPressed = [...this.presses.values()].some((press) => press.node === node);
        this.presses.set(event.pointerId, { node, inside: true });
        this.paintPressed(node);
        if (!alreadyPressed) this.action(name);
      });
      listen(node, 'pointermove', (event) => {
        const press = this.presses.get(event.pointerId);
        if (!press || press.node !== node) return;
        if (event.buttons === 0) {
          this.endPress(event.pointerId);
          return;
        }
        const rect = node.getBoundingClientRect();
        press.inside = event.clientX >= rect.left && event.clientX <= rect.right &&
          event.clientY >= rect.top && event.clientY <= rect.bottom;
        this.paintPressed(node);
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        listen(node, type, (event) => this.endPress(event.pointerId));
      }
      listen(node, 'pointerleave', (event) => {
        if (!node.hasPointerCapture(event.pointerId)) this.endPress(event.pointerId);
      });
      listen(node, 'click', (event) => {
        event.preventDefault();
        if (event.detail === 0 && this.canPlay()) this.action(name);
      });
    }
  }

  trackClick(event) {
    const press = this.clicks.get(event.pointerId);
    if (!press) return;
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) >= 10) press.moved = true;
  }

  point(event) {
    const rect = this.stage.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * this.stage.clientWidth / rect.width,
      y: (event.clientY - rect.top) * this.stage.clientHeight / rect.height,
    };
  }

  moveSwipe(event) {
    const swipe = this.swipe;
    if (!swipe || swipe.pointerId !== event.pointerId || swipe.used || !this.canPlay()) return;
    const point = this.point(event);
    const dx = point.x - swipe.x;
    const dy = point.y - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    swipe.used = true;
    this.action(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'slide' : 'jump'));
  }

  endSwipe(pointerId) {
    if (!this.swipe || this.swipe.pointerId !== pointerId) return;
    this.swipe = null;
    if (this.stage.hasPointerCapture(pointerId)) this.stage.releasePointerCapture(pointerId);
  }

  paintPressed(node) {
    node.classList.toggle('is-down', [...this.presses.values()].some((press) => press.node === node && press.inside));
  }

  endPress(pointerId) {
    const press = this.presses.get(pointerId);
    if (!press) return;
    this.presses.delete(pointerId);
    this.paintPressed(press.node);
    if (press.node.hasPointerCapture(pointerId)) press.node.releasePointerCapture(pointerId);
  }

  reset() {
    if (this.swipe) this.endSwipe(this.swipe.pointerId);
    for (const pointerId of this.presses.keys()) this.endPress(pointerId);
    this.clicks.clear();
  }

  destroy() {
    this.reset();
    this.events.abort();
  }
}
