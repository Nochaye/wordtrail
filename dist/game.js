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
      ...answers.map(image => ({image, zh: entry.zh, correct: true})),
      ...wrong.map(other => ({image: shuffle(other.images)[0], zh: other.zh, correct: false}))
    ];
    return {word: entry.word, multi, example: entry.images.find(img => !answers.includes(img)) || answers[0], options: shuffle(options)};
  });
}

function matches(question, selected) {
  return question.options.every((option, i) => option.correct === selected.has(i));
}

const el = id => document.getElementById(id);
const textbooks = [...GRADE1, ...GRADE2];
const books = [...new Set(textbooks.map(unit => unit.book))];
const pointsPerQuestion = 10;
let bookIndex = 0;
let advanceTimer;
let currentUnit, questions, index, selected, missed, solved;
function show(id) {
  clearTimeout(advanceTimer);
  for (const name of ["lobby", "setup", "game", "result"]) el(name).hidden = name !== id;
  if (id === "setup" && currentUnit.book) el("lobby").hidden = false;
  window.scrollTo(0, 0);
}
function selectUnit(unit) {
  currentUnit = unit;
  el("unitInfo").textContent = unit.name;
  const count = unit.book ? unit.words.length : Math.min(8, unit.words.length);
  el("roundInfo").textContent = count + " 题 · 每题 " + pointsPerQuestion + " 分 · 满分 " + (count * pointsPerQuestion) + " 分";
  el("wordList").textContent = unit.words.map(entry => entry.word).join(" · ");
  el("preview").open = false;
  for (const button of el("units").children) button.setAttribute("aria-pressed", String(button.value === unit.name));
}
function bookChanged() {
  const book = books[bookIndex];
  el("bookTrack").style.setProperty("--active", bookIndex);
  el("bookCount").textContent = (bookIndex + 1) + " / " + books.length;
  el("bookName").textContent = "人教新起点英语 · " + book;
  el("prevBook").disabled = bookIndex === 0;
  el("nextBook").disabled = bookIndex === books.length - 1;
  [...el("bookTrack").children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === bookIndex)));
  const units = textbooks.filter(unit => unit.book === book);
  el("units").replaceChildren(...units.map(unit => {
    const b = document.createElement("button");
    b.value = unit.name;
    const image = new Image();
    image.alt = "";
    image.src = unit.words[0].images[0];
    const title = document.createElement("span");
    const [number, ...words] = unit.name.slice(5).split(" ");
    const numberLabel = document.createElement("small");
    numberLabel.textContent = "Unit " + number;
    title.append(numberLabel, words.join(" "));
    b.append(image, title);
    b.onclick = () => selectUnit(unit);
    return b;
  }));
  selectUnit(units[0]);
}
function setup(topic) {
  el("bookPicker").hidden = el("units").hidden = Boolean(topic);
  el("toLobby").hidden = !topic;
  el("setupTitle").textContent = topic ? topic.name + "测试" : "选择单元";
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
  el("kind").textContent = (q.multi ? "多选题" : "单选题") + " · " + pointsPerQuestion + " 分";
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
    const meaning = document.createElement("span");
    meaning.className = "choice-meaning";
    meaning.textContent = option.zh;
    button.append(badge, img, meaning);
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
  const q = questions[index];
  const correct = matches(q, selected);
  if (!correct) missed.add(index);
  solved = true;
  const letters = [];
  [...el("choices").children].forEach((button, i) => {
    button.disabled = true;
    if (q.options[i].correct) {
      letters.push("ABCD"[i]);
      button.classList.add("right-answer");
      button.querySelector(".letter").textContent += " ✓";
    } else if (selected.has(i)) {
      button.classList.add("wrong-answer");
      button.querySelector(".letter").textContent += " ×";
    }
  });
  el("bar").value = index + 1;
  el("feedback").textContent = (correct ? "答对了，+" + pointsPerQuestion + " 分" : "本题 0 分") + "。正确答案：" + letters.join("、");
  el("submit").hidden = true;
  el("next").hidden = false;
  el("next").focus();
  if (!correct) advanceTimer = setTimeout(advance, 3500);
}
function advance() {
  if (!solved) return;
  clearTimeout(advanceTimer);
  solved = false;
  index++;
  if (index < questions.length) return renderQuestion();
  show("result");
  el("finishedUnit").textContent = el("context").textContent;
  el("score").textContent = "总分 " + ((questions.length - missed.size) * pointsPerQuestion) + " / " + (questions.length * pointsPerQuestion) + " 分";
  el("review").textContent = missed.size ? "再练一练：" + [...missed].map(i => questions[i].word).join("、") : "这一关的单词全部一次答对。";
}
function changeBook(i) {
  if (i < 0 || i >= books.length || i === bookIndex) return;
  bookIndex = i;
  bookChanged();
}
books.forEach((book, i) => {
  const b = document.createElement("button");
  b.className = "cover-card";
  b.setAttribute("aria-label", book);
  const image = new Image();
  image.src = "covers/book-" + (i + 1) + ".jpg";
  image.alt = book + "英语教材封面";
  image.draggable = false;
  b.append(image);
  b.onclick = () => changeBook(i);
  el("bookTrack").append(b);
});
el("prevBook").onclick = () => changeBook(bookIndex - 1);
el("nextBook").onclick = () => changeBook(bookIndex + 1);
const shelf = el("bookWindow");
let gesture, suppressClick = false;
shelf.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0) return;
  gesture = {x:event.clientX, y:event.clientY, id:event.pointerId};
  suppressClick = false;
};
window.addEventListener("pointerup", event => {
  if (!gesture || event.pointerId !== gesture.id) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  gesture = null;
  if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(dy)) {
    suppressClick = true;
    changeBook(bookIndex + (dx < 0 ? 1 : -1));
  }
});
shelf.onpointercancel = () => { gesture = null; };
shelf.addEventListener("click", event => {
  if (suppressClick && event.detail) {
    event.stopPropagation();
    suppressClick = false;
  }
}, true);
shelf.onkeydown = event => {
  if (!["ArrowLeft","ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  changeBook(bookIndex + (event.key === "ArrowLeft" ? -1 : 1));
  el("bookTrack").children[bookIndex].focus({preventScroll:true});
};
el("toLobby").onclick = () => setup(null);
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
setup(null);
