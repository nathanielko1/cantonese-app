# Cantonese flashcards

A small, mobile-friendly web app for English speakers learning Cantonese. You don't need to know any Mandarin. It practises speaking, listening and reading, not handwriting.

It's plain HTML, CSS and JavaScript, with nothing to build or install.

## Run it on Windows

Double-click `start.cmd`. The app opens at <http://localhost:8000>. Close the black window when you're done.

Opening `index.html` directly won't work, because browsers block pages opened that way from loading `phrases.json`.

## Practise

Choose which side of the card to see first:

| Show first | What to do | Skill |
| --- | --- | --- |
| English | Say it in Cantonese, then check | Speaking |
| Characters | Read it aloud, then check | Reading |
| Sound | Play the audio, work out the meaning, then check | Listening |

The app doesn't record or grade your speech. Compare yourself with the audio.

## Audio

**Play audio** uses your browser's Hong Kong Cantonese (`zh-HK`) voice, so the sound depends on your browser and device. If there's no Cantonese voice, the app tells you instead of using a Mandarin one.

- **Windows:** Microsoft Edge is the best first choice. Its online voices need an internet connection.
- **Phones:** you may need to add a Cantonese (Hong Kong) voice in the text-to-speech settings.

It's a computer voice, so check tones with a Cantonese speaker when you can.

## Add phrases

Add entries to `phrases.json`, with a comma between them:

```json
{
  "english": "Good morning",
  "characters": "早晨",
  "jyutping": "zou2 san4",
  "category": "Greetings"
}
```

Phrases are written the way Cantonese is spoken, in traditional characters. Formal writing in Hong Kong often uses different words. Jyutping spells the pronunciation, and its numbers (1 to 6) show the tones.

## Files

- `index.html`: the page
- `style.css`: how it looks
- `app.js`: how the cards and audio work
- `phrases.json`: the phrases
- `start.cmd` and `serve.ps1`: run the app on Windows
