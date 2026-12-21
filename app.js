const $ = (id) => document.getElementById(id);
const synth = window.speechSynthesis;

const PASS_PERCENT = 80;
const MAX_QUESTIONS = 10;
const OPTIONS_PER_QUESTION = 4;
const STORAGE_KEY = "cantonese-progress";

const NO_VOICE =
  "This browser has no Cantonese (zh-HK) voice. On Windows, try Microsoft Edge. " +
  "On a phone, add a Cantonese (Hong Kong) voice in its text-to-speech settings.";

let lessons = []; // [{ name: "Greetings", phrases: [...] }, ...] in path order
let bestScores = {}; // { Greetings: 90 }, saved in the browser
let lesson = null; // the lesson that's open

// ---------- Helpers ----------

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function charactersElement(phrase) {
  const node = element("span", "characters", phrase.characters);
  node.lang = "zh-HK";
  return node;
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function showScreen(id) {
  if (synth) synth.cancel();
  for (const section of document.querySelectorAll("section")) section.hidden = section.id !== id;
  showMessage("");
  window.scrollTo(0, 0);
  // Move focus so keyboard and screen reader users start at the top too.
  $(id).querySelector("h1").focus({ preventScroll: true });
}

function showMessage(text) {
  const message = document.querySelector("section:not([hidden]) .message");
  if (message) message.textContent = text;
}

// ---------- Progress ----------

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === "object") return saved;
  } catch (error) {
    console.error("Couldn't read saved progress", error);
  }
  return {};
}

// Returns false if the browser wouldn't save it.
function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bestScores));
    return true;
  } catch (error) {
    console.error("Couldn't save progress", error);
    return false;
  }
}

function isPassed(item) {
  return bestScores[item.name] >= PASS_PERCENT;
}

function isUnlocked(position) {
  // A lesson you've already passed stays open, even if a new one is added before it.
  return position === 0 || isPassed(lessons[position - 1]) || isPassed(lessons[position]);
}

// ---------- Audio ----------

// Only accept Hong Kong Cantonese. Other Chinese voices would speak Mandarin.
function findCantoneseVoice(voices) {
  return voices.find((voice) => /^(zh[-_]HK|yue)/i.test(voice.lang));
}

function hasCantoneseAudio() {
  if (!synth) return false;
  const voices = synth.getVoices();
  // An empty list can mean the voices are still loading, so give it a chance.
  return voices.length === 0 || Boolean(findCantoneseVoice(voices));
}

function play(phrase) {
  if (!hasCantoneseAudio()) {
    showMessage(NO_VOICE);
    return;
  }

  showMessage("");
  synth.cancel(); // stop anything still playing

  const speech = new SpeechSynthesisUtterance(phrase.characters);
  const voice = findCantoneseVoice(synth.getVoices());
  speech.lang = "zh-HK";
  speech.rate = 0.85; // a little slower than normal, for learners
  if (voice) speech.voice = voice;
  speech.onerror = (event) => {
    // These two just mean we stopped the audio ourselves.
    if (event.error === "canceled" || event.error === "interrupted") return;
    showMessage("The audio didn't play. Check your internet connection and try again.");
  };
  synth.speak(speech);
}

// ---------- Home ----------

function showHome() {
  $("lessons").replaceChildren(
    ...lessons.map((item, position) => {
      const passed = isPassed(item);
      const unlocked = isUnlocked(position);
      const best = bestScores[item.name];

      let status = `${item.phrases.length} phrases and a quiz`;
      if (!unlocked) status = `Locked. Score ${PASS_PERCENT}% in ${lessons[position - 1].name} to open`;
      else if (passed) status = `Passed. Best score ${best}%`;
      else if (best !== undefined) status = `Best score ${best}%. You need ${PASS_PERCENT}%`;

      const text = element("span");
      text.append(element("strong", "", item.name), element("small", "", status));

      const badge = element("span", "badge", passed ? "✓" : String(position + 1));
      badge.setAttribute("aria-hidden", "true");

      const button = element("button", "lesson");
      button.type = "button";
      button.disabled = !unlocked;
      button.append(badge, text);
      button.addEventListener("click", () => openLesson(item));

      const row = element("li", passed ? "passed" : "");
      row.append(button);
      return row;
    })
  );

  const passedCount = lessons.filter(isPassed).length;
  $("intro").textContent =
    passedCount === 0
      ? "Learn the flashcards, then pass the quiz to open the next lesson."
      : `${passedCount} of ${lessons.length} lessons passed.`;
  $("reset").hidden = Object.keys(bestScores).length === 0;
  showScreen("home");
}

$("reset").addEventListener("click", () => {
  $("reset-dialog").returnValue = "";
  $("reset-dialog").showModal();
});

$("reset-dialog").addEventListener("close", () => {
  if ($("reset-dialog").returnValue !== "reset") return;
  bestScores = {};
  const saved = saveProgress();
  showHome();
  if (!saved) showMessage("Your browser wouldn't save the reset, so old scores may come back.");
});

// ---------- Flashcards ----------

let cardIndex = 0;
let revealed = false;
let mode = "english"; // which side shows first: english, characters or sound

function openLesson(item) {
  lesson = item;
  mode = document.querySelector("input[name=mode]:checked").value;
  $("cards-title").textContent = lesson.name;
  showScreen("cards");
  goToCard(0);
}

function goToCard(newIndex) {
  cardIndex = newIndex;
  revealed = false;
  if (synth) synth.cancel();
  showMessage("");
  renderCard();
}

function renderCard() {
  const phrase = lesson.phrases[cardIndex];
  const isLast = cardIndex === lesson.phrases.length - 1;

  $("characters").textContent = phrase.characters;
  $("jyutping").textContent = phrase.jyutping;
  $("english").textContent = phrase.english;

  $("characters").hidden = !revealed && mode !== "characters";
  $("jyutping").hidden = !revealed;
  $("english").hidden = !revealed && mode !== "english";

  const prompts = {
    english: "Say it aloud, then tap to check",
    characters: "Read it aloud, then tap to check",
    sound: "Play the audio, then tap to check",
  };
  $("hint").textContent = revealed ? "Tap to hide" : prompts[mode];

  $("card-progress").textContent = `${cardIndex + 1} of ${lesson.phrases.length}`;
  $("previous").disabled = cardIndex === 0;
  $("next").textContent = isLast ? "Start quiz" : "Next";
  $("next").className = isLast ? "primary" : "secondary";
}

$("card").addEventListener("click", () => {
  revealed = !revealed;
  renderCard();
});
$("play").addEventListener("click", () => play(lesson.phrases[cardIndex]));
$("previous").addEventListener("click", () => goToCard(cardIndex - 1));
$("next").addEventListener("click", () => {
  if (cardIndex === lesson.phrases.length - 1) startQuiz();
  else goToCard(cardIndex + 1);
});
$("modes").addEventListener("change", (event) => {
  mode = event.target.value;
  goToCard(cardIndex);
});

// ---------- Quiz ----------

let questions = []; // [{ phrase, type: "listening" or "reading", options }]
let questionIndex = 0;
let correctCount = 0;
let missed = [];

function buildQuiz(canListen) {
  const phrases = shuffle(lesson.phrases);
  const typeAt = (i) => (i % 2 === 0 ? "listening" : "reading");

  // Ask every phrase once, alternating the two types.
  let picked = phrases.map((phrase, i) => ({ phrase, type: canListen ? typeAt(i) : "reading" }));
  // If there's room, ask some again the other way round.
  if (canListen) picked = picked.concat(phrases.map((phrase, i) => ({ phrase, type: typeAt(i + 1) })));

  return shuffle(picked.slice(0, MAX_QUESTIONS)).map((question) => ({
    ...question,
    options: buildOptions(question.phrase),
  }));
}

function buildOptions(phrase) {
  // Wrong answers come from this lesson first, then from others if it's a short one.
  const others = lessons.filter((item) => item !== lesson).flatMap((item) => item.phrases);
  const candidates = [...shuffle(lesson.phrases), ...shuffle(others)].map((item) => item.english);
  const wrong = [...new Set(candidates)].filter((english) => english !== phrase.english);
  return shuffle([phrase.english, ...wrong.slice(0, OPTIONS_PER_QUESTION - 1)]);
}

function startQuiz() {
  const canListen = hasCantoneseAudio();
  questions = buildQuiz(canListen);
  questionIndex = 0;
  correctCount = 0;
  missed = [];
  $("quiz-title").textContent = `${lesson.name} quiz`;
  $("quiz-notice").hidden = canListen;
  showScreen("quiz");
  showQuestion();
}

function showQuestion() {
  const { phrase, type, options } = questions[questionIndex];
  const listening = type === "listening";

  if (synth) synth.cancel();
  showMessage("");
  $("quiz-progress").textContent = `${questionIndex + 1} of ${questions.length}`;
  $("question").textContent = listening ? "What do you hear?" : "What does this mean?";
  $("quiz-characters").textContent = phrase.characters;
  $("quiz-characters").hidden = listening;
  $("quiz-play").hidden = !listening;
  $("no-audio").hidden = !listening;
  $("feedback").replaceChildren();
  $("quiz-next").hidden = true;

  $("options").replaceChildren(
    ...options.map((english) => {
      const button = element("button", "option", english);
      button.type = "button";
      button.addEventListener("click", () => answer(english));
      return button;
    })
  );

  $("question").focus({ preventScroll: true });
  if (listening) play(phrase);
}

function answer(choice) {
  const { phrase, type } = questions[questionIndex];
  const isRight = choice === phrase.english;
  if (isRight) correctCount++;
  else if (!missed.includes(phrase)) missed.push(phrase);

  for (const button of $("options").children) {
    button.disabled = true;
    if (button.textContent === phrase.english) button.classList.add("right");
    else if (button.textContent === choice) button.classList.add("wrong");
  }

  const verdict = element("p");
  verdict.append(element("strong", "", isRight ? "Correct" : `Not quite. It means “${phrase.english}”`));
  const details = element("p");
  details.append(charactersElement(phrase), " ", element("span", "jyutping", phrase.jyutping));
  $("feedback").replaceChildren(verdict, details);

  if (type === "reading") {
    // Hearing it now helps, and can't give the answer away.
    const listen = element("button", "secondary", "Play audio");
    listen.type = "button";
    listen.addEventListener("click", () => play(phrase));
    $("feedback").append(listen);
  }

  $("no-audio").hidden = true;
  $("quiz-next").textContent = questionIndex === questions.length - 1 ? "See my score" : "Next question";
  $("quiz-next").hidden = false;
  $("quiz-next").focus({ preventScroll: true });
  $("quiz-next").scrollIntoView({ block: "nearest" });
}

$("quiz-play").addEventListener("click", () => play(questions[questionIndex].phrase));

$("no-audio").addEventListener("click", () => {
  // Turn this question and the rest into reading questions.
  for (const question of questions.slice(questionIndex)) question.type = "reading";
  showQuestion();
});

$("quiz-next").addEventListener("click", () => {
  questionIndex++;
  if (questionIndex < questions.length) showQuestion();
  else finishQuiz();
});

// ---------- Result ----------

function finishQuiz() {
  const percent = Math.round((correctCount / questions.length) * 100);
  const passed = percent >= PASS_PERCENT;
  const position = lessons.indexOf(lesson);
  const nextLesson = lessons[position + 1];
  const wasNextLocked = nextLesson && !isUnlocked(position + 1);

  // Keep the best score, so a worse retry never locks a lesson again.
  bestScores[lesson.name] = Math.max(percent, bestScores[lesson.name] ?? 0);
  const saved = saveProgress();

  $("result-title").textContent = passed ? "Lesson passed" : "Not there yet";
  $("score").textContent = `${percent}%`;

  let text = `You got ${correctCount} of ${questions.length} right. `;
  if (!passed) text += `You need ${PASS_PERCENT}% to pass.`;
  else if (!nextLesson) text += "That's the last lesson for now.";
  else if (wasNextLocked) text += `${nextLesson.name} is now open.`;
  if (!saved) text += " Your browser wouldn't save this score, so it will be lost when you close the page.";
  $("result-text").textContent = text;

  $("missed").hidden = missed.length === 0;
  $("missed-list").replaceChildren(
    ...missed.map((phrase) => {
      const row = element("li");
      row.append(
        charactersElement(phrase), " ",
        element("span", "jyutping", phrase.jyutping),
        element("div", "", phrase.english)
      );
      return row;
    })
  );

  const goNext = passed && nextLesson;
  $("result-main").textContent = goNext ? `Start ${nextLesson.name}` : "Try the quiz again";
  $("result-main").onclick = goNext ? () => openLesson(nextLesson) : startQuiz;
  showScreen("result");
}

$("result-review").addEventListener("click", () => openLesson(lesson));
$("result-home").addEventListener("click", showHome);
for (const button of document.querySelectorAll(".back")) button.addEventListener("click", showHome);

// ---------- Start ----------

// Each category is a lesson. Lessons follow the order they first appear in phrases.json.
function groupIntoLessons(phrases) {
  const groups = new Map();
  for (const phrase of phrases) {
    if (!groups.has(phrase.category)) groups.set(phrase.category, []);
    groups.get(phrase.category).push(phrase);
  }
  return [...groups].map(([name, items]) => ({ name, phrases: items }));
}

async function start() {
  if (synth) synth.getVoices(); // browsers load voices late, so ask early

  try {
    const response = await fetch("phrases.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    lessons = groupIntoLessons(await response.json());
    if (lessons.length === 0) throw new Error("phrases.json is empty");
  } catch (error) {
    console.error(error);
    $("intro").textContent = "Couldn't load the lessons.";
    showMessage(
      location.protocol === "file:"
        ? "Browsers block this when you open index.html directly. Double-click start.cmd instead."
        : "Check that phrases.json exists and is valid, then reload."
    );
    return;
  }

  bestScores = loadProgress();
  showHome();
}

start();
