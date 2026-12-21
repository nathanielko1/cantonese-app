# Cantonese lessons

A small, mobile-friendly web app for English speakers learning Cantonese. You don't need to know any Mandarin. It practises speaking, listening and reading, not handwriting.

It's plain HTML, CSS and JavaScript, with nothing to build or install.

## Run it on Windows

Double-click `start.cmd`. The app opens at <http://localhost:8000>. Close the black window when you're done.

Opening `index.html` directly won't work, because browsers block pages opened that way from loading `phrases.json`.

## How it works

The home screen shows the lessons in order: Greetings, Numbers, then Food. Only the first is open to begin with.

### Lessons

You do one exercise at a time. Answer, press **Check** to see the right answer, then **Continue**. Anything you miss goes to the back of the queue and returns until you get it right.

New phrases are introduced with Jyutping, audio and a **Show me the meaning** button. The other exercises are:

- Listen and pick the meaning
- Read the characters and pick the meaning
- See the English and pick the Cantonese
- Match Cantonese and English pairs
- Fill in the missing word
- Tap words in order to build a sentence
- Say a phrase, compare your recording with the app's voice, and rate yourself

Tapping a Cantonese choice, pair or word tile says it aloud, and you hear one sound for right answers and another for wrong ones.

Words with a dotted underline can be tapped, in English or Cantonese, to hear them and see the translation. Some also have a short grammar note, such as how 唔 (m4) makes a word negative. In quizzes this only works after you check your answer.

At the end you see your first-try accuracy. Speaking isn't included, because you rate it yourself. If you repeat a lesson, extra practice replaces the "new word" questions.

### Quizzes

After a lesson there's a quiz of up to 10 listening and reading questions. Missed questions come back, but only your first attempts count. Score 80% or higher to open the next lesson, or try again as often as you like.

### If you can't listen or speak

**I can't listen now** switches the remaining listening questions to reading, and turns off automatic audio and the right and wrong sounds until you leave or finish. **I can't speak now** skips the rest of the speaking. If the browser has no Cantonese voice, there are no listening questions.

### Your progress

The app saves your place after every answer, so you can leave a lesson or quiz, or close the browser, and carry on later. It also saves your best quiz scores and finished lessons. A lower score later won't lock anything. Progress stays on that browser and device. Clearing your browsing data or using a private window loses it. **Reset progress** on the home screen starts you over.

### Your recordings

Your browser asks for permission the first time you record. Recordings stop after 10 seconds and only exist in the open page. They're never saved or sent anywhere.

## Audio

The app uses your browser's Hong Kong Cantonese (`zh-HK`) voice, so the sound depends on your browser and device. If there's no Cantonese voice, the app tells you instead of using a Mandarin one.

- **Windows:** Microsoft Edge is the best first choice. Its online voices need an internet connection.
- **Phones:** you may need to add a Cantonese (Hong Kong) voice in the text-to-speech settings.

It's a computer voice, so check tones with a Cantonese speaker when you can.

## Add phrases and lessons

`phrases.json` has two lists and a set of notes. Separate entries with commas.

**`phrases`** are the words and expressions each lesson teaches:

```json
{ "english": "Tea", "characters": "茶", "jyutping": "caa4", "category": "Food", "verified": false },
{ "english": "I'm hungry", "characters": "我肚餓", "jyutping": "ngo5 tou5 ngo6", "category": "Food", "verified": false,
  "words": [["我", "ngo5", "I", "I'm"], ["肚餓", "tou5 ngo6", "hungry", "hungry"]] }
```

`words` splits a phrase into words you can tap. Each has its characters, Jyutping, meaning and the part of the English it matches. Leave out the last one if nothing in the English matches, and leave out `words` if the phrase is a single word.

The `category` is the lesson name. A new category makes a new lesson, and lessons follow the order their phrases first appear. Give each lesson at least five phrases. If you rename a category, its saved progress no longer counts.

**`sentences`** are for filling in blanks and building sentences. Each lesson picks two at random:

```json
{
  "category": "Food",
  "english": "I want to eat dim sum.",
  "characters": "我想食點心。",
  "words": [["我", "ngo5", "I", "I"], ["想", "soeng2", "want to", "want to"], ["食", "sik6", "eat", "eat"], ["點心", "dim2 sam1", "dim sum", "dim sum"]],
  "blank": 3,
  "wrong": [["飯", "faan6"], ["茶", "caa4"], ["埋單", "maai4 daan1"]],
  "verified": false
}
```

- `words`: the sentence in order, in the same form as for phrases
- `blank`: which word to leave out, counting from 0
- `wrong`: wrong choices for the blank, some of which are also used as extra tiles
- `verified`: whether a Cantonese speaker has checked it

**`notes`** are the short grammar explanations, listed by word. A note appears wherever that word can be tapped, and after you answer a "new word" question that includes it.

**Nothing here has been checked by a Cantonese speaker yet**, including the notes. The app says so when it shows an unverified answer. Change `verified` to `true` once someone has checked a phrase or sentence.

Everything is written the way Cantonese is spoken, in traditional characters. Formal writing in Hong Kong often uses different words. Jyutping spells the pronunciation, and its numbers (1 to 6) show the tones.

## Files

- `index.html`: the page
- `style.css`: how it looks
- `app.js`: the screens, saved progress, and running a lesson or quiz
- `exercises.js`: the exercise types, and which ones a lesson or quiz uses
- `words.js`: tappable words and their help bubble
- `audio.js`: the Cantonese voice, sound effects and recording
- `phrases.json`: the phrases, sentences and grammar notes
- `start.cmd` and `serve.ps1`: run the app on Windows
