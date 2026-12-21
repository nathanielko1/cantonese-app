// Words you can tap to see what they mean, in either direction.

let notes = {}; // { "唔": "唔 (m4) means..." }, short explanations from phrases.json

// ---------- The help bubble ----------

let helpButton = null; // the word the bubble is showing help for

// `word` is { characters, jyutping, meaning, parts }. Parts are listed if it's made of several words.
function showWordHelp(anchor, word) {
  if (helpButton === anchor) {
    hideWordHelp(); // tapping the same word again closes it
    return;
  }
  hideWordHelp();
  helpButton = anchor;
  anchor.setAttribute("aria-expanded", "true");

  const help = $("word-help");
  help.replaceChildren(cantonese(word, true), element("p", "", word.meaning));
  if (word.parts) {
    const parts = word.parts.map((part) => `${part.characters} ${part.jyutping} = ${part.meaning}`);
    help.append(element("p", "", parts.join(", ")));
  }
  if (notes[word.characters]) help.append(element("p", "note", notes[word.characters]));
  help.hidden = false;

  // Sit just below the word, or above it if there's no room.
  const gap = 8;
  const spot = anchor.getBoundingClientRect();
  const furthestLeft = document.documentElement.clientWidth - help.offsetWidth - gap;
  const centred = spot.left + spot.width / 2 - help.offsetWidth / 2;
  const fitsBelow = spot.bottom + gap + help.offsetHeight <= window.innerHeight - gap;
  help.style.left = `${Math.max(gap, Math.min(centred, furthestLeft))}px`;
  help.style.top = `${fitsBelow ? spot.bottom + gap : Math.max(gap, spot.top - gap - help.offsetHeight)}px`;
}

function hideWordHelp() {
  if (helpButton) helpButton.removeAttribute("aria-expanded");
  helpButton = null;
  $("word-help").hidden = true;
}

document.addEventListener("click", (event) => {
  if (!event.target.closest(".word-button, #word-help")) hideWordHelp();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") hideWordHelp();
});
window.addEventListener("scroll", hideWordHelp);

function wordButton(content, word) {
  const node = button("word-button", content, () => {
    showWordHelp(node, word);
    if (helpButton) say(word);
  });
  return node;
}

// ---------- Tappable text ----------

// Cantonese with Jyutping under each word. Punctuation stays as plain text.
function tappableCantonese(item) {
  const node = element("div", "tappable");
  let end = 0;
  item.words.forEach((word, i) => {
    end = item.characters.indexOf(word.characters, end) + word.characters.length;
    const next = item.words[i + 1];
    const nextStart = next ? item.characters.indexOf(next.characters, end) : item.characters.length;

    // Keep any punctuation attached to the word before it.
    const unit = element("span", "unit");
    unit.append(wordButton(cantonese(word, true), word));
    if (nextStart > end) unit.append(element("span", "characters", item.characters.slice(end, nextStart)));
    node.append(unit);
  });
  return node;
}

// English where the words that match some Cantonese can be tapped.
function tappableEnglish(item, className) {
  // Several Cantonese words can share one piece of English, as 你 and 好 do for "Hello".
  const byEnglish = new Map();
  for (const word of item.words) {
    if (!word.english) continue;
    if (!byEnglish.has(word.english)) byEnglish.set(word.english, []);
    byEnglish.get(word.english).push(word);
  }

  const links = [...byEnglish]
    .map(([english, words]) => ({ english, words, start: findWords(item.english, english) }))
    .filter((link) => link.start >= 0)
    .sort((a, b) => a.start - b.start);

  const node = element("div", className);
  let position = 0;
  for (const { english, words, start } of links) {
    if (start < position) continue; // overlaps the last one
    node.append(item.english.slice(position, start), wordButton(english, joinWords(words, english)));
    position = start + english.length;
  }
  node.append(item.english.slice(position));
  return node;
}

// Where `wanted` appears as whole words, so "I" doesn't match the start of "It's". -1 if it doesn't.
function findWords(text, wanted) {
  const isLetter = (character) => character !== undefined && /[a-z']/i.test(character);
  let start = text.indexOf(wanted);
  while (start >= 0) {
    if (!isLetter(text[start - 1]) && !isLetter(text[start + wanted.length])) return start;
    start = text.indexOf(wanted, start + 1);
  }
  return -1;
}

function joinWords(words, english) {
  if (words.length === 1) return words[0];
  return {
    characters: words.map((word) => word.characters).join(""),
    jyutping: words.map((word) => word.jyutping).join(" "),
    meaning: english,
    parts: words,
  };
}

// The explanations for words this phrase introduces. Each one is shown once per chapter,
// with the first phrase that uses the word.
function wordNotes(item, lesson) {
  const chapter = chapters.find((other) => other.lessons.includes(lesson));
  const usesWord = (phrase, word) => phrase.words.some((other) => other.characters === word.characters);
  return item.words
    .filter((word) => notes[word.characters])
    .filter((word) => chapter.phrases.find((phrase) => usesWord(phrase, word)) === item)
    .map((word) => element("p", "note", notes[word.characters]));
}
