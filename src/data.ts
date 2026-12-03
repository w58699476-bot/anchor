import type {
  BoredomAction,
  DockItem,
  Quadrant,
  Quote,
  Settings,
  ThemeId,
  Track,
  TrackId,
  WishItem,
} from './types'

/* ---------------- Quadrants（左侧色标） ---------------- */
export const QUADRANTS: Record<Quadrant, { label: string; color: string }> = {
  q1: { label: '高危', color: '#B3261E' },
  q2: { label: '重要', color: '#0B57D0' },
  q3: { label: '常规', color: '#146C2E' },
  q4: { label: '缓冲', color: '#9A6700' },
}

export const QUADRANT_ORDER: Quadrant[] = ['q1', 'q2', 'q3', 'q4']

/* ---------------- Task colors ---------------- */
export const TASK_COLORS: { id: string; label: string; bar: string; bg: string }[] = [
  { id: 'yellow', label: '淡黄', bar: '#D9A916', bg: '#FBF0C9' },
  { id: 'green', label: '淡绿', bar: '#3E9E4A', bg: '#DEF0DA' },
  { id: 'blue', label: '淡蓝', bar: '#3A74D0', bg: '#DCEAFB' },
  { id: 'orange', label: '淡橙', bar: '#DD8530', bg: '#FBE6D2' },
  { id: 'pink', label: '淡粉', bar: '#D65786', bg: '#FBDCE5' },
]

export function taskColorById(id?: string) {
  return TASK_COLORS.find((c) => c.id === id)
}

/* ---------------- Themes ---------------- */
export const THEMES: Record<ThemeId, { label: string; hint: string }> = {
  system: { label: '系统', hint: '跟随系统' },
  light: { label: '浅色', hint: '纯白' },
  dark: { label: '深色', hint: '暗黑' },
  eye: { label: '设备', hint: '舒适绿' },
  custom: { label: '自定义', hint: '色相' },
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  hue: 262,
  glassOpacity: 0.5,
  fontScale: 1,
  wallpaper: '',
  deepseekKey: '',
  studyDnd: false,
  quickCapsules: [
    { id: 'qc1', name: '学习区', target: 'study' },
    { id: 'qc2', name: '任务清单', target: 'todos' },
  ],
}

/* ---------------- Compound tracks（复利成长） ---------------- */
export const DEFAULT_TRACKS: Record<TrackId, Track> = {
  english: {
    id: 'english',
    name: '英语 · 复利',
    subtitle: '词汇 / 精听 / 口语',
    color: '#F9AB00',
    glow: 'rgba(249,171,0,0.55)',
    defaultView: 'arc',
    progress: 0,
    stage: 0,
    daysToTipping: 60,
    streak: 0,
    checkedDays: 0,
    investLevel: 1.5,
  },
  professional: {
    id: 'professional',
    name: '专业 / AI · 复利',
    subtitle: '模型 / 工程 / 写作',
    color: '#669DF6',
    glow: 'rgba(102,157,246,0.55)',
    defaultView: 'arc',
    progress: 0,
    stage: 0,
    daysToTipping: 60,
    streak: 0,
    checkedDays: 0,
    investLevel: 1.0,
  },
  finance: {
    id: 'finance',
    name: '理财 / 储蓄 · 复利',
    subtitle: '储蓄 / 记账 / 定投',
    color: '#34A853',
    glow: 'rgba(52,168,83,0.5)',
    defaultView: 'capsule',
    progress: 0,
    stage: 0,
    daysToTipping: 60,
    streak: 0,
    checkedDays: 0,
    investLevel: 1.0,
  },
}

/* ---------------- Mobile app scheme library（学习区） ---------------- */
export const APP_LIBRARY: DockItem[] = [
  { id: 'eudic', name: '欧路词典', url: 'eudic://', glyph: 'book' },
  { id: 'anki', name: 'Anki', url: 'anki://', glyph: 'layers' },
  { id: 'bilibili', name: 'B站', url: 'bilibili://', glyph: 'play' },
  { id: 'weread', name: '微信读书', url: 'weread://', glyph: 'library' },
  { id: 'obsidian', name: 'Obsidian', url: 'obsidian://', glyph: 'brain' },
  { id: 'baicizhan', name: '百词斩', url: 'baicizhan://', glyph: 'scissors' },
  { id: 'shanbay', name: '扇贝单词', url: 'shanbay://', glyph: 'shell' },
  { id: 'quark', name: '夸克', url: 'quark://', glyph: 'atom' },
  { id: 'alipay', name: '支付宝', url: 'alipays://', glyph: 'card' },
  { id: 'feidee', name: '随手记', url: 'feidee://', glyph: 'pen' },
  { id: 'notion', name: 'Notion', url: 'notion://', glyph: 'file' },
]

export const DEFAULT_STUDY_APPS: DockItem[] = [
  { id: 'eudic', name: '欧路词典', url: 'eudic://', glyph: 'book' },
  { id: 'anki', name: 'Anki', url: 'anki://', glyph: 'layers' },
  { id: 'bilibili', name: 'B站', url: 'bilibili://', glyph: 'play' },
  { id: 'weread', name: '微信读书', url: 'weread://', glyph: 'library' },
  { id: 'obsidian', name: 'Obsidian', url: 'obsidian://', glyph: 'brain' },
  { id: 'notion', name: 'Notion', url: 'notion://', glyph: 'file' },
]

/* ---------------- Quick slices（学习最小切片） ---------------- */
export const QUICK_SLICES = ['背 20 词', '精听 1 篇', '读 5 页书', '整理 1 条笔记']

/* ---------------- Mood tags（速记/日记） ---------------- */
export const MOODS = [
  { id: 'flow', label: '心流', color: '#34A853' },
  { id: 'valley', label: '低谷蓄力', color: '#F9AB00' },
  { id: 'inspiration', label: '灵感', color: '#669DF6' },
]

/* ---------------- Quote library ---------------- */
export const QUOTE_LIBRARY: Quote[] = [
  { id: 'q1', kind: 'quote', text: '人们高估一天能做的事，却低估一年能坚持的复利。', source: '《原子习惯》' },
  { id: 'q2', kind: 'quote', text: '你不需要成为天才，你只需要比昨天好一点点。', source: '《原子习惯》' },
  { id: 'q3', kind: 'quote', text: '每一个习惯，都是对你想要成为的那种身份的一次投票。', source: '《原子习惯》' },
  { id: 'q4', kind: 'quote', text: '让新习惯小到你不可能失败。', source: '《福格行为模型》' },
  { id: 'q5', kind: 'quote', text: '失望之谷：进步常常是滞后的，你要先熬过看不见成果的谷底。', source: '《原子习惯》' },
  { id: 'q6', kind: 'quote', text: '庆祝每一次微小的成功，是让习惯生根的肥料。', source: '《福格行为模型》' },
  { id: 'q7', kind: 'quote', text: '不积跬步，无以至千里；不积小流，无以成江海。', source: '《荀子·劝学》' },
  { id: 'q8', kind: 'quote', text: '合抱之木，生于毫末；九层之台，起于累土。', source: '《道德经》' },
  { id: 'q9', kind: 'quote', text: '我们日复一日做的事情，决定了我们是怎样的人。', source: '亚里士多德' },
  { id: 'q10', kind: 'quote', text: '行为的设计，比意志力的对抗更可靠。', source: '《福格行为模型》' },
  { id: 'q11', kind: 'quote', text: '把环境改造成你想要的答案，而不是靠意志力硬撑。', source: '《原子习惯》' },
  { id: 'q12', kind: 'quote', text: '你无法控制结果，只能控制过程。过程对了，结果自会浮现。', source: '《沉思录》' },
  { id: 'q13', kind: 'quote', text: '先完成，再完美；完美是完成的敌人。', source: '现代工程格言' },
  { id: 'q14', kind: 'quote', text: '你不是在追求一个目标，而是在建立一个系统。', source: '《思考，快与慢》' },
  { id: 'q15', kind: 'quote', text: '慢即是快：真正持久的改变，都来自小步高频的累积。', source: '认知科学' },
  { id: 'q16', kind: 'quote', text: '把大目标切到 15 分钟就能启动，是战胜拖延的第一步。', source: '认知科学' },
  { id: 'q17', kind: 'quote', text: '诱惑并不在远方，它就在你每一次「再看一眼」里。', source: '《原子习惯》' },
  { id: 'q18', kind: 'quote', text: '你每一次说「不」，都是对未来自己的一次投资。', source: '现代心理学' },
  { id: 'q19', kind: 'quote', text: '复利的敌人不是慢，而是中断。别断链。', source: '《原子习惯》' },
  { id: 'q20', kind: 'quote', text: '自我控制是有限的资源，习惯才是自动化的终极形态。', source: '《思考，快与慢》' },
  { id: 'q21', kind: 'quote', text: '少则得，多则惑。', source: '《道德经》' },
  { id: 'q22', kind: 'quote', text: '千里之行，始于足下。', source: '《道德经》' },
  { id: 'q23', kind: 'quote', text: '知人者智，自知者明；胜人者有力，自胜者强。', source: '《道德经》' },
  { id: 'q24', kind: 'quote', text: '青，取之于蓝，而青于蓝。', source: '《荀子·劝学》' },
  { id: 'q25', kind: 'quote', text: '锲而不舍，金石可镂。', source: '《荀子·劝学》' },
  { id: 'q26', kind: 'quote', text: '你的注意力在哪里，你的人生就在哪里。', source: '认知科学' },
  { id: 'q27', kind: 'quote', text: '环境比意志力更强大：想读书，就把书放在枕边。', source: '《原子习惯》' },
  { id: 'q28', kind: 'quote', text: '习惯的回路是提示、渴求、回应、奖励。理解它，就能改变它。', source: '《原子习惯》' },
  { id: 'q29', kind: 'quote', text: '不要追求 100 分的完美，先追求每天 1 分的稳定。', source: '《福格行为模型》' },
  { id: 'q30', kind: 'quote', text: '今天做的微小选择，正在悄悄写下明天的你。', source: '认知科学' },
]

/* ---------------- Story library（励志微故事） ---------------- */
export const STORY_LIBRARY: Quote[] = [
  { id: 's1', kind: 'story', title: '1% 的奇迹', text: '戴夫·布雷斯福德把自行车运动拆成几百个小环节，每个环节只改进 1%：轮胎、坐垫、洗手方式、睡眠枕头……五年后，英国队从平庸一跃夺得大量奥运金牌与环法冠军。真正的复利，是无数个 1% 的叠加。', source: '英国自行车队边际增益' },
  { id: 's2', kind: 'story', title: '看不见的扎根', text: '毛竹前四年几乎不长，只在地下默默扎根；第五年雨季一到，六周就能蹿到十几米高。你以为它一夜成名，其实它已在地下深耕了四年。你现在的坚持，正是在扎根。', source: '毛竹生长传说' },
  { id: 's3', kind: 'story', title: '一度之差', text: '水加热到 211°F 还是热水，再加一度到 212°F，就开始沸腾，产生能推动火车的蒸汽。很多时候，你离「质变」只差最后那一度的坚持。', source: '212°F 相变临界点' },
  { id: 's4', kind: 'story', title: '思考之路', text: '达尔文在花园里铺了一条「思考小径」，每天绕圈散步时把难题想清楚。他一生大半灵感，都来自这段固定而重复的步行。伟大不是苦思，而是把思考嵌入日常节律。', source: '达尔文散步思考' },
  { id: 's5', kind: 'story', title: '绝境中的觉醒', text: '王阳明被贬到贵州龙场，环境恶劣、前路渺茫，他在石棺中日夜反省，最终悟出「心即理」「知行合一」。人生最黑暗的地方，往往藏着最亮的光。', source: '王阳明龙场悟道' },
  { id: 's6', kind: 'story', title: '一周一项的美德', text: '富兰克林给自己定下十三项美德，每周只专注攻克一项，用一张表格每天打卡，周而复始。他说：与其一次性想变完美，不如每次只改一个小缺点。日拱一卒，终成其人。', source: '富兰克林十三美德表' },
  { id: 's7', kind: 'story', title: '洗黑一池水', text: '王羲之练字，日复一日在池边洗笔，竟把整池清水洗成墨色，后人称「墨池」。行书《兰亭序》的飘逸，是无数个平凡的日夜一笔一笔磨出来的。', source: '王羲之墨池' },
  { id: 's8', kind: 'story', title: '十七年，一愿', text: '玄奘为求真经，独自西行五万里，穿越荒漠雪山，历时十七年。他没有马，没有后援，只有「宁向西一步死，不向东一步生」的执念。伟大的事，常始于一个不肯放弃的人。', source: '玄奘西行' },
  { id: 's9', kind: 'story', title: '一万次尝试', text: '爱迪生为找到合适的灯丝，试了上千种材料，助手劝他放弃，他却说：我没有失败，我只是找到了一万种行不通的方法。把「失败」重命名为「数据」，你就永远不会气馁。', source: '爱迪生发明灯泡' },
  { id: 's10', kind: 'story', title: '用跑步思考', text: '图灵是出色的马拉松跑者，很多计算机难题的解法，都是他在长跑途中想通的。他相信，身体的有氧律动能让大脑进入更深层的运算。灵感，常常在持续运动里自动浮现。', source: '图灵长跑' },
  { id: 's11', kind: 'story', title: '一个字的光', text: '又盲又聋的海伦·凯勒，在老师安妮把「water」写在她手心并引她触水的那一刻，突然理解了文字与世界。此后她学会读写、考入大学。一个词的启蒙，改变了她的一生。', source: '海伦·凯勒' },
  { id: 's12', kind: 'story', title: '十年批阅', text: '曹雪芹家道中落后，在贫困中「披阅十载，增删五次」，写下《红楼梦》。生前几乎无人问津，身后却成千古绝唱。真正的作品，值得你用一生慢慢打磨。', source: '曹雪芹与红楼梦' },
  { id: 's13', kind: 'story', title: '无知的智慧', text: '苏格拉底说「我唯一知道的，就是我一无所知」。他每天在雅典街头与人对话、追问，通过承认无知而逼近真知。承认自己不懂，往往是变强的开始。', source: '苏格拉底' },
  { id: 's14', kind: 'story', title: '从几吨里找一克', text: '居里夫妇在简陋棚屋里，手工搅拌几吨沥青铀矿，四年才提炼出零点一克镭。那个微弱的蓝光，照亮了整个现代科学。极致的耐心，能从一个渺小的坚持里炼出伟大。', source: '居里夫人提炼镭' },
  { id: 's15', kind: 'story', title: '扫好眼前这块地', text: '稻盛和夫初入职场时，把一份普通工作做到极致：今天扫这块地，明天就想怎样扫得更干净、更省力。他说，全力过好「今天」，明天自会到来。伟大，藏在一件件小事里。', source: '稻盛和夫扫地哲学' },
]

/* ---------------- Boredom rescue（无聊急救） ---------------- */
export const BOREDOM_ACTIONS: BoredomAction[] = [
  { id: 'b1', label: '精听 3 句英文播客', minutes: 5, track: 'english' },
  { id: 'b2', label: '背 10 个新单词', minutes: 5, track: 'english' },
  { id: 'b3', label: '读 1 页技术文档', minutes: 5, track: 'professional' },
  { id: 'b4', label: '整理一条 AI 笔记', minutes: 5, track: 'professional' },
  { id: 'b5', label: '记下今日一笔开销', minutes: 3, track: 'finance' },
  { id: 'b6', label: '给明天存 10 元', minutes: 2, track: 'finance' },
  { id: 'b7', label: '写三行随笔', minutes: 4, track: 'professional' },
  { id: 'b8', label: '做 10 个深呼吸', minutes: 2, track: 'professional' },
]

/* ---------------- Wish shop presets（金币银行） ---------------- */
export const WISH_PRESETS: WishItem[] = [
  { id: 'w1', name: '一杯手冲咖啡', cost: 30, redeemed: false },
  { id: 'w2', name: '一场电影', cost: 60, redeemed: false },
  { id: 'w3', name: '一本新书', cost: 80, redeemed: false },
  { id: 'w4', name: '半天自由日', cost: 120, redeemed: false },
]

/* ---------------- AI fallback ---------------- */
export const VALLEY_STORIES: Quote[] = [
  { text: '失望之谷：你此刻的努力正在悄悄累积，只是曲线还没开始抬头。别停。', source: '《原子习惯》' },
  { text: '冰在 0°C 之前，看不出任何变化；但温度每升一点，都在为融化蓄能。', source: '复利临界点隐喻' },
  { text: '习惯的果实，总是在你几乎要放弃的那一刻之后才成熟。', source: '《福格行为模型》' },
  { text: '每天进步 1%，一年后你是原来的 37 倍。', source: '复利公式 1.01^365' },
]
