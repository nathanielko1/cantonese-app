// The screens, saved progress, and the player that runs a lesson or quiz.

const PASS_PERCENT = 80;
const UNVERIFIED = "Not yet checked by a Cantonese speaker";
const SCORES_KEY = "cantonese-progress"; // { Greetings: 90 }, the best quiz scores
const LEARNED_KEY = "cantonese-learned"; // ["Greetings"], the lessons finished at least once
const UNFINISHED_KEY = "cantonese-unfinished"; // lessons and quizzes you're partway through

let lessons = []; // [{ id: "Greetings", name: "Greetings", phrases: [...], sentences: [...] }, ...]
let chapters = []; // [{ id: "chapter The basics", name: "The basics", lessons: [...], dialogues: [...] }, ...]
let path = []; // every step in order: a chapter's lessons, then the chapter itself for its quiz
let bestScores = {};
let learned = [];
let unfinished = {}; // { "lesson Greetings": {...}, "quiz Greetings": {...} }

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
  hideWordHelp();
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
    localStorage.setItem(UNFINISHED_KEY, JSON.stringify(unfinished));
    return true;
  } catch (error) {
    console.error("Couldn't save progress", error);
    return false;
  }
}

// What an item is saved as. Conversations go by their setting, since their lines can repeat.
function itemKey(item) {
  return item.setting ?? item.characters;
}

// Remember where you are in the current run.
function saveRun() {
  const names = (items) => items.map(itemKey);
  unfinished[`${run.kind} ${run.lesson.id}`] = {
    queue: run.queue.map(({ type, item, items, attempted }) => ({
      type,
      attempted: Boolean(attempted),
      isGroup: Boolean(items),
      items: names(items ?? [item]),
    })),
    finished: run.finished,
    scored: run.scored,
    firstTry: run.firstTry,
    missed: names(run.missed),
  };
  return saveProgress();
}

// Rebuild a saved run. Returns null if there isn't one, or if its phrases have since changed.
function loadRun(kind, lesson) {
  const saved = unfinished[`${kind} ${lesson.id}`];
  if (!saved) return null;

  const everything = [...lesson.phrases, ...lesson.sentences, ...(lesson.dialogues ?? [])];
  const find = (key) => {
    const item = everything.find((other) => itemKey(other) === key);
    if (!item) throw new Error(`${key} is no longer in this lesson`);
    return item;
  };
  try {
    const queue = saved.queue.map(({ type, attempted, isGroup, items }) => {
      if (!EXERCISE_TYPES[type]) throw new Error(`Unknown exercise type ${type}`);
      const found = items.map(find);
      return { type, attempted, ...(isGroup ? { items: found } : { item: found[0] }) };
    });
    const { finished, scored, firstTry } = saved;
    return { queue, finished, scored, firstTry, missed: saved.missed.map(find) };
  } catch (error) {
    console.warn("Couldn't pick up where you left off, so starting again", error);
    return null;
  }
}

function isLearned(lesson) {
  return learned.includes(lesson.name) || bestScores[lesson.id] !== undefined;
}

function isPassed(lesson) {
  return bestScores[lesson.id] >= PASS_PERCENT;
}

// A step is a lesson, or a chapter (for the quiz at its end).
function isUnlocked(step) {
  if (isPassed(step)) return true; // stays open, even if a new lesson is added before it
  if (step.isChapter) return step.lessons.every(isPassed);
  const position = path.indexOf(step);
  return position === 0 || isPassed(path[position - 1]);
}

function quizName(step) {
  return step.isChapter ? `Chapter ${chapters.indexOf(step) + 1} quiz` : `${step.name} quiz`;
}

// ---------- Home ----------

function howToUnlock(step) {
  if (step.isChapter) return `Pass all ${step.lessons.length} lessons to open`;
  return `Score ${PASS_PERCENT}% in the ${quizName(path[path.indexOf(step) - 1])} to open`;
}

function stepStatus(step) {
  if (!isUnlocked(step)) return `Locked. ${howToUnlock(step)}`;

  const started = loadRun(step.isChapter ? "quiz" : "lesson", step);
  if (started) return `In progress. ${started.finished} of ${started.finished + started.queue.length} done`;

  const best = bestScores[step.id];
  if (isPassed(step)) return `Passed. Best score ${best}%`;
  if (best !== undefined) return `Best score ${best}%. You need ${PASS_PERCENT}%`;
  if (step.isChapter) return step.dialogues.length > 0 ? "Use what you've learned in conversations" : "Test the whole chapter";
  if (isLearned(step)) return "Lesson done. Now pass the quiz";
  return `${step.phrases.length} new phrases`;
}

function stepRow(step, label) {
  const text = element("span");
  text.append(
    element("strong", "", step.isChapter ? "Chapter quiz" : step.name),
    element("small", "", stepStatus(step))
  );

  const badge = element("span", "badge", isPassed(step) ? "✓" : label);
  badge.setAttribute("aria-hidden", "true");

  const open = button("lesson", badge, () => (step.isChapter ? startQuiz(step) : startLesson(step)));
  open.append(text);
  open.disabled = !isUnlocked(step);

  const row = element("li", isPassed(step) ? "passed" : "");
  row.append(open);
  if (!step.isChapter && isUnlocked(step) && isLearned(step)) {
    const verb = loadRun("quiz", step) ? "Continue" : "Take";
    const quiz = button("secondary quiz-button", `${verb} the quiz`, () => startQuiz(step));
    quiz.setAttribute("aria-label", `${verb} the ${quizName(step)}`);
    row.append(quiz);
  }
  return row;
}

function showHome() {
  $("chapters").replaceChildren(
    ...chapters.flatMap((chapter, i) => {
      const steps = path.filter((step) => step === chapter || chapter.lessons.includes(step));
      const list = element("ol", "lessons");
      list.append(...steps.map((step, j) => stepRow(step, step.isChapter ? "★" : String(j + 1))));
      return [element("h2", "", `Chapter ${i + 1}: ${chapter.name}`), list];
    })
  );

  const passedCount = lessons.filter(isPassed).length;
  $("intro").textContent =
    passedCount === 0
      ? "Finish a lesson, then pass its quiz to open the next one."
      : `${passedCount} of ${lessons.length} lessons passed.`;
  $("reset").hidden = !lessons.some(isLearned) && Object.keys(unfinished).length === 0;
  showScreen("home");
}
$("reset").addEventListener("click", () => {
  askToConfirm(
    {
      title: "Reset all progress?",
      text: "This clears your scores and unfinished lessons, and locks every lesson except the first. You can't undo it.",
      yes: "Reset progress",
      no: "Keep my progress",
    },
    () => {
      bestScores = {};
      learned = [];
      unfinished = {};
      const saved = saveProgress();
      showHome();
      if (!saved) showMessage("Your browser wouldn't save the reset, so old scores may come back.");
    }
  );
});

// ---------- The player ----------
//
// A run is one go at a lesson or quiz. The first exercise in the queue is on screen.
// Checking an answer takes it off the queue. Wrong ones go to the back, to be asked again.
// Your place is saved after every answer, so you can leave or close the page at any point.

let run = null;
let markAnswer = null; // marks the exercise on screen; null once it's been marked

// Both of these carry on from where you left off, if you did.
function startLesson(lesson) {
  startRun("lesson", lesson, loadRun("lesson", lesson) ?? newRun(buildLesson(lesson, isLearned(lesson))));
}

// `lesson` can also be a chapter.
function startQuiz(lesson) {
  const build = lesson.isChapter ? buildChapterQuiz : buildQuiz;
  startRun("quiz", lesson, loadRun("quiz", lesson) ?? newRun(build(lesson, hasCantoneseAudio())));
}

function newRun(exercises) {
  return {
    queue: exercises,
    finished: 0,
    scored: 0, // exercises that count towards the score
    firstTry: 0, // how many of those were right the first time
    missed: [],
  };
}

function startRun(kind, lesson, progress) {
  run = { kind, lesson, canListen: true, isQuiet: false, ...progress };
  $("context").textContent = kind === "quiz" ? quizName(lesson) : lesson.name;
  if (!hasCantoneseAudio()) {
    stopListening();
    $("context").textContent += ". No Cantonese voice found, so there are no listening questions.";
  }
  showScreen("exercise");
  showNext();
}

function showNext() {
  if (run.queue.length > 0) showExercise();
  else finishRun();
}

function showProgress() {
  $("progress").max = run.finished + run.queue.length;
  $("progress").value = run.finished;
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
  hideWordHelp();
  showMessage("");
  showProgress();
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
    hints: run.kind === "lesson",
    say,
    ready: (isReady) => {
      $("action").disabled = !isReady;
    },
  });

  window.scrollTo(0, 0);
  $("instruction").focus({ preventScroll: true });
}

// Pronounce something automatically, unless you've said you can't listen.
function say(item) {
  if (run.canListen) play(item.characters);
}

$("skip").addEventListener("click", () => {
  if (run.queue[0].type === "listen") {
    stopListening();
    run.isQuiet = true;
  } else {
    run.queue = run.queue.filter((exercise) => exercise.type !== "speak");
  }
  if (hasStarted()) saveRun();
  showNext();
});

function hasStarted() {
  return run.finished > 0 || run.queue.some((exercise) => exercise.attempted);
}

$("action").addEventListener("click", () => {
  if (markAnswer) checkAnswer();
  else showNext();
});

function checkAnswer() {
  const exercise = run.queue.shift();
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
  if (isRight) run.finished++;
  else run.queue.push(exercise);
  const saved = saveRun();

  stopAudio();
  // Rating yourself "needs more practice" isn't a wrong answer, so it gets no sound.
  if (!run.isQuiet && (isRight || !selfRated)) playResultSound(isRight);

  showProgress();
  showMessage(saved ? "" : "Your browser wouldn't save your place, so finish before you close the page.");
  $("skip").hidden = true;
  let verdict = isRight ? "Correct" : "Not quite. This one will come back.";
  if (selfRated) verdict = isRight ? "Nice work" : "Keep at it. This one will come back.";
  $("bottom-bar").className = isRight ? "right" : selfRated ? "" : "wrong";
  $("feedback").replaceChildren(
    element("strong", "", verdict),
    feedbackDetails(exercise),
    ...(exercise.type === "new" ? wordNotes(exercise.item, run.lesson) : [])
  );
  $("action").textContent = "Continue";
  $("action").focus({ preventScroll: true });
}

function feedbackDetails({ item, items }) {
  if (items) return pairDetails(items);
  // The conversation itself now shows the answer, so scroll up to it rather than repeating it.
  if (item.lines) {
    window.scrollTo(0, 0);
    return item.verified === false ? element("small", "unverified", UNVERIFIED) : "";
  }
  return answerDetails(item);
}

// The right answer: characters, Jyutping, English and a way to hear it.
function answerDetails(item) {
  const text = element("div");
  text.append(tappableCantonese(item), tappableEnglish(item));
  if (item.verified === false) text.append(element("small", "unverified", UNVERIFIED));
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

$("leave").addEventListener("click", showHome);

// ---------- Results ----------

function finishRun() {
  const { kind, lesson, firstTry, scored, missed } = run;
  const percent = Math.round((firstTry / scored) * 100);
  delete unfinished[`${kind} ${lesson.id}`];

  let isSuccess = true;
  let title = "Lesson complete";
  let text = `First-try accuracy: ${firstTry} of ${scored} right the first time.`;
  let main = ["Take the quiz", () => startQuiz(lesson)];
  const again = ["Practise this lesson again", () => startLesson(lesson)];

  if (kind === "lesson") {
    if (!learned.includes(lesson.name)) learned.push(lesson.name);
  } else {
    const next = path[path.indexOf(lesson) + 1];
    const nextWasLocked = next && !isUnlocked(next);
    const passed = percent >= PASS_PERCENT;

    // Keep the best score, so a worse retry never locks a lesson again.
    bestScores[lesson.id] = Math.max(percent, bestScores[lesson.id] ?? 0);

    isSuccess = passed;
    title = passed ? (lesson.isChapter ? "Chapter complete" : "Quiz passed") : "Not there yet";
    text = `You got ${firstTry} of ${scored} right the first time. `;
    if (!passed) text += `You need ${PASS_PERCENT}% to pass.`;
    else if (!next) text += "That's everything for now.";
    else if (nextWasLocked && isUnlocked(next)) text += `${next.isChapter ? `The ${quizName(next)}` : next.name} is now open.`;

    if (passed && next && isUnlocked(next)) {
      main = next.isChapter
        ? ["Take the chapter quiz", () => startQuiz(next)]
        : [`Start ${next.name}`, () => startLesson(next)];
    }
    else main = ["Try the quiz again", () => startQuiz(lesson)];
  }

  if (!saveProgress()) text += " Your browser wouldn't save this, so it will be lost when you close the page.";

  $("result-title").textContent = title;
  $("score").textContent = `${percent}%`;
  $("result-text").textContent = text;
  [$("result-main").textContent, $("result-main").onclick] = main;
  [$("result-again").textContent, $("result-again").onclick] = again;
  $("result-again").hidden = Boolean(lesson.isChapter);

  $("missed").hidden = missed.length === 0;
  $("missed-list").replaceChildren(
    ...missed.map((item) => {
      const row = element("li");
      row.append(answerDetails(item));
      return row;
    })
  );
  showScreen("result");
  if (isSuccess && !run.isQuiet) playCompleteSound();
}

$("result-home").addEventListener("click", showHome);

// ---------- Start ----------

// Each category is a lesson. Lessons follow the order their phrases first appear in phrases.json.
function groupIntoLessons({ phrases, sentences = [] }) {
  const byName = new Map();
  for (const phrase of phrases) {
    const name = phrase.category;
    if (!byName.has(name)) byName.set(name, { id: name, name, phrases: [], sentences: [] });
    byName.get(name).phrases.push(readItem(phrase));
  }
  for (const sentence of sentences) {
    const lesson = byName.get(sentence.category);
    if (lesson) lesson.sentences.push(readItem(sentence));
    else console.warn("No lesson has this sentence's category", sentence);
  }
  return [...byName.values()];
}

// Lessons that aren't in any chapter go in one at the end, which has no quiz.
function groupIntoChapters({ chapters: listed = [], dialogues = [] }) {
  const toChapter = ({ name, lessons: names }) => {
    const members = names.map((lessonName) => {
      const lesson = lessons.find((other) => other.name === lessonName);
      if (!lesson) throw new Error(`Chapter "${name}" lists "${lessonName}", which has no phrases`);
      return lesson;
    });
    return {
      id: `chapter ${name}`,
      name,
      isChapter: true,
      hasQuiz: true,
      lessons: members,
      phrases: members.flatMap((lesson) => lesson.phrases),
      sentences: members.flatMap((lesson) => lesson.sentences),
      dialogues: dialogues.filter((dialogue) => dialogue.chapter === name).map(readDialogue),
    };
  };

  const result = listed.map(toChapter);
  const others = lessons.filter((lesson) => !result.some((chapter) => chapter.lessons.includes(lesson)));
  if (others.length > 0) {
    const names = others.map((lesson) => lesson.name);
    result.push({ ...toChapter({ name: "More lessons", lessons: names }), hasQuiz: false });
  }
  return result;
}

// The line you have to answer is the one with wrong choices. The question is about that line,
// so the dialogue borrows its characters, English and so on.
function readDialogue({ setting, lines, verified }) {
  const asked = lines.findIndex((line) => line.wrong);
  if (asked < 0) throw new Error(`No line has wrong choices in "${setting}"`);
  const readLines = lines.map(readItem);
  return { ...readLines[asked], setting, verified, lines: readLines, asked };
}

// phrases.json keeps words short, as ["characters", "jyutping", "meaning", "matching English"].
function readItem(item) {
  const toWord = ([characters, jyutping, meaning, english]) => ({ characters, jyutping, meaning, english });
  // A phrase with no words listed counts as a single word.
  const words = (item.words ?? [[item.characters, item.jyutping, item.english, item.english]]).map(toWord);
  return {
    ...item,
    words,
    wrong: (item.wrong ?? []).map(toWord),
    jyutping: item.jyutping ?? words.map((word) => word.jyutping).join(" "),
  };
}
async function start() {
  try {
    const response = await fetch("phrases.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    lessons = groupIntoLessons(data);
    chapters = groupIntoChapters(data);
    path = chapters.flatMap((chapter) => (chapter.hasQuiz ? [...chapter.lessons, chapter] : chapter.lessons));
    notes = data.notes ?? {};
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
  unfinished = load(UNFINISHED_KEY, {});
  showHome();
}

start();
