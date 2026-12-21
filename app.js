const $ = (id) => document.getElementById(id);
const synth = window.speechSynthesis;

const NO_VOICE =
  "This browser has no Cantonese (zh-HK) voice. On Windows, try Microsoft Edge. " +
  "On a phone, add a Cantonese (Hong Kong) voice in its text-to-speech settings.";

let phrases = [];
let index = 0;
let revealed = false;
let mode = "english"; // which side shows first: english, characters or sound

function render() {
  const phrase = phrases[index];

  $("category").textContent = phrase.category;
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

  $("progress").textContent = `${index + 1} of ${phrases.length}`;
  $("previous").disabled = index === 0;
  $("next").disabled = index === phrases.length - 1;
}

function goTo(newIndex) {
  index = newIndex;
  revealed = false;
  if (synth) synth.cancel();
  $("message").textContent = "";
  render();
}

// Only accept Hong Kong Cantonese. Other Chinese voices would speak Mandarin.
function findCantoneseVoice(voices) {
  return voices.find((voice) => /^(zh[-_]HK|yue)/i.test(voice.lang));
}

function play() {
  if (!synth) {
    $("message").textContent = "This browser can't play speech. Try an up-to-date Edge, Chrome or Safari.";
    return;
  }

  const voices = synth.getVoices();
  const voice = findCantoneseVoice(voices);
  if (voices.length > 0 && !voice) {
    $("message").textContent = NO_VOICE;
    return;
  }

  $("message").textContent = "";
  synth.cancel(); // stop anything still playing

  const speech = new SpeechSynthesisUtterance(phrases[index].characters);
  speech.lang = "zh-HK";
  speech.rate = 0.85; // a little slower than normal, for learners
  if (voice) speech.voice = voice;
  speech.onerror = (event) => {
    // These two just mean we stopped the audio ourselves.
    if (event.error === "canceled" || event.error === "interrupted") return;
    $("message").textContent = "The audio didn't play. Check your internet connection and try again.";
  };
  synth.speak(speech);
}

$("card").addEventListener("click", () => {
  revealed = !revealed;
  render();
});
$("play").addEventListener("click", play);
$("previous").addEventListener("click", () => goTo(index - 1));
$("next").addEventListener("click", () => goTo(index + 1));
$("modes").addEventListener("change", (event) => {
  mode = event.target.value;
  if (phrases.length > 0) goTo(index);
});

async function start() {
  if (synth) synth.getVoices(); // browsers load voices late, so ask early

  try {
    const response = await fetch("phrases.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    phrases = await response.json();
    if (phrases.length === 0) throw new Error("phrases.json is empty");
  } catch (error) {
    console.error(error);
    $("english").textContent = "Couldn't load the phrases.";
    $("message").textContent =
      location.protocol === "file:"
        ? "Browsers block this when you open index.html directly. Double-click start.cmd instead."
        : "Check that phrases.json exists and is valid, then reload.";
    return;
  }

  mode = document.querySelector("input[name=mode]:checked").value;
  $("card").disabled = false;
  $("play").disabled = false;
  render();
}

start();
