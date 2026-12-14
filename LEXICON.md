# Lexicon: bunchwatch

How names and terms are spoken in the video. `hackpilot video` applies this before
the voice reads a line, then checks each take with Whisper and stops on any word
that came out wrong. Add a row whenever a word is misread.

- **Written**: the word as it appears in `STORYBOARD.md` (whole word, any case).
- **Say**: how to read it: a normal-case name, or a respelling (`Kai-toe`).
- **Also heard as**: only for a word that is read right but that Whisper spells
  its own way (comma-separated). Never use it to hide a real misreading.

| Written | Say | Also heard as |
|---|---|---|
| Bunchwatch | Bunchwatch | bunch watch |
| YMCA | Y M C A | |
| centre | centre | center |
| one-ninety | one-ninety | 190, one ninety |
| live | lyve | |
