// The screens, saved progress, and the player that runs a lesson or quiz.

const PASS_PERCENT = 80;
const SCORES_KEY = "cantonese-progress"; // { Greetings: 90 }, the best quiz scores
const LEARNED_KEY = "cantonese-learned"; // ["Greetings"], the lessons finished at least once

let lessons = []; // [{ name: "Greetings", phrases: [...], sentences: [...] }, ...] in path order
let bestScores = {};
let learned = [];

// ---------- Helpers ----------

function $(id) {
  return document.getElementById(id);
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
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
  resetAudio();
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

function askToConfirm({ title, text, yes, no }, onYes) {
  const dialog = $("confirm");
  $("confirm-title").textContent = title;
  $("confirm-text").textContent = text;
  $("confirm-yes").textContent = yes;
  $("confirm-no").textContent = no;
  dialog.returnValue = "";
  dialog.onclose = () => {
    if (dialog.returnValue === "yes") onYes();
  };
  dialog.showModal();
}

// ---------- Saved progress ----------

function load(key, fallback) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && Array.isArray(saved) === Array.isArray(fallback) && typeof saved === "object") return saved;
  } catch (error) {
    console.error("Couldn't read saved progress", error);
  }
  return fallback;
}

// Returns false if the browser wouldn't save it.
function saveProgress() {
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(bestScores));
    localStorage.setItem(LEARNED_KEY, JSON.stringify(learned));
    return true;
  } catch (error) {
    console.error("Couldn't save progress", error);
    return false;
  }
}

function isLearned(lesson) {
  return learned.includes(lesson.name) || bestScores[lesson.name] !== undefined;
}

function isPassed(lesson) {
  return bestScores[lesson.name] >= PASS_PERCENT;
}

function isUnlocked(position) {
  // A lesson you've already passed stays open, even if a new one is added before it.
  return position === 0 || isPassed(lessons[position - 1]) || isPassed(lessons[position]);
}

// ---------- Home ----------

function lessonStatus(lesson, position) {
  const best = bestScores[lesson.name];
  if (!isUnlocked(position)) return `Locked. Score ${PASS_PERCENT}% in the ${lessons[position - 1].name} quiz to open`;
  if (isPassed(lesson)) return `Passed. Best score ${best}%`;
  if (best !== undefined) return `Best score ${best}%. You need ${PASS_PERCENT}%`;
  if (isLearned(lesson)) return "Lesson done. Now pass the quiz";
  return `${lesson.phrases.length} new phrases`;
}

function showHome() {
  $("lessons").replaceChildren(
    ...lessons.map((lesson, position) => {
      const text = element("span");
      text.append(element("strong", "", lesson.name), element("small", "", lessonStatus(lesson, position)));

      const badge = element("span", "badge", isPassed(lesson) ? "✓" : String(position + 1));
      badge.setAttribute("aria-hidden", "true");

      const open = button("lesson", badge, () => startLesson(lesson));
      open.append(text);
      open.disabled = !isUnlocked(position);

      const row = element("li", isPassed(lesson) ? "passed" : "");
      row.append(open);
      if (isUnlocked(position) && isLearned(lesson)) {
        const quiz = button("secondary quiz-button", "Take the quiz", () => startQuiz(lesson));
        quiz.setAttribute("aria-label", `Take the ${lesson.name} quiz`);
        row.append(quiz);
      }
      return row;
    })
  );

  const passedCount = lessons.filter(isPassed).length;
  $("intro").textContent =
    passedCount === 0
      ? "Finish a lesson, then pass its quiz to open the next one."
      : `${passedCount} of ${lessons.length} lessons passed.`;
  $("reset").hidden = !lessons.some(isLearned);
  showScreen("home");
}

$("reset").addEventListener("click", () => {
  askToConfirm(
    {
      title: "Reset all progress?",
      text: "This clears your scores and locks every lesson except the first. You can't undo it.",
      yes: "Reset progress",
      no: "Keep my progress",
    },
    () => {
      bestScores = {};
      learned = [];
      const saved = saveProgress();
      showHome();
      if (!saved) showMessage("Your browser wouldn't save the reset, so old scores may come back.");
    }
  );
});

// ---------- The player ----------
//
// A run is one go at a lesson or quiz. The first exercise in the queue is on screen.
// Right answers leave the queue. Wrong ones go to the back, to be asked again.

let run = null;
let markAnswer = null; // marks the exercise on screen; null once it's been marked

function startLesson(lesson) {
  startRun("lesson", lesson, buildLesson(lesson, isLearned(lesson)));
}

function startQuiz(lesson) {
  startRun("quiz", lesson, buildQuiz(lesson, hasCantoneseAudio()));
}

function startRun(kind, lesson, exercises) {
  run = {
    kind,
    lesson,
    queue: exercises,
    canListen: true,
    finished: 0,
    scored: 0, // exercises that count towards the score
    firstTry: 0, // how many of those were right the first time
    missed: [],
  };
  $("context").textContent = kind === "quiz" ? `${lesson.name} quiz` : lesson.name;
  if (!hasCantoneseAudio()) {
    stopListening();
    $("context").textContent += ". No Cantonese voice found, so there are no listening questions.";
  }
  showScreen("exercise");
  showExercise();
}

// Turn the listening questions that are left into reading ones.
function stopListening() {
  run.canListen = false;
  for (const exercise of run.queue) if (exercise.type === "listen") exercise.type = "read";
}

function showExercise() {
  const exercise = run.queue[0];
  const type = EXERCISE_TYPES[exercise.type];

  resetAudio();
  showMessage("");
  $("progress").max = run.finished + run.queue.length;
  $("progress").value = run.finished;
  $("instruction").textContent = type.instruction;
  $("feedback").replaceChildren();
  $("bottom-bar").className = "";
  $("action").textContent = "Check";
  $("action").disabled = true;
  $("skip").hidden = !type.skip;
  $("skip").textContent = type.skip ?? "";

  $("area").replaceChildren();
  markAnswer = type.show(exercise, {
    area: $("area"),
    lesson: run.lesson,
    canListen: run.canListen,
    ready: (isReady) => {
      $("action").disabled = !isReady;
    },
  });

  window.scrollTo(0, 0);
  $("instruction").focus({ preventScroll: true });
}

$("skip").addEventListener("click", () => {
  if (run.queue[0].type === "listen") stopListening();
  else run.queue = run.queue.filter((exercise) => exercise.type !== "speak");

  if (run.queue.length > 0) showExercise();
  else finishRun();
});

$("action").addEventListener("click", () => {
  if (markAnswer) checkAnswer();
  else continueRun();
});

function checkAnswer() {
  const exercise = run.queue[0];
  const { selfRated } = EXERCISE_TYPES[exercise.type];
  const isRight = markAnswer();
  markAnswer = null;

  const isFirstTry = !exercise.attempted;
  exercise.attempted = true;
  if (isFirstTry && !selfRated) {
    run.scored++;
    if (isRight) run.firstTry++;
    else {
      for (const item of exercise.wrongItems ?? [exercise.item]) {
        if (!run.missed.includes(item)) run.missed.push(item);
      }
    }
  }
  exercise.isRight = isRight;

  showMessage("");
  $("skip").hidden = true;
  let verdict = isRight ? "Correct" : "Not quite. This one will come back.";
  if (selfRated) verdict = isRight ? "Nice work" : "Keep at it. This one will come back.";
  $("bottom-bar").className = isRight ? "right" : selfRated ? "" : "wrong";
  $("feedback").replaceChildren(
    element("strong", "", verdict),
    exercise.items ? pairDetails(exercise.items) : answerDetails(exercise.item)
  );
  $("action").textContent = "Continue";
  $("action").focus({ preventScroll: true });
}

// The right answer: characters, Jyutping, English and a way to hear it.
function answerDetails(item) {
  const text = element("div");
  text.append(cantonese(item, true), element("div", "", item.english));
  if (item.verified === false) text.append(element("small", "", "Not yet checked by a Cantonese speaker"));
  const details = element("div", "answer");
  details.append(text, button("secondary", "Play", () => play(item.characters)));
  return details;
}

// The right pairs, one to a line.
function pairDetails(items) {
  const list = element("ul", "pairs");
  for (const item of items) {
    const row = element("li");
    row.append(cantonese(item, true), element("span", "", item.english));
    list.append(row);
  }
  return list;
}

function continueRun() {
  const exercise = run.queue.shift();
  if (exercise.isRight) run.finished++;
  else run.queue.push(exercise);

  if (run.queue.length > 0) showExercise();
  else finishRun();
}

$("leave").addEventListener("click", () => {
  const started = run.finished > 0 || run.queue.some((exercise) => exercise.attempted);
  if (!started) {
    showHome();
    return;
  }
  askToConfirm(
    {
      title: `Leave this ${run.kind}?`,
      text: "You'll start it from the beginning next time.",
      yes: "Leave",
      no: "Keep going",
    },
    showHome
  );
});

// ---------- Results ----------

function finishRun() {
  const { kind, lesson, firstTry, scored, missed } = run;
  const percent = Math.round((firstTry / scored) * 100);

  let title = "Lesson complete";
  let text = `First-try accuracy: ${firstTry} of ${scored} right the first time.`;
  let main = ["Take the quiz", () => startQuiz(lesson)];
  let again = ["Practise this lesson again", () => startLesson(lesson)];

  if (kind === "lesson") {
    if (!learned.includes(lesson.name)) learned.push(lesson.name);
  } else {
    const position = lessons.indexOf(lesson);
    const next = lessons[position + 1];
    const nextWasLocked = next && !isUnlocked(position + 1);
    const passed = percent >= PASS_PERCENT;

    // Keep the best score, so a worse retry never locks a lesson again.
    bestScores[lesson.name] = Math.max(percent, bestScores[lesson.name] ?? 0);

    title = passed ? "Quiz passed" : "Not there yet";
    text = `You got ${firstTry} of ${scored} right the first time. `;
    if (!passed) text += `You need ${PASS_PERCENT}% to pass.`;
    else if (!next) text += "That's the last lesson for now.";
    else if (nextWasLocked) text += `${next.name} is now open.`;

    if (passed && next) main = [`Start ${next.name}`, () => startLesson(next)];
    else main = ["Try the quiz again", () => startQuiz(lesson)];
  }

  if (!saveProgress()) text += " Your browser wouldn't save this, so it will be lost when you close the page.";

  $("result-title").textContent = title;
  $("score").textContent = `${percent}%`;
  $("result-text").textContent = text;
  [$("result-main").textContent, $("result-main").onclick] = main;
  [$("result-again").textContent, $("result-again").onclick] = again;

  $("missed").hidden = missed.length === 0;
  $("missed-list").replaceChildren(
    ...missed.map((item) => {
      const row = element("li");
      row.append(answerDetails(item));
      return row;
    })
  );
  showScreen("result");
}

$("result-home").addEventListener("click", showHome);

// ---------- Start ----------

// Each category is a lesson. Lessons follow the order their phrases first appear in phrases.json.
function groupIntoLessons({ phrases, sentences = [] }) {
  const byName = new Map();
  for (const phrase of phrases) {
    const name = phrase.category;
    if (!byName.has(name)) byName.set(name, { name, phrases: [], sentences: [] });
    byName.get(name).phrases.push(phrase);
  }
  for (const sentence of sentences) {
    const lesson = byName.get(sentence.category);
    if (lesson) lesson.sentences.push(readSentence(sentence));
    else console.warn("No lesson has this sentence's category", sentence);
  }
  return [...byName.values()];
}

// phrases.json keeps words short, as ["characters", "jyutping", "meaning"].
function readSentence(sentence) {
  const toWord = ([characters, jyutping, meaning]) => ({ characters, jyutping, meaning });
  const words = sentence.words.map(toWord);
  return {
    ...sentence,
    words,
    wrong: sentence.wrong.map(toWord),
    jyutping: words.map((word) => word.jyutping).join(" "),
  };
}

async function start() {
  try {
    const response = await fetch("phrases.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    lessons = groupIntoLessons(await response.json());
    if (lessons.length === 0) throw new Error("phrases.json has no phrases");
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

  bestScores = load(SCORES_KEY, {});
  learned = load(LEARNED_KEY, []);
  showHome();
}

start();
