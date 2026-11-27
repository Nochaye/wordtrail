"use strict";
function shuffle(values) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function makeRound(units, unit, difficulty) {
  const colourUnit = unit.name === "颜色";
  const outside = units.filter(other => other !== unit && other.name !== "颜色").flatMap(other => other.words);
  return shuffle(unit.words).slice(0, 6).map((entry, index) => {
    const multi = index % 2 === 1;
    const answers = shuffle(entry.images).slice(0, multi ? 2 : 1);
    const local = unit.words.filter(other => other.word !== entry.word);
    const distractors = difficulty === "basic" && !colourUnit ? outside : local;
    const wrong = shuffle(distractors).slice(0, 4 - answers.length);
    const options = [
      ...answers.map(image => ({image, correct: true})),
      ...wrong.map(other => ({image: shuffle(other.images)[0], correct: false}))
    ];
    return {word: entry.word, multi, options: shuffle(options)};
  });
}

function matches(question, selected) {
  return question.options.every((option, i) => option.correct === selected.has(i));
}

const el = id => document.getElementById(id);
let questions, index, selected, missed, solved;
function show(id) {
  for (const name of ["lobby", "game", "result"]) el(name).hidden = name !== id;
}
function unitChanged() {
  const unit = UNITS[Number(el("unit").value)];
  el("unitInfo").textContent = unit.name + " · " + unit.words.length + " 个单词";
  el("difficulty").options[0].textContent = unit.name === "颜色" ? "基础 · 有选图提示" : "基础 · 跨主题辨认";
  el("difficulty").options[1].textContent = unit.name === "颜色" ? "挑战 · 独立辨色" : "挑战 · 同主题辨认";
  const cover = unit.name === "颜色" ? UNITS.find(group => group.name === "水果") || unit : unit;
  el("postcards").replaceChildren(...cover.words.slice(0, 2).map(entry => {
    const img = new Image();
    img.src = entry.images[0];
    img.alt = "";
    return img;
  }));
}
function gradeChanged() {
  el("unit").replaceChildren();
  UNITS.forEach((unit, i) => {
    if (unit.grade === Number(el("grade").value)) el("unit").add(new Option(unit.name, i));
  });
  unitChanged();
}
function start() {
  questions = makeRound(UNITS, UNITS[Number(el("unit").value)], el("difficulty").value);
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
  el("score").textContent = "首次答对 " + (questions.length - missed.size) + " / " + questions.length + " 题";
  el("review").textContent = missed.size ? "再练一练：" + [...missed].map(i => questions[i].word).join("、") : "这一关的单词全部一次答对。";
}
el("grade").onchange = gradeChanged;
el("unit").onchange = unitChanged;
el("start").onclick = el("again").onclick = start;
el("back").onclick = el("home").onclick = () => show("lobby");
el("submit").onclick = judge;
el("next").onclick = advance;
gradeChanged();
