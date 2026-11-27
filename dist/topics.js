// 三个专项可跨年级练习。颜色同名词只在当前专项内解释。
const TOPICS = [
  {
    name: "颜色",
    words: [
      ...UNITS.find(unit => unit.name === "颜色").words,
      {word: "orange", images: ["art/topics/orange-circle.svg", "art/topics/orange-square.svg"]},
      {word: "pink", images: ["art/topics/pink-circle.svg", "art/topics/pink-square.svg"]},
      {word: "grey", images: ["art/topics/grey-circle.svg", "art/topics/grey-square.svg"]},
      {word: "turquoise", images: ["art/topics/turquoise-circle.svg", "art/topics/turquoise-square.svg"]}
    ]
  },
  {
    name: "动物",
    words: [
      ...UNITS.find(unit => unit.name === "身边的动物").words,
      ...UNITS.find(unit => unit.name === "野生动物").words,
      {word: "rabbit", images: ["art/topics/tw-1f430.svg", "art/topics/tw-1f407.svg"]},
      {word: "mouse", images: ["art/topics/tw-1f42d.svg", "art/topics/tw-1f401.svg"]},
      {word: "pig", images: ["art/topics/tw-1f437.svg", "art/topics/tw-1f416.svg"]},
      {word: "bee", images: ["art/topics/tw-1f41d.svg", "art/topics/om-1f41d.svg"]},
      {word: "butterfly", images: ["art/topics/tw-1f98b.svg", "art/topics/om-1f98b.svg"]},
      {word: "dolphin", images: ["art/topics/tw-1f42c.svg", "art/topics/om-1f42c.svg"]},
      {word: "penguin", images: ["art/topics/tw-1f427.svg", "art/topics/om-1f427.svg"]},
      {word: "lion", images: ["art/topics/tw-1f981.svg", "art/topics/om-1f981.svg"]},
      {word: "snail", images: ["art/topics/tw-1f40c.svg", "art/topics/om-1f40c.svg"]},
      {word: "chicken", images: ["art/topics/tw-1f414.svg", "art/topics/om-1f414.svg"]}
    ]
  },
  {
    name: "水果",
    words: [
      ...UNITS.find(unit => unit.name === "水果").words,
      {word: "strawberry", images: ["art/topics/tw-1f353.svg", "art/topics/om-1f353.svg"]},
      {word: "grapes", images: ["art/topics/tw-1f347.svg", "art/topics/om-1f347.svg"]},
      {word: "peach", images: ["art/topics/tw-1f351.svg", "art/topics/om-1f351.svg"]},
      {word: "orange", images: ["art/topics/tw-1f34a.svg", "art/topics/om-1f34a.svg"]},
      {word: "cherry", images: ["art/topics/tw-1f352.svg", "art/topics/om-1f352.svg"]},
      {word: "kiwi", images: ["art/topics/tw-1f95d.svg", "art/topics/om-1f95d.svg"]},
      {word: "blueberry", images: ["art/topics/tw-1fad0.svg", "art/topics/om-1fad0.svg"]},
      {word: "avocado", images: ["art/topics/tw-1f951.svg", "art/topics/om-1f951.svg"]}
    ]
  }
];
