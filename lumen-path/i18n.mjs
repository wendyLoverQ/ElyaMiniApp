// 界面文案：跟随 Elya 宿主语言，当前提供简体中文、繁体中文与英文；其余语言回落到英文。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash

const zhCN = {
  'app.name': '流光谜径',
  'app.tagline': '转动组件，把光送到每一座光庭',
  'app.help': '玩法',
  'app.close': '关闭',
  'app.back': '返回',

  'select.progress': '已通关 {done} / {total} · 星光 {stars} / {max}',
  'select.continue': '继续第 {level} 关',
  'select.chapter': '第 {index} 章',
  'select.level': '第 {level} 关',
  'select.locked': '未解锁',
  'select.stars': '{stars} 星',
  'select.recent': '最近通关：第 {level} 关 · {stars} 星 · {moves} 步',
  'select.aria': '第 {level} 关，{stars} 星',
  'select.ariaLocked': '第 {level} 关，尚未解锁',

  'game.level': '第 {level} 关',
  'game.chapter': '第 {index} 章 · {name}',
  'game.objective': '点亮 {count} 座光庭',
  'game.branch': '含三通',
  'game.fixed': '含固定件',
  'hud.moves': '步数',
  'hud.target': '目标',
  'hud.hints': '提示',

  'status.progress': '光庭 {lit} / {total} · 漏光 {leaks}',
  'status.leaking': '有 {leaks} 处漏光，光走不到尽头',
  'status.ready': '转动组件，让光抵达光庭',
  'status.solved': '光路已闭合',

  'action.undo': '撤销',
  'action.reset': '重置',
  'action.hint': '提示',

  'hint.none': '当前没有需要提示的组件',
  'hint.fixed': '固定件不能旋转',
  'hint.applied': '第 {row} 行第 {col} 列：{direction}旋转',

  'result.title': '光路闭合',
  'result.stars': '{stars} 星',
  'result.moves': '步数 {moves} · 目标 {par}',
  'result.hints': '提示 {hints} 次',
  'result.best': '最佳 {moves} 步',
  'result.next': '下一关',
  'result.replay': '再玩一次',
  'result.levels': '关卡选择',
  'result.finish': '全部关卡已点亮',

  'guide.title': '玩法与操作',
  'guide.rule1': '点击可旋转组件，顺时针转 90°；右键反向旋转。',
  'guide.rule2': '光从光源出发，相邻两格必须彼此相对才会接通。',
  'guide.rule3': '所有光庭点亮且没有漏光才算通关；漏光处是珊瑚色虚线。',
  'guide.rule4': '撤销退回上一步，重置回到本关开始时并清空步数。',
  'guide.rule5': '提示指向设计路径上最靠近光源的错误组件。',
  'guide.rule6': '不用提示且在目标步数 +2 内为三星；提示不超过 2 次且在 +8 内为两星。',
  'guide.rule7': '带斜纹的固定件不能旋转，只能绕行。',
  'guide.rule8': '拖动顶部标题栏移动窗口；游戏区域只响应点击。',

  'storage.restoring': '正在恢复存档…',
  'storage.readFailed': '无法读取存档（{code}）',
  'storage.writeFailed': '存档写入失败（{code}）',
  'storage.invalid': '存档内容无法识别，已按新进度开始',
  'storage.retry': '重试',
  'storage.fresh': '以新进度开始',
  'storage.memoryOnly': '未连接到 Elya 运行时，本次进度只保留在内存中。',
  'storage.dismiss': '知道了',

  'aria.board': '{size} × {size} 棋盘',
  'aria.tile': '第 {row} 行第 {col} 列，{shape}，{state}',
  'shape.line': '直管',
  'shape.bend': '弯管',
  'shape.branch': '三通',
  'shape.cap': '端点',
  'shape.source': '光源',
  'shape.sink': '光庭',
  'state.lit': '已通光',
  'state.leak': '漏光',
  'state.dark': '未通光',
  'state.fixed': '固定',
};

const zhTW = {
  'app.name': '流光謎徑',
  'app.tagline': '轉動組件，把光送到每一座光庭',
  'app.help': '玩法',
  'app.close': '關閉',
  'app.back': '返回',

  'select.progress': '已通關 {done} / {total} · 星光 {stars} / {max}',
  'select.continue': '繼續第 {level} 關',
  'select.chapter': '第 {index} 章',
  'select.level': '第 {level} 關',
  'select.locked': '未解鎖',
  'select.stars': '{stars} 星',
  'select.recent': '最近通關：第 {level} 關 · {stars} 星 · {moves} 步',
  'select.aria': '第 {level} 關，{stars} 星',
  'select.ariaLocked': '第 {level} 關，尚未解鎖',

  'game.level': '第 {level} 關',
  'game.chapter': '第 {index} 章 · {name}',
  'game.objective': '點亮 {count} 座光庭',
  'game.branch': '含三通',
  'game.fixed': '含固定件',
  'hud.moves': '步數',
  'hud.target': '目標',
  'hud.hints': '提示',

  'status.progress': '光庭 {lit} / {total} · 漏光 {leaks}',
  'status.leaking': '有 {leaks} 處漏光，光走不到盡頭',
  'status.ready': '轉動組件，讓光抵達光庭',
  'status.solved': '光路已閉合',

  'action.undo': '復原',
  'action.reset': '重設',
  'action.hint': '提示',

  'hint.none': '目前沒有需要提示的組件',
  'hint.fixed': '固定件不能旋轉',
  'hint.applied': '第 {row} 行第 {col} 欄：{direction}旋轉',

  'result.title': '光路閉合',
  'result.stars': '{stars} 星',
  'result.moves': '步數 {moves} · 目標 {par}',
  'result.hints': '提示 {hints} 次',
  'result.best': '最佳 {moves} 步',
  'result.next': '下一關',
  'result.replay': '再玩一次',
  'result.levels': '關卡選擇',
  'result.finish': '全部關卡已點亮',

  'guide.title': '玩法與操作',
  'guide.rule1': '點擊可旋轉組件，順時針轉 90°；右鍵反向旋轉。',
  'guide.rule2': '光從光源出發，相鄰兩格必須彼此相對才會接通。',
  'guide.rule3': '所有光庭點亮且沒有漏光才算通關；漏光處是珊瑚色虛線。',
  'guide.rule4': '復原退回上一步，重設回到本關開始時並清空步數。',
  'guide.rule5': '提示指向設計路徑上最靠近光源的錯誤組件。',
  'guide.rule6': '不用提示且在目標步數 +2 內為三星；提示不超過 2 次且在 +8 內為兩星。',
  'guide.rule7': '帶斜紋的固定件不能旋轉，只能繞行。',
  'guide.rule8': '拖動頂部標題列移動視窗；遊戲區域只回應點擊。',

  'storage.restoring': '正在恢復存檔…',
  'storage.readFailed': '無法讀取存檔（{code}）',
  'storage.writeFailed': '存檔寫入失敗（{code}）',
  'storage.invalid': '存檔內容無法辨識，已按新進度開始',
  'storage.retry': '重試',
  'storage.fresh': '以新進度開始',
  'storage.memoryOnly': '未連接到 Elya 執行環境，本次進度只保留在記憶體中。',
  'storage.dismiss': '知道了',

  'aria.board': '{size} × {size} 棋盤',
  'aria.tile': '第 {row} 行第 {col} 欄，{shape}，{state}',
  'shape.line': '直管',
  'shape.bend': '彎管',
  'shape.branch': '三通',
  'shape.cap': '端點',
  'shape.source': '光源',
  'shape.sink': '光庭',
  'state.lit': '已通光',
  'state.leak': '漏光',
  'state.dark': '未通光',
  'state.fixed': '固定',
};

const en = {
  'app.name': 'Lumen Path',
  'app.tagline': 'Turn the pieces and lead the light to every shrine',
  'app.help': 'How to play',
  'app.close': 'Close',
  'app.back': 'Back',

  'select.progress': 'Solved {done} / {total} · Stars {stars} / {max}',
  'select.continue': 'Continue level {level}',
  'select.chapter': 'Chapter {index}',
  'select.level': 'Level {level}',
  'select.locked': 'Locked',
  'select.stars': '{stars} stars',
  'select.recent': 'Last clear: level {level} · {stars} stars · {moves} moves',
  'select.aria': 'Level {level}, {stars} stars',
  'select.ariaLocked': 'Level {level}, locked',

  'game.level': 'Level {level}',
  'game.chapter': 'Chapter {index} · {name}',
  'game.objective': 'Light {count} shrines',
  'game.branch': 'Branches',
  'game.fixed': 'Fixed pieces',
  'hud.moves': 'Moves',
  'hud.target': 'Target',
  'hud.hints': 'Hints',

  'status.progress': 'Shrines {lit} / {total} · Spills {leaks}',
  'status.leaking': '{leaks} spill(s) — the light stops in the dark',
  'status.ready': 'Turn the pieces so the light reaches the shrines',
  'status.solved': 'The path is closed',

  'action.undo': 'Undo',
  'action.reset': 'Reset',
  'action.hint': 'Hint',

  'hint.none': 'Nothing left to point at',
  'hint.fixed': 'Fixed pieces cannot turn',
  'hint.applied': 'Row {row}, column {col}: turn {direction}',

  'result.title': 'The path is closed',
  'result.stars': '{stars} stars',
  'result.moves': 'Moves {moves} · target {par}',
  'result.hints': '{hints} hints',
  'result.best': 'Best {moves} moves',
  'result.next': 'Next level',
  'result.replay': 'Play again',
  'result.levels': 'Levels',
  'result.finish': 'Every level is lit',

  'guide.title': 'How to play',
  'guide.rule1': 'Click a rotatable piece to turn it clockwise; right-click turns it back.',
  'guide.rule2': 'Light leaves the source only when two neighbouring pieces face each other.',
  'guide.rule3': 'A level is solved when every shrine is lit and nothing spills; spills are coral dashes.',
  'guide.rule4': 'Undo steps back one move; reset returns the board and the move count to the start.',
  'guide.rule5': 'Hints point at the nearest wrong piece along the designed route.',
  'guide.rule6': 'Three stars: no hints and within target +2 moves. Two stars: at most 2 hints and within +8.',
  'guide.rule7': 'Hatched pieces are fixed and must be routed around.',
  'guide.rule8': 'Drag the top title bar to move the window; the play area only takes clicks.',

  'storage.restoring': 'Restoring your saved game…',
  'storage.readFailed': 'Could not read the saved game ({code})',
  'storage.writeFailed': 'Could not save your progress ({code})',
  'storage.invalid': 'The saved game could not be read; starting a new run',
  'storage.retry': 'Retry',
  'storage.fresh': 'Start fresh',
  'storage.memoryOnly': 'Elya runtime not detected; progress stays in memory for this run.',
  'storage.dismiss': 'Dismiss',

  'aria.board': '{size} by {size} board',
  'aria.tile': 'Row {row}, column {col}, {shape}, {state}',
  'shape.line': 'line',
  'shape.bend': 'bend',
  'shape.branch': 'branch',
  'shape.cap': 'cap',
  'shape.source': 'source',
  'shape.sink': 'shrine',
  'state.lit': 'lit',
  'state.leak': 'spilling',
  'state.dark': 'dark',
  'state.fixed': 'fixed',
};

export const catalogs = { 'zh-CN': zhCN, 'zh-TW': zhTW, en };

export function resolveLocale(raw) {
  if (typeof raw !== 'string') return 'en';
  if (raw === 'zh-CN' || raw === 'zh-TW') return raw;
  if (/^zh/i.test(raw)) return 'zh-CN';
  return 'en';
}

export function createTranslator(locale) {
  const catalog = catalogs[resolveLocale(locale)] ?? catalogs.en;
  return (key, values) => {
    const template = catalog[key] ?? catalogs.en[key] ?? key;
    if (!values) return template;
    return template.replace(/\{(\w+)\}/g, (match, name) => (
      Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : match
    ));
  };
}
