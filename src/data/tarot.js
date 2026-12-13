/**
 * 单词探险队 · 绘本塔罗牌图鉴数据
 * - rarity: 'normal'（普通卡池，消耗黄色星星） | 'rare'（珍贵卡池，消耗彩色星星）
 * - 每张牌包含：名字(name)、形容(trait)、故事(story)、幕后小八卦(secret)、插画(image)
 */
export const TAROT_CARDS = [
  // ========== 普通卡池（18 张 · 消耗 1 颗黄星） ==========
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
  {
    id: 'acorn-squirrel',
    roman: 'IX',
    name: '松果小松鼠',
    rarity: 'normal',
    trait: '勤劳 · 细心 · 善于积累',
    story: '松果小松鼠每天都会把背下来的单词像松果一样存进树洞里，到了考试那天就能拿出一整筐宝藏！',
    secret: '它把八百颗松果藏得太隐蔽，现在自己也忘了埋在哪棵树下，只好每天在森林里假装散步实则考古。',
    image: 'tarot/acorn-squirrel.svg'
  },
  {
    id: 'bamboo-panda',
    roman: 'X',
    name: '竹林团子熊猫',
    rarity: 'normal',
    trait: '淡定 · 软萌 · 从容不迫',
    story: '圆滚滚的团子熊猫从不着急，一边嚼着清甜的竹叶，一边慢悠悠把长单词拆成小音节轻松记住。',
    secret: '黑眼圈根本不是熬夜背书熬出来的，是它昨晚躲被窝里偷看漫画没开灯，结果把墨水瓶当枕头枕了一整夜。',
    image: 'tarot/bamboo-panda.svg'
  },
  {
    id: 'coral-penguin',
    roman: 'XI',
    name: '围巾小企鹅',
    rarity: 'normal',
    trait: '礼貌 · 坚持 · 温暖人心',
    story: '系着红白围巾的小企鹅摇摇摆摆走过冰川，只要听到你大声跟读单词，它就会高兴得拍起小翅膀。',
    secret: '明明南极早就习惯零下四十度了，它还非要系围巾——问就是“系上围巾显脖子长，拍证件照比较上镜”。',
    image: 'tarot/coral-penguin.svg'
  },
  {
    id: 'tulip-hedgehog',
    roman: 'XII',
    name: '郁金香小刺猬',
    rarity: 'normal',
    trait: '害羞 · 细腻 · 外刚内柔',
    story: '小刺猬看起来满身小刺，其实心里最温柔，背上总顶着刚摘的郁金香和小浆果准备送给认真的你。',
    secret: '背上插花其实不是为了浪漫，纯粹是因为上次打滚没看路，把花坛里的郁金香和午饭便当一起扎身上了。',
    image: 'tarot/tulip-hedgehog.svg'
  },
  {
    id: 'paper-kite',
    roman: 'XIII',
    name: '乘风纸鸢',
    rarity: 'normal',
    trait: '自由 · 轻快 · 放飞想象',
    story: '顺着春风越飞越高的彩色纸鸢，带着你的好奇心飞过操场和云端，去认识世界另一头的奇妙事物。',
    secret: '它最怕的不是下雨，而是放风筝的小朋友突然喊“收线回家吃晚饭啦”，每次都得在半空装作挂树枝拖延五分钟。',
    image: 'tarot/paper-kite.svg'
  },
  {
    id: 'shell-turtle',
    roman: 'XIV',
    name: '贝壳小海龟',
    rarity: 'normal',
    trait: '踏实 · 稳重 · 持之以恒',
    story: '背着金色星纹贝壳的小海龟游得不快，却从来不会中途放弃，每天进步一点点也能游过整片大海。',
    secret: '别看它平时走一步歇三秒，只要食堂阿姨喊一声“今天有海带排骨汤”，它能瞬间开启涡轮增压冲到队首。',
    image: 'tarot/shell-turtle.svg'
  },
  {
    id: 'berry-hamster',
    roman: 'XV',
    name: '草莓小仓鼠',
    rarity: 'normal',
    trait: '元气 · 可爱 · 能量满满',
    story: '抱着大草莓的小仓鼠鼓着圆圆的腮帮子，每次你答对连击，它就会跑一圈小滚轮为你疯狂打气！',
    secret: '两颊鼓得像小包子，大家以为里面塞满了英语小纸条，其实全是偷偷囤的瓜子仁和半块没吃完的曲奇。',
    image: 'tarot/berry-hamster.svg'
  },
  {
    id: 'lantern-firefly',
    roman: 'XVI',
    name: '灯笼萤火虫',
    rarity: 'normal',
    trait: '温暖 · 细致 · 照亮前路',
    story: '夏夜里提着暖黄纸灯笼的小萤火虫，会轻轻停在你的课本边，帮你在容易混淆的词之间点亮一盏小灯。',
    secret: '它其实自带屁股发光功能，之所以还要多拎一盏纸灯笼，是因为觉得“手提灯笼走路比较有大侠风范”。',
    image: 'tarot/lantern-firefly.svg'
  },
  {
    id: 'maple-shiba',
    roman: 'XVII',
    name: '枫叶小柴犬',
    rarity: 'normal',
    trait: '忠诚 · 开心 · 阳光灿烂',
    story: '头顶一片红枫叶的笑眯眯小柴犬，每天都在校门口摇着尾巴等你，陪你把每一次练习变成快乐的散步。',
    secret: '它至今对 1 号牌“晨光小狐”耿耿于怀，每次路过图鉴第一页都要汪两声：“那位置本来是留给我柴犬的！”',
    image: 'tarot/maple-shiba.svg'
  },
  {
    id: 'tea-koala',
    roman: 'XVIII',
    name: '午茶小考拉',
    rarity: 'normal',
    trait: '松弛 · 舒心 · 劳逸结合',
    story: '端着热茶在树枝上眯眼微笑的小考拉提醒你：认真学完一关后记得伸伸懒腰、喝口水，大脑会记得更牢哦。',
    secret: '号称每天只睡十八小时，剩下六小时用来品茶——结果其中五个半小时都是在端着茶杯的姿势下又睡着了。',
    image: 'tarot/tea-koala.svg'
  },

  // ========== 珍贵卡池（12 张 · 消耗 1 颗彩星） ==========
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
  },
  {
    id: 'aurora-pegasus',
    roman: '★ VII',
    name: '极光天马',
    rarity: 'rare',
    trait: '优雅 · 飞跃 · 追光而行',
    story: '踏着青紫色极光掠过夜空的天马，会把最璀璨的星尘洒在你的书桌上，助你一路乘风破浪拿下满分。',
    secret: '每次起飞前都要对着湖面理十分钟刘海，曾经因为整理发型太久，硬生生错过了自己主演的极光开幕式。',
    image: 'tarot/aurora-pegasus.svg'
  },
  {
    id: 'galaxy-jellyfish',
    roman: '★ VIII',
    name: '银河水母',
    rarity: 'rare',
    trait: '澄澈 · 梦幻 · 灵感闪现',
    story: '半透明的伞盖里装着一整片微缩星空，银河水母轻轻一游，就能把枯燥的词表变成会发光的星河。',
    secret: '它其实根本不会游泳，全靠在太空里随波逐流，却靠着“高冷飘逸”的走位连续五年蝉联宇宙优雅冠军。',
    image: 'tarot/galaxy-jellyfish.svg'
  },
  {
    id: 'crown-lion',
    roman: '★ IX',
    name: '耀金小狮王',
    rarity: 'rare',
    trait: '霸气 · 担当 · 自信满满',
    story: '戴着迷你小王冠、顶着太阳花鬃毛的小狮王，专门把勇气分给敢大声开口念英文的每一位小冠军。',
    secret: '头顶的小王冠其实轻得像纸壳，但为了防止它滑下来，小狮王一整天都保持着极其端庄的脖子僵硬姿势。',
    image: 'tarot/crown-lion.svg'
  },
  {
    id: 'music-swan',
    roman: '★ X',
    name: '乐谱白天鹅',
    rarity: 'rare',
    trait: '悦耳 · 韵律 · 朗朗上口',
    story: '优雅的白天鹅滑过湖面时，水面会漾起一串金色音符，让每个英文单词的发音都像一首动听的小圆舞曲。',
    secret: '看似高冷的音乐家，私底下最爱在没人的荷塘里用美声唱法大声循环《两只老虎》，唱完还要自己给自己鼓掌。',
    image: 'tarot/music-swan.svg'
  },
  {
    id: 'magic-balloon',
    roman: '★ XI',
    name: '奇遇热气球',
    rarity: 'rare',
    trait: '冒险 · 缤纷 · 环游世界',
    story: '拼布彩虹热气球正缓缓升空，篮子里装满你的星星与单词本，下一站将带你降落在最神奇的童话小镇。',
    secret: '气球之所以飞得特别稳，不是因为魔法燃料有多强，而是因为篮子里塞了三大箱防饿小饼干当配重。',
    image: 'tarot/magic-balloon.svg'
  },
  {
    id: 'crystal-compass',
    roman: '★ XII',
    name: '星辰罗盘',
    rarity: 'rare',
    trait: '笃定 · 智慧 · 指引方向',
    story: '镶嵌着四色宝石的星辰罗盘从不指北，它永远指向你最热爱、最想探索的梦想方向，陪你越走越远。',
    secret: '指针其实偶尔会叛变——每到放学铃响前十分钟，四根指针就会齐刷刷一起指向校门口卖烤肠的小推车。',
    image: 'tarot/crystal-compass.svg'
  }
]

export const NORMAL_CARDS = TAROT_CARDS.filter(c => c.rarity === 'normal')
export const RARE_CARDS = TAROT_CARDS.filter(c => c.rarity === 'rare')
