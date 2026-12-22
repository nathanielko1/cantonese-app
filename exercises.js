// Which exercises a lesson or quiz contains, and how each type looks and is marked.
//
// An exercise is { type, item }, where item is the phrase or sentence it practises.
// Matching has { type, items } instead, because it practises several at once.
// For conversations, item is the whole dialogue.

const MAX_QUIZ_QUESTIONS = 10;
const CHAPTER_QUIZ_QUESTIONS = 15;
const LONG_CHAPTER_QUIZ_QUESTIONS = 20; // for chapters with more than five lessons
const REPLIES_PER_CHAPTER_QUIZ = 4;
const GAPS_PER_CHAPTER_QUIZ = 4;
const REVIEW_PER_CHAPTER_QUIZ = 4;
const CHOICES = 4;
const PAIRS = 4;
const SENTENCES_PER_LESSON = 2;
const EXTRA_TILES = 2;
const SPEAKING_PER_LESSON = 2;

// ---------- Choosing the exercises ----------

const PRACTICE_TYPES = ["listen", "read", "pick"];

function buildLesson(lesson, alreadyLearned) {
  const phrases = alreadyLearned ? shuffle(lesson.phrases) : lesson.phrases;
  const offset = Math.floor(Math.random() * PRACTICE_TYPES.length);
  const practise = (item, i) => ({ type: PRACTICE_TYPES[(i + offset) % PRACTICE_TYPES.length], item });

  // Each phrase comes up twice: introduced (or practised, on a replay), then practised another way.
  const first = phrases.map((item, i) => (alreadyLearned ? practise(item, i + 1) : { type: "new", item }));
  const second = phrases.map(practise);

  // Practise each phrase just after the next one is introduced: new 1, new 2, practise 1, new 3...
  const exercises = [];
  first.forEach((exercise, i) => {
    exercises.push(exercise);
    if (i > 0) exercises.push(second[i - 1]);
  });
  exercises.push(second[second.length - 1]);

  exercises.push({ type: "match", items: shuffle(lesson.phrases).slice(0, PAIRS) });

  // Fill in the blank comes first, because it shows what the other words mean.
  const sentences = shuffle(lesson.sentences).slice(0, SENTENCES_PER_LESSON);
  const speaking = shuffle(lesson.phrases).slice(0, SPEAKING_PER_LESSON);
  for (const item of sentences) exercises.push({ type: "fill", item });
  for (const item of speaking.slice(0, 1)) exercises.push({ type: "speak", item });
  for (const item of sentences) exercises.push({ type: "build", item });
  for (const item of speaking.slice(1)) exercises.push({ type: "speak", item });

  return exercises;
}

function buildQuiz(lesson, canListen) {
  const phrases = shuffle(lesson.phrases);
  const typeAt = (i) => (i % 2 === 0 ? "listen" : "read");

  // Ask every phrase once, alternating the two types.
  let exercises = phrases.map((item, i) => ({ type: canListen ? typeAt(i) : "read", item }));
  // If there's room, ask some again the other way round.
  if (canListen) exercises = exercises.concat(phrases.map((item, i) => ({ type: typeAt(i + 1), item })));

  return shuffle(exercises.slice(0, MAX_QUIZ_QUESTIONS));
}

// Everything taught in the chapters before this one.
function earlierPhrases(chapter) {
  return chapters.slice(0, chapters.indexOf(chapter)).flatMap((earlier) => earlier.phrases);
}

// Conversations, plus listening and reading from every lesson in the chapter,
// and a few review questions from earlier chapters.
function buildChapterQuiz(chapter, canListen) {
  const dialogues = shuffle(chapter.dialogues).map((item) => ({
    type: item.blank === undefined ? "reply" : "gap",
    item,
  }));
  const conversations = [
    ...dialogues.filter(({ type }) => type === "reply").slice(0, REPLIES_PER_CHAPTER_QUIZ),
    ...dialogues.filter(({ type }) => type === "gap").slice(0, GAPS_PER_CHAPTER_QUIZ),
  ];

  // Take one phrase from each lesson in turn, so none is left out.
  const total = chapter.lessons.length > 5 ? LONG_CHAPTER_QUIZ_QUESTIONS : CHAPTER_QUIZ_QUESTIONS;
  const piles = shuffle(chapter.lessons).map((lesson) => shuffle(lesson.phrases));
  const longest = Math.max(...piles.map((pile) => pile.length));
  const phrases = [];
  for (let i = 0; i < longest; i++) {
    for (const pile of piles) if (pile[i]) phrases.push(pile[i]);
  }
  // Review never takes the place of a lesson from this chapter.
  const space = total - conversations.length;
  const reviewCount = Math.max(0, Math.min(REVIEW_PER_CHAPTER_QUIZ, space - chapter.lessons.length));
  const review = shuffle(earlierPhrases(chapter)).slice(0, reviewCount);
  const others = [...phrases.slice(0, space - review.length), ...review].map((item, i) => ({
    type: canListen && i % 2 === 0 ? "listen" : "read",
    item,
  }));

  return shuffle([...conversations, ...others]);
}

// The right answer plus wrong ones, from this lesson first and then from others.
// Review questions use the lesson the phrase came from, so the answer doesn't stand out.
// `side` is what the choices show, "english" or "characters". No two look the same.
function pickChoices(item, current, side) {
  const lesson = current.phrases.includes(item) ? current : lessons.find((other) => other.phrases.includes(item));
  const others = lessons.filter((other) => other !== lesson).flatMap((other) => other.phrases);
  const choices = [item];
  for (const candidate of [...shuffle(lesson.phrases), ...shuffle(others)]) {
    if (choices.length === CHOICES) break;
    if (!choices.some((choice) => choice[side] === candidate[side])) choices.push(candidate);
  }
  return shuffle(choices);
}

// ---------- Building blocks ----------

// Cantonese characters, with Jyutping underneath if asked for.
function cantonese(item, withJyutping) {
  const node = element("span", "cantonese");
  const characters = element("span", "characters", item.characters);
  characters.lang = "zh-HK";
  node.append(characters);
  if (withJyutping) node.append(element("span", "jyutping", item.jyutping));
  return node;
}

function button(className, content, onClick) {
  const node = element("button", className);
  node.type = "button";
  node.append(content);
  node.addEventListener("click", onClick);
  return node;
}

// A list where you pick one. onPick, if given, runs each time you tap a choice.
function addPicker(area, choices, makeContent, ready, onPick) {
  let chosen = null;
  const buttons = choices.map((choice) => {
    const node = button("option", makeContent(choice), () => {
      chosen = choice;
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === node));
      ready(true);
      if (onPick) onPick(choice);
    });
    node.setAttribute("aria-pressed", "false");
    return node;
  });

  const group = element("div", "options");
  group.append(...buttons);
  area.append(group);
  return { buttons, getChosen: () => chosen };
}

// A picker with one right answer. Returns a function that marks it and says if you were right.
function addChoices(area, choices, rightChoice, makeContent, ready, onPick) {
  const picker = addPicker(area, choices, makeContent, ready, onPick);
  return () => {
    const chosen = picker.getChosen();
    picker.buttons.forEach((node, i) => {
      node.disabled = true;
      if (choices[i] === rightChoice) node.classList.add("right");
      else if (choices[i] === chosen) node.classList.add("wrong");
    });
    return chosen === rightChoice;
  };
}

// Cantonese choices, which are said aloud as you tap them.
function addCantoneseChoices(choices, rightChoice, { area, ready, say }) {
  return addChoices(area, choices, rightChoice, (choice) => cantonese(choice, true), ready, say);
}

function addCantonesePrompt(item, { area, hints }) {
  const prompt = element("div", "prompt");
  prompt.append(hints ? tappableCantonese(item) : cantonese(item, true));
  if (hints) prompt.append(element("p", "tip", "Tap a word for help"));
  area.append(prompt);
}

function addEnglishPrompt(item, { area, hints }) {
  area.append(hints ? tappableEnglish(item, "prompt-english") : element("div", "prompt-english", item.english));
}

function addMeaningChoices(item, { area, ready, lesson }) {
  return addChoices(area, pickChoices(item, lesson, "english"), item, (choice) => choice.english, ready);
}

// ---------- Conversations ----------

// One line of a dialogue. The people you talk to are on the left, and you're on the right.
function dialogueLine(line, ...content) {
  const node = element("div", line.speaker === "You" ? "line you" : "line");
  node.append(element("small", "speaker", line.speaker), ...content);
  return node;
}

// Shows the dialogue up to your turn. yourTurn is what goes in your line.
// Returns a function that reveals the whole conversation with its English.
function addDialogue({ setting, lines, asked }, yourTurn, { area, say }) {
  const dialogue = element("div", "dialogue");
  const before = lines.slice(0, asked);
  const playButton = (line) => button("link", "Play", () => play(line.characters));
  dialogue.append(
    ...before.map((line) => dialogueLine(line, cantonese(line, true), playButton(line))),
    dialogueLine(lines[asked], ...yourTurn)
  );
  area.append(element("p", "setting", setting), dialogue);
  if (before.length > 0) say(before[before.length - 1]);

  return () => {
    dialogue.replaceChildren(
      ...lines.map((line) => dialogueLine(line, tappableCantonese(line), tappableEnglish(line), playButton(line)))
    );
  };
}

// ---------- The exercise types ----------
//
// show() draws the exercise and returns a function that marks the answer (true if right).
// It calls ready(true) once there's an answer to check.
// hints is true if words in the question can be tapped for help. Quizzes don't allow it.
// say(item) pronounces it automatically, unless you've chosen "I can't listen now".
// skip is the label of a button that skips every exercise of that type.
// selfRated types don't count towards your accuracy.

const EXERCISE_TYPES = {
  new: {
    instruction: "New word: what does this mean?",
    show({ item }, tools) {
      addCantonesePrompt(item, tools);
      const meaning = button("link", "Show me the meaning", () => {
        meaning.replaceWith(element("p", "", `It means “${item.english}”`));
      });
      tools.area.append(button("secondary", "Play audio", () => play(item.characters)), meaning);
      tools.say(item);
      return addMeaningChoices(item, tools);
    },
  },

  listen: {
    instruction: "What do you hear?",
    skip: "I can't listen now",
    show({ item }, tools) {
      tools.area.append(button("primary", "Play audio", () => play(item.characters)));
      play(item.characters);
      return addMeaningChoices(item, tools);
    },
  },

  read: {
    instruction: "What does this mean?",
    show({ item }, tools) {
      addCantonesePrompt(item, tools);
      tools.area.append(button("secondary", "Play audio", () => play(item.characters)));
      return addMeaningChoices(item, tools);
    },
  },

  pick: {
    instruction: "How do you say this in Cantonese?",
    show({ item }, tools) {
      addEnglishPrompt(item, tools);
      return addCantoneseChoices(pickChoices(item, tools.lesson, "characters"), item, tools);
    },
  },

  speak: {
    instruction: "Say it out loud",
    skip: "I can't speak now",
    selfRated: true,
    show({ item }, tools) {
      const { area, ready } = tools;
      addCantonesePrompt(item, tools);
      area.append(element("p", "prompt", item.english));

      let isRecording = false;
      let picker = null;
      const review = element("div"); // appears once there's a recording

      const voices = element("div", "voices"); // the app's voice, with yours beside it
      const appVoice = button("secondary", "Play app voice", () => play(item.characters));
      voices.append(appVoice);
      const record = button("primary", "Record", () => {
        if (isRecording) {
          stopRecording();
          return;
        }
        record.disabled = true; // until the browser has the microphone
        startRecording(onStart, onStop).finally(() => {
          record.disabled = false;
        });
      });

      function onStart() {
        isRecording = true;
        record.textContent = "Stop recording";
        record.classList.add("recording");
        appVoice.disabled = true;
        voices.replaceChildren(appVoice);
        review.replaceChildren();
        picker = null;
        ready(false);
      }

      function onStop(recording) {
        isRecording = false;
        record.textContent = "Record again";
        record.classList.remove("recording");
        appVoice.disabled = false;
        voices.append(button("secondary", "Play my voice", () => playRecording(recording)));
        review.append(element("h2", "", "Compare the two. How did you do?"));
        picker = addPicker(review, ["Sounded close", "Needs more practice"], (choice) => choice, ready);
      }

      area.append(voices, record, review);
      tools.say(item);

      return () => {
        record.disabled = true;
        for (const node of picker.buttons) node.disabled = true;
        return picker.getChosen() === "Sounded close";
      };
    },
  },

  reply: {
    instruction: "What do you say back?",
    show({ item }, tools) {
      const reveal = addDialogue(item, [element("span", "your-turn", "?")], tools);
      const mark = addCantoneseChoices(shuffle([item, ...item.wrong]), item, tools);
      return () => {
        reveal();
        return mark();
      };
    },
  },

  gap: {
    instruction: "Complete your reply",
    show({ item }, tools) {
      const missing = item.words[item.blank];
      const sentence = element("div", "sentence");
      for (const word of item.words) {
        const node = element("span", word === missing ? "word gap" : "word");
        if (word === missing) node.setAttribute("aria-label", "missing word");
        else node.append(cantonese(word, true));
        sentence.append(node);
      }
      const reveal = addDialogue(item, [element("p", "", `Say “${item.english}”`), sentence], tools);
      const mark = addCantoneseChoices(shuffle([missing, ...item.wrong]), missing, tools);
      return () => {
        reveal();
        return mark();
      };
    },
  },

  match: {
    instruction: "Match the pairs",
    show(exercise, { area, ready, say }) {
      const { items } = exercise;
      const sides = { left: shuffle(items), right: shuffle(items) };
      const pairs = []; // [{ left, right }], in the order they were made
      let waiting = null; // the tile tapped first, as { side, item }

      function tap(side, item) {
        if (side === "left") say(item);
        const paired = pairs.findIndex((pair) => pair[side] === item);
        if (paired >= 0) {
          pairs.splice(paired, 1); // tapping a finished pair splits it up again
          waiting = null;
        } else if (waiting && waiting.side !== side) {
          pairs.push({ [side]: item, [waiting.side]: waiting.item });
          waiting = null;
        } else {
          waiting = waiting && waiting.item === item ? null : { side, item };
        }
        update();
      }

      const tiles = [];
      const board = element("div", "match");
      for (const side of ["left", "right"]) {
        const column = element("div", "match-column");
        for (const item of sides[side]) {
          const content = side === "left" ? cantonese(item, true) : item.english;
          const node = button("tile", content, () => tap(side, item));
          const number = element("span", "pair-number");
          node.append(number);
          column.append(node);
          tiles.push({ side, item, node, number });
        }
        board.append(column);
      }
      area.append(element("p", "", "Tap one from each side. Tap a pair again to undo it."), board);

      function update() {
        for (const { side, item, node, number } of tiles) {
          const position = pairs.findIndex((pair) => pair[side] === item);
          const isWaiting = waiting !== null && waiting.side === side && waiting.item === item;
          number.textContent = position >= 0 ? String(position + 1) : "";
          node.setAttribute("aria-pressed", String(position >= 0 || isWaiting));
        }
        ready(pairs.length === items.length);
      }
      update();

      return () => {
        exercise.wrongItems = pairs.filter((pair) => pair.left !== pair.right).map((pair) => pair.left);
        for (const { side, item, node } of tiles) {
          const pair = pairs.find((other) => other[side] === item);
          node.disabled = true;
          node.classList.add(pair.left === pair.right ? "right" : "wrong");
        }
        return exercise.wrongItems.length === 0;
      };
    },
  },

  fill: {
    instruction: "Choose the missing word",
    show({ item }, tools) {
      const missing = item.words[item.blank];
      const sentence = element("div", "sentence");
      const gap = element("span", "word gap");
      gap.setAttribute("aria-label", "missing word");
      for (const word of item.words) {
        if (word === missing) {
          sentence.append(gap);
          continue;
        }
        const node = element("span", "word");
        node.append(tools.hints ? wordButton(cantonese(word, true), word) : cantonese(word, true));
        node.append(element("small", "", word.meaning));
        sentence.append(node);
      }
      addEnglishPrompt(item, tools);
      tools.area.append(sentence);

      const mark = addCantoneseChoices(shuffle([missing, ...item.wrong]), missing, tools);
      return () => {
        gap.removeAttribute("aria-label");
        gap.classList.add("filled");
        gap.append(cantonese(missing, true), element("small", "", missing.meaning));
        return mark();
      };
    },
  },

  build: {
    instruction: "Tap the words in order",
    show({ item }, tools) {
      const { area, ready, say } = tools;
      const words = shuffle([...item.words, ...shuffle(item.wrong).slice(0, EXTRA_TILES)]);
      const picked = []; // words in the order they were tapped
      const answer = element("div", "answer-tiles");
      const bank = element("div", "tiles");
      answer.setAttribute("role", "group");
      answer.setAttribute("aria-label", "Your sentence");

      // Tiles stay in the bank, faded out, so the others don't move around.
      const bankTiles = words.map((word) =>
        button("tile", cantonese(word, true), () => {
          picked.push(word);
          say(word);
          update();
        })
      );
      bank.append(...bankTiles);

      function update() {
        bankTiles.forEach((tile, i) => {
          tile.disabled = picked.includes(words[i]);
        });
        answer.replaceChildren(
          ...picked.map((word, position) =>
            button("tile", cantonese(word, true), () => {
              picked.splice(position, 1);
              update();
              bankTiles[words.indexOf(word)].focus();
            })
          )
        );
        ready(picked.length > 0);
      }

      addEnglishPrompt(item, tools);
      area.append(answer, bank);
      update();

      return () => {
        for (const tile of area.querySelectorAll(".tile")) tile.disabled = true;
        const spell = (list) => list.map((word) => word.characters).join("");
        const isRight = [spell(item.words), ...(item.alsoRight ?? [])].includes(spell(picked));
        answer.classList.add(isRight ? "right" : "wrong");
        return isRight;
      };
    },
  },
};
