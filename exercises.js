// Which exercises a lesson or quiz contains, and how each type looks and is marked.
//
// An exercise is { type, item }, where item is the phrase it practises.

const MAX_QUIZ_QUESTIONS = 10;
const CHOICES = 4;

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

// The right answer plus wrong ones, from this lesson first and then from others.
// `side` is what the choices show, "english" or "characters". No two look the same.
function pickChoices(item, lesson, side) {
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

// A list where you pick one. Returns a function that marks it and says if you were right.
function addChoices(area, choices, rightChoice, makeContent, ready) {
  let chosen = null;
  const buttons = choices.map((choice) => {
    const node = button("option", makeContent(choice), () => {
      chosen = choice;
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === node));
      ready(true);
    });
    node.setAttribute("aria-pressed", "false");
    return node;
  });

  const group = element("div", "options");
  group.append(...buttons);
  area.append(group);

  return () => {
    buttons.forEach((node, i) => {
      node.disabled = true;
      if (choices[i] === rightChoice) node.classList.add("right");
      else if (choices[i] === chosen) node.classList.add("wrong");
    });
    return chosen === rightChoice;
  };
}

function addMeaningChoices(item, { area, ready, lesson }) {
  return addChoices(area, pickChoices(item, lesson, "english"), item, (choice) => choice.english, ready);
}

// ---------- The exercise types ----------
//
// show() draws the exercise and returns a function that marks the answer (true if right).
// It calls ready(true) once there's an answer to check.

const EXERCISE_TYPES = {
  new: {
    instruction: "New word: what does this mean?",
    show({ item }, tools) {
      const prompt = element("div", "prompt");
      prompt.append(cantonese(item, true));

      const meaning = button("link", "Show me the meaning", () => {
        meaning.replaceWith(element("p", "", `It means “${item.english}”`));
      });
      tools.area.append(prompt, button("secondary", "Play audio", () => play(item.characters)), meaning);
      if (tools.canListen) play(item.characters);
      return addMeaningChoices(item, tools);
    },
  },

  listen: {
    instruction: "What do you hear?",
    show({ item }, tools) {
      tools.area.append(button("primary", "Play audio", () => play(item.characters)));
      play(item.characters);
      return addMeaningChoices(item, tools);
    },
  },

  read: {
    instruction: "What does this mean?",
    show({ item }, tools) {
      const prompt = element("div", "prompt");
      prompt.append(cantonese(item, false));
      tools.area.append(prompt);
      return addMeaningChoices(item, tools);
    },
  },

  pick: {
    instruction: "How do you say this in Cantonese?",
    show({ item }, { area, ready, lesson }) {
      area.append(element("p", "prompt-english", item.english));
      const choices = pickChoices(item, lesson, "characters");
      return addChoices(area, choices, item, (choice) => cantonese(choice, true), ready);
    },
  },
};
