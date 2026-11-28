/**
 * 单词探险队 · 绘本塔罗牌图鉴数据
 * - rarity: 'normal'（普通卡池，消耗黄色星星） | 'rare'（珍贵卡池，消耗彩色星星）
 * - 每张牌包含：名字(name)、形容(trait)、故事(story)、幕后小八卦(secret)、插画(image)
 */
export const TAROT_CARDS = [
  // ========== 普通卡池（8 张 · 消耗 1 颗黄星） ==========
  {
    id: 'sun-fox',
    roman: 'I',
    name: '晨光小狐',
    rarity: 'normal',
    trait: '热情 · 好奇 · 充满活力',
    story: '每天太阳刚升起，晨光小狐就会背上小书包跑进森林，把新学会的英文单词悄悄唱给露珠听。',
    secret: '据印刷厂小道消息，画师原本想把它画成柴犬，结果手一抖把耳朵拉太长，只好连夜改名叫“狐狸”。',
    image: 'tarot/sun-fox.svg'
  },
  {
    id: 'moon-owl',
    roman: 'II',
    name: '星夜猫头鹰',
    rarity: 'normal',
    trait: '安静 · 聪明 · 善于思考',
    story: '月光洒在树梢时，猫头鹰博士总爱眨着大眼睛翻看词典，它说每个单词都是一颗会发光的小星星。',
    secret: '其实它已经连续三年把《英语词典》拿反了，全靠猫头鹰能把脖子转 180 度硬撑着博士人设。',
    image: 'tarot/moon-owl.svg'
  },
  {
    id: 'cloud-bunny',
    roman: 'III',
    name: '棉花云朵兔',
    rarity: 'normal',
    trait: '温柔 · 轻盈 · 爱做白日梦',
    story: '软绵绵的云朵兔最喜欢在蓝天里蹦蹦跳跳，每当你答对一道题，它就会在天上画出一朵棉花糖。',
    secret: '曾因为太像棉花糖，差点被路过的蜂蜜小熊一口啃掉左耳，从此坚决拒绝和熊排在同一行图鉴里。',
    image: 'tarot/cloud-bunny.svg'
  },
  {
    id: 'forest-deer',
    roman: 'IV',
    name: '森之小鹿',
    rarity: 'normal',
    trait: '勇敢 · 专注 · 稳步前行',
    story: '鹿角上挂着金色树叶的小鹿从不怕迷路，因为只要坚持每天记几个词，就能走出最美的探险路线。',
    secret: '头顶那片“金色魔法叶”其实是它在操场捡的巧克力金箔纸，但全森林都在夸帅，它至今不敢说真相。',
    image: 'tarot/forest-deer.svg'
  },
  {
    id: 'honey-bear',
    roman: 'V',
    name: '蜂蜜小熊',
    rarity: 'normal',
    trait: '友善 · 耐心 · 乐于分享',
    story: '蜂蜜小熊有一罐永远吃不完的甜蜂蜜，它总把最甜的那一勺送给认真完成闯关的小朋友。',
    secret: '嘴上天天喊“乐于分享”，但每次递出蜂蜜罐前，它都会趁你不注意把大汤勺悄悄换成牙签大小的迷你勺。',
    image: 'tarot/honey-bear.svg'
  },
  {
    id: 'wave-dolphin',
    roman: 'VI',
    name: '浪花海豚',
    rarity: 'normal',
    trait: '灵动 · 快乐 · 反应超快',
    story: '浪花海豚跃出蓝色海面时，会发出清脆的笑声，好像在为你大声鼓掌：“答得又快又准！”',
    secret: '它每次跳出水面都在大笑，其实并不是特别开心，纯粹是因为海风太咸吹得它实在闭不上嘴。',
    image: 'tarot/wave-dolphin.svg'
  },
  {
    id: 'star-cat',
    roman: 'VII',
    name: '许愿星猫',
    rarity: 'normal',
    trait: '机灵 · 优雅 · 好运相伴',
    story: '传说摸一摸许愿星猫的小胡须，那些容易记混的英语单词就会乖乖排好队住进你的脑袋里。',
    secret: '许愿确实很灵——前提是你得先上交一条小鱼干，不然它会偷偷把你背的 apple 篡改成 pineapple。',
    image: 'tarot/star-cat.svg'
  },
  {
    id: 'clover-frog',
    roman: 'VIII',
    name: '幸运荷叶蛙',
    rarity: 'normal',
    trait: '乐观 · 幸运 · 不怕犯错',
    story: '就算偶尔选错也没关系，幸运荷叶蛙会顶着三叶草跳出来告诉你：“再试一次，好运就在下一题！”',
    secret: '头顶的三叶草其实是拿双面胶粘上去的，上次打了个大喷嚏，差点把三叶草喷到隔壁数学课本里。',
    image: 'tarot/clover-frog.svg'
  },

  // ========== 珍贵卡池（6 张 · 消耗 1 颗彩星） ==========
  {
    id: 'rainbow-unicorn',
    roman: '★ I',
    name: '彩虹独角兽',
    rarity: 'rare',
    trait: '梦幻 · 闪耀 · 满分守护者',
    story: '只有全对通关时落下的彩色星光，才能召唤出踏着七色彩虹而来的独角兽，为你送上最闪亮的荣耀。',
    secret: '别被它圣洁的外表骗了，那根金角其实是夜市荧光棒改造的，半夜没电时还会滴滴滴闪红灯报警。',
    image: 'tarot/rainbow-unicorn.svg'
  },
  {
    id: 'starlight-whale',
    roman: '★ II',
    name: '星海巨鲸',
    rarity: 'rare',
    trait: '辽阔 · 神秘 · 遨游宇宙',
    story: '星海巨鲸游过银河深处，背上载着装满全世界语言与故事的宝藏，只向最认真的小探险家展开船帆。',
    secret: '对外号称“向往宇宙星辰”，真实原因是它吃太胖在普通池塘里转不了身，被迫申请了银河系特大号泳池。',
    image: 'tarot/starlight-whale.svg'
  },
  {
    id: 'sun-dragon',
    roman: '★ III',
    name: '烈日小龙',
    rarity: 'rare',
    trait: '炽热 · 自信 · 勇往直前',
    story: '别看烈日小龙个头小小，它呼出的不是火苗，而是温暖的金色火花，能瞬间点亮整间教室的欢呼声。',
    secret: '传说中能照亮教室的“金色火花”，其实是它昨晚偷吃烤红薯烫到舌头时哈出来的残余火星子。',
    image: 'tarot/sun-dragon.svg'
  },
  {
    id: 'crystal-phoenix',
    roman: '★ IV',
    name: '琉璃凤凰',
    rarity: 'rare',
    trait: '绚丽 · 坚韧 · 破茧闪光',
    story: '琉璃凤凰的每一根羽毛都折射着彩虹光芒，它见证着你从认识第一个单词到满分通关的每一次成长。',
    secret: '因为每次出场都非要漫天撒彩虹亮片，搞得收藏馆保洁大叔每天扫地扫到怀疑人生，已对它开出三次罚单。',
    image: 'tarot/crystal-phoenix.svg'
  },
  {
    id: 'time-clock',
    roman: '★ V',
    name: '时光怀表',
    rarity: 'rare',
    trait: '奇妙 · 精准 · 珍惜当下',
    story: '滴答滴答，神奇的时光怀表会悄悄收藏你每一次认真学习的瞬间，把努力酿成未来的超能力。',
    secret: '造出它的老钟表匠是个重度拖延症患者，所以这块神器永远比下课铃快五分钟、比上课铃慢三分钟。',
    image: 'tarot/time-clock.svg'
  },
  {
    id: 'sky-castle',
    roman: '★ VI',
    name: '云端城堡',
    rarity: 'rare',
    trait: '宏伟 · 奇迹 · 梦想起点',
    story: '漂浮在云海之上的梦幻城堡里，每一块砖石都是你亲手点亮的英语单词，推开大门就是更广阔的世界。',
    secret: '看着金碧辉煌，其实设计师忘了装电梯，住在顶楼的城主每次下楼取快递都要顺着彩虹滑梯再爬半小时楼梯。',
    image: 'tarot/sky-castle.svg'
  }
]

export const NORMAL_CARDS = TAROT_CARDS.filter(c => c.rarity === 'normal')
export const RARE_CARDS = TAROT_CARDS.filter(c => c.rarity === 'rare')
