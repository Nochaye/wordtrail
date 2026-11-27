"use strict";
function shuffle(values) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function makeRound(unit) {
  const count = unit.book ? unit.words.length : Math.min(8, unit.words.length);
  return shuffle(unit.words).slice(0, count).map((entry, index) => {
    const multi = index % 2 === 1;
    const answers = shuffle(entry.images).slice(0, multi ? 2 : 1);
    const distractors = unit.words.filter(other => other.word !== entry.word &&
      (!entry.distractors || entry.distractors.includes(other.word)));
    const wrong = shuffle(distractors).slice(0, 4 - answers.length);
    const options = [
      ...answers.map(image => ({image, correct: true})),
      ...wrong.map(other => ({image: shuffle(other.images)[0], correct: false}))
    ];
    return {word: entry.word, multi, example: entry.images.find(img => !answers.includes(img)) || answers[0], options: shuffle(options)};
  });
}

function matches(question, selected) {
  return question.options.every((option, i) => option.correct === selected.has(i));
}

const el = id => document.getElementById(id);
const textbooks = [...GRADE1, ...GRADE2];
let currentUnit, questions, index, selected, missed, solved;
function show(id) {
  for (const name of ["lobby", "setup", "game", "result"]) el(name).hidden = name !== id;
  window.scrollTo(0, 0);
}
function selectUnit(unit) {
  currentUnit = unit;
  el("unitInfo").textContent = unit.name;
  const count = unit.book ? unit.words.length : Math.min(8, unit.words.length);
  el("roundInfo").textContent = (unit.book ? "全单元图题" : "随机抽词") + " · " + count + " 题 · 单选和多选交替";
  el("wordList").textContent = unit.words.map(entry => entry.word).join(" · ");
  el("preview").open = false;
  for (const button of el("units").children) button.setAttribute("aria-pressed", String(button.value === unit.name));
}
function bookChanged() {
  const units = textbooks.filter(unit => unit.book === el("book").value);
  el("units").replaceChildren(...units.map(unit => {
    const b = document.createElement("button");
    b.value = unit.name;
    const image = new Image();
    image.alt = "";
    image.src = unit.words[0].images[0];
    const title = document.createElement("span");
    title.textContent = unit.name;
    b.append(image, title);
    b.onclick = () => selectUnit(unit);
    return b;
  }));
  selectUnit(units[0]);
}
function setup(topic) {
  el("bookPicker").hidden = el("units").hidden = Boolean(topic);
  el("setupTitle").textContent = topic ? topic.name + "测试" : "课本单元测试";
  if (topic) selectUnit(topic);
  else bookChanged();
  show("setup");
}
function start() {
  questions = makeRound(currentUnit);
  el("bar").max = questions.length;
  el("context").textContent = [currentUnit.book, currentUnit.name].filter(Boolean).join(" · ");
  index = 0;
  missed = new Set();
  show("game");
  renderQuestion();
}
function renderQuestion() {
  const q = questions[index];
  selected = new Set();
  solved = false;
  el("progress").textContent = "第 " + (index + 1) + " / " + questions.length + " 题";
  el("bar").value = index;
  el("kind").textContent = q.multi ? "多选题" : "单选题";
  el("word").textContent = q.word;
  el("tip").hidden = el("difficulty").value !== "basic";
  el("tip").setAttribute("aria-expanded", "false");
  el("tip").textContent = "看提示图";
  el("tipImage").hidden = true;
  el("tipImage").src = q.example;
  el("hint").textContent = q.multi ? (el("difficulty").value === "basic" ? "选出两张符合单词的图片，再点确认。" : "选出所有符合单词的图片，再点确认。") : "点一张符合单词的图片。";
  el("feedback").textContent = "";
  el("submit").hidden = !q.multi;
  el("submit").disabled = true;
  el("next").hidden = true;
  el("next").textContent = index + 1 === questions.length ? "查看闯关结果" : "下一题";
  el("choices").replaceChildren(...q.options.map((option, i) => {
    const button = document.createElement("button");
    button.className = "choice";
    button.setAttribute("aria-pressed", "false");
    const badge = document.createElement("span");
    badge.className = "letter";
    badge.textContent = "ABCD"[i];
    const img = new Image();
    img.src = option.image;
    img.alt = "";
    button.append(badge, img);
    button.onclick = () => choose(i);
    return button;
  }));
}
function choose(i) {
  if (solved) return;
  if (!questions[index].multi) selected.clear();
  if (selected.has(i)) selected.delete(i);
  else selected.add(i);
  [...el("choices").children].forEach((button, j) => button.setAttribute("aria-pressed", String(selected.has(j))));
  el("feedback").textContent = "";
  el("submit").disabled = !selected.size;
  if (!questions[index].multi) judge();
}
function judge() {
  if (solved || !selected.size) return;
  if (!matches(questions[index], selected)) {
    missed.add(index);
    el("feedback").textContent = questions[index].multi ? "再看看，调整选中的图片后重新确认。" : "再观察一下，试试另一张。";
    return;
  }
  solved = true;
  el("bar").value = index + 1;
  el("feedback").textContent = "✓ 答对了！";
  el("submit").hidden = true;
  el("next").hidden = false;
  el("next").focus();
}
function advance() {
  if (!solved) return;
  index++;
  if (index < questions.length) return renderQuestion();
  show("result");
  el("finishedUnit").textContent = el("context").textContent;
  el("score").textContent = "首次答对 " + (questions.length - missed.size) + " / " + questions.length + " 题";
  el("review").textContent = missed.size ? "再练一练：" + [...missed].map(i => questions[i].word).join("、") : "这一关的单词全部一次答对。";
}
el("book").replaceChildren(...[...new Set(textbooks.map(unit => unit.book))].map(book => new Option(book, book)));
el("book").onchange = bookChanged;
el("books").onclick = () => setup(null);
el("toLobby").onclick = () => show("lobby");
for (const topic of TOPICS) {
  const b = document.createElement("button");
  b.className = "topic";
  const art = new Image();
  const cover = topic.words.find(entry => ["blue","tiger","apple"].includes(entry.word)) || topic.words[0];
  art.src = cover.images[0];
  art.alt = "";
  const name = document.createElement("strong");
  name.textContent = topic.name + "测试";
  const total = document.createElement("small");
  total.textContent = topic.words.length + " 个词";
  b.append(art, name, total);
  b.onclick = () => setup(topic);
  el("topics").append(b);
}
for (const unit of UNITS.filter(unit => ["餐桌食物", "交通工具"].includes(unit.name))) {
  const b = document.createElement("button");
  b.className = "plain";
  b.textContent = unit.name;
  b.onclick = () => setup(unit);
  el("extraLinks").append(b);
}
el("tip").onclick = () => {
  const showTip = el("tipImage").hidden;
  el("tipImage").hidden = !showTip;
  el("tip").setAttribute("aria-expanded", String(showTip));
  el("tip").textContent = showTip ? "收起提示图" : "看提示图";
};
el("start").onclick = el("again").onclick = start;
el("back").onclick = el("home").onclick = () => show("setup");
el("submit").onclick = judge;
el("next").onclick = advance;
