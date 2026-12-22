# Cantonese lessons

A small, mobile-friendly web app for English speakers learning Cantonese. You don't need to know any Mandarin. It practises speaking, listening and reading, not handwriting.

It's plain HTML, CSS and JavaScript, with nothing to build or install.

## Use it on your phone

Open <https://nathanielko1.github.io/cantonese-app/>, then add it to your home screen:

- **iPhone or iPad:** in Safari, tap **Share**, then **Add to Home Screen**.
- **Android:** in Chrome, open the **⋮** menu, then tap **Add to Home screen** or **Install app**.

Start your lessons from the home screen icon. On an iPhone, the icon and Safari keep separate progress. Progress doesn't sync between devices either.

Once it has loaded, the app also opens without internet. Whether the Cantonese voice works offline depends on your phone. Changes pushed to GitHub appear a few minutes later, the next time you open the app online.

## Run it on Windows

Double-click `start.cmd`. The app opens at <http://localhost:8000>. Close the black window when you're done.

Opening `index.html` directly won't work, because browsers block pages opened that way from loading `phrases.json`.

## How it works

Lessons are grouped into chapters, and each chapter ends with a quiz. Only the first lesson is open to begin with.

1. **The basics:** greetings, numbers and food
2. **Real conversations:** I am and you are, meeting people, all the numbers, how are you, have and want and like, question words, and keeping a chat going
3. **Everyday life:** family, daily routine, days and times, talking about the past, counting things, transport, directions and shopping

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

### Chapter quizzes

Pass every lesson in a chapter to open its quiz. It has up to 15 questions, or 20 if the chapter has more than five lessons: listening and reading from the whole chapter, up to four review questions from earlier chapters, and two kinds of conversation:

- **What do you say back?** Someone speaks to you, and you pick the reply that fits.
- **Complete your reply.** You see what you want to say in English, and pick the missing word.

After you check your answer, you see the whole conversation in both languages. Score 80% or higher to complete the chapter and open the next one.

### Light and dark mode

Use the link at the top of the home screen to switch. The app follows your computer's setting until you choose, then remembers your choice.

### Test mode

To look ahead at later lessons, press **Turn on test mode** at the bottom of the home screen. Every open lesson and quiz then gets a **Give me 100%** button, and there's a **Finish with 100%** link inside each one.

Test mode uses a copy of your progress, so your real scores don't change. Turn it off to go back to them. Turning it on again starts a fresh copy.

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

`phrases.json` holds everything the app teaches. Separate entries with commas.

**`chapters`** lists the lessons in each chapter, in order. Lessons you don't list go in a "More lessons" chapter at the end, which has no quiz.

```json
{ "name": "The basics", "lessons": ["Greetings", "Numbers", "Food"] }
```

**`phrases`** are the words and expressions each lesson teaches:

```json
{ "english": "Tea", "characters": "茶", "jyutping": "caa4", "category": "Food", "verified": false },
{ "english": "I'm hungry", "characters": "我肚餓", "jyutping": "ngo5 tou5 ngo6", "category": "Food", "verified": false,
  "words": [["我", "ngo5", "I", "I'm"], ["肚餓", "tou5 ngo6", "hungry", "hungry"]] }
```

`words` splits a phrase into words you can tap. Each has its characters, Jyutping, meaning and the part of the English it matches. Leave out the last one if nothing in the English matches, and leave out `words` if the phrase is a single word.

The `category` is the lesson name. A new category makes a new lesson, which you can then add to a chapter. Give each lesson at least five phrases. If you rename a lesson or chapter, its saved progress no longer counts.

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
- `alsoRight` (optional): other word orders to accept when you build the sentence, written without spaces or punctuation, such as `["聽日我返工"]`
- `verified`: whether a Cantonese speaker has checked it

**`dialogues`** are the conversations in chapter quizzes:

```json
{
  "chapter": "The basics",
  "setting": "It's your birthday and your friend hands you a present.",
  "lines": [
    { "speaker": "Friend", "english": "Happy birthday!", "characters": "生日快樂！",
      "words": [["生日", "saang1 jat6", "birthday", "birthday"], ["快樂", "faai3 lok6", "happy", "Happy"]] },
    { "speaker": "You", "english": "Thank you!", "characters": "多謝！",
      "words": [["多謝", "do1 ze6", "thank you (for a gift)", "Thank you"]],
      "wrong": [["唔該！", "m4 goi1"], ["對唔住！", "deoi3 m4 zyu6"], ["早晨！", "zou2 san4"]] }
  ],
  "verified": false
}
```

Give each one a different `setting`, and give one of your lines `wrong` choices, because that's the line you'll be asked about. On its own, `wrong` lists whole replies. Add a `blank` to that line to ask for a missing word instead. Each quiz uses up to four of each kind.

**`pictures`** sets the large faint character behind each lesson on the home screen. A lesson that isn't listed uses the first character of its first phrase.

**`notes`** are the short grammar explanations, listed by word. A note appears wherever that word can be tapped, and after the first "new word" question in the course that includes it.

**Nothing here has been checked by a Cantonese speaker yet**, including the notes. The app says so when it shows an unverified answer. Change `verified` to `true` once someone has checked a phrase, sentence or conversation.

Everything is written the way Cantonese is spoken, in traditional characters. Formal writing in Hong Kong often uses different words. Jyutping spells the pronunciation, and its numbers (1 to 6) show the tones.

## Files

- `index.html`: the page
- `style.css`: how it looks
- `app.js`: the screens, saved progress, and running a lesson or quiz
- `exercises.js`: the exercise types, and which ones a lesson or quiz uses
- `words.js`: tappable words and their help bubble
- `audio.js`: the Cantonese voice, sound effects and recording
- `phrases.json`: the chapters, phrases, sentences, conversations and grammar notes
- `manifest.json` and the `icon` files: the name and picture on a phone's home screen
- `sw.js`: keeps a copy of the app so it opens without internet
- `start.cmd` and `serve.ps1`: run the app on Windows
