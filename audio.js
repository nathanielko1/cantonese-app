// Playing Cantonese with the browser's own voice.

const synth = window.speechSynthesis;
if (synth) synth.getVoices(); // browsers load voices late, so ask early

const NO_VOICE =
  "This browser has no Cantonese (zh-HK) voice. On Windows, try Microsoft Edge. " +
  "On a phone, add a Cantonese (Hong Kong) voice in its text-to-speech settings.";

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

function stopAudio() {
  if (synth) synth.cancel();
}

function play(text) {
  stopAudio();
  if (!hasCantoneseAudio()) {
    showMessage(NO_VOICE);
    return;
  }

  showMessage("");
  const speech = new SpeechSynthesisUtterance(text);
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
