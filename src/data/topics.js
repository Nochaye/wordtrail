import { UNITS } from './bank.js'

// 三个专项可跨年级练习。颜色同名词只在当前专项内解释。
export const TOPICS = [
  {
    name: "颜色",
    words: [
      ...UNITS.find(unit => unit.name === "颜色").words,
      {word: "orange", zh: "橙色", images: ["art/topics/orange-circle.svg", "art/topics/orange-square.svg"]},
      {word: "pink", zh: "粉色", images: ["art/topics/pink-circle.svg", "art/topics/pink-square.svg"]},
      {word: "grey", zh: "灰色", images: ["art/topics/grey-circle.svg", "art/topics/grey-square.svg"]},
      {word: "turquoise", zh: "青绿色", images: ["art/topics/turquoise-circle.svg", "art/topics/turquoise-square.svg"]}
    ]
  },
  {
    name: "动物",
    words: [
      ...UNITS.find(unit => unit.name === "身边的动物").words,
      ...UNITS.find(unit => unit.name === "野生动物").words,
      {word: "rabbit", zh: "兔子", images: ["art/topics/tw-1f430.svg", "art/topics/tw-1f407.svg"]},
      {word: "mouse", zh: "老鼠", images: ["art/topics/tw-1f42d.svg", "art/topics/tw-1f401.svg"]},
      {word: "pig", zh: "猪", images: ["art/topics/tw-1f437.svg", "art/topics/tw-1f416.svg"]},
      {word: "bee", zh: "蜜蜂", images: ["art/topics/tw-1f41d.svg", "art/topics/om-1f41d.svg"]},
      {word: "butterfly", zh: "蝴蝶", images: ["art/topics/tw-1f98b.svg", "art/topics/om-1f98b.svg"]},
      {word: "dolphin", zh: "海豚", images: ["art/topics/tw-1f42c.svg", "art/topics/om-1f42c.svg"]},
      {word: "penguin", zh: "企鹅", images: ["art/topics/tw-1f427.svg", "art/topics/om-1f427.svg"]},
      {word: "lion", zh: "狮子", images: ["art/topics/tw-1f981.svg", "art/topics/om-1f981.svg"]},
      {word: "snail", zh: "蜗牛", images: ["art/topics/tw-1f40c.svg", "art/topics/om-1f40c.svg"]},
      {word: "chicken", zh: "鸡", images: ["art/topics/tw-1f414.svg", "art/topics/om-1f414.svg"]}
    ]
  },
  {
    name: "水果",
    words: [
      ...UNITS.find(unit => unit.name === "水果").words,
      {word: "strawberry", zh: "草莓", images: ["art/topics/tw-1f353.svg", "art/topics/om-1f353.svg"]},
      {word: "grapes", zh: "葡萄", images: ["art/topics/tw-1f347.svg", "art/topics/om-1f347.svg"]},
      {word: "peach", zh: "桃子", images: ["art/topics/tw-1f351.svg", "art/topics/om-1f351.svg"]},
      {word: "orange", zh: "橙子", images: ["art/topics/tw-1f34a.svg", "art/topics/om-1f34a.svg"]},
      {word: "cherry", zh: "樱桃", images: ["art/topics/tw-1f352.svg", "art/topics/om-1f352.svg"]},
      {word: "kiwi", zh: "猕猴桃", images: ["art/topics/tw-1f95d.svg", "art/topics/om-1f95d.svg"]},
      {word: "blueberry", zh: "蓝莓", images: ["art/topics/tw-1fad0.svg", "art/topics/om-1fad0.svg"]},
      {word: "avocado", zh: "牛油果", images: ["art/topics/tw-1f951.svg", "art/topics/om-1f951.svg"]}
    ]
  }
];

