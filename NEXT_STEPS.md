# Next Steps

## Highest Priority
- Improve browser voice quality further.
  - Tune pitch/rate for a more natural female-style sound.
  - Add a few simple presets such as `Soft`, `Natural`, and `Bright`.
  - Test on the target browser/device because browser voices differ a lot.

- Improve Gemini answer formatting.
  - Make responses easier to read with cleaner line breaks.
  - Keep answers short enough for voice playback.
  - Reduce prompt weight if free-tier Gemini starts failing often.

- Make the voice chat feel smoother.
  - Reduce awkward pauses between listening, thinking, and speaking.
  - Improve state transitions and status text in the chat page.
  - Consider auto-restart listening after spoken reply if the flow feels too manual.

## Product Improvements
- Add multi-chat threads per subject instead of one thread per subject.
- Add a better conversation history UI.
- Add export/import for locally stored study data.
- Add better empty states and onboarding for first-time users.

## Technical Cleanup
- Review `components/convo-provider.js` and split large voice/chat logic into smaller helpers.
- Keep `AGENTREAD.md` updated after any major architecture or API change.
- Rebuild with `npm run build` after meaningful changes.

## Important Context
- Gemini is the active text model.
- Paid TTS was removed.
- Voice output is browser speech only.
- The app-version runs at `http://localhost:3001`.
