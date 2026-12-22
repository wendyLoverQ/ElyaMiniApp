// 星旅卡牌 · 游戏数据层：元素、定位、角色、敌人、关卡、剧情、经济与招募。
// 该文件不接触 DOM，供界面层与 Node 平衡模拟共同引用。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash。

export const SAVE_FORMAT = 'starbound-cards-save';
export const SAVE_VERSION = 1;

// ---------------------------------------------------------------------------
// 元素：曜 → 汐 → 苔 → 岚 → 曜。克制方造成 125% 伤害、承受 88% 伤害。
// ---------------------------------------------------------------------------

export const ELEMENTS = {
  glow: { id: 'glow', name: '曜', verse: '曜光蒸汐', color: '#f4c56a', soft: '#ffe2a8', deep: '#8a5a1c' },
  tide: { id: 'tide', name: '汐', verse: '汐潮润苔', color: '#5fc9f2', soft: '#b7ecff', deep: '#1d5f80' },
  verdant: { id: 'verdant', name: '苔', verse: '苔蔓缠岚', color: '#8ad97a', soft: '#c8f4b4', deep: '#2f6b34' },
  gale: { id: 'gale', name: '岚', verse: '岚风扬曜', color: '#b49cff', soft: '#ddcfff', deep: '#4b3b82' },
};

export const ELEMENT_ORDER = ['glow', 'tide', 'verdant', 'gale'];

export const ELEMENT_ADVANTAGE = {
  glow: 'tide',
  tide: 'verdant',
  verdant: 'gale',
  gale: 'glow',
};

export function elementBeats(attacker, defender) {
  return ELEMENT_ADVANTAGE[attacker] === defender;
}

export function elementName(id) {
  return ELEMENTS[id]?.name ?? id;
}

// ---------------------------------------------------------------------------
// 定位
// ---------------------------------------------------------------------------

export const ROLES = {
  damage: { id: 'damage', name: '破军', short: '输出', desc: '以高倍率技能击穿敌阵，擅长收割残血。' },
  heal: { id: 'heal', name: '灵愈', short: '治疗', desc: '回复生命、附加再生，并以溢出治疗转化护盾。' },
  tank: { id: 'tank', name: '守御', short: '护盾', desc: '承担伤害、制造护盾，为后排创造输出空间。' },
  control: { id: 'control', name: '缚律', short: '控制', desc: '眩晕、减速与沉默，打乱敌方行动节奏。' },
};

// ---------------------------------------------------------------------------
// 稀有度
// ---------------------------------------------------------------------------

export const RARITIES = {
  SSR: { id: 'SSR', name: '星辉', weight: 5, label: 'SSR', dupEssence: 30, color: '#f6d27c' },
  SR: { id: 'SR', name: '流光', weight: 25, label: 'SR', dupEssence: 12, color: '#b9d4f2' },
  R: { id: 'R', name: '微光', weight: 70, label: 'R', dupEssence: 5, color: '#c9a98a' },
};

// ---------------------------------------------------------------------------
// 角色成长
// ---------------------------------------------------------------------------

const GROWTH = {
  damage: { hp: 58, atk: 11.5, def: 3.1 },
  heal: { hp: 66, atk: 8.8, def: 3.6 },
  tank: { hp: 96, atk: 6.8, def: 6.0 },
  control: { hp: 62, atk: 9.4, def: 3.3 },
};

export const MAX_LEVEL = 60;
export const ASCENSIONS = [
  { tier: 0, levelCap: 20, luster: 0, essence: 0, bonus: 0, name: '初醒' },
  { tier: 1, levelCap: 40, luster: 500, essence: 3, bonus: 0.1, name: '共鸣' },
  { tier: 2, levelCap: 60, luster: 1200, essence: 8, bonus: 0.2, name: '星蚀' },
];

export function levelCost(level) {
  return 26 + 7 * level;
}

export function ascensionOf(entry) {
  return ASCENSIONS[Math.max(0, Math.min(2, entry?.ascension ?? 0))];
}

export function statAt(character, level, ascension = 0) {
  const growth = GROWTH[character.role];
  const base = character.stats;
  const bonus = 1 + (ASCENSIONS[Math.max(0, Math.min(2, ascension))].bonus ?? 0);
  const lv = Math.max(1, Math.min(MAX_LEVEL, level));
  return {
    hp: Math.round((base.hp + growth.hp * (lv - 1)) * bonus),
    atk: Math.round((base.atk + growth.atk * (lv - 1)) * bonus),
    def: Math.round((base.def + growth.def * (lv - 1)) * bonus),
    spd: base.spd,
    crit: base.crit,
  };
}

export function powerOf(character, level, ascension = 0) {
  const s = statAt(character, level, ascension);
  return Math.round(s.hp * 0.32 + s.atk * 2.6 + s.def * 1.8 + s.spd * 0.8);
}

// ---------------------------------------------------------------------------
// 角色：14 名原创角色。art 参数供 art.mjs 生成卡面。
// ---------------------------------------------------------------------------

export const CHARACTERS = [
  {
    id: 'luoxing',
    name: '洛星',
    title: '烈阳剑使',
    element: 'glow',
    role: 'damage',
    rarity: 'SSR',
    stats: { hp: 980, atk: 158, def: 58, spd: 112, crit: 0.12 },
    lore: '星港最后一位持剑者。她的剑鞘里没有剑，只有一枚尚未熄灭的太阳。',
    quote: '「让开，我要去把天点亮。」',
    art: {
      hair: 'ponytail', hairColor: '#f4d9a4', hairShade: '#c89a5a', eye: '#f6b64a', skin: '#f6dcc6',
      outfit: '#2a2340', outfitAlt: '#8c3f3a', trim: '#f0c167', accent: '#ffdc8f',
      weapon: 'sword', ornament: 'sun', mood: 'resolve',
    },
    skills: {
      normal: {
        name: '日轮斩', text: '对单体造成 130% 攻击伤害。', mode: 'attack', target: 'enemy',
        ratio: 1.3, fx: 'slash',
      },
      ult: {
        name: '日冕裂空', text: '对单体造成 330% 攻击伤害；目标生命低于 40% 时伤害额外提高 50%。',
        mode: 'attack', target: 'enemy', ratio: 3.3, fx: 'solarlance', executeBonus: 0.5,
      },
      passive: { id: 'sunpath', name: '逐光', text: '每击败一名敌人，自身攻击提高 12%，最多叠加 3 层。' },
    },
  },
  {
    id: 'langes',
    name: '澜歌',
    title: '潮汐歌者',
    element: 'tide',
    role: 'heal',
    rarity: 'SSR',
    stats: { hp: 1120, atk: 128, def: 72, spd: 106, crit: 0.08 },
    lore: '她的歌声能让潮水倒退三秒，足够把将死之人从浪里捞回来。',
    quote: '「别怕，我数到三，潮水就会退。」',
    art: {
      hair: 'longwave', hairColor: '#9fd8ea', hairShade: '#5c9dbb', eye: '#79d8ef', skin: '#f3ddcd',
      outfit: '#1c3346', outfitAlt: '#2f6a83', trim: '#bfe9f7', accent: '#8fe6ff',
      weapon: 'harp', ornament: 'wave', mood: 'gentle',
    },
    skills: {
      normal: {
        name: '涟漪', text: '为生命最低的队友回复 100% 攻击的生命。', mode: 'heal', target: 'ally-lowest',
        healRatio: 1.0, fx: 'note',
      },
      ult: {
        name: '万潮回响', text: '为全队回复 150% 攻击的生命，并附加 2 回合再生（每回合回复 40% 攻击）。',
        mode: 'heal', target: 'ally-all', healRatio: 1.5, fx: 'tidecho',
        effects: [{ kind: 'regen', turns: 2, ratio: 0.4 }],
      },
      passive: { id: 'tideoverflow', name: '潮声不息', text: '治疗溢出部分的 30% 转化为等量护盾（2 回合）。' },
    },
  },
  {
    id: 'lanyu',
    name: '岚羽',
    title: '逐风猎手',
    element: 'gale',
    role: 'control',
    rarity: 'SSR',
    stats: { hp: 1000, atk: 140, def: 62, spd: 120, crit: 0.14 },
    lore: '风蚀回廊里没有她追不上的影子，也没有她放走的猎物。',
    quote: '「你听见风声了吗？那是倒计时。」',
    art: {
      hair: 'bob', hairColor: '#cfc3ef', hairShade: '#8774b5', eye: '#a48bff', skin: '#f6ddc8',
      outfit: '#26304f', outfitAlt: '#4b3b82', trim: '#d7c7ff', accent: '#b9a6ff',
      weapon: 'bow', ornament: 'feather', mood: 'sharp',
    },
    skills: {
      normal: {
        name: '穿风矢', text: '对单体造成 115% 攻击伤害，并有 40% 概率使其减速 2 回合（速度 -30%）。',
        mode: 'attack', target: 'enemy', ratio: 1.15, fx: 'arrow',
        effects: [{ kind: 'slow', chance: 0.4, turns: 2, value: 0.3 }],
      },
      ult: {
        name: '千羽缚风', text: '对单体造成 190% 攻击伤害并眩晕 1 回合；目标已被减速时改为 2 回合。',
        mode: 'attack', target: 'enemy', ratio: 1.9, fx: 'galebind',
        effects: [{ kind: 'stun', turns: 1, value: 1, extraIfSlowed: 1 }],
      },
      passive: { id: 'huntwind', name: '追猎', text: '对处于减速状态的目标造成的伤害提高 25%。' },
    },
  },
  {
    id: 'yanshu',
    name: '岩戍',
    title: '古树壁垒',
    element: 'verdant',
    role: 'tank',
    rarity: 'SSR',
    stats: { hp: 1480, atk: 104, def: 108, spd: 88, crit: 0.06 },
    lore: '他不记得自己守了星港多少年，只记得每一块砖被潮水泡软的声音。',
    quote: '「站到我身后。树还没倒。」',
    art: {
      hair: 'short', hairColor: '#8fae7a', hairShade: '#55704b', eye: '#a7c98e', skin: '#e6c7a8',
      outfit: '#24352a', outfitAlt: '#4a5f3a', trim: '#c9d99a', accent: '#a8d18a',
      weapon: 'shield', ornament: 'root', mood: 'calm',
    },
    skills: {
      normal: {
        name: '根须击', text: '对单体造成 95% 攻击伤害，并为自身附加 70% 攻击的护盾（2 回合）。',
        mode: 'attack', target: 'enemy', ratio: 0.95, fx: 'root', selfShield: 0.7,
      },
      ult: {
        name: '根脉护庭', text: '为全队附加 200% 攻击的护盾（2 回合），并嘲讽敌方 1 回合。',
        mode: 'shield', target: 'ally-all', shieldRatio: 2.0, fx: 'rootwall', taunt: 1,
      },
      passive: { id: 'bark', name: '厚皮', text: '受到的伤害降低 12%；自身护盾破裂时回复 5% 最大生命。' },
    },
  },
  {
    id: 'xuanye',
    name: '玄夜',
    title: '影刃双生',
    element: 'gale',
    role: 'damage',
    rarity: 'SR',
    stats: { hp: 920, atk: 142, def: 54, spd: 118, crit: 0.1 },
    lore: '双刃是两个人，也是一个人。没人见过他们同时收刀。',
    quote: '「一、二——你只数到一就够了。」',
    art: {
      hair: 'wolfcut', hairColor: '#5b5f7d', hairShade: '#33364d', eye: '#c9b4ff', skin: '#eed2bd',
      outfit: '#1e2033', outfitAlt: '#3b3556', trim: '#9f95c9', accent: '#c2b1ff',
      weapon: 'daggers', ornament: 'eclipse', mood: 'smirk',
    },
    skills: {
      normal: {
        name: '双影', text: '对单体造成 2 段共 140% 攻击伤害。', mode: 'attack', target: 'enemy',
        ratio: 1.4, hits: 2, fx: 'twinblade',
      },
      ult: {
        name: '双影乱舞', text: '对全体敌人造成 150% 攻击伤害。', mode: 'attack', target: 'enemy-all',
        ratio: 1.5, fx: 'shadowdance',
      },
      passive: { id: 'darkblade', name: '暗刃', text: '暴击率提高 18%。' },
    },
  },
  {
    id: 'tailuo',
    name: '苔萝',
    title: '苔庭药师',
    element: 'verdant',
    role: 'heal',
    rarity: 'SR',
    stats: { hp: 1080, atk: 118, def: 70, spd: 102, crit: 0.07 },
    lore: '她的药箱里没有药，只有一捧会呼吸的苔。伤口会自己长好。',
    quote: '「别动，苔藓在给你缝伤口。」',
    art: {
      hair: 'braid', hairColor: '#a7c98a', hairShade: '#6a8a52', eye: '#8fd4a0', skin: '#f2d6bd',
      outfit: '#2c3a2a', outfitAlt: '#5d7046', trim: '#d8e8ae', accent: '#b6e39b',
      weapon: 'staff', ornament: 'leaf', mood: 'warm',
    },
    skills: {
      normal: {
        name: '药雾', text: '为生命最低的两名队友各回复 75% 攻击的生命。', mode: 'heal', target: 'ally-two',
        healRatio: 0.75, fx: 'leafmend',
      },
      ult: {
        name: '春生之息', text: '为全队回复 120% 攻击的生命，并清除每人 1 个减益状态。',
        mode: 'heal', target: 'ally-all', healRatio: 1.2, fx: 'spring', cleanse: 1,
      },
      passive: { id: 'springonce', name: '回春', text: '每场战斗一次：任意队友生命首次低于 30% 时，为其回复 70% 攻击的生命。' },
    },
  },
  {
    id: 'bailu',
    name: '白鹭',
    title: '净羽医者',
    element: 'gale',
    role: 'heal',
    rarity: 'R',
    stats: { hp: 1020, atk: 108, def: 66, spd: 114, crit: 0.08 },
    lore: '羽翼掠过的地方，伤口会结痂，风也会变得轻一点。',
    quote: '「抬头，深呼吸，把疼交给我。」',
    art: {
      hair: 'sidetail', hairColor: '#f0eee6', hairShade: '#b9b6ab', eye: '#bfe8d8', skin: '#f4dcc8',
      outfit: '#27343c', outfitAlt: '#4f6c72', trim: '#d9efe6', accent: '#b9ecdc',
      weapon: 'fan', ornament: 'plume', mood: 'gentle',
    },
    skills: {
      normal: {
        name: '羽愈', text: '为生命最低的队友回复 110% 攻击的生命。', mode: 'heal', target: 'ally-lowest',
        healRatio: 1.1, fx: 'plumewind',
      },
      ult: {
        name: '净羽之风', text: '为全队回复 85% 攻击的生命，并使全队速度提高 15%（2 回合）。',
        mode: 'heal', target: 'ally-all', healRatio: 0.85, fx: 'purewind',
        effects: [{ kind: 'spdUp', turns: 2, value: 0.15 }],
      },
      passive: { id: 'featherafter', name: '余羽', text: '每次行动结束后，为生命最低的队友回复 25% 攻击的生命。' },
    },
  },
  {
    id: 'tiezhi',
    name: '铁枝',
    title: '荆棘卫士',
    element: 'verdant',
    role: 'tank',
    rarity: 'R',
    stats: { hp: 1380, atk: 96, def: 100, spd: 86, crit: 0.05 },
    lore: '他把荆棘缠在盾上，也缠在自己身上。靠近他的人都会流血。',
    quote: '「疼就对了，说明你还活着。」',
    art: {
      hair: 'hood', hairColor: '#6d7f5e', hairShade: '#41503a', eye: '#c6d9a3', skin: '#dfc0a2',
      outfit: '#2b3325', outfitAlt: '#56603f', trim: '#bcc98d', accent: '#9fbf7c',
      weapon: 'shield', ornament: 'thorn', mood: 'stoic',
    },
    skills: {
      normal: {
        name: '棘击', text: '对单体造成 90% 攻击伤害，并为自身附加 55% 攻击的护盾（2 回合）。',
        mode: 'attack', target: 'enemy', ratio: 0.9, fx: 'thorn', selfShield: 0.55,
      },
      ult: {
        name: '棘甲反震', text: '为自身附加 180% 攻击的护盾（2 回合），并在 2 回合内反弹 40% 受到的伤害。',
        mode: 'shield', target: 'self', shieldRatio: 1.8, fx: 'thornarmor',
        effects: [{ kind: 'reflect', turns: 2, value: 0.4 }],
      },
      passive: { id: 'stubborn', name: '坚韧', text: '生命低于 50% 时，防御提高 30%。' },
    },
  },
  {
    id: 'tinglan',
    name: '汀兰',
    title: '水镜侍者',
    element: 'tide',
    role: 'tank',
    rarity: 'SR',
    stats: { hp: 1320, atk: 106, def: 96, spd: 96, crit: 0.06 },
    lore: '她侍奉一面会映出未来的镜子，却从不告诉别人镜子里有什么。',
    quote: '「镜子里没有你倒下的样子，放心。」',
    art: {
      hair: 'longstraight', hairColor: '#bcd9e6', hairShade: '#7196a8', eye: '#8fd0e8', skin: '#f1d7c2',
      outfit: '#243646', outfitAlt: '#41647a', trim: '#cfe8f2', accent: '#9ddcf2',
      weapon: 'tablet', ornament: 'mirror', mood: 'serene',
    },
    skills: {
      normal: {
        name: '镜波', text: '对单体造成 85% 攻击伤害，并为自身附加 45% 攻击的护盾（2 回合）。',
        mode: 'attack', target: 'enemy', ratio: 0.85, fx: 'mirrorwave', selfShield: 0.45,
      },
      ult: {
        name: '镜潮屏障', text: '使全队受到伤害降低 30%（2 回合），并附加 110% 攻击的护盾。',
        mode: 'shield', target: 'ally-all', shieldRatio: 1.1, fx: 'mirrorwall',
        effects: [{ kind: 'dmgReduce', turns: 2, value: 0.3 }],
      },
      passive: { id: 'tideguard', name: '潮护', text: '每回合开始时，为生命最低的队友附加 35% 攻击的护盾（2 回合）。' },
    },
  },
  {
    id: 'chiyuan',
    name: '赤鸢',
    title: '焰羽枪骑',
    element: 'glow',
    role: 'damage',
    rarity: 'R',
    stats: { hp: 900, atk: 132, def: 56, spd: 104, crit: 0.1 },
    lore: '她的枪尖永远烧着一簇火，那是星港最后一盏没有熄灭的灯。',
    quote: '「灯塔灭了？那就用我当灯。」',
    art: {
      hair: 'highbun', hairColor: '#e8a07a', hairShade: '#a85a3f', eye: '#f28a4b', skin: '#f2d2b6',
      outfit: '#33252b', outfitAlt: '#8a3f34', trim: '#f0b56a', accent: '#ffb06b',
      weapon: 'spear', ornament: 'flame', mood: 'bold',
    },
    skills: {
      normal: {
        name: '烈焰突', text: '对单体造成 120% 攻击伤害，并附加 3 回合灼烧（每回合 30% 攻击）。',
        mode: 'attack', target: 'enemy', ratio: 1.2, fx: 'spear',
        effects: [{ kind: 'burn', turns: 3, ratio: 0.3 }],
      },
      ult: {
        name: '燎原突刺', text: '对目标所在排的所有敌人造成 180% 攻击伤害，并附加灼烧。',
        mode: 'attack', target: 'enemy-row', ratio: 1.8, fx: 'firelance',
        effects: [{ kind: 'burn', turns: 2, ratio: 0.3 }],
      },
      passive: { id: 'flamefeather', name: '燃羽', text: '对处于灼烧状态的目标造成的伤害提高 18%。' },
    },
  },
  {
    id: 'shuangjian',
    name: '霜见',
    title: '霜弦弓手',
    element: 'tide',
    role: 'damage',
    rarity: 'SR',
    stats: { hp: 940, atk: 148, def: 56, spd: 108, crit: 0.12 },
    lore: '她的箭是冰做的，射出后会化成一场很小的雪。',
    quote: '「冷吗？再等一会儿就不冷了。」',
    art: {
      hair: 'longstraight', hairColor: '#e6f1f7', hairShade: '#9fb7c4', eye: '#a8d8ff', skin: '#f5dfcb',
      outfit: '#1f2f42', outfitAlt: '#3d5d76', trim: '#d7ecf7', accent: '#a9dcff',
      weapon: 'bow', ornament: 'frost', mood: 'cold',
    },
    skills: {
      normal: {
        name: '霜矢', text: '对单体造成 120% 攻击伤害。', mode: 'attack', target: 'enemy',
        ratio: 1.2, fx: 'frostarrow',
      },
      ult: {
        name: '寒星贯月', text: '对单体造成 280% 攻击伤害；目标速度低于自身时必定暴击。',
        mode: 'attack', target: 'enemy', ratio: 2.8, fx: 'froststar', guaranteedCritVsSlower: true,
      },
      passive: { id: 'frostmark', name: '霜痕', text: '普通攻击有 25% 概率冻结目标 1 回合。' },
    },
  },
  {
    id: 'fusha',
    name: '缚砂',
    title: '锁链舞者',
    element: 'glow',
    role: 'control',
    rarity: 'SR',
    stats: { hp: 1040, atk: 124, def: 68, spd: 108, crit: 0.09 },
    lore: '砂海之下锁着许多名字。她只记得自己那一个。',
    quote: '「安静一点，沙子在听。」',
    art: {
      hair: 'twin', hairColor: '#e7c48f', hairShade: '#a97f4e', eye: '#e8b45c', skin: '#eccaa9',
      outfit: '#332b33', outfitAlt: '#6d4a35', trim: '#e6c78e', accent: '#f0cd8a',
      weapon: 'chain', ornament: 'sand', mood: 'lazy',
    },
    skills: {
      normal: {
        name: '砂链', text: '对单体造成 105% 攻击伤害，并有 25% 概率沉默 1 回合。',
        mode: 'attack', target: 'enemy', ratio: 1.05, fx: 'chain',
        effects: [{ kind: 'silence', chance: 0.25, turns: 1 }],
      },
      ult: {
        name: '砂海囚笼', text: '对全体敌人造成 115% 攻击伤害，并沉默 2 回合。',
        mode: 'attack', target: 'enemy-all', ratio: 1.15, fx: 'sandcage',
        effects: [{ kind: 'silence', turns: 2 }],
      },
      passive: { id: 'silencemuse', name: '禁言', text: '敌人被沉默时，我方全体获得 8 点星辉能量。' },
    },
  },
  {
    id: 'moshen',
    name: '墨蜃',
    title: '蜃楼术士',
    element: 'tide',
    role: 'control',
    rarity: 'R',
    stats: { hp: 980, atk: 116, def: 64, spd: 112, crit: 0.08 },
    lore: '他住在海市蜃楼里，偶尔出来收一点别人的时间。',
    quote: '「你追的不是我，是你自己的影子。」',
    art: {
      hair: 'hood', hairColor: '#7c8fa6', hairShade: '#465468', eye: '#9fc4e8', skin: '#e8cfba',
      outfit: '#232d3a', outfitAlt: '#3f5468', trim: '#b6cfe2', accent: '#9dc6e8',
      weapon: 'orb', ornament: 'mirage', mood: 'smirk',
    },
    skills: {
      normal: {
        name: '蜃雾', text: '对单体造成 100% 攻击伤害，并使其减速 2 回合（速度 -25%）。',
        mode: 'attack', target: 'enemy', ratio: 1.0, fx: 'mirage',
        effects: [{ kind: 'slow', turns: 2, value: 0.25 }],
      },
      ult: {
        name: '蜃景迟滞', text: '对全体敌人造成 95% 攻击伤害，并使其减速 2 回合（速度 -35%）。',
        mode: 'attack', target: 'enemy-all', ratio: 0.95, fx: 'miragefield',
        effects: [{ kind: 'slow', turns: 2, value: 0.35 }],
      },
      passive: { id: 'mirageerosion', name: '幻蚀', text: '对处于减速状态的目标造成的伤害提高 15%。' },
    },
  },
  {
    id: 'xingyu',
    name: '星语',
    title: '星藤术士',
    element: 'verdant',
    role: 'damage',
    rarity: 'SSR',
    stats: { hp: 1010, atk: 150, def: 62, spd: 100, crit: 0.11 },
    lore: '她把星星种进土里，长出来的藤蔓会结出别人的噩梦。',
    quote: '「种子已经发芽了，在你脚下。」',
    art: {
      hair: 'braid', hairColor: '#d9c6f0', hairShade: '#9a7fbd', eye: '#c6a8f0', skin: '#f4dcc7',
      outfit: '#2b2a40', outfitAlt: '#4f4266', trim: '#d8c9f2', accent: '#c0a6f2',
      weapon: 'staff', ornament: 'starvine', mood: 'curious',
    },
    skills: {
      normal: {
        name: '藤鞭', text: '对单体造成 125% 攻击伤害。', mode: 'attack', target: 'enemy',
        ratio: 1.25, fx: 'vinewhip',
      },
      ult: {
        name: '星藤绽放', text: '对全体敌人造成 175% 攻击伤害，并有 35% 概率眩晕 1 回合。',
        mode: 'attack', target: 'enemy-all', ratio: 1.75, fx: 'starbloom',
        effects: [{ kind: 'stun', chance: 0.35, turns: 1 }],
      },
      passive: { id: 'starfeed', name: '星吮', text: '暴击时回复自身 6% 最大生命。' },
    },
  },
];

export const CHARACTER_MAP = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));

export const STARTER_IDS = ['luoxing', 'langes', 'yanshu'];

export function characterById(id) {
  return CHARACTER_MAP[id] ?? null;
}

// ---------------------------------------------------------------------------
// 敌人
// ---------------------------------------------------------------------------

export const ENEMIES = {
  wolf: {
    id: 'wolf', name: '裂影狼', element: 'gale', role: 'damage',
    stats: { hp: 580, atk: 98, def: 42, spd: 124, crit: 0.1 },
    normal: { name: '裂影扑击', mode: 'attack', target: 'enemy', ratio: 1.2, fx: 'slash' },
    ult: { name: '猎影撕咬', mode: 'attack', target: 'enemy', ratio: 2.3, fx: 'twinblade' },
    art: { kind: 'beast', hair: 'spike', hairColor: '#8f7fbf', eye: '#d9c8ff', outfit: '#2c2846', weapon: 'claw', ornament: 'moon' },
  },
  moss: {
    id: 'moss', name: '影苔团', element: 'verdant', role: 'tank',
    stats: { hp: 940, atk: 76, def: 82, spd: 72, crit: 0.05 },
    normal: { name: '孢雾拍击', mode: 'attack', target: 'enemy', ratio: 0.95, fx: 'root', selfShield: 0.3 },
    ult: { name: '腐孢弥漫', mode: 'attack', target: 'enemy-all', ratio: 0.9, fx: 'leafmend',
      effects: [{ kind: 'slow', turns: 2, value: 0.2 }] },
    art: { kind: 'blob', hair: 'blob', hairColor: '#7d9a68', eye: '#d9e8b0', outfit: '#3c4a32', weapon: 'none', ornament: 'spore' },
  },
  raven: {
    id: 'raven', name: '蚀羽鸦', element: 'tide', role: 'damage',
    stats: { hp: 650, atk: 104, def: 44, spd: 110, crit: 0.1 },
    normal: { name: '啄影', mode: 'attack', target: 'enemy', ratio: 1.05, fx: 'arrow' },
    ult: { name: '群鸦蔽日', mode: 'attack', target: 'enemy-all', ratio: 0.95, fx: 'shadowdance' },
    art: { kind: 'beast', hair: 'feather', hairColor: '#5c8ea8', eye: '#a8e4ff', outfit: '#22343f', weapon: 'claw', ornament: 'feather' },
  },
  nightshade: {
    id: 'nightshade', name: '潮魇', element: 'tide', role: 'heal',
    stats: { hp: 800, atk: 92, def: 58, spd: 92, crit: 0.06 },
    normal: { name: '深潮抚触', mode: 'heal', target: 'ally-lowest', healRatio: 1.1, fx: 'note' },
    ult: { name: '溺歌', mode: 'heal', target: 'ally-all', healRatio: 0.85, fx: 'tidecho',
      effects: [{ kind: 'shieldSelfTeam', turns: 2, ratio: 0.25 }] },
    art: { kind: 'spirit', hair: 'longwave', hairColor: '#6f9fb8', eye: '#9fe0f5', outfit: '#22384a', weapon: 'orb', ornament: 'wave' },
  },
  beetle: {
    id: 'beetle', name: '岩甲虫', element: 'verdant', role: 'tank',
    stats: { hp: 1200, atk: 84, def: 112, spd: 68, crit: 0.04 },
    normal: { name: '甲壳冲撞', mode: 'attack', target: 'enemy', ratio: 1.0, fx: 'root' },
    ult: { name: '岩壳壁垒', mode: 'shield', target: 'ally-all', shieldRatio: 1.1, fx: 'rootwall', taunt: 1 },
    art: { kind: 'beast', hair: 'shell', hairColor: '#8a9a6a', eye: '#d4e0a8', outfit: '#39422c', weapon: 'shell', ornament: 'root' },
  },
  servant: {
    id: 'servant', name: '星蚀侍从', element: 'glow', role: 'control',
    stats: { hp: 720, atk: 108, def: 56, spd: 102, crit: 0.09 },
    normal: { name: '蚀星斩', mode: 'attack', target: 'enemy', ratio: 1.1, fx: 'slash',
      effects: [{ kind: 'stun', chance: 0.25, turns: 1 }] },
    ult: { name: '蚀光囚锁', mode: 'attack', target: 'enemy', ratio: 2.0, fx: 'chain',
      effects: [{ kind: 'silence', turns: 1 }] },
    art: { kind: 'knight', hair: 'helm', hairColor: '#5e5470', eye: '#f2d38a', outfit: '#2a2438', weapon: 'spear', ornament: 'eclipse' },
  },
  weaver: {
    id: 'weaver', name: '虚空织者', element: 'gale', role: 'tank',
    stats: { hp: 850, atk: 96, def: 64, spd: 96, crit: 0.06 },
    normal: { name: '虚丝割', mode: 'attack', target: 'enemy', ratio: 0.95, fx: 'chain' },
    ult: { name: '织网庇护', mode: 'shield', target: 'ally-all', shieldRatio: 1.3, fx: 'mirrorwall' },
    art: { kind: 'spirit', hair: 'hood', hairColor: '#7f74a8', eye: '#c9b8ff', outfit: '#2a2740', weapon: 'orb', ornament: 'web' },
  },
  kali: {
    id: 'kali', name: '潮影领主·卡律', element: 'tide', role: 'damage', boss: true,
    stats: { hp: 2200, atk: 128, def: 84, spd: 100, crit: 0.08 },
    normal: { name: '潮刃三叠', mode: 'attack', target: 'enemy', ratio: 1.3, fx: 'mirrorwave',
      effects: [{ kind: 'slow', chance: 0.35, turns: 2, value: 0.25 }] },
    ult: { name: '潮汐葬歌', mode: 'attack', target: 'enemy-all', ratio: 1.3, fx: 'tidecho',
      effects: [{ kind: 'stun', chance: 0.3, turns: 1 }] },
    enrage: { at: 0.4, atk: 0.25, spd: 0.1, text: '卡律的潮影暴涨，歌声变得刺耳。' },
    art: { kind: 'boss', hair: 'longwave', hairColor: '#4f7f9a', eye: '#d6f4ff', outfit: '#1b2a3a', weapon: 'trident', ornament: 'wave' },
  },
  orion: {
    id: 'orion', name: '铁面守望者·俄里翁', element: 'glow', role: 'tank', boss: true,
    stats: { hp: 2800, atk: 142, def: 100, spd: 94, crit: 0.07 },
    normal: { name: '铁面重击', mode: 'attack', target: 'enemy', ratio: 1.4, fx: 'spear' },
    ult: { name: '守夜裁决', mode: 'attack', target: 'enemy', ratio: 3.0, fx: 'firelance', selfShield: 1.2,
      effects: [{ kind: 'stun', chance: 0.4, turns: 1 }] },
    enrage: { at: 0.35, atk: 0.2, spd: 0.12, text: '面具下的光燃成白色，俄里翁不再留手。' },
    art: { kind: 'boss', hair: 'helm', hairColor: '#8f8a7a', eye: '#ffe4a1', outfit: '#2c2c36', weapon: 'spear', ornament: 'sun' },
  },
  neh: {
    id: 'neh', name: '蚀星·涅赫', element: 'gale', role: 'damage', boss: true,
    stats: { hp: 3600, atk: 160, def: 108, spd: 108, crit: 0.12 },
    normal: { name: '蚀星之触', mode: 'attack', target: 'enemy', ratio: 1.35, fx: 'starbloom' },
    ult: { name: '蚀星陨落', mode: 'attack', target: 'enemy-all', ratio: 1.5, fx: 'shadowdance',
      effects: [{ kind: 'burn', turns: 2, ratio: 0.35 }] },
    enrage: { at: 0.5, atk: 0.25, spd: 0.1, text: '王座下的星骸一齐睁眼，涅赫开始吞食自己的光。' },
    art: { kind: 'boss', hair: 'crown', hairColor: '#cfc0ff', eye: '#ffd68a', outfit: '#1c1830', weapon: 'scythe', ornament: 'eclipse' },
  },
};

// ---------------------------------------------------------------------------
// 关卡
// ---------------------------------------------------------------------------

export const CHAPTERS = [
  {
    id: 'ch1', index: 1, name: '余烬星港', subtitle: '潮水带回了不该回来的东西',
    stages: [1, 6], color: '#5fc9f2',
  },
  {
    id: 'ch2', index: 2, name: '风蚀回廊', subtitle: '风穿过没有尽头的桥',
    stages: [7, 12], color: '#b49cff',
  },
  {
    id: 'ch3', index: 3, name: '蚀星王座', subtitle: '在光的尽头，星在吃自己',
    stages: [13, 18], color: '#f4c56a',
  },
];

const stage = (index, name, enemySpec, note) => {
  const chapter = CHAPTERS.find((c) => index >= c.stages[0] && index <= c.stages[1]).id;
  const isBoss = enemySpec.length === 3 && ENEMIES[enemySpec[0][0]]?.boss === true && index % 6 === 0;
  return { index, name, chapter, enemies: enemySpec.map(([enemy, level]) => ({ enemy, level })), boss: isBoss, note };
};

export const STAGES = [
  stage(1, '锈港的余响', [['wolf', 1], ['wolf', 1], ['moss', 1]], '潮水退去后，码头上留下了会呼吸的影子。'),
  stage(2, '低语货栈', [['wolf', 2], ['raven', 2], ['moss', 2]], '货箱里传出窃窃私语，像有人念着你的名字。'),
  stage(3, '潮影巡游', [['raven', 3], ['raven', 3], ['servant', 3]], '三只蚀羽鸦盘旋在灯塔上方，等着灯灭。'),
  stage(4, '褪色灯塔', [['moss', 4], ['moss', 4], ['nightshade', 4]], '灯塔的守夜人早已不在，只有潮魇替他守着。'),
  stage(5, '卡律的猎场', [['wolf', 5], ['wolf', 5], ['servant', 5]], '猎场里没有猎物，只有还在寻找猎物的影子。'),
  stage(6, '潮影领主·卡律', [['kali', 6], ['raven', 6], ['moss', 6]], '她坐在退潮的王座上，唱着一首没有人听过的歌。'),
  stage(7, '断翼长桥', [['raven', 7], ['raven', 7], ['weaver', 7]], '桥断了一半，另一半连着不该相连的地方。'),
  stage(8, '回廊低风', [['wolf', 8], ['servant', 8], ['moss', 8]], '风从背后吹来，可你明明是迎着风走的。'),
  stage(9, '镜壁岔路', [['beetle', 9], ['nightshade', 9], ['raven', 9]], '每一面镜子里的你，都走了不同的路。'),
  stage(10, '铁面巡守', [['servant', 10], ['servant', 10], ['beetle', 10]], '巡守没有脸，所以你也无法判断他在看哪里。'),
  stage(11, '俄里翁之庭', [['weaver', 11], ['beetle', 11], ['nightshade', 11]], '庭院里种满了剑，剑柄朝下，像一片墓碑。'),
  stage(12, '铁面守望者·俄里翁', [['orion', 12], ['servant', 12], ['weaver', 12]], '他守着一扇永远不会打开的门，已经守了三百年。'),
  stage(13, '坠星阶', [['servant', 13], ['raven', 13], ['wolf', 13]], '台阶每一级都比上一级更冷，星骸在脚下碎裂。'),
  stage(14, '无光回廊', [['weaver', 14], ['weaver', 14], ['beetle', 14]], '这里没有光，也没有影子，只有彼此重叠的呼吸。'),
  stage(15, '潮魇祭坛', [['nightshade', 15], ['servant', 15], ['moss', 15]], '祭坛上供着的不是神，是一颗被啃食过的星。'),
  stage(16, '蚀星近卫', [['servant', 16], ['beetle', 16], ['weaver', 16]], '近卫的铠甲里空无一物，却依然站得笔直。'),
  stage(17, '王座前夜', [['raven', 17], ['nightshade', 17], ['servant', 17]], '王座就在门后。门缝里漏出的光，是黑色的。'),
  stage(18, '蚀星·涅赫', [['neh', 18], ['servant', 18], ['weaver', 18]], '涅赫坐在自己的星骸上，正在把最后一点光咽下去。'),
];

export const STAGE_MAP = Object.fromEntries(STAGES.map((s) => [s.index, s]));

export function chapterOf(stageIndex) {
  return CHAPTERS.find((c) => stageIndex >= c.stages[0] && stageIndex <= c.stages[1]) ?? CHAPTERS[0];
}

// 敌人等级成长：等级 = 关卡序号，属性按等级递增。
export function enemyStats(enemyId, level) {
  const template = ENEMIES[enemyId];
  const lv = Math.max(1, level);
  const hp = Math.round(template.stats.hp * (1 + 0.05 * (lv - 1)));
  const atk = Math.round(template.stats.atk * (1 + 0.1 * (lv - 1)));
  const def = Math.round(template.stats.def * (1 + 0.035 * (lv - 1)));
  const spd = Math.round(template.stats.spd * (1 + 0.006 * (lv - 1)));
  return { hp, atk, def, spd, crit: template.stats.crit };
}

// ---------------------------------------------------------------------------
// 奖励：首通与重复挑战都产出资源，避免死锁。
// ---------------------------------------------------------------------------

export function stageRewards(stageIndex, firstClear = true) {
  const idx = stageIndex;
  const s = STAGE_MAP[idx];
  const elite = idx === 5 || idx === 10 || idx === 16;
  const boss = Boolean(s?.boss);
  const sand = 60 + idx * 8 + (boss ? 40 : 0);
  const luster = 120 + idx * 46 + (boss ? 160 : elite ? 80 : 0);
  const essence = boss ? 2 + Math.floor(idx / 6) : elite ? 1 : 0;
  if (firstClear) return { sand, luster, essence };
  return {
    sand: Math.max(20, Math.round(sand * 0.35)),
    luster: Math.max(60, Math.round(luster * 0.42)),
    essence: boss ? 1 : 0,
  };
}

// ---------------------------------------------------------------------------
// 招募：只用游戏内星砂，概率公开，带保底与重复转化。
// ---------------------------------------------------------------------------

export const RECRUIT = {
  costSingle: 100,
  costTen: 900,
  rates: { SSR: 5, SR: 25, R: 70 },
  pitySSR: 60,
  pitySR: 10,
  starterSand: 1500,
  starterLuster: 700,
  starterEssence: 1,
  featured: ['xingyu', 'lanyu', 'shuangjian'],
  bannerTitle: '星轨回响',
  bannerSubtitle: '在星砂落尽之前，总有人会应答。',
};

export function poolByRarity(rarity) {
  return CHARACTERS.filter((c) => c.rarity === rarity);
}

// ---------------------------------------------------------------------------
// 剧情：章节开场、Boss 前、章节收束。
// ---------------------------------------------------------------------------

export const STORY = {
  'ch1-intro': {
    chapter: 'ch1', title: '第一章 · 余烬星港',
    lines: [
      { who: '澜歌', mood: 'gentle', text: '潮水退得太快了。像是有什么东西，把海一起带走了。' },
      { who: '洛星', mood: 'resolve', text: '码头上的影子不干净。它们不是倒影。' },
      { who: '岩戍', mood: 'calm', text: '三百年前，星港也这样安静过一次。' },
      { who: '澜歌', mood: 'worried', text: '那一次，是谁守下来的？' },
      { who: '岩戍', mood: 'calm', text: '……没有人。所以这次，轮到我们了。' },
    ],
  },
  'ch1-boss': {
    chapter: 'ch1', title: '潮影领主·卡律',
    lines: [
      { who: '卡律', mood: 'cold', text: '你们踩着我的潮水，走到我的王座前。' },
      { who: '洛星', mood: 'resolve', text: '你的潮水淹了星港。' },
      { who: '卡律', mood: 'cold', text: '不。我只是把你们的倒影，还给你们。' },
      { who: '澜歌', mood: 'worried', text: '她的歌……在往我脑子里钻。' },
      { who: '岩戍', mood: 'calm', text: '捂住耳朵。剩下的交给我们。' },
    ],
  },
  'ch1-end': {
    chapter: 'ch1', title: '潮退之后',
    lines: [
      { who: '卡律', mood: 'cold', text: '你们赢不了涅赫。他连自己的光都吃得下。' },
      { who: '洛星', mood: 'resolve', text: '那就让他试试，能不能吃下我的剑。' },
      { who: '澜歌', mood: 'gentle', text: '潮水开始退了。星港……还有救。' },
    ],
  },
  'ch2-intro': {
    chapter: 'ch2', title: '第二章 · 风蚀回廊',
    lines: [
      { who: '岚羽', mood: 'sharp', text: '前面就是回廊。风里有铁锈味。' },
      { who: '洛星', mood: 'resolve', text: '你也是来追涅赫的？' },
      { who: '岚羽', mood: 'sharp', text: '我追的是一个人。他进了回廊，再没出来。' },
      { who: '岩戍', mood: 'calm', text: '回廊没有尽头。只有守门的人。' },
    ],
  },
  'ch2-boss': {
    chapter: 'ch2', title: '铁面守望者·俄里翁',
    lines: [
      { who: '俄里翁', mood: 'stoic', text: '止步。门后没有你们要的答案。' },
      { who: '岚羽', mood: 'sharp', text: '三百年了。你连自己守的是什么都忘了吧。' },
      { who: '俄里翁', mood: 'stoic', text: '我记得。门后是涅赫。门不能开。' },
      { who: '洛星', mood: 'resolve', text: '那我们就把门连同你一起推开。' },
    ],
  },
  'ch2-end': {
    chapter: 'ch2', title: '门开之前',
    lines: [
      { who: '俄里翁', mood: 'stoic', text: '进去之后，你们会看见自己的星。' },
      { who: '岚羽', mood: 'sharp', text: '什么意思？' },
      { who: '俄里翁', mood: 'stoic', text: '涅赫吃的不是光。是还没走完路的人。' },
      { who: '岩戍', mood: 'calm', text: '那就把路走完给他看。' },
    ],
  },
  'ch3-intro': {
    chapter: 'ch3', title: '第三章 · 蚀星王座',
    lines: [
      { who: '星语', mood: 'curious', text: '你们来晚了。藤已经长到王座下面了。' },
      { who: '洛星', mood: 'resolve', text: '你是谁？' },
      { who: '星语', mood: 'curious', text: '种星星的人。也是……被星星种下的人。' },
      { who: '澜歌', mood: 'worried', text: '你的影子在开花。' },
      { who: '星语', mood: 'curious', text: '别怕。花开的时候，涅赫会醒。' },
    ],
  },
  'ch3-boss': {
    chapter: 'ch3', title: '蚀星·涅赫',
    lines: [
      { who: '涅赫', mood: 'cold', text: '三百年。你们终于把路走完了。' },
      { who: '洛星', mood: 'resolve', text: '下来说话。' },
      { who: '涅赫', mood: 'cold', text: '我坐在我的星上。它快空了。' },
      { who: '岩戍', mood: 'calm', text: '所以你要吃别人的。' },
      { who: '涅赫', mood: 'cold', text: '不。我要看看，你们的光够不够亮。' },
    ],
  },
  'ch3-end': {
    chapter: 'ch3', title: '星旅未完',
    lines: [
      { who: '涅赫', mood: 'cold', text: '原来……被照亮是这种感觉。' },
      { who: '星语', mood: 'curious', text: '藤枯了。星星要重新长了。' },
      { who: '澜歌', mood: 'gentle', text: '星港的灯，今晚可以点亮了。' },
      { who: '洛星', mood: 'resolve', text: '走吧。还有很多颗星，没走完自己的路。' },
    ],
  },
};

export function storyFor(key) {
  return STORY[key] ?? null;
}

export function stageStory(stageIndex) {
  if (stageIndex === 1) return 'ch1-intro';
  if (stageIndex === 6) return 'ch1-boss';
  if (stageIndex === 7) return 'ch2-intro';
  if (stageIndex === 12) return 'ch2-boss';
  if (stageIndex === 13) return 'ch3-intro';
  if (stageIndex === 18) return 'ch3-boss';
  return null;
}

export function stageEpilogue(stageIndex) {
  if (stageIndex === 6) return 'ch1-end';
  if (stageIndex === 12) return 'ch2-end';
  if (stageIndex === 18) return 'ch3-end';
  return null;
}

// ---------------------------------------------------------------------------
// 站位：前排承伤、后排增伤。
// ---------------------------------------------------------------------------

export const ROWS = {
  front: { id: 'front', name: '前排', taken: 0.92, aggro: 3, text: '受到的伤害降低 8%，更容易被单体攻击选中。' },
  back: { id: 'back', name: '后排', dealt: 1.08, aggro: 1.2, text: '造成的伤害提高 8%，更不容易被单体攻击选中。' },
};

export const POSITION_RULE = '前排：受伤 -8%、被单体攻击选中的权重 3；后排：伤害 +8%、权重 1.2。';

// 元素克制说明
export const ELEMENT_RULE = '曜克汐、汐克苔、苔克岚、岚克曜：克制时伤害 ×1.25，被克制时承受伤害 ×0.88。';
