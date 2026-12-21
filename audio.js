// Playing Cantonese with the browser's own voice, and recording yours.

const synth = window.speechSynthesis;
if (synth) synth.getVoices(); // browsers load voices late, so ask early

const NO_VOICE =
  "This browser has no Cantonese (zh-HK) voice. On Windows, try Microsoft Edge. " +
  "On a phone, add a Cantonese (Hong Kong) voice in its text-to-speech settings.";

let player = null; // plays back your recording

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
  if (player) {
    player.pause();
    URL.revokeObjectURL(player.src);
    player = null;
  }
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

// ---------- Right and wrong sounds ----------

let soundContext = null;

// Sounds are made from plain tones, so there are no files to load.
// Returns false if this browser can't make them.
function readySounds() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return false;
  soundContext = soundContext || new Context();
  soundContext.resume(); // browsers pause sound until you've pressed something
  return true;
}

// A short run up the scale that lands on a chord
function playCompleteSound() {
  if (!readySounds()) return;
  [523, 659, 784].forEach((note, i) => playTone(note, i * 0.12, 0.22, "triangle"));
  for (const note of [523, 659, 784, 1047]) playTone(note, 0.4, 1.1, "triangle");
}

function playResultSound(isRight) {
  if (!readySounds()) return;
  if (isRight) {
    // A bright chime going up
    playTone(659, 0, 0.18, "sine");
    playTone(880, 0.09, 0.18, "sine");
    playTone(1319, 0.18, 0.4, "sine");
  } else {
    // Two soft, low notes going down
    playTone(233, 0, 0.2, "triangle");
    playTone(175, 0.16, 0.35, "triangle");
  }
}

// Times are in seconds. The volume fades out so the note doesn't click.
function playTone(frequency, delay, length, shape) {
  const start = soundContext.currentTime + delay;
  const tone = soundContext.createOscillator();
  const volume = soundContext.createGain();
  tone.type = shape;
  tone.frequency.value = frequency;
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(0.2, start + 0.015);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + length);
  tone.connect(volume).connect(soundContext.destination);
  tone.start(start);
  tone.stop(start + length);
}

// ---------- Recording ----------
//
// Recordings only exist in this page's memory. They're never saved or sent anywhere.

const MAX_RECORDING_MS = 10000;
let recorder = null;
let recordingId = 0; // goes up when a recording is started or abandoned

// Calls onStart when the microphone is live, then onStop with the recording.
async function startRecording(onStart, onStop) {
  const id = ++recordingId;
  stopAudio();
  showMessage("");

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (id !== recordingId) {
      // You moved on while the browser was asking for permission.
      turnOffMicrophone(stream);
      return;
    }

    const current = new MediaRecorder(stream);
    const chunks = [];
    const timer = setTimeout(stopRecording, MAX_RECORDING_MS);
    current.ondataavailable = (event) => chunks.push(event.data);
    current.onstop = () => {
      clearTimeout(timer);
      turnOffMicrophone(stream);
      if (id === recordingId) onStop(new Blob(chunks, { type: current.mimeType }));
    };
    current.start();
    recorder = current;
    onStart();
  } catch (error) {
    console.warn("Couldn't record", error);
    if (stream) turnOffMicrophone(stream);
    if (id === recordingId) showMessage(recordingProblem(error));
  }
}

function turnOffMicrophone(stream) {
  for (const track of stream.getTracks()) track.stop();
}

function recordingProblem(error) {
  if (error.name === "NotAllowedError") {
    return "The microphone is blocked. Allow it in your browser's site settings, or skip speaking for now.";
  }
  if (error.name === "NotFoundError") return "No microphone was found. Connect one, or skip speaking for now.";
  return "This browser couldn't record. You can skip speaking for now.";
}

function stopRecording() {
  if (recorder && recorder.state === "recording") recorder.stop();
}

// Stop everything and throw away any recording in progress.
function resetAudio() {
  recordingId++;
  stopRecording();
  stopAudio();
}

function playRecording(recording) {
  stopAudio();
  showMessage("");
  player = new Audio(URL.createObjectURL(recording));
  player.play().catch((error) => {
    // AbortError just means something else was played before this started.
    if (error.name !== "AbortError") showMessage("Your recording didn't play. Try recording it again.");
  });
}
