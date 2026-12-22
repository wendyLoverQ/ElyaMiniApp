// 《灯塔来信》故事装配、条件判定与行动枢纽数据。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import { CHAPTERS, LETTERS, ITEMS, ENDINGS } from './story-meta.mjs';
import { PROLOGUE_NODES } from './story-prologue.mjs';
import { CHAPTER2_NODES } from './story-chapter2.mjs';
import { FINALE_NODES, ENDING_NODES, ROUTES } from './story-finale.mjs';

export { CHAPTERS, LETTERS, ITEMS, ENDINGS, ROUTES };

export const NODES = {
  ...PROLOGUE_NODES,
  ...CHAPTER2_NODES,
  ...FINALE_NODES,
  ...ENDING_NODES,
};

export const START_NODE = 'p1';
export const TOTAL_TICKS = 4;

export const LETTER_MAP = Object.fromEntries(LETTERS.map((letter) => [letter.id, letter]));
export const ITEM_MAP = ITEMS;
export const ENDING_MAP = Object.fromEntries(ENDINGS.map((ending) => [ending.id, ending]));
export const CHAPTER_MAP = Object.fromEntries(CHAPTERS.map((chapter) => [chapter.id, chapter]));

// 第二章枢纽中可执行的行动。done 由已访问节点判定，用尽四刻后全部关闭，避免重复刷信任。
export const HUB_ACTIONS = [
  { to: 'a_cabinet', group: '灯', label: '打开铜柜', desc: '东墙的铜柜里锁着备用灯泡和一小袋磷粉。', cost: 1 },
  { to: 'a_repair', group: '灯', label: '修好转机', desc: '上油、从背面推，让齿轮重新咬合。', cost: 1 },
  { to: 'a_light', group: '灯', label: '点亮主灯', desc: '合上电闸。灯亮了，海上的人才看得见岸。', cost: 1 },
  { to: 'b_log', group: '真相', label: '撬开旧抽屉', desc: '祖父锁在最下面一层的东西，不会是无用的。', cost: 1 },
  { to: 'b_confront', group: '真相', label: '把日志摊在诊所桌上', desc: '让一九九八年那一页，见一次光。', cost: 1 },
  { to: 'c_battery', group: '撤离', label: '向沈雾要那块电池', desc: '无线电缺一块电池，她口袋里有一块。', cost: 1 },
  { to: 'c_radio', group: '撤离', label: '呼叫潮汐号', desc: '把浮标偏移的消息，直接送到船上。', cost: 1 },
  { to: 'c_bell', group: '撤离', label: '敲响岛钟', desc: '让西街的人上高地。钟绳卡住了，得想办法。', cost: 1 },
];

export function endingNodeId(endingId) {
  return endingId;
}

// 故事完整性自检：节点引用、结局、信件、物品、分支可达性。
export function validateStory() {
  const problems = [];
  const chapterIds = new Set(CHAPTERS.map((chapter) => chapter.id));
  const letterIds = new Set(LETTERS.map((letter) => letter.id));
  const itemIds = new Set(Object.keys(ITEMS));
  const storyNodes = Object.entries(NODES).filter(([, node]) => !node.endingId);

  if (storyNodes.length < 25) problems.push(`剧情节点不足：${storyNodes.length}`);
  if (ENDINGS.length < 5) problems.push(`结局不足：${ENDINGS.length}`);

  for (const [id, node] of Object.entries(NODES)) {
    if (!chapterIds.has(node.chapter)) problems.push(`${id}: 未知章节 ${node.chapter}`);
    if (node.letter && !letterIds.has(node.letter)) problems.push(`${id}: 未知信件 ${node.letter}`);
    for (const item of node.give || []) if (!itemIds.has(item)) problems.push(`${id}: 未知物品 ${item}`);
    for (const branch of node.branches || []) {
      if (branch.letter && !letterIds.has(branch.letter)) problems.push(`${id}: 未知分支信件 ${branch.letter}`);
      for (const item of branch.give || []) if (!itemIds.has(item)) problems.push(`${id}: 未知分支物品 ${item}`);
    }
    if (node.endingId && !ENDING_MAP[node.endingId]) problems.push(`${id}: 未登记的结局 ${node.endingId}`);
    for (const choice of node.choices || []) {
      if (choice.route) {
        if (!ROUTES[choice.route]) problems.push(`${id}: 未知结局路由 ${choice.route}`);
        continue;
      }
      if (!NODES[choice.to]) problems.push(`${id}: 选项指向不存在的节点 ${choice.to}`);
    }
  }

  const actionTargets = new Set(HUB_ACTIONS.map((action) => action.to));
  for (const target of actionTargets) if (!NODES[target]) problems.push(`枢纽行动指向不存在的节点 ${target}`);

  for (const ending of ENDINGS) if (!NODES[ending.id]) problems.push(`缺少结局节点 ${ending.id}`);

  // 每个剧情节点都必须有出路，结局节点才是终点；行动枢纽的出路由 HUB_ACTIONS 提供。
  for (const [id, node] of storyNodes) {
    if (node.kind === 'hub') continue;
    if (!node.choices || node.choices.length === 0) problems.push(`${id}: 没有可选项，可能成为死路`);
  }
  if (HUB_ACTIONS.length === 0) problems.push('行动枢纽没有任何可执行行动');

  // 结局路由至少覆盖全部七个结局，且每个结局都能被某个路由产出。
  const reachable = new Set();
  const probe = (state) => {
    for (const route of Object.values(ROUTES)) reachable.add(route(state));
  };
  const trustCases = [0, 1, 2, 3];
  for (const shenwu of trustCases) {
    for (const lampLit of [false, true]) {
      for (const ferryWarned of [false, true]) {
        for (const truthPublic of [false, true]) {
          probe({ flags: { lampLit, ferryWarned, truthPublic }, trust: { shenwu }, items: {}, letters: [] });
        }
      }
    }
  }
  for (const ending of ENDINGS) if (!reachable.has(ending.id)) problems.push(`结局无法通过路由到达：${ending.id}`);

  return problems;
}
