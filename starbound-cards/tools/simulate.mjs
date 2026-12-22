// 星旅卡牌 · 平衡模拟：只用初始三人组推进 18 关，检查能否通关与资源是否死锁。
// 运行：node tools/simulate.mjs
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash。

import {
  ASCENSIONS, CHARACTER_MAP, RECRUIT, STAGES, STARTER_IDS, levelCost, stageRewards,
} from '../data.mjs';
import { castUltimate, createBattle, tick } from '../battle.mjs';

const DT = 0.25;
const MAX_ACTIONS = 500;

function simulateBattle(team, stageIndex, seed, { useUlts = true } = {}) {
  const battle = createBattle({ team, stageIndex, seed });
  let guard = 0;
  while (!battle.result && guard < 20000) {
    guard += 1;
    if (useUlts) {
      for (const ally of battle.allies) {
        if (ally.alive && ally.energy >= 100) castUltimate(battle, ally.uid);
      }
    }
    tick(battle, DT);
    if (battle.actions > MAX_ACTIONS) break;
  }
  return {
    win: Boolean(battle.result?.win),
    actions: battle.actions,
    time: battle.time,
    alive: battle.allies.filter((u) => u.alive).length,
    result: battle.result,
  };
}

function cloneTeam(roster) {
  return STARTER_IDS.map((id, index) => ({
    id,
    row: index === 2 ? 'back' : 'front',
    level: roster[id].level,
    ascension: roster[id].ascension,
  }));
}

function totalLusterNeeded(roster) {
  let total = 0;
  for (const id of STARTER_IDS) {
    const { level, ascension } = roster[id];
    for (let lv = 1; lv < level; lv += 1) total += levelCost(lv);
    for (let tier = 1; tier <= ascension; tier += 1) total += ASCENSIONS[tier].luster;
  }
  return total;
}

function levelUpAll(roster, wallet) {
  ascendAll(roster, wallet);
  let leveled = 0;
  for (let round = 0; round < 200; round += 1) {
    const candidates = STARTER_IDS
      .map((id) => ({ id, entry: roster[id], character: CHARACTER_MAP[id] }))
      .filter(({ entry }) => entry.level < ASCENSIONS[entry.ascension].levelCap)
      .sort((a, b) => a.entry.level - b.entry.level);
    if (candidates.length === 0) break;
    const cost = levelCost(candidates[0].entry.level);
    if (wallet.luster < cost) break;
    wallet.luster -= cost;
    candidates[0].entry.level += 1;
    leveled += 1;
  }
  ascendAll(roster, wallet);
  return leveled;
}

function ascendAll(roster, wallet) {
  let ascended = 0;
  for (const id of STARTER_IDS) {
    const entry = roster[id];
    const next = ASCENSIONS[entry.ascension + 1];
    if (!next) continue;
    if (entry.level < ASCENSIONS[entry.ascension].levelCap) continue;
    if (wallet.luster < next.luster || wallet.essence < next.essence) continue;
    wallet.luster -= next.luster;
    wallet.essence -= next.essence;
    entry.ascension += 1;
    ascended += 1;
  }
  return ascended;
}

function campaign(seedBase = 20261222) {
  const wallet = { sand: RECRUIT.starterSand, luster: RECRUIT.starterLuster, essence: RECRUIT.starterEssence };
  const roster = Object.fromEntries(STARTER_IDS.map((id) => [id, { level: 1, ascension: 0 }]));
  const report = [];
  levelUpAll(roster, wallet);

  for (const stage of STAGES) {
    const dispatch = cloneTeam(roster);
    const runs = [];
    for (let i = 0; i < 12; i += 1) {
      runs.push(simulateBattle(dispatch, stage.index, seedBase + stage.index * 100 + i));
    }
    let winRate = runs.filter((r) => r.win).length / runs.length;
    const wins = runs.filter((r) => r.win);
    const avgActions = wins.length ? Math.round(wins.reduce((sum, r) => sum + r.actions, 0) / wins.length) : 0;
    const avgDeaths = wins.length ? (wins.reduce((sum, r) => sum + (3 - r.alive), 0) / wins.length).toFixed(1) : '—';
    let attempts = 0;
    let repeats = 0;
    while (winRate === 0 && attempts < 4) {
      attempts += 1;
      const grindStage = Math.max(1, stage.index - 1);
      for (let i = 0; i < 3; i += 1) {
        const reward = stageRewards(grindStage, false);
        wallet.luster += reward.luster;
        wallet.sand += reward.sand;
        wallet.essence += reward.essence;
        repeats += 1;
      }
      levelUpAll(roster, wallet);
      ascendAll(roster, wallet);
      const retryRuns = [];
      for (let i = 0; i < 8; i += 1) {
        retryRuns.push(simulateBattle(cloneTeam(roster), stage.index, seedBase + stage.index * 1000 + attempts * 50 + i));
      }
      winRate = retryRuns.filter((r) => r.win).length / retryRuns.length;
    }
    if (winRate > 0) {
      const reward = stageRewards(stage.index, true);
      wallet.sand += reward.sand;
      wallet.luster += reward.luster;
      wallet.essence += reward.essence;
      levelUpAll(roster, wallet);
      ascendAll(roster, wallet);
    }
    report.push({
      stage: stage.index,
      name: stage.name,
      boss: stage.boss,
      winRate: Math.round(winRate * 100),
      avgActions,
      avgDeaths,
      battles: attempts,
      repeats,
      levels: STARTER_IDS.map((id) => `${CHARACTER_MAP[id].name} ${roster[id].level}/${roster[id].ascension}`).join('｜'),
      wallet: `${wallet.sand}砂 ${wallet.luster}辉 ${wallet.essence}髓`,
      win: winRate > 0,
    });
    if (winRate === 0) break;
  }

  const cleared = report.filter((r) => r.win).length;
  console.log('关卡  胜率  行动  阵亡  等级/突破                       资源');
  for (const row of report) {
    console.log(
      `${String(row.stage).padStart(2, ' ')}  ${String(row.winRate).padStart(3, ' ')}%  ${String(row.avgActions).padStart(4, ' ')}  ${String(row.avgDeaths).padStart(4, ' ')}  ${row.levels.padEnd(30, ' ')} ${row.wallet}`,
    );
  }
  console.log(`\n通关：${cleared}/${STAGES.length}；剩余星砂 ${wallet.sand}、星辉 ${wallet.luster}、星髓 ${wallet.essence}`);
  const final = cloneTeam(roster);
  const last = STAGES[STAGES.length - 1];
  const finalRuns = Array.from({ length: 20 }, (_, i) => simulateBattle(final, last.index, seedBase + 90000 + i));
  const finalWin = finalRuns.filter((r) => r.win).length / finalRuns.length;
  const avgActions = Math.round(finalRuns.reduce((sum, r) => sum + r.actions, 0) / finalRuns.length);
  console.log(`复测最终 Boss 胜率 ${Math.round(finalWin * 100)}%（${finalRuns.length} 场，平均 ${avgActions} 行动）`);
  console.log(`初始阵容总星辉需求：${totalLusterNeeded(roster)}`);
  return { report, wallet, roster, finalWin, avgActions, cleared };
}

const summary = campaign();
if (summary.cleared < STAGES.length) {
  process.exitCode = 1;
  console.error('平衡模拟未通关。');
}
