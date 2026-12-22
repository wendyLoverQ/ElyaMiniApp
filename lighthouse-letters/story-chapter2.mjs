// 《灯塔来信》第二章：四刻行动枢纽与三条主线（灯、真相、撤离）。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash

export const CHAPTER2_NODES = {
  hub: {
    chapter: 'ch2',
    title: '四刻之间',
    scene: '塔下',
    kind: 'hub',
    lines: [
      '雨顺着塔身往下淌，把整座灯塔洗成一根湿漉漉的骨头。',
      '你只有四刻。每一刻只能做一件事，做完就少一刻，潮汐号不会等你。',
    ],
    choices: [],
  },

  // —— 灯线 ——
  a_cabinet: {
    chapter: 'ch2',
    title: '铜柜',
    scene: '灯室',
    cost: 1,
    need: { item: 'brassKey' },
    lock: '铜柜的钥匙还在风铃下面',
    returnTo: 'hub',
    lines: [
      '黄铜钥匙进锁孔时几乎没有阻力，像这把锁已经等了很久。',
      '铜柜里铺着旧毛毡，毛毡上躺着一只玻璃罩灯泡，纸标签上印着：一九六三，备用。旁边还有一小袋磷粉，结成了硬块。',
      '柜门内侧贴着一张手写清单，祖父的字：灯泡一、磷粉一、油半壶、钥匙一把。最后一行被划掉了，只剩下一个墨点。',
    ],
    letter: 'l5',
    give: ['spareBulb', 'phosphor'],
    choices: [
      { text: '把灯泡和磷粉都带上', to: 'hub' },
    ],
  },

  a_repair: {
    chapter: 'ch2',
    title: '转机',
    scene: '灯室',
    cost: 1,
    need: { item: 'spareBulb' },
    lock: '还没有备用灯泡',
    freeWhenHelped: true,
    returnTo: 'hub',
    lines: [
      '你把灯泡装进灯座，铜口对得很准，像它本来就该在那里。',
      '转机的主轴卡着。接缝里还留着祖父上过油的痕迹，你顺着那层旧油把锈一点点刮开，再从背面推。铁锈像一层皮一样剥下来，落在你的手背上。',
    ],
    branches: [
      {
        when: { trust: 'shenwu', min: 2 },
        lines: [
          '楼梯上有脚步声。沈雾抱着工具箱站在门口，红雨衣还在滴水。',
          '“你祖父修这个，从来不一个人修。”她把袖子挽上去，手伸进齿轮之间，“我数三下，你推。”',
          '三下之后，转机转了半圈，停住，又转了半圈。它活过来了。',
          '她没有抬头：“别谢我。我只是不想再听一次钟声。”',
        ],
        set: { shenwuHelped: true, lampReady: true },
        trust: { shenwu: 1 },
        free: true,
      },
      {
        when: { flag: 'mechanismStrained' },
        lines: [
          '主轴是弯的。你换了三个角度都推不动，最后只能把整根轴卸下来，用石头一点点敲直。',
          '敲到第七下，齿轮终于咬合。你的手心全是铁锈，洗不掉，只能先忍着。',
        ],
        set: { lampReady: true },
      },
      {
        when: {},
        lines: [
          '齿轮一格一格地咬合，像有人在很深的地方慢慢醒来。你把把手推到底，听见里面传来均匀的、几乎是温柔的转动声。',
        ],
        set: { lampReady: true },
      },
    ],
    choices: [
      { text: '回到塔下', to: 'hub' },
    ],
  },

  a_light: {
    chapter: 'ch2',
    title: '点火',
    scene: '灯室',
    cost: 1,
    need: { flag: 'lampReady' },
    lock: '转机还没有修好',
    returnTo: 'hub',
    lines: [
      '你合上电闸。继电器跳了一下，又跳了一下，像有谁在门后犹豫。',
      '然后灯亮了。',
      '光从玻璃罩里冲出去，穿过雨，切进海面。整间灯室在那一瞬间变成了白的，你看见自己的手在光里发抖。',
      '远处传来一声很长的汽笛。潮汐号看见了。',
    ],
    branches: [
      {
        when: { item: 'crewList' },
        set: { lampLit: true, ferryWarned: true, warnedByLamp: true },
        lines: [
          '你手里有那张四十三行的名单。你走到灯室外的平台上，用手电筒对着海面打出三短一长：浮标偏西。',
          '汽笛又响了一次，短了半拍。何顺收到了。',
        ],
      },
      {
        when: {},
        set: { lampLit: true },
        lines: [
          '汽笛又响了一次。你不知道他有没有看懂灯语，但你至少让他看见了岸。',
        ],
      },
    ],
    choices: [
      { text: '回到塔下', to: 'hub' },
    ],
  },

  // —— 真相线 ——
  b_log: {
    chapter: 'ch2',
    title: '抽屉里的那一页',
    scene: '灯室',
    cost: 1,
    lines: [
      '书桌最下面一层抽屉锁着，钥匙孔比铜柜的小一圈。黄铜钥匙插进去，转了半圈就开了。',
      '抽屉里只有一样东西：一页从值班日志上撕下来的纸，边缘不整齐。一九九八年十一月三日，廿三时四十分。灯：正常。',
      '“正常”两个字写得用力过猛，纸背都凸起来了。签名处被涂改过两次，最后一次的笔迹压住了前一次，可透过灯还是能看见：周砚山。',
      '你翻到纸背，发现铅笔写了一行很淡的小字，几乎被擦掉：“他们让我关的。”',
    ],
    letter: 'l3',
    give: ['logPage'],
    set: { know1998: true },
    choices: [
      { text: '把这一页收进内袋', to: 'hub' },
    ],
  },

  b_confront: {
    chapter: 'ch2',
    title: '诊所的灯',
    scene: '诊所',
    cost: 1,
    need: { item: 'logPage' },
    lock: '你还没有拿到那一页日志',
    returnTo: 'hub',
    lines: [
      '诊所里还有三个人在避雨。陈望看见你手里的纸，手上的动作停了。',
      '你把那一页放在桌上，没有质问，只是把它摊平。',
      '他看了很久，久到有人开始咳嗽。然后他说：“是我签的字。公司说，那晚的检修没做完，如果灯是亮的，责任就在灯塔；如果灯是灭的，责任在船上。”',
      '“你祖父不肯签。他们就说，那就签你外祖母的医药费。”',
      '屋里安静下来。雨声突然变得很大。',
    ],
    branches: [
      {
        when: { trust: 'shenwu', min: 1 },
        set: { truthPublic: true, chenTestimony: true },
        trust: { chen: 1 },
        lines: [
          '门被推开，沈雾站在门口，红雨衣上的水在地上积了一小滩。她什么都没说，只是把那张纸拿起来，念了一遍，念给屋里所有人听。',
          '念完之后她说：“我父亲是白鹭号的大副。这十七年，我一直以为是我父亲数错了浮标。”',
        ],
      },
      {
        when: {},
        set: { truthPublic: true, chenTestimony: true },
        lines: [
          '“你要说出去，就说。”陈望把笔放在桌上，“我签过一次假字，不想再签第二次。”',
          '他撕下一张处方笺，写下自己的名字和日期，推给你。那是最简单的一份证词，重得像一块石头。',
        ],
      },
    ],
    choices: [
      { text: '回到塔下', to: 'hub' },
    ],
  },

  // —— 撤离线 ——
  c_battery: {
    chapter: 'ch2',
    title: '手帕包着的电池',
    scene: '气象站',
    cost: 1,
    lines: [
      '气象站的无线电开着，指示灯是暗的。你拧开外壳，线路整齐，没有断。只是电池仓是空的。',
      '沈雾站在窗前，手插在雨衣口袋里。那个口袋的形状，比另一边鼓。',
      '“我说过，没电了。”她说。',
    ],
    letter: 'l4',
    branches: [
      {
        when: { flag: 'know1998' },
        set: { hasBatteryReady: true },
        trust: { shenwu: 1 },
        give: ['battery'],
        lines: [
          '你说：“白鹭号那晚，灯是被人关掉的。签字的是陈望，让他签的人在公司。”',
          '她的手在口袋里停了很久。然后她把手帕包着的电池放在桌上，推过来，动作很轻，像放下一样很重的东西。',
          '“我父亲是大副。”她说，“他死的时候，手里还握着一只浮标的编号牌。”',
        ],
      },
      {
        when: { item: 'crewList' },
        set: { hasBatteryReady: true },
        give: ['battery'],
        lines: [
          '你把那张四十三行的名单摊在雷达屏幕上：“何顺的船，今晚进港。四十三个人。”',
          '沈雾看了很久，最后从口袋里掏出一块用蓝色手帕包着的电池，放在桌上。',
          '“我不是不想给。”她说，“我是不想再听见有人死在雾里，而我在岸上。”',
        ],
      },
      {
        when: {},
        set: { hasBatteryReady: true },
        give: ['battery'],
        lines: [
          '你没有再问。你伸手去够工具箱，她先一步把电池放在桌上，转过身去。',
          '“拿去吧。”她说，“反正我也撑不到明天早上。”',
          '她的声音很平，平得不像在说自己的事。',
        ],
      },
    ],
    choices: [
      { text: '回到塔下', to: 'hub' },
    ],
  },

  c_bell: {
    chapter: 'ch2',
    title: '钟绳',
    scene: '钟楼',
    cost: 1,
    returnTo: 'hub',
    lines: [
      '岛钟挂在钟楼最上层，绳子上生了一层绿霉。你拉了两下，绳子在滑轮里卡住，钟只闷闷地响了一声。',
      '西街的窗子亮了几扇，又灭了。没有人出来。',
    ],
    branches: [
      {
        when: { flag: 'bellTaken' },
        set: { villagersWarned: true },
        trust: { ache: 1 },
        lines: [
          '你想起怀里的风铃。你把它解下来，挂在钟舌下面，用绳子固定住，然后用力摇。',
          '风铃的声音很小，但很尖，像有人在雨里一直叫一个人的名字。这一次，西街的窗子一扇接一扇地亮了。',
          '阿澈第一个跑出来，没穿雨衣，抱着他的纸船。他仰头看你，眼睛亮得不正常。',
        ],
      },
      {
        when: {},
        set: { villagersWarned: true },
        lines: [
          '你爬上滑轮架，用肩膀顶住卡死的绳结，一点一点把它磨松。手掌磨破了，血混在雨里看不出来。',
          '钟终于响了。一声，两声，七声——这是岛上约定的“上高地”。',
          '西街的窗子一扇接一扇地亮了。',
        ],
      },
    ],
    choices: [
      { text: '回到塔下', to: 'hub' },
    ],
  },

  c_radio: {
    chapter: 'ch2',
    title: '呼叫潮汐号',
    scene: '气象站',
    cost: 1,
    need: { item: 'battery' },
    lock: '你还没有可以用的电池',
    returnTo: 'hub',
    lines: [
      '电池装进去，指示灯亮了，绿得像一只很小的眼睛。你调频，噪声里有人在咳嗽。',
      '“潮汐号，潮汐号，这里是灯岬。四号浮标位置偏移，偏西约七十米。转向时不要按旧标记。”',
      '对面沉默了四秒。然后是何顺的声音，隔着雨和静电：“收到了。谁在说话？”',
      '你说：“守灯人。”',
      '他笑了一声，很短：“老周？他三个月前就走了。”',
      '你说：“现在是我。”',
    ],
    branches: [
      {
        when: { flag: 'knowsBuoy' },
        set: { ferryWarned: true, warnedByRadio: true, warnPrecise: true },
        lines: [
          '“浮标偏西七十米，我记下了。”他说，“谢谢你，守灯人。”',
        ],
      },
      {
        when: {},
        set: { ferryWarned: true, warnedByRadio: true },
        lines: [
          '“浮标偏了？偏哪儿？说清楚。”他又问了一遍，你只能把记得的数字报过去，声音发抖。',
          '“行，我慢车。”他说，“守灯人，把灯点上。”',
        ],
      },
    ],
    choices: [
      { text: '回到塔下', to: 'hub' },
    ],
  },
};
