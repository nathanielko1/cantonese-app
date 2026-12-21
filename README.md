# Cantonese lessons

A small, mobile-friendly web app for English speakers learning Cantonese. You don't need to know any Mandarin. It practises speaking, listening and reading, not handwriting.

It's plain HTML, CSS and JavaScript, with nothing to build or install.

## Run it on Windows

Double-click `start.cmd`. The app opens at <http://localhost:8000>. Close the black window when you're done.

Opening `index.html` directly won't work, because browsers block pages opened that way from loading `phrases.json`.

## How it works

The home screen shows the lessons in order: Greetings, Numbers, then Food. Only the first is open to begin with.

1. **Flashcards.** Choose which side to see first: English to practise speaking, Characters for reading, or Sound for listening. The app doesn't record or grade your speech, so compare yourself with the audio.
2. **Quiz.** Up to 10 questions, mixing listening (hear it, pick the English) and reading (see the characters, pick the English).
3. **Result.** Score 80% or higher to open the next lesson. Otherwise, try again as often as you like.

If you can't play sound, choose **I can't listen now** to switch the rest of the quiz to reading. If the browser has no Cantonese voice, the whole quiz is reading.

### Your progress

The app saves your best score for each lesson in your browser, so a lower score later won't lock anything. Progress stays on that browser and device, and clearing your browsing data erases it. **Reset progress** on the home screen starts you over.

## Audio

**Play audio** uses your browser's Hong Kong Cantonese (`zh-HK`) voice, so the sound depends on your browser and device. If there's no Cantonese voice, the app tells you instead of using a Mandarin one.

- **Windows:** Microsoft Edge is the best first choice. Its online voices need an internet connection.
- **Phones:** you may need to add a Cantonese (Hong Kong) voice in the text-to-speech settings.

It's a computer voice, so check tones with a Cantonese speaker when you can.

## Add phrases and lessons

Add entries to `phrases.json`, with a comma between them:

```json
{
  "english": "Good morning",
  "characters": "早晨",
  "jyutping": "zou2 san4",
  "category": "Greetings"
}
```

The `category` is the lesson name. A new category makes a new lesson, and lessons follow the order they first appear in the file. If you rename a category, its saved score no longer counts.

Phrases are written the way Cantonese is spoken, in traditional characters. Formal writing in Hong Kong often uses different words. Jyutping spells the pronunciation, and its numbers (1 to 6) show the tones.

## Files

- `index.html`: the page
- `style.css`: how it looks
- `app.js`: the lessons, flashcards, quiz, audio and saved progress
- `phrases.json`: the phrases, grouped into lessons
- `start.cmd` and `serve.ps1`: run the app on Windows
