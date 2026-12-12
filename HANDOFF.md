# HANDOFF: bunchwatch

Started 2026-12-12 from the hackpilot `vite-fastapi` template.

## Event
devpost: Online, 24 to 48 h. The video and the write-up are everything.

## State
- Template copied; nothing built yet.
- `STORYBOARD.md` holds the sample shots. Rewrite it at kickoff, then make
  `demo/demo.spec.ts` match it shot for shot.
- `LEXICON.md` says how names are spoken. Add the product's name and any odd
  term at kickoff; `hackpilot narration` shows what the voice will read.

## Next
1. Run `intake` on the hackathon URL and `score_ideas` on the candidates.
2. Write the storyboard (6 to 8 shots, about 90 s).
3. Demo gate: `cd demo; npm install; npm run install-browser; npm run demo`.
4. Build shot by shot. Red demo means revert first, debug later.

## Rules
- No deploy to production, no spending, no submission without Raj's approval.
- Secrets only in keyring service `hackpilot`.
