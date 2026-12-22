// 星旅卡牌 · 界面与流程：星图推图、编队养成、图鉴、招募、战斗与剧情。
// 业务状态全部来自 data.mjs / battle.mjs；本文件只负责呈现、交互与存档提交。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash。

import {
  ASCENSIONS, CHAPTERS, CHARACTERS, CHARACTER_MAP, ELEMENTS, ELEMENT_ORDER, ENEMIES,
  MAX_LEVEL, RARITIES, RECRUIT, ROLES, ROWS, STAGES, STAGE_MAP, levelCost,
  poolByRarity, powerOf, stageEpilogue, stageRewards, stageStory, statAt, storyFor,
} from './data.mjs';
import {
  castUltimate, createBattle, previewOrder, tick,
} from './battle.mjs';
import {
  enemySvg, fxSvg, portraitSvg, sigilSvg, stageSigil,
} from './art.mjs';
import {
  createDefaultSave, readSave, writeSave, clearSave,
} from './save.mjs';

const app = document.getElementById('app');
const screenEl = document.getElementById('screen');
const tabsEl = document.getElementById('tabs');
const walletEl = document.getElementById('wallet');
const overlayEl = document.getElementById('overlay');
const toastEl = document.getElementById('toast');
const bannerEl = document.getElementById('save-banner');

const STATUS_LABEL = {
  burn: '灼', regen: '生', slow: '缓', stun: '晕', silence: '默',
  taunt: '嘲', reflect: '反', dmgReduce: '减', spdUp: '速',
};

const TAB_ITEMS = [
  { id: 'map', label: '星图', icon: '<path d="M4 18l5-9 4 5 3-7 4 11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="4" cy="18" r="1.6" fill="currentColor"/><circle cx="20" cy="18" r="1.6" fill="currentColor"/>' },
  { id: 'team', label: '编队', icon: '<circle cx="12" cy="8.5" r="3.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M5 20c.8-4.2 3.4-6.4 7-6.4s6.2 2.2 7 6.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>' },
  { id: 'codex', label: '图鉴', icon: '<rect x="4.5" y="4.5" width="15" height="15" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 9h8M8 12.5h8M8 16h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>' },
  { id: 'recruit', label: '招募', icon: '<path d="M12 3.5l2.5 5.3 5.8.8-4.2 4.1 1 5.8-5.1-2.8-5.1 2.8 1-5.8L3.7 9.6l5.8-.8z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' },
  { id: 'more', label: '更多', icon: '<circle cx="6" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="18" cy="12" r="1.7" fill="currentColor"/>' },
];

let save = null;
let hostSettings = {};
let writeChain = Promise.resolve();
const runtime = { blocked: null, writeError: null, ready: false };
const ui = {
  tab: 'map', filter: 'all', modal: null, battle: null, result: null, toastTimer: null,
  modalRef: null, modalAt: 0, screenAt: 0, recruitAt: 0, growthAt: 0, resetting: false,
};

function esc(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function fmt(num) {
  return Number(num).toLocaleString('zh-CN');
}

function surface() {
  try {
    window.elyaPet?.invalidateInteractionSurface?.();
  } catch (error) {
    console.error('invalidateInteractionSurface 失败', error);
  }
}

let surfaceFrame = 0;
function scheduleSurface() {
  if (surfaceFrame) return;
  surfaceFrame = requestAnimationFrame(() => {
    surfaceFrame = 0;
    surface();
  });
}

function toast(text) {
  if (!toastEl) return;
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(ui.toastTimer);
  ui.toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

// ---------------------------------------------------------------------------
// 启动、存档
// ---------------------------------------------------------------------------

async function boot() {
  if (!window.elyaPet || typeof window.elyaPet.whenReady !== 'function') {
    blockScreen('需要在 Elya 中运行', '未检测到 Mini App Runtime。请在 Elya 内导入并打开「星旅卡牌」。', false);
    return;
  }
  try {
    await window.elyaPet.whenReady();
  } catch (error) {
    blockScreen('Runtime 连接失败', `错误：${error?.message ?? error}${error?.code ? `（${error.code}）` : ''}`, true);
    return;
  }
  hostSettings = { ...(window.elyaPet.settings ?? {}) };
  window.elyaPet.onSettingsChange?.((next) => {
    hostSettings = { ...(next ?? {}) };
    if (ui.tab === 'more') renderScreen();
  });
  window.elyaPet.onDispose?.(() => {
    if (!save) return;
    const snapshot = JSON.parse(JSON.stringify(save));
    writeSave(snapshot).catch((error) => {
      console.error('onDispose 存档写入失败', error);
    });
  });
  const reduce = hostSettings.reduceMotion === true;
  app.classList.toggle('reduce-motion', reduce);
  await loadGame();
}

async function loadGame() {
  try {
    const result = await readSave();
    if (result.status === 'invalid') {
      blockScreen('存档无法识别', `存档结构校验失败：${result.problems.join('、')}。可以重置为初始存档，或返回后重试。`, true, true);
      return;
    }
    if (result.status === 'new') {
      save = createDefaultSave();
      runtime.ready = true;
      await persist();
    } else {
      save = result.data;
      runtime.ready = true;
    }
    runtime.blocked = null;
    renderAll();
  } catch (error) {
    blockScreen('存档读取失败', `错误：${error?.message ?? error}${error?.code ? `（${error.code}）` : ''}`, true, true);
  }
}

function persist() {
  if (!save) return Promise.resolve();
  const snapshot = JSON.parse(JSON.stringify(save));
  writeChain = writeChain
    .then(() => writeSave(snapshot))
    .then(() => {
      runtime.writeError = null;
      renderBanner();
    })
    .catch((error) => {
      runtime.writeError = error;
      renderBanner();
      toast(`存档写入失败：${error?.message ?? error}`);
      console.error('存档写入失败', error);
    });
  return writeChain;
}

function renderBanner() {
  if (!bannerEl) return;
  if (!runtime.writeError) {
    bannerEl.hidden = true;
    bannerEl.innerHTML = '';
    return;
  }
  bannerEl.hidden = false;
  bannerEl.innerHTML = `<span>存档写入失败，进度尚未保存</span><button data-action="retry-save" data-elya-hit="interactive">重试</button>`;
}

function blockScreen(title, message, retry, allowReset = false) {
  runtime.blocked = { title, message, retry, allowReset };
  renderAll();
}

// ---------------------------------------------------------------------------
// 通用渲染
// ---------------------------------------------------------------------------

function renderAll() {
  renderWallet();
  renderTabs();
  renderScreen();
  renderBanner();
  renderOverlay();
  surface();
}

function renderWallet() {
  if (!walletEl) return;
  if (!save) {
    walletEl.innerHTML = '';
    return;
  }
  const c = save.currencies;
  walletEl.innerHTML = `
    <div class="wallet-chip sand"><span class="dot"></span><span>${fmt(c.sand)}</span></div>
    <div class="wallet-chip luster"><span class="dot"></span><span>${fmt(c.luster)}</span></div>
    <div class="wallet-chip essence"><span class="dot"></span><span>${fmt(c.essence)}</span></div>`;
}

function renderTabs() {
  if (!tabsEl) return;
  tabsEl.innerHTML = TAB_ITEMS.map((item) => `
    <button class="tab${ui.tab === item.id ? ' active' : ''}${runtime.blocked ? ' disabled' : ''}" data-action="tab" data-tab="${item.id}" data-elya-hit="interactive" ${runtime.blocked ? 'disabled' : ''}>
      <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">${item.icon}</svg>
      <span>${item.label}</span>
    </button>`).join('');
}

function renderScreen() {
  if (!screenEl) return;
  if (runtime.blocked) {
    screenEl.innerHTML = blockedHtml();
    return;
  }
  if (!save) {
    screenEl.innerHTML = '<div class="loading">正在读取星图……</div>';
    return;
  }
  if (ui.tab === 'map') screenEl.innerHTML = mapHtml();
  else if (ui.tab === 'team') screenEl.innerHTML = teamHtml();
  else if (ui.tab === 'codex') screenEl.innerHTML = codexHtml();
  else if (ui.tab === 'recruit') screenEl.innerHTML = recruitHtml();
  else screenEl.innerHTML = moreHtml();
  surface();
}

function blockedHtml() {
  const b = runtime.blocked;
  return `<div class="blocked">
    <div class="blocked-mark">✦</div>
    <h2>${esc(b.title)}</h2>
    <p>${esc(b.message)}</p>
    <div class="blocked-actions">
      ${b.retry ? '<button class="btn primary" data-action="reload">重试</button>' : ''}
      ${b.allowReset ? '<button class="btn ghost" data-action="reset-save">重置存档</button>' : ''}
    </div>
  </div>`;
}

function stars(starsValue) {
  return `<span class="stars">${'★'.repeat(starsValue)}${'☆'.repeat(Math.max(0, 3 - starsValue))}</span>`;
}

function maxClearedStage() {
  let max = 0;
  for (const [key, value] of Object.entries(save.stages)) {
    if (value?.cleared) max = Math.max(max, Number(key));
  }
  return max;
}

function teamPower() {
  return save.team.reduce((sum, slot) => {
    const character = CHARACTER_MAP[slot.id];
    const entry = save.roster[slot.id];
    if (!character || !entry) return sum;
    return sum + powerOf(character, entry.level, entry.ascension);
  }, 0);
}

// ---------------------------------------------------------------------------
// 星图
// ---------------------------------------------------------------------------

function mapHtml() {
  const max = maxClearedStage();
  const totalStars = Object.values(save.stages).reduce((sum, s) => sum + (s.stars ?? 0), 0);
  return `<div class="page map-page">
    <section class="map-hero">
      <div class="hero-copy">
        <p class="eyebrow">第 ${Math.min(3, Math.ceil((max || 1) / 6))} 章 · 星旅进行中</p>
        <h2>已通关 ${max} / ${STAGES.length} 关</h2>
        <p class="hero-sub">收集 ${totalStars} / ${STAGES.length * 3} 颗星 · 队伍战力 ${fmt(teamPower())}</p>
      </div>
      <button class="btn small" data-action="tab" data-tab="team">调整编队</button>
    </section>
    ${CHAPTERS.map((chapter) => chapterHtml(chapter, max)).join('')}
  </div>`;
}

function chapterHtml(chapter, max) {
  const list = STAGES.filter((stage) => stage.chapter === chapter.id);
  const cleared = list.filter((stage) => save.stages[stage.index]?.cleared).length;
  return `<section class="chapter" style="--chapter:${chapter.color}">
    <header class="chapter-head">
      <div>
        <h3>${chapter.name}</h3>
        <p>${chapter.subtitle}</p>
      </div>
      <span class="chapter-count">${cleared}/${list.length}</span>
    </header>
    <div class="stage-grid">
      ${list.map((stage) => stageNode(stage, max)).join('')}
    </div>
  </section>`;
}

function stageNode(stage, max) {
  const record = save.stages[stage.index];
  const unlocked = stage.index <= max + 1;
  const firstEnemy = ENEMIES[stage.enemies[0].enemy];
  return `<button class="stage-node${stage.boss ? ' boss' : ''}${record?.cleared ? ' cleared' : ''}${unlocked ? '' : ' locked'}"
      data-action="stage" data-index="${stage.index}" data-elya-hit="interactive" ${unlocked ? '' : 'disabled'}>
    <span class="node-sigil">${stageSigil(stage.index, firstEnemy.element, stage.boss)}</span>
    <span class="node-name">${stage.name}</span>
    <span class="node-foot">${record?.cleared ? stars(record.stars ?? 1) : unlocked ? '<span class="node-open">挑战</span>' : '<span class="node-lock">未解锁</span>'}</span>
  </button>`;
}

function stageSheetHtml(index) {
  const stage = STAGE_MAP[index];
  const firstClear = !save.stages[index]?.cleared;
  const rewards = stageRewards(index, firstClear);
  const record = save.stages[index];
  return `<div class="modal-layer" data-elya-hit="interactive">
    <div class="modal-backdrop" data-action="backdrop"></div>
    <div class="sheet">
      <header class="sheet-head">
        <div>
          <p class="eyebrow">${stage.boss ? '章节首领' : `第 ${stage.index} 关`}</p>
          <h2>${stage.name}</h2>
        </div>
        <button class="icon-btn" data-action="close" aria-label="关闭">✕</button>
      </header>
      <p class="stage-note">${stage.note}</p>
      <div class="enemy-line">
        ${stage.enemies.map((entry) => {
    const template = ENEMIES[entry.enemy];
    return `<div class="enemy-mini${template.boss ? ' boss' : ''}">
            ${enemySvg(template)}
            <span>${template.name}</span>
            <em>Lv.${entry.level} · ${ELEMENTS[template.element].name}</em>
          </div>`;
  }).join('')}
      </div>
      <div class="reward-line">
        <span class="reward-label">${firstClear ? '首通奖励' : '重复挑战'}</span>
        <span class="reward-chip">星砂 ${rewards.sand}</span>
        <span class="reward-chip">星辉 ${rewards.luster}</span>
        ${rewards.essence ? `<span class="reward-chip">星髓 ${rewards.essence}</span>` : ''}
      </div>
      ${record?.cleared ? `<p class="record-line">最佳评价 ${stars(record.stars ?? 1)} · 最少行动 ${record.bestActions ?? '—'}</p>` : ''}
      <div class="sheet-actions">
        <button class="btn ghost" data-action="close">返回</button>
        <button class="btn primary" data-action="stage-start" data-index="${index}">出击</button>
      </div>
    </div>
  </div>`;
}

// ---------------------------------------------------------------------------
// 编队与养成
// ---------------------------------------------------------------------------

function teamHtml() {
  const slots = save.team.map((slot, index) => {
    const character = CHARACTER_MAP[slot.id];
    const entry = save.roster[slot.id];
    if (!character || !entry) return '';
    const power = powerOf(character, entry.level, entry.ascension);
    return `<div class="team-slot" data-action="detail" data-id="${slot.id}">
      <div class="slot-art">${portraitSvg(character)}</div>
      <div class="slot-main">
        <div class="slot-title"><strong>${character.name}</strong><span class="role-tag ${character.role}">${ROLES[character.role].short}</span></div>
        <div class="slot-sub">${sigilSvg(character.element, 13)} ${ELEMENTS[character.element].name} · Lv.${entry.level} · ${ASCENSIONS[entry.ascension].name}</div>
        <div class="slot-power">战力 ${fmt(power)}</div>
        <div class="slot-actions">
          <button class="btn tiny" data-action="slot-pick" data-slot="${index}">更换</button>
          <button class="btn tiny" data-action="row-toggle" data-slot="${index}">${slot.row === 'front' ? '前排' : '后排'}</button>
        </div>
      </div>
    </div>`;
  }).join('');

  const owned = Object.keys(save.roster)
    .map((id) => CHARACTER_MAP[id])
    .filter(Boolean)
    .sort((a, b) => powerOf(b, save.roster[b.id].level, save.roster[b.id].ascension) - powerOf(a, save.roster[a.id].level, save.roster[a.id].ascension));

  const elements = new Set(save.team.map((slot) => CHARACTER_MAP[slot.id]?.element));
  const roles = new Set(save.team.map((slot) => CHARACTER_MAP[slot.id]?.role));

  return `<div class="page team-page">
    <section class="team-hero">
      <div>
        <p class="eyebrow">星旅小队</p>
        <h2>战力 ${fmt(teamPower())}</h2>
        <p class="hero-sub">覆盖 ${elements.size} 种元素 · ${roles.size} 种定位</p>
      </div>
      <div class="team-hint">${ROWS.front.text}<br>${ROWS.back.text}</div>
    </section>
    <div class="team-slots">${slots}</div>
    <div class="section-title"><h3>我的角色</h3><span>${owned.length} / ${CHARACTERS.length}</span></div>
    <div class="owned-list">
      ${owned.map((character) => {
    const entry = save.roster[character.id];
    return `<button class="owned-card" data-action="detail" data-id="${character.id}" data-elya-hit="interactive">
          <span class="owned-art">${portraitSvg(character)}</span>
          <span class="owned-name">${character.name}</span>
          <span class="owned-sub">Lv.${entry.level} · ${RARITIES[character.rarity].label}</span>
        </button>`;
  }).join('')}
    </div>
  </div>`;
}

function rarityClass(rarity) {
  return rarity === 'SSR' ? 'ssr' : rarity === 'SR' ? 'sr' : 'r';
}

function codexHtml() {
  const filters = [{ id: 'all', label: '全部' }, ...ELEMENT_ORDER.map((id) => ({ id, label: ELEMENTS[id].name }))];
  const list = CHARACTERS.filter((character) => ui.filter === 'all' || character.element === ui.filter);
  return `<div class="page codex-page">
    <section class="codex-hero">
      <p class="eyebrow">星旅图鉴</p>
      <h2>${Object.keys(save.roster).length} / ${CHARACTERS.length} 位同行者</h2>
      <p class="hero-sub">元素克制：${ELEMENT_ORDER.map((id) => ELEMENTS[id].name).join(' → ')} → ${ELEMENTS.glow.name}</p>
    </section>
    <div class="filter-row">
      ${filters.map((filter) => `<button class="chip${ui.filter === filter.id ? ' active' : ''}" data-action="filter" data-filter="${filter.id}" data-elya-hit="interactive">${filter.label}</button>`).join('')}
    </div>
    <div class="codex-grid">
      ${list.map((character) => {
    const owned = Boolean(save.roster[character.id]);
    return `<button class="codex-card ${rarityClass(character.rarity)}${owned ? '' : ' unowned'}" data-action="detail" data-id="${character.id}" data-elya-hit="interactive">
          <span class="codex-art">${portraitSvg(character)}</span>
          <span class="codex-badge">${RARITIES[character.rarity].label}</span>
          <span class="codex-name">${character.name}</span>
          <span class="codex-sub">${sigilSvg(character.element, 12)} ${ROLES[character.role].short}</span>
        </button>`;
  }).join('')}
    </div>
  </div>`;
}

function detailHtml(id) {
  const character = CHARACTER_MAP[id];
  if (!character) return '';
  const owned = save.roster[id];
  const level = owned?.level ?? 1;
  const asc = owned?.ascension ?? 0;
  const stats = statAt(character, level, asc);
  const nextAsc = ASCENSIONS[asc + 1];
  const cap = ASCENSIONS[asc].levelCap;
  const canLevel = owned && level < cap && save.currencies.luster >= levelCost(level);
  const canAscend = owned && nextAsc && level >= cap && save.currencies.luster >= nextAsc.luster && save.currencies.essence >= nextAsc.essence;
  return `<div class="modal-layer" data-elya-hit="interactive">
    <div class="modal-backdrop" data-action="backdrop"></div>
    <div class="detail-sheet">
      <button class="icon-btn detail-close" data-action="close" aria-label="关闭">✕</button>
      <div class="detail-art ${rarityClass(character.rarity)}">${portraitSvg(character)}</div>
      <div class="detail-head">
        <div>
          <p class="eyebrow">${RARITIES[character.rarity].name} · ${character.title}</p>
          <h2>${character.name}</h2>
          <p class="detail-tags">${sigilSvg(character.element, 14)} ${ELEMENTS[character.element].name} · ${ROLES[character.role].name}</p>
        </div>
        <div class="detail-power"><span>战力</span><strong>${fmt(powerOf(character, level, asc))}</strong></div>
      </div>
      <p class="detail-quote">${character.quote}</p>
      <p class="detail-lore">${character.lore}</p>
      <div class="stat-row">
        <div><span>生命</span><strong>${fmt(stats.hp)}</strong></div>
        <div><span>攻击</span><strong>${fmt(stats.atk)}</strong></div>
        <div><span>防御</span><strong>${fmt(stats.def)}</strong></div>
        <div><span>速度</span><strong>${stats.spd}</strong></div>
        <div><span>暴击</span><strong>${Math.round(stats.crit * 100)}%</strong></div>
      </div>
      <div class="skill-list">
        <div class="skill-item"><span class="skill-tag">普攻</span><div><strong>${character.skills.normal.name}</strong><p>${character.skills.normal.text}</p></div></div>
        <div class="skill-item ult"><span class="skill-tag">星辉</span><div><strong>${character.skills.ult.name}</strong><p>${character.skills.ult.text}</p></div></div>
        <div class="skill-item"><span class="skill-tag">被动</span><div><strong>${character.skills.passive.name}</strong><p>${character.skills.passive.text}</p></div></div>
      </div>
      ${owned ? `<div class="growth-line">
        <span>Lv.${level} / ${cap}</span>
        <span>${ASCENSIONS[asc].name}${nextAsc ? ` → ${nextAsc.name}（Lv.${cap}）` : ' · 已满'}</span>
      </div>
      <div class="detail-actions">
        <button class="btn" data-action="levelup" data-id="${id}" data-times="1" ${canLevel ? '' : 'disabled'}>升级 · ${fmt(levelCost(level))} 星辉</button>
        <button class="btn" data-action="levelup" data-id="${id}" data-times="10" ${canLevel ? '' : 'disabled'}>升 10 级</button>
        ${nextAsc ? `<button class="btn gold" data-action="ascend" data-id="${id}" ${canAscend ? '' : 'disabled'}>突破 · ${fmt(nextAsc.luster)} 星辉 + ${nextAsc.essence} 星髓</button>` : '<button class="btn" disabled>已达星蚀</button>'}
      </div>` : '<p class="hint-line">尚未获得。可在「招募」中使用星砂邀请。</p>'}
    </div>
  </div>`;
}

function pickerHtml(slotIndex) {
  const slot = save.team[slotIndex];
  const list = Object.keys(save.roster).map((id) => CHARACTER_MAP[id]).filter(Boolean);
  return `<div class="modal-layer" data-elya-hit="interactive">
    <div class="modal-backdrop" data-action="backdrop"></div>
    <div class="sheet picker-sheet">
      <header class="sheet-head">
        <div><p class="eyebrow">替换 ${slotIndex + 1} 号位</p><h2>选择同行者</h2></div>
        <button class="icon-btn" data-action="close" aria-label="关闭">✕</button>
      </header>
      <div class="picker-grid">
        ${list.map((character) => {
    const entry = save.roster[character.id];
    const active = save.team.some((item) => item.id === character.id);
    return `<button class="picker-card ${active ? 'active' : ''}" data-action="pick" data-id="${character.id}" data-slot="${slotIndex}" data-elya-hit="interactive">
          <span class="picker-art">${portraitSvg(character)}</span>
          <span class="picker-name">${character.name}</span>
          <span class="picker-sub">Lv.${entry.level} ${active ? '· 已上阵' : ''}</span>
        </button>`;
  }).join('')}
      </div>
      <p class="hint-line">当前 ${slotIndex + 1} 号位：${CHARACTER_MAP[slot.id]?.name ?? '空'}</p>
    </div>
  </div>`;
}

// ---------------------------------------------------------------------------
// 招募
// ---------------------------------------------------------------------------

function recruitHtml() {
  const pity = save.recruit;
  const total = pity.pulls;
  const rates = ['SSR', 'SR', 'R'].map((rarity) => `<div class="rate-row"><span class="rate-name ${rarityClass(rarity)}">${RARITIES[rarity].label}</span><span class="rate-bar"><i style="width:${RECRUIT.rates[rarity]}%"></i></span><span class="rate-num">${RECRUIT.rates[rarity]}%</span></div>`).join('');
  return `<div class="page recruit-page">
    <section class="banner">
      <div class="banner-art">${portraitSvg(CHARACTER_MAP.luoxing)}</div>
      <div class="banner-info">
        <p class="eyebrow">限时星轨 · ${RECRUIT.bannerTitle}</p>
        <h2>让星砂替你回答</h2>
        <p>${RECRUIT.bannerSubtitle}</p>
      </div>
    </section>
    <div class="pity-row">
      <span>累计 ${total} 抽</span>
      <span>SSR 保底 ${Math.max(0, RECRUIT.pitySSR - pity.pitySSR)} 抽内</span>
      <span>SR 保底 ${Math.max(0, RECRUIT.pitySR - pity.pitySR)} 抽内</span>
    </div>
    <div class="rate-panel">
      <h3>概率公示</h3>
      ${rates}
      <p class="rate-note">重复角色自动转化为星髓：SSR 30、SR 12、R 5。招募只消耗星砂，不提供任何付费入口。</p>
    </div>
    <div class="recruit-actions">
      <button class="btn primary" data-action="recruit1" ${save.currencies.sand >= RECRUIT.costSingle ? '' : 'disabled'}>招募 1 次 · ${RECRUIT.costSingle} 星砂</button>
      <button class="btn gold" data-action="recruit10" ${save.currencies.sand >= RECRUIT.costTen ? '' : 'disabled'}>招募 10 次 · ${RECRUIT.costTen} 星砂</button>
    </div>
    <p class="hint-line">当前星砂 ${fmt(save.currencies.sand)}。通关与重复挑战都会产出星砂与星辉。</p>
  </div>`;
}

function rollRarity() {
  const r = save.recruit;
  r.pulls += 1;
  r.pitySSR += 1;
  r.pitySR += 1;
  let rarity = 'R';
  if (r.pitySSR >= RECRUIT.pitySSR) rarity = 'SSR';
  else if (r.pitySR >= RECRUIT.pitySR) rarity = Math.random() < 0.28 ? 'SSR' : 'SR';
  else {
    const roll = Math.random() * 100;
    rarity = roll < RECRUIT.rates.SSR ? 'SSR' : roll < RECRUIT.rates.SSR + RECRUIT.rates.SR ? 'SR' : 'R';
  }
  if (rarity === 'SSR') {
    r.pitySSR = 0;
    r.pitySR = 0;
  } else if (rarity === 'SR') {
    r.pitySR = 0;
  }
  return rarity;
}

function recruitOnce() {
  const rarity = rollRarity();
  const pool = poolByRarity(rarity);
  const character = pool[Math.floor(Math.random() * pool.length)];
  const isNew = !save.roster[character.id];
  if (isNew) save.roster[character.id] = { level: 1, ascension: 0 };
  else save.currencies.essence += RARITIES[rarity].dupEssence;
  return { character, isNew, essence: isNew ? 0 : RARITIES[rarity].dupEssence };
}

function doRecruit(count) {
  const now = Date.now();
  if (now - ui.recruitAt < 600) return;
  const cost = count === 10 ? RECRUIT.costTen : RECRUIT.costSingle;
  if (save.currencies.sand < cost) {
    toast('星砂不足，先去星图收集吧');
    return;
  }
  ui.recruitAt = now;
  save.currencies.sand -= cost;
  const results = [];
  for (let i = 0; i < count; i += 1) results.push(recruitOnce());
  persist();
  ui.modal = { type: 'recruit', results };
  renderOverlay();
  renderWallet();
  if (ui.tab === 'recruit') renderScreen();
}

function recruitResultHtml(results) {
  return `<div class="modal-layer" data-elya-hit="interactive">
    <div class="modal-backdrop" data-action="backdrop"></div>
    <div class="sheet recruit-result-sheet">
      <header class="sheet-head">
        <div><p class="eyebrow">星轨回应</p><h2>${results.some((r) => r.isNew) ? '新的同行者出现了' : '星砂化作了星髓'}</h2></div>
        <button class="icon-btn" data-action="close" aria-label="关闭">✕</button>
      </header>
      <div class="result-grid">
        ${results.map((result, index) => `<div class="result-card ${rarityClass(result.character.rarity)}" style="animation-delay:${index * 60}ms">
          <span class="result-art">${portraitSvg(result.character)}</span>
          <span class="result-name">${result.character.name}</span>
          <span class="result-sub">${result.isNew ? '<b class="new">NEW</b>' : `+${result.essence} 星髓`}</span>
        </div>`).join('')}
      </div>
      <div class="sheet-actions">
        <button class="btn ghost" data-action="close">收下</button>
        <button class="btn primary" data-action="recruit10" ${save.currencies.sand >= RECRUIT.costTen ? '' : 'disabled'}>再来十次 · ${RECRUIT.costTen}</button>
      </div>
    </div>
  </div>`;
}

// ---------------------------------------------------------------------------
// 更多
// ---------------------------------------------------------------------------

function moreHtml() {
  const settingRows = [
    ['battleSpeed', '战斗速度', hostSettings.battleSpeed === '2' ? '2×' : '1×'],
    ['autoUltimate', '自动施放星辉技', hostSettings.autoUltimate === true ? '开启' : '关闭'],
    ['showDamageNumbers', '显示伤害数字', hostSettings.showDamageNumbers === false ? '关闭' : '开启'],
    ['reduceMotion', '减少动效', hostSettings.reduceMotion === true ? '开启' : '关闭'],
  ];
  return `<div class="page more-page">
    <section class="codex-hero">
      <p class="eyebrow">星旅档案</p>
      <h2>这段旅程</h2>
      <p class="hero-sub">战斗 ${save.stats.battles} 场 · 胜利 ${save.stats.wins} 场 · 最远抵达第 ${save.stats.bestStage || 0} 关</p>
    </section>
    <div class="panel">
      <div class="section-title"><h3>当前设置</h3><span>在 Elya 插件设置中修改</span></div>
      ${settingRows.map(([key, label, value]) => `<div class="setting-row"><span>${label}<em>${key}</em></span><strong>${value}</strong></div>`).join('')}
    </div>
    <div class="panel">
      <div class="section-title"><h3>玩法说明</h3><span>随时可查</span></div>
      <button class="menu-row" data-action="guide" data-elya-hit="interactive"><span>操作与规则</span><em>元素、站位、星辉技</em></button>
      <button class="menu-row" data-action="reset-save" data-elya-hit="interactive"><span>重置存档</span><em>清空全部进度</em></button>
    </div>
    <p class="version-line">星旅卡牌 · v1.0.0 · 本地存档</p>
  </div>`;
}

function guideHtml() {
  return `<div class="modal-layer" data-elya-hit="interactive">
    <div class="modal-backdrop" data-action="backdrop"></div>
    <div class="sheet guide-sheet">
      <header class="sheet-head"><div><p class="eyebrow">星旅手册</p><h2>操作与规则</h2></div><button class="icon-btn" data-action="close" aria-label="关闭">✕</button></header>
      <div class="guide-body">
        <h3>推进</h3><p>在星图选择已解锁关卡出击。首次通关与重复挑战都会产出星砂、星辉与星髓，失败不会扣除资源。</p>
        <h3>站位与克制</h3><p>${ROWS.front.text}${ROWS.back.text}元素循环为曜克汐、汐克苔、苔克岚、岚克曜，克制伤害 ×1.25。</p>
        <h3>战斗</h3><p>行动条满即行动。我方能量达到 100 后可点击角色星辉技手动施放；也可开启「自动星辉」。</p>
        <h3>养成</h3><p>星辉用于升级，达到当前星蚀上限后可消耗星辉与星髓突破，最高 Lv.${MAX_LEVEL}。</p>
        <h3>存档</h3><p>进度在每次编队、养成、招募与战斗结算后写入。写入失败会在顶部提示并可重试。</p>
      </div>
      <div class="sheet-actions"><button class="btn primary" data-action="close">明白了</button></div>
    </div>
  </div>`;
}

function confirmResetHtml() {
  return `<div class="modal-layer" data-elya-hit="interactive">
    <div class="modal-backdrop" data-action="backdrop"></div>
    <div class="sheet confirm-sheet">
      <p class="eyebrow">不可撤销</p>
      <h2>重置星旅存档？</h2>
      <p>将清空角色、关卡、招募保底与全部货币，回到初始三人小队。此操作无法恢复。</p>
      <div class="sheet-actions">
        <button class="btn ghost" data-action="close">取消</button>
        <button class="btn danger" data-action="confirm-reset">确认重置</button>
      </div>
    </div>
  </div>`;
}

// ---------------------------------------------------------------------------
// 剧情
// ---------------------------------------------------------------------------

function speakerArt(name) {
  const character = CHARACTERS.find((item) => item.name === name);
  if (character) return { art: portraitSvg(character), cls: '' };
  const enemy = Object.values(ENEMIES).find((item) => item.name === name || item.name.endsWith(name));
  if (enemy) return { art: enemySvg(enemy), cls: 'enemy' };
  return { art: '', cls: '' };
}

function storyHtml(modal) {
  const story = storyFor(modal.key);
  const line = story.lines[modal.index];
  const speaker = speakerArt(line.who);
  return `<div class="modal-layer story-layer" data-elya-hit="interactive">
    <div class="story-panel" data-action="story-next">
      <div class="story-art ${speaker.cls}">${speaker.art}</div>
      <div class="story-box">
        <div class="story-head"><span class="story-title">${story.title}</span><span class="story-count">${modal.index + 1}/${story.lines.length}</span></div>
        <h3>${line.who}</h3>
        <p>${line.text}</p>
        <div class="story-dots">${story.lines.map((_, i) => `<i class="${i <= modal.index ? 'on' : ''}"></i>`).join('')}</div>
        <span class="story-tap">点击继续</span>
      </div>
      <button class="story-skip" data-action="story-skip" data-elya-hit="interactive">跳过</button>
    </div>
  </div>`;
}

// ---------------------------------------------------------------------------
// 战斗
// ---------------------------------------------------------------------------

function hasStatus(unit, kind) {
  return unit.statuses.some((status) => status.kind === kind && status.turns > 0);
}

function beginBattle(index) {
  const team = save.team.map((slot) => {
    const entry = save.roster[slot.id];
    return { id: slot.id, row: slot.row, level: entry.level, ascension: entry.ascension };
  });
  const speed = hostSettings.battleSpeed === '2' ? 2 : 1;
  const state = createBattle({ team, stageIndex: index, seed: (Date.now() ^ (index * 7919)) >>> 0 });
  ui.battle = {
    state,
    speed,
    auto: hostSettings.autoUltimate === true,
    paused: false,
    last: 0,
    raf: 0,
    lastLog: 0,
    calloutTimer: 0,
    finishing: false,
  };
  ui.modal = { type: 'battle' };
  renderOverlay();
  startLoop();
}

function startLoop() {
  if (!ui.battle) return;
  ui.battle.raf = requestAnimationFrame(battleLoop);
}

function battleLoop(ts) {
  const b = ui.battle;
  if (!b || !ui.modal || ui.modal.type !== 'battle') return;
  if (!b.last) b.last = ts;
  const delta = Math.min(0.12, (ts - b.last) / 1000);
  b.last = ts;
  if (!b.paused && !b.state.result) {
    if (b.auto) {
      for (const ally of b.state.allies) {
        if (ally.alive && ally.energy >= 100) {
          const res = castUltimate(b.state, ally.uid);
          handleEvents(res.events);
          if (b.state.result) break;
        }
      }
    }
    if (!b.state.result) {
      const res = tick(b.state, delta * b.speed);
      handleEvents(res.events);
    }
  }
  paintBattle();
  if (b.state.result) {
    if (!b.finishing) {
      b.finishing = true;
      setTimeout(() => finishBattle(), 780);
    }
    return;
  }
  b.raf = requestAnimationFrame(battleLoop);
}

function battleShellHtml(state) {
  const stage = state.stage;
  return `<div class="battle-layer" data-elya-hit="interactive">
    <div class="battle-top">
      <button class="icon-btn" data-action="battle-pause" aria-label="暂停">❚❚</button>
      <div class="battle-title"><span>${stage.boss ? '首领战' : `第 ${stage.index} 关`}</span><strong>${stage.name}</strong></div>
      <button class="speed-btn" data-action="battle-speed">${ui.battle?.speed ?? 1}×</button>
    </div>
    <div class="battle-field">
      <div class="enemy-row">
        ${state.enemies.map((unit) => unitCardHtml(unit, 'enemy')).join('')}
      </div>
      <div class="battle-order" id="battle-order"></div>
      <div class="ally-row">
        ${state.allies.map((unit) => unitCardHtml(unit, 'ally')).join('')}
      </div>
      <div class="battle-fx" id="battle-fx"></div>
      <div class="battle-callout" id="battle-callout"></div>
      <div class="pause-panel" id="battle-pause" hidden>
        <p class="eyebrow">战斗暂停</p>
        <h3>要撤退吗？</h3>
        <p class="hint-line">撤退不扣除资源，也不记录失败。</p>
        <div class="sheet-actions">
          <button class="btn primary" data-action="battle-resume">继续</button>
          <button class="btn ghost" data-action="battle-retreat">撤退</button>
        </div>
      </div>
    </div>
    <div class="ult-row" id="ult-row">
      ${state.allies.map((unit) => {
    const character = CHARACTER_MAP[unit.charId];
    return `<button class="ult-btn" data-action="battle-ult" data-uid="${unit.uid}" data-elya-hit="interactive" disabled>
        <span class="ult-name">${character.skills.ult.name}</span>
        <span class="ult-energy">0 / 100</span>
      </button>`;
  }).join('')}
    </div>
    <div class="battle-log" id="battle-log"></div>
    <div class="battle-controls">
      <button class="auto-btn" data-action="battle-auto">自动星辉</button>
      <span class="battle-tip">能量满后点击星辉技</span>
    </div>
  </div>`;
}

function unitCardHtml(unit, side) {
  const character = side === 'ally' ? CHARACTER_MAP[unit.charId] : null;
  const template = side === 'enemy' ? ENEMIES[unit.enemyId] : null;
  const art = character ? portraitSvg(character) : enemySvg(template);
  return `<div class="unit-card ${side}${unit.boss ? ' boss' : ''}" data-unit="${unit.uid}">
    <div class="unit-art">${art}${unit.boss ? '<span class="boss-tag">BOSS</span>' : ''}</div>
    <div class="unit-info">
      <div class="unit-line"><span class="unit-name">${unit.name}</span>${sigilSvg(unit.element, 12)}</div>
      <div class="bar hp"><span class="hp-fill"></span><em class="shield-pill" hidden></em></div>
      <div class="bar gauge"><span class="gauge-fill"></span></div>
      ${side === 'ally' ? '<div class="bar energy"><span class="energy-fill"></span></div>' : ''}
      <div class="status-row"></div>
    </div>
  </div>`;
}

function paintBattle() {
  const b = ui.battle;
  if (!b) return;
  const state = b.state;
  for (const unit of state.units) {
    const card = document.querySelector(`.unit-card[data-unit="${unit.uid}"]`);
    if (!card) continue;
    const hp = card.querySelector('.hp-fill');
    if (hp) hp.style.width = `${Math.max(0, Math.min(100, unit.hp / unit.maxHp * 100))}%`;
    const gauge = card.querySelector('.gauge-fill');
    if (gauge) gauge.style.width = `${Math.max(0, Math.min(100, unit.gauge))}%`;
    const energy = card.querySelector('.energy-fill');
    if (energy) energy.style.width = `${Math.max(0, Math.min(100, unit.energy))}%`;
    const shieldTotal = unit.shields.reduce((sum, shield) => sum + shield.value, 0);
    const shield = card.querySelector('.shield-pill');
    if (shield) {
      shield.hidden = shieldTotal <= 0;
      shield.textContent = shieldTotal > 0 ? `盾 ${shieldTotal}` : '';
    }
    const statusText = unit.statuses
      .filter((status) => status.turns > 0 && STATUS_LABEL[status.kind])
      .map((status) => `<i class="chip ${status.kind}">${STATUS_LABEL[status.kind]}${status.turns}</i>`)
      .join('');
    const statusRow = card.querySelector('.status-row');
    if (statusRow && statusRow.dataset.sig !== statusText) {
      statusRow.dataset.sig = statusText;
      statusRow.innerHTML = statusText;
      // 状态标签会改变战斗卡片高度，命中区域需要跟随新布局。
      scheduleSurface();
    }
    card.classList.toggle('dead', !unit.alive);
  }

  const order = document.getElementById('battle-order');
  if (order) {
    order.innerHTML = previewOrder(state, 4).map((item, index) => `<span class="order-chip ${item.side}${index === 0 ? ' now' : ''}">${item.name}</span>`).join('<i class="order-sep">›</i>');
  }

  for (const ally of state.allies) {
    const btn = document.querySelector(`.ult-btn[data-uid="${ally.uid}"]`);
    if (!btn) continue;
    const blocked = !ally.alive || ally.energy < 100 || hasStatus(ally, 'silence') || hasStatus(ally, 'stun');
    btn.disabled = blocked;
    btn.classList.toggle('ready', !blocked);
    btn.classList.toggle('silenced', hasStatus(ally, 'silence'));
    const energyText = btn.querySelector('.ult-energy');
    if (energyText) energyText.textContent = `${Math.floor(ally.energy)} / 100`;
  }

  const autoBtn = document.querySelector('.auto-btn');
  if (autoBtn) autoBtn.classList.toggle('on', b.auto);
  const speedBtn = document.querySelector('.speed-btn');
  if (speedBtn) speedBtn.textContent = `${b.speed}×`;

  const log = document.getElementById('battle-log');
  if (log) {
    const fresh = state.log.filter((entry) => entry.id > b.lastLog).slice(-12);
    if (fresh.length > 0) {
      for (const entry of fresh) {
        const p = document.createElement('p');
        p.className = `log-line ${entry.kind}`;
        p.textContent = entry.text;
        log.appendChild(p);
      }
      b.lastLog = fresh[fresh.length - 1].id;
      while (log.childElementCount > 40) log.removeChild(log.firstElementChild);
      log.scrollTop = log.scrollHeight;
    }
  }
}

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'damage' && event.amount > 0) {
      spawnFloat(event.targetUid, `-${event.amount}`, event.crit ? 'crit' : 'dmg');
      flashUnit(event.targetUid);
    } else if (event.type === 'heal' && event.amount > 0) {
      spawnFloat(event.targetUid, `+${event.amount}`, 'heal');
    } else if (event.type === 'shield' && event.amount > 0) {
      spawnFloat(event.uid, `盾 +${event.amount}`, 'shield');
    } else if (event.type === 'absorb' && event.amount > 0) {
      spawnFloat(event.targetUid, `格挡 ${event.amount}`, 'shield');
    } else if (event.type === 'cast') {
      showCallout(event.uid, event.skill, event.ult);
      if (event.fx) burst(event.fx, event.ult, event.targets);
    } else if (event.type === 'enrage' && event.text) {
      toast(event.text);
    }
  }
}

function unitCenter(uid) {
  const card = document.querySelector(`.unit-card[data-unit="${uid}"]`);
  const layer = document.getElementById('battle-fx');
  if (!card || !layer) return null;
  const cardRect = card.getBoundingClientRect();
  const layerRect = layer.getBoundingClientRect();
  return { x: cardRect.left - layerRect.left + cardRect.width / 2, y: cardRect.top - layerRect.top + 16 };
}

function spawnFloat(uid, text, kind) {
  if (hostSettings.showDamageNumbers === false) return;
  const point = unitCenter(uid);
  if (!point) return;
  const node = document.createElement('span');
  node.className = `float ${kind}`;
  node.textContent = text;
  node.style.left = `${point.x + (Math.random() * 18 - 9)}px`;
  node.style.top = `${point.y}px`;
  document.getElementById('battle-fx')?.appendChild(node);
  setTimeout(() => node.remove(), 1000);
}

function flashUnit(uid) {
  const card = document.querySelector(`.unit-card[data-unit="${uid}"]`);
  if (!card) return;
  card.classList.remove('hit');
  void card.offsetWidth;
  card.classList.add('hit');
}

function burst(fx, ult, targets) {
  if (hostSettings.reduceMotion === true) return;
  const layer = document.getElementById('battle-fx');
  if (!layer) return;
  const color = ult ? '#ffd98a' : '#bfe6ff';
  for (const uid of targets ?? []) {
    const point = unitCenter(uid);
    if (!point) continue;
    const node = document.createElement('div');
    node.className = `fx-burst${ult ? ' ult' : ''}`;
    node.innerHTML = fxSvg(fx, color);
    node.style.left = `${point.x}px`;
    node.style.top = `${point.y}px`;
    layer.appendChild(node);
    setTimeout(() => node.remove(), 760);
  }
}

function showCallout(uid, skill, ult) {
  const node = document.getElementById('battle-callout');
  if (!node) return;
  const unit = ui.battle?.state.units.find((item) => item.uid === uid);
  node.innerHTML = `${unit ? `<em>${unit.name}</em>` : ''}<strong>${skill}</strong>`;
  node.classList.toggle('ult', Boolean(ult));
  node.classList.add('show');
  clearTimeout(ui.battle?.calloutTimer);
  if (ui.battle) {
    ui.battle.calloutTimer = setTimeout(() => node.classList.remove('show'), 900);
  }
}

function finishBattle() {
  const b = ui.battle;
  if (!b) return;
  const state = b.state;
  if (b.raf) cancelAnimationFrame(b.raf);
  if (b.calloutTimer) clearTimeout(b.calloutTimer);
  const win = Boolean(state.result?.win);
  const index = state.stageIndex;
  const alive = state.allies.filter((unit) => unit.alive).length;
  const deaths = state.allies.length - alive;
  const earnedStars = win ? (deaths === 0 ? 3 : deaths === 1 ? 2 : 1) : 0;
  const firstClear = !save.stages[index]?.cleared;
  let rewards = null;

  if (win) {
    rewards = stageRewards(index, firstClear);
    save.currencies.sand += rewards.sand;
    save.currencies.luster += rewards.luster;
    save.currencies.essence += rewards.essence;
    const previous = save.stages[index];
    save.stages[index] = {
      cleared: true,
      stars: Math.max(previous?.stars ?? 0, earnedStars),
      bestActions: Math.min(previous?.bestActions ?? 9999, state.actions),
    };
  }
  save.stats.battles += 1;
  if (win) save.stats.wins += 1;
  save.stats.bestStage = Math.max(save.stats.bestStage ?? 0, index);
  persist();

  ui.result = {
    win, index, stars: earnedStars, firstClear, rewards, actions: state.actions, alive, deaths,
  };
  ui.battle = null;

  const epilogueKey = win && firstClear ? stageEpilogue(index) : null;
  if (epilogueKey && !save.storySeen[epilogueKey]) {
    save.storySeen[epilogueKey] = true;
    persist();
    ui.modal = { type: 'story', key: epilogueKey, index: 0, onDone: () => showResult() };
  } else {
    showResult();
  }
  renderAll();
}

function showResult() {
  ui.modal = { type: 'result' };
  renderAll();
}

function resultHtml() {
  const result = ui.result;
  if (!result) return '';
  const stage = STAGE_MAP[result.index];
  const hasNext = result.index < STAGES.length && result.index + 1 <= maxClearedStage() + 1;
  return `<div class="modal-layer" data-elya-hit="interactive">
    <div class="modal-backdrop"></div>
    <div class="result-sheet ${result.win ? 'win' : 'lose'}">
      <p class="eyebrow">${result.win ? '战斗胜利' : '战斗失败'}</p>
      <h2>${stage.name}</h2>
      <div class="result-stars">${result.win ? stars(result.stars) : '<span class="lose-mark">重整旗鼓</span>'}</div>
      <div class="result-meta">
        <span>行动 ${result.actions}</span>
        <span>存活 ${result.alive} / 3</span>
        <span>${result.firstClear ? '首通' : '重复挑战'}</span>
      </div>
      ${result.rewards ? `<div class="reward-line">
        <span class="reward-label">获得</span>
        <span class="reward-chip">星砂 ${result.rewards.sand}</span>
        <span class="reward-chip">星辉 ${result.rewards.luster}</span>
        ${result.rewards.essence ? `<span class="reward-chip">星髓 ${result.rewards.essence}</span>` : ''}
      </div>` : '<p class="hint-line">调整站位或提升等级后再来。失败不会扣除资源。</p>'}
      <div class="result-actions">
        <button class="btn ghost" data-action="result-back">返回星图</button>
        ${result.win && hasNext ? `<button class="btn primary" data-action="result-next">下一关</button>` : ''}
        <button class="btn" data-action="result-retry">再战一次</button>
      </div>
    </div>
  </div>`;
}

// ---------------------------------------------------------------------------
// 弹层路由
// ---------------------------------------------------------------------------

function renderOverlay() {
  if (!overlayEl) return;
  const modal = ui.modal;
  // 记录弹层切换时间，用于拦截双击穿透到新弹层或新页面的第二次点击。
  if (modal !== ui.modalRef) {
    if (!modal && ui.modalRef) ui.screenAt = Date.now();
    if (modal) ui.modalAt = Date.now();
    ui.modalRef = modal;
  }
  // 弹层覆盖顶部时关闭宿主拖动区，避免窗口拖动与弹层操作互相抢占。
  const topbar = document.querySelector('.topbar');
  if (topbar) {
    topbar.setAttribute('data-elya-hit', modal ? 'interactive' : 'drag');
    topbar.classList.toggle('is-locked', Boolean(modal));
    if (modal) topbar.removeAttribute('data-elya-host-gestures');
    else topbar.setAttribute('data-elya-host-gestures', 'move');
  }
  if (!modal) {
    overlayEl.innerHTML = '';
    surface();
    return;
  }
  if (modal.type === 'stage') overlayEl.innerHTML = stageSheetHtml(modal.index);
  else if (modal.type === 'detail') overlayEl.innerHTML = detailHtml(modal.id);
  else if (modal.type === 'picker') overlayEl.innerHTML = pickerHtml(modal.slot);
  else if (modal.type === 'recruit') overlayEl.innerHTML = recruitResultHtml(modal.results);
  else if (modal.type === 'story') overlayEl.innerHTML = storyHtml(modal);
  else if (modal.type === 'battle') overlayEl.innerHTML = battleShellHtml(ui.battle.state);
  else if (modal.type === 'result') overlayEl.innerHTML = resultHtml();
  else if (modal.type === 'guide') overlayEl.innerHTML = guideHtml();
  else if (modal.type === 'confirmReset') overlayEl.innerHTML = confirmResetHtml();
  surface();
  if (modal.type === 'battle') paintBattle();
}

function closeModal() {
  const modal = ui.modal;
  if (!modal) return;
  if (modal.type === 'battle' && ui.battle) {
    clearTimeout(ui.battle.calloutTimer);
    if (ui.battle.raf) cancelAnimationFrame(ui.battle.raf);
    ui.battle = null;
  }
  ui.modal = null;
  renderOverlay();
  renderScreen();
}

function pauseBattle() {
  if (!ui.battle || ui.battle.paused || ui.battle.state.result) return;
  ui.battle.paused = true;
  ui.battle.last = 0;
  const panel = document.getElementById('battle-pause');
  if (panel) panel.hidden = false;
  scheduleSurface();
}

// ---------------------------------------------------------------------------
// 交互动作
// ---------------------------------------------------------------------------

function openStage(index) {
  ui.modal = { type: 'stage', index };
  renderOverlay();
}

function requestBattle(index) {
  const key = stageStory(index);
  ui.modal = null;
  if (key && !save.storySeen[key]) {
    save.storySeen[key] = true;
    persist();
    ui.modal = { type: 'story', key, index: 0, onDone: () => beginBattle(index) };
    renderOverlay();
    return;
  }
  beginBattle(index);
}

function advanceStory() {
  const modal = ui.modal;
  if (!modal || modal.type !== 'story') return;
  const story = storyFor(modal.key);
  if (modal.index < story.lines.length - 1) {
    modal.index += 1;
    renderOverlay();
    return;
  }
  finishStory();
}

function finishStory() {
  const modal = ui.modal;
  if (!modal || modal.type !== 'story') return;
  if (!save.storySeen[modal.key]) {
    save.storySeen[modal.key] = true;
    persist();
  }
  const callback = modal.onDone;
  ui.modal = null;
  renderOverlay();
  if (typeof callback === 'function') callback();
}

function setTeamMember(slotIndex, id) {
  const existing = save.team.findIndex((slot) => slot.id === id);
  const target = save.team[slotIndex];
  if (existing === slotIndex) {
    closeModal();
    return;
  }
  if (existing >= 0) {
    const other = save.team[existing];
    save.team[existing] = target;
    save.team[slotIndex] = other;
  } else {
    save.team[slotIndex] = { id, row: target.row };
  }
  persist();
  closeModal();
  renderScreen();
}

function toggleRow(slotIndex) {
  const slot = save.team[slotIndex];
  slot.row = slot.row === 'front' ? 'back' : 'front';
  persist();
  renderScreen();
}

function levelUp(id, times) {
  const now = Date.now();
  if (now - ui.growthAt < 250) return;
  const entry = save.roster[id];
  if (!entry) return;
  ui.growthAt = now;
  const cap = ASCENSIONS[entry.ascension].levelCap;
  let gained = 0;
  for (let i = 0; i < times; i += 1) {
    if (entry.level >= cap) break;
    const cost = levelCost(entry.level);
    if (save.currencies.luster < cost) break;
    save.currencies.luster -= cost;
    entry.level += 1;
    gained += 1;
  }
  if (gained === 0) {
    toast(entry.level >= cap ? '已达到当前星蚀上限，请先突破' : '星辉不足');
    return;
  }
  persist();
  renderWallet();
  renderScreen();
  if (ui.modal?.type === 'detail') renderOverlay();
}

function ascend(id) {
  const now = Date.now();
  if (now - ui.growthAt < 250) return;
  const entry = save.roster[id];
  if (!entry) return;
  ui.growthAt = now;
  const current = ASCENSIONS[entry.ascension];
  const next = ASCENSIONS[entry.ascension + 1];
  if (!next) {
    toast('已达到最高星蚀');
    return;
  }
  if (entry.level < current.levelCap) {
    toast(`需要先升到 Lv.${current.levelCap}`);
    return;
  }
  if (save.currencies.luster < next.luster || save.currencies.essence < next.essence) {
    toast('星辉或星髓不足');
    return;
  }
  save.currencies.luster -= next.luster;
  save.currencies.essence -= next.essence;
  entry.ascension += 1;
  persist();
  renderWallet();
  renderScreen();
  if (ui.modal?.type === 'detail') renderOverlay();
}

function resetSave() {
  ui.modal = { type: 'confirmReset' };
  renderOverlay();
}

async function confirmReset() {
  if (ui.resetting) return;
  ui.resetting = true;
  try {
    await clearSave();
  } catch (error) {
    toast(`清除存档失败：${error?.message ?? error}`);
    ui.resetting = false;
    return;
  }
  save = createDefaultSave();
  runtime.writeError = null;
  runtime.blocked = null;
  await persist();
  ui.modal = null;
  ui.result = null;
  ui.resetting = false;
  renderAll();
  toast('已重置为初始存档');
}

app.addEventListener('click', (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;
  const now = Date.now();
  if (['stage', 'detail', 'slot-pick', 'row-toggle', 'tab'].includes(action) && now - ui.screenAt < 300) return;
  if (action === 'backdrop') {
    if (now - ui.modalAt < 350) return;
    closeModal();
    return;
  }
  if (action === 'close') {
    closeModal();
    return;
  }
  if (action === 'tab') {
    if (runtime.blocked) return;
    ui.tab = target.dataset.tab;
    renderTabs();
    renderScreen();
    return;
  }
  if (action === 'stage') {
    openStage(Number(target.dataset.index));
    return;
  }
  if (action === 'stage-start') {
    requestBattle(Number(target.dataset.index));
    return;
  }
  if (action === 'detail') {
    ui.modal = { type: 'detail', id: target.dataset.id };
    renderOverlay();
    return;
  }
  if (action === 'slot-pick') {
    ui.modal = { type: 'picker', slot: Number(target.dataset.slot) };
    renderOverlay();
    return;
  }
  if (action === 'pick') {
    setTeamMember(Number(target.dataset.slot), target.dataset.id);
    return;
  }
  if (action === 'row-toggle') {
    toggleRow(Number(target.dataset.slot));
    return;
  }
  if (action === 'levelup') {
    levelUp(target.dataset.id, Number(target.dataset.times) || 1);
    return;
  }
  if (action === 'ascend') {
    ascend(target.dataset.id);
    return;
  }
  if (action === 'filter') {
    ui.filter = target.dataset.filter;
    renderScreen();
    return;
  }
  if (action === 'recruit1') {
    doRecruit(1);
    return;
  }
  if (action === 'recruit10') {
    doRecruit(10);
    return;
  }
  if (action === 'story-next') {
    if (Date.now() - ui.modalAt < 300) return;
    advanceStory();
    return;
  }
  if (action === 'story-skip') {
    if (Date.now() - ui.modalAt < 300) return;
    finishStory();
    return;
  }
  if (action === 'battle-pause') {
    if (!ui.battle || Date.now() - ui.modalAt < 350) return;
    pauseBattle();
    return;
  }
  if (action === 'battle-resume') {
    if (!ui.battle) return;
    ui.battle.paused = false;
    ui.battle.last = 0;
    const panel = document.getElementById('battle-pause');
    if (panel) panel.hidden = true;
    scheduleSurface();
    return;
  }
  if (action === 'battle-retreat') {
    closeModal();
    return;
  }
  if (action === 'battle-speed') {
    if (!ui.battle || Date.now() - ui.modalAt < 350) return;
    ui.battle.speed = ui.battle.speed === 1 ? 2 : 1;
    return;
  }
  if (action === 'battle-auto') {
    if (!ui.battle || Date.now() - ui.modalAt < 350) return;
    ui.battle.auto = !ui.battle.auto;
    toast(ui.battle.auto ? '已开启自动星辉' : '已关闭自动星辉');
    return;
  }
  if (action === 'battle-ult') {
    if (!ui.battle || Date.now() - ui.modalAt < 350) return;
    if (ui.battle.paused) {
      toast('战斗已暂停');
      return;
    }
    const res = castUltimate(ui.battle.state, target.dataset.uid);
    if (!res.cast) {
      const reasons = { energy: '星辉能量不足', silence: '被沉默，无法施放', stun: '被眩晕，无法施放', dead: '角色已倒下' };
      toast(reasons[res.reason] ?? '现在无法施放');
      return;
    }
    handleEvents(res.events);
    paintBattle();
    if (ui.battle.state.result && !ui.battle.finishing) {
      ui.battle.finishing = true;
      setTimeout(() => finishBattle(), 780);
    }
    return;
  }
  if (action === 'result-back') {
    ui.modal = null;
    ui.result = null;
    ui.tab = 'map';
    renderAll();
    return;
  }
  if (action === 'result-retry') {
    const index = ui.result?.index;
    ui.modal = null;
    ui.result = null;
    if (index) beginBattle(index);
    return;
  }
  if (action === 'result-next') {
    const next = (ui.result?.index ?? 0) + 1;
    ui.modal = null;
    ui.result = null;
    if (next <= STAGES.length) requestBattle(next);
    return;
  }
  if (action === 'guide') {
    ui.modal = { type: 'guide' };
    renderOverlay();
    return;
  }
  if (action === 'reset-save') {
    resetSave();
    return;
  }
  if (action === 'confirm-reset') {
    confirmReset();
    return;
  }
  if (action === 'retry-save') {
    persist();
    return;
  }
  if (action === 'reload') {
    window.location.reload();
  }
});

// ---------------------------------------------------------------------------
// 启动
// ---------------------------------------------------------------------------

// 失焦或页面隐藏时暂停战斗，避免不可见期间继续结算；rAF 在恢复可见后继续。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash。
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseBattle();
});
window.addEventListener('blur', () => pauseBattle());
window.addEventListener('pagehide', () => {
  if (ui.battle?.raf) cancelAnimationFrame(ui.battle.raf);
  if (ui.battle) clearTimeout(ui.battle.calloutTimer);
});

// 视口尺寸或滚动位置变化后重新收集 DOM 命中区域，保证按钮位置与真实布局一致。
window.addEventListener('resize', scheduleSurface);
app.addEventListener('scroll', (event) => {
  const target = event.target;
  if (target instanceof Element && target.matches('.screen, .sheet, .detail-sheet, .picker-grid')) {
    scheduleSurface();
  }
}, true);

boot().catch((error) => {
  blockScreen('启动失败', `错误：${error?.message ?? error}`, true);
  console.error('启动失败', error);
});
