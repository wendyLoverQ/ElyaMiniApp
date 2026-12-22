// 月轨跑酷 · DOM 界面（首页、委托、成长、记录、暂停、结算、倒计时）
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
import {
  MISSION_TYPES,
  SKINS,
  UPGRADES,
  formatNumber,
  levelInfo,
  magnetDuration,
  shardValue,
  shieldDuration,
} from './config.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (tag === 'button') {
    node.dataset.elyaHit = 'interactive';
    node.dataset.elyaHostGestures = '';
  }
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function setText(node, value) {
  if (node && node.textContent !== value) node.textContent = value;
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return `${total} 秒`;
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  if (minutes < 60) return `${minutes} 分 ${rest} 秒`;
  return `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分`;
}

export class Ui {
  constructor(handlers) {
    this.handlers = handlers;
    this.app = document.getElementById('app');
    this.bootScreen = document.getElementById('bootScreen');
    this.bootText = document.getElementById('bootText');
    this.bootRetry = document.getElementById('bootRetry');
    this.menuScreen = document.getElementById('menuScreen');
    this.pauseScreen = document.getElementById('pauseScreen');
    this.resultsScreen = document.getElementById('resultsScreen');
    this.hudMeters = document.getElementById('hudMeters');
    this.powerChips = document.getElementById('powerChips');
    this.comboBadge = document.getElementById('comboBadge');
    this.comboValue = document.getElementById('comboValue');
    this.comboMult = document.getElementById('comboMult');
    this.speedFlag = document.getElementById('speedFlag');
    this.speedValue = document.getElementById('speedValue');
    this.controls = document.getElementById('controls');
    this.pauseBtn = document.getElementById('pauseBtn');
    this.chipShield = document.getElementById('chipShield');
    this.chipShieldTime = document.getElementById('chipShieldTime');
    this.chipMagnet = document.getElementById('chipMagnet');
    this.chipMagnetTime = document.getElementById('chipMagnetTime');
    this.hudDistance = document.getElementById('hudDistance');
    this.hudShards = document.getElementById('hudShards');
    this.hudScore = document.getElementById('hudScore');
    this.countdown = document.getElementById('countdown');
    this.countdownText = document.getElementById('countdownText');
    this.toastNode = document.getElementById('toast');
    this.sheet = document.getElementById('sheet');
    this.sheetBackdrop = document.getElementById('sheetBackdrop');
    this.sheetTitle = document.getElementById('sheetTitle');
    this.sheetEyebrow = document.getElementById('sheetEyebrow');
    this.sheetBody = document.getElementById('sheetBody');
    this.sheetKind = null;
    this.lastToast = 0;
    this.hudClock = 0;
    this.timeouts = new Set();
    this.returnFocus = null;
    this.events = new AbortController();
    this.wire();
  }

  wire() {
    const on = (id, fn) => {
      const node = document.getElementById(id);
      if (node) node.addEventListener('click', fn, { signal: this.events.signal });
    };
    on('startBtn', () => this.handlers.start());
    on('briefOpen', () => this.handlers.openSheet('missions'));
    on('navMissions', () => this.handlers.openSheet('missions'));
    on('navGrowth', () => this.handlers.openSheet('growth'));
    on('navRecords', () => this.handlers.openSheet('records'));
    on('pauseBtn', () => this.handlers.pause());
    on('resumeBtn', () => this.handlers.resume());
    on('restartBtn', () => this.handlers.restart());
    on('quitBtn', () => this.handlers.endRun());
    on('retryBtn', () => this.handlers.start());
    on('resultMissionsBtn', () => this.handlers.openSheet('missions'));
    on('resultHomeBtn', () => this.handlers.toMenu());
    on('sheetClose', () => this.closeSheet());
    on('sheetBackdrop', () => this.closeSheet());
    on('menuStatusRetry', () => this.handlers.retrySave());
    on('bootRetry', () => this.handlers.retryBoot());
    document.addEventListener('keydown', (event) => {
      if (!this.sheetKind) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        this.closeSheet();
      } else if (event.key === 'Tab') {
        const buttons = [...this.sheet.querySelectorAll('button:not(:disabled)')];
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (event.shiftKey && (document.activeElement === first || !this.sheet.contains(document.activeElement))) {
          event.preventDefault();
          last?.focus({ preventScroll: true });
        } else if (!event.shiftKey && (document.activeElement === last || !this.sheet.contains(document.activeElement))) {
          event.preventDefault();
          first?.focus({ preventScroll: true });
        }
      }
    }, { signal: this.events.signal });
  }

  setMode(mode) {
    this.handlers.resetInput();
    this.app.dataset.mode = mode;
    this.bootScreen.hidden = mode !== 'boot';
    this.menuScreen.hidden = mode !== 'menu';
    this.pauseScreen.hidden = mode !== 'paused';
    this.resultsScreen.hidden = mode !== 'results';
    const hudVisible = mode === 'playing' || mode === 'crashing';
    this.hudMeters.hidden = !hudVisible;
    this.powerChips.hidden = !hudVisible;
    this.controls.hidden = mode !== 'playing';
    this.pauseBtn.hidden = !hudVisible;
    if (!hudVisible) {
      this.comboBadge.hidden = true;
      this.speedFlag.hidden = true;
    }
    if (mode === 'menu' || mode === 'boot') this.closeSheet();
    this.syncModalState();
  }

  setBoot(text, canRetry = false) {
    this.bootScreen.hidden = false;
    setText(this.bootText, text);
    this.bootRetry.hidden = !canRetry;
  }

  setBootError(text) {
    this.app.dataset.mode = 'boot';
    this.bootScreen.hidden = false;
    setText(this.bootText, text);
    this.bootRetry.hidden = false;
  }

  hideBoot() {
    this.bootScreen.hidden = true;
  }

  updateHud(run, now) {
    if (now - this.hudClock < 80) return;
    this.hudClock = now;
    setText(this.hudDistance, formatNumber(run.distance));
    setText(this.hudShards, formatNumber(run.shards * run.shardValue));
    setText(this.hudScore, formatNumber(run.score));
    const speed = Math.round(run.speed * 3.6);
    setText(this.speedValue, String(speed));
    this.speedFlag.hidden = false;

    if (run.combo >= 2) {
      this.comboBadge.hidden = false;
      setText(this.comboValue, String(run.combo));
      setText(this.comboMult, `×${(1 + Math.min(run.combo, 40) * 0.05).toFixed(1)}`);
      this.comboBadge.style.opacity = run.comboFlash > 0 ? '1' : '0.82';
    } else {
      this.comboBadge.hidden = true;
    }

    if (run.shieldT > 0) {
      this.chipShield.hidden = false;
      setText(this.chipShieldTime, run.shieldT.toFixed(1));
    } else {
      this.chipShield.hidden = true;
    }
    if (run.magnetT > 0) {
      this.chipMagnet.hidden = false;
      setText(this.chipMagnetTime, run.magnetT.toFixed(1));
    } else {
      this.chipMagnet.hidden = true;
    }
  }

  renderMenu(profile) {
    const info = levelInfo(profile.xp);
    setText(document.getElementById('menuBestDistance'), formatNumber(profile.records.bestDistance));
    setText(document.getElementById('menuBestScore'), formatNumber(profile.records.bestScore));
    setText(document.getElementById('menuLevel'), String(info.level));
    setText(document.getElementById('menuLevelName'), info.name);
    setText(document.getElementById('menuCoins'), formatNumber(profile.coins));
    setText(document.getElementById('menuXpText'), `${formatNumber(info.into)} / ${formatNumber(info.need)} XP`);
    setText(document.getElementById('menuRunsText'), `共 ${formatNumber(profile.records.totalRuns)} 次奔跑`);
    document.getElementById('menuLevelBar').style.width = `${Math.round(info.ratio * 100)}%`;

    const claimable = profile.missions.filter((mission) => mission.progress >= mission.goal).length;
    const brief = document.getElementById('missionBriefText');
    const dot = document.querySelector('.brief-dot');
    dot.classList.toggle('is-ready', claimable > 0);
    if (claimable > 0) {
      setText(brief, `${claimable} 项委托可领取`);
    } else {
      const pending = [...profile.missions].sort((a, b) => b.progress / b.goal - a.progress / a.goal)[0];
      const type = pending ? MISSION_TYPES[pending.type] : null;
      setText(brief, type ? `委托进行中 · ${type.title} ${pending.progress}/${pending.goal}` : '委托进行中');
    }
    document.getElementById('navMissionBadge').hidden = claimable === 0;
  }

  setSaveError(message) {
    const node = document.getElementById('menuStatus');
    if (!node) return;
    node.hidden = !message;
    if (message) setText(document.getElementById('menuStatusText'), message);
  }

  showPause(reason, run) {
    const texts = {
      manual: '按 Esc 或点击继续回到轨道。',
      blur: '窗口失去焦点，已自动暂停。点击继续回到轨道。',
      hidden: '应用切到后台，已自动暂停。点击继续回到轨道。',
      system: '系统暂停，已自动暂停。点击继续回到轨道。',
      start: '准备好了就继续。',
    };
    setText(document.getElementById('pauseReason'), texts[reason] || texts.manual);
    setText(document.getElementById('pauseDistance'), `${formatNumber(run.distance)} 米`);
    setText(document.getElementById('pauseShards'), formatNumber(run.shards * run.shardValue));
    setText(document.getElementById('pauseScore'), formatNumber(run.score));
    this.pauseScreen.hidden = false;
  }

  showResults(payload) {
    setText(document.getElementById('resultDistance'), formatNumber(payload.distance));
    setText(document.getElementById('resultScore'), formatNumber(payload.score));
    setText(document.getElementById('resultShards'), formatNumber(payload.shards));
    setText(document.getElementById('resultCombo'), formatNumber(payload.bestCombo));
    setText(document.getElementById('resultNoHit'), `${Math.round(payload.bestNoHit)}s`);
    setText(document.getElementById('resultEyebrow'), payload.record ? 'NEW MOONRAIL RECORD' : 'RUN COMPLETE');
    setText(document.getElementById('resultSub'), payload.record ? '刷新了个人最好里程' : '本次轨道结算');

    const badges = document.getElementById('resultBadges');
    badges.replaceChildren();
    for (const badge of payload.badges) {
      const node = el('span', `badge${badge.tone ? ` badge-${badge.tone}` : ''}`, badge.text);
      badges.append(node);
    }
    badges.hidden = payload.badges.length === 0;

    const progress = document.getElementById('resultProgress');
    progress.replaceChildren();
    for (const line of payload.lines) {
      const row = el('div', `rp-line${line.gold ? ' rp-gold' : ''}`);
      row.append(el('i'));
      row.append(el('span', null, line.text));
      if (line.value) row.append(el('b', null, line.value));
      progress.append(row);
    }
    progress.hidden = payload.lines.length === 0;
    this.resultsScreen.hidden = false;
    this.resultsScreen.scrollTop = 0;
  }

  openSheet(kind, profile) {
    this.handlers.resetInput();
    if (!this.sheetKind) this.returnFocus = document.activeElement;
    this.sheetKind = kind;
    this.sheet.hidden = false;
    this.sheetBackdrop.hidden = false;
    const titles = { missions: ['COMMISSIONS', '委托'], growth: ['PROGRESSION', '成长'], records: ['ARCHIVE', '记录'] };
    const [eyebrow, title] = titles[kind] || titles.missions;
    setText(this.sheetEyebrow, eyebrow);
    setText(this.sheetTitle, title);
    this.renderSheet(profile);
    this.syncModalState();
    document.getElementById('sheetClose').focus({ preventScroll: true });
  }

  closeSheet() {
    this.handlers.resetInput();
    this.sheetKind = null;
    this.sheet.hidden = true;
    this.sheetBackdrop.hidden = true;
    for (const timer of this.timeouts) clearTimeout(timer);
    this.timeouts.clear();
    this.syncModalState();
    if (this.returnFocus?.isConnected && !this.returnFocus.closest('[hidden], [inert]')) {
      this.returnFocus.focus({ preventScroll: true });
    }
    this.returnFocus = null;
  }

  // 弹层接管输入与焦点；底层控件和标题栏同步退出交互区域。
  // 编写：TRAE / GPT-6 / 模型 ID 无法确认
  syncModalState() {
    // 拖动条已移出 pointer-events:none 叠层，弹层打开时单独置为 inert，避免宿主继续拖窗。
    // 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
    for (const node of [
      document.getElementById('stage'), document.getElementById('hud'), document.getElementById('hudBar'), this.controls,
      this.bootScreen, this.menuScreen, this.pauseScreen, this.resultsScreen,
    ]) {
      node.inert = Boolean(this.sheetKind) || node.hidden;
    }
    this.handlers.surfaceChanged();
  }

  renderSheet(profile) {
    if (!this.sheetKind || !profile) return;
    if (this.sheetKind === 'missions') this.renderMissions(profile);
    else if (this.sheetKind === 'growth') this.renderGrowth(profile);
    else if (this.sheetKind === 'records') this.renderRecords(profile);
    this.handlers.surfaceChanged();
  }

  renderMissions(profile) {
    const body = this.sheetBody;
    body.replaceChildren();
    body.append(el('p', 'sheet-note', '完成委托后可领取碎片与经验；领取后该格会刷新为一项新的委托。'));
    profile.missions.forEach((mission, index) => {
      const type = MISSION_TYPES[mission.type];
      if (!type) return;
      const ready = mission.progress >= mission.goal;
      const card = el('article', `mission-card${ready ? ' is-ready' : ''}`);
      const top = el('div', 'mission-top');
      top.append(el('span', 'mission-title', type.title));
      top.append(el('span', 'mission-goal', `目标 ${formatNumber(mission.goal)} ${type.unit}`));
      card.append(top);

      const bar = el('div', 'mission-bar');
      const fill = el('i');
      fill.style.width = `${Math.round((mission.progress / mission.goal) * 100)}%`;
      bar.append(fill);
      card.append(bar);

      const foot = el('div', 'mission-foot');
      foot.append(el('span', null, `进度 ${formatNumber(mission.progress)} / ${formatNumber(mission.goal)}`));
      const reward = el('b', null, `+${formatNumber(mission.reward)} 碎片 · +${formatNumber(mission.xp)} XP`);
      foot.append(reward);
      card.append(foot);

      const action = el('div', 'mission-foot');
      action.append(el('span', null, ready ? '可以领取' : '继续奔跑以推进'));
      const button = el('button', 'claim-btn', ready ? '领取' : '未完成');
      button.type = 'button';
      button.disabled = !ready;
      if (ready) button.addEventListener('click', () => this.handlers.claimMission(index));
      action.append(button);
      card.append(action);
      body.append(card);
    });
  }

  renderGrowth(profile) {
    const body = this.sheetBody;
    body.replaceChildren();
    const info = levelInfo(profile.xp);

    const head = el('div', 'growth-head');
    head.append(el('div', 'growth-level', String(info.level)));
    const meta = el('div', 'growth-meta');
    meta.append(el('strong', null, info.name));
    meta.append(el('span', null, `${formatNumber(info.into)} / ${formatNumber(info.need)} XP · 升级提升装扮解锁`));
    head.append(meta);
    head.append(el('span', 'growth-purse', `${formatNumber(profile.coins)} ◇`));
    body.append(head);

    body.append(el('p', 'section-title', '轨道强化'));
    for (const upgrade of UPGRADES) {
      const level = profile.upgrades[upgrade.key] || 0;
      const maxed = level >= upgrade.max;
      const card = el('div', 'upgrade-card');
      card.append(el('div', `upgrade-icon i-${upgrade.tone}`, upgrade.icon));
      const info2 = el('div', 'upgrade-info');
      info2.append(el('strong', null, `${upgrade.name} · Lv ${level}`));
      info2.append(el('span', null, upgrade.key === 'shield'
        ? `护盾持续 ${shieldDuration(level).toFixed(1)} 秒 · ${upgrade.detail(level)}`
        : upgrade.key === 'magnet'
          ? `磁铁持续 ${magnetDuration(level).toFixed(1)} 秒 · ${upgrade.detail(level)}`
          : `每枚碎片价值 ${shardValue(level)} · ${upgrade.detail(level)}`));
      const dots = el('div', 'upgrade-level');
      for (let i = 0; i < upgrade.max; i += 1) dots.append(el('i', i < level ? 'on' : ''));
      info2.append(dots);
      card.append(info2);
      const cost = upgrade.cost(level);
      const button = el('button', 'buy-btn', maxed ? '已满级' : `${formatNumber(cost)} ◇`);
      button.type = 'button';
      button.disabled = maxed;
      if (!maxed) button.addEventListener('click', () => this.handlers.buyUpgrade(upgrade.key));
      card.append(button);
      body.append(card);
    }

    body.append(el('p', 'section-title', '月轨装扮'));
    const grid = el('div', 'skin-grid');
    for (const skin of SKINS) {
      const owned = profile.skins.includes(skin.id);
      const active = profile.skin === skin.id;
      const card = el('button', `skin-card${active ? ' is-active' : ''}${owned ? '' : ' is-locked'}`);
      card.type = 'button';
      const swatch = el('div', 'skin-swatch');
      swatch.style.setProperty('--sw-a', skin.swatch.a);
      swatch.style.setProperty('--sw-b', skin.swatch.b);
      swatch.style.setProperty('--sw-c', skin.swatch.c);
      card.append(swatch);
      card.append(el('strong', null, skin.name));
      card.append(el('span', null, skin.desc));
      if (active) card.append(el('em', null, '使用中'));
      else if (owned) card.append(el('em', null, '点击装备'));
      else if (info.level >= skin.level) card.append(el('em', null, '可解锁 · 免费'));
      else card.append(el('em', null, `Lv ${skin.level} 解锁 · 或 ${formatNumber(skin.price)} ◇`));
      card.addEventListener('click', () => this.handlers.skinAction(skin.id));
      grid.append(card);
    }
    body.append(grid);
    body.append(el('p', 'sheet-note', '达到等级会自动解锁装扮，也可以用碎片提前购买；强化等级与装扮会随存档保留。'));
  }

  renderRecords(profile) {
    const body = this.sheetBody;
    body.replaceChildren();
    const records = profile.records;
    const grid = el('div', 'record-grid');
    const cells = [
      ['最远里程', `${formatNumber(records.bestDistance)} 米`],
      ['最高得分', formatNumber(records.bestScore)],
      ['最高连击', `${formatNumber(records.bestCombo)} 连`],
      ['最长无伤', `${Math.round(records.bestNoHit)} 秒`],
      ['单局碎片', formatNumber(records.bestCoins)],
      ['累计奔跑', `${formatNumber(records.totalRuns)} 次`],
      ['累计里程', `${formatNumber(records.totalDistance)} 米`],
      ['累计碎片', formatNumber(records.totalShards)],
    ];
    for (const [label, value] of cells) {
      const cell = el('div', 'record-cell');
      cell.append(el('span', null, label));
      cell.append(el('b', null, value));
      grid.append(cell);
    }
    body.append(grid);
    const total = el('div', 'record-total');
    total.append(el('span', null, '累计奔跑时长'));
    total.append(el('b', null, formatDuration(records.totalPlaySeconds)));
    body.append(total);
    body.append(el('p', 'sheet-note', '记录、委托与成长保存在本资源的 Elya 存储中；删除资源后，这些进度会清除。'));

    const reset = el('button', 'danger-btn', '清空全部进度');
    reset.type = 'button';
    let armed = false;
    reset.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        reset.classList.add('is-confirm');
        reset.textContent = '再点一次确认清空（不可恢复）';
        const timer = setTimeout(() => {
          armed = false;
          reset.classList.remove('is-confirm');
          reset.textContent = '清空全部进度';
          this.timeouts.delete(timer);
        }, 4000);
        this.timeouts.add(timer);
        return;
      }
      armed = false;
      reset.classList.remove('is-confirm');
      this.handlers.resetProgress();
    });
    body.append(reset);
  }

  toast(text, options = {}) {
    const now = performance.now();
    if (now - this.lastToast < 220 && !options.force) return;
    this.lastToast = now;
    this.toastNode.hidden = false;
    this.toastNode.textContent = text;
    this.toastNode.classList.toggle('is-warn', Boolean(options.warn));
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastNode.hidden = true;
      this.toastTimer = 0;
    }, options.duration || 1900);
  }

  countdownLabel(text, go) {
    this.countdown.hidden = false;
    this.countdownText.textContent = text;
    this.countdownText.classList.toggle('is-go', Boolean(go));
    this.countdownText.style.animation = 'none';
    void this.countdownText.offsetWidth;
    this.countdownText.style.animation = '';
  }

  hideCountdown() {
    this.countdown.hidden = true;
  }

  destroy() {
    this.events.abort();
    clearTimeout(this.toastTimer);
    for (const timer of this.timeouts) clearTimeout(timer);
    this.timeouts.clear();
  }
}
