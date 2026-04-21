# ConvoLearner App Version: Agent Read File

## Project
- Path: `/Users/taknev/Desktop/03_Active_Projects/convolearner_app_version`
- Run:
```bash
cd /Users/taknev/Desktop/03_Active_Projects/convolearner_app_version
npm start
```
- Local URL: `http://localhost:3001`
- Stack: Next.js app router, React 19, browser local storage, browser speech recognition, browser speech synthesis, Gemini text generation

## Current Product Shape
- This is the separate routed app version, not the original one-page app.
- Main routes:
  - `/` subjects home
  - `/subjects/[subjectId]` subject overview
  - `/subjects/[subjectId]/documents` PDF upload/list
  - `/subjects/[subjectId]/chat` text + voice chat
- Shared app shell and state:
  - [components/app-shell.js](/Users/taknev/Desktop/03_Active_Projects/convolearner_app_version/components/app-shell.js)
  - [components/convo-provider.js](/Users/taknev/Desktop/03_Active_Projects/convolearner_app_version/components/convo-provider.js)
  - [lib/convo-data.js](/Users/taknev/Desktop/03_Active_Projects/convolearner_app_version/lib/convo-data.js)

## What Works
- Subject creation, subject routing, overview flow
- PDF upload and browser-side text extraction with `pdfjs-dist`
- Grounded chat using uploaded PDF excerpts
- Gemini-backed `/api/chat` route
- Summary bullets stored per subject
- Voice input using browser speech recognition
- Voice output using browser speech synthesis
- `Test Voice` button in the chat page voice panel

## Chat / AI Setup
- Gemini is used for text responses.
- Active env vars in [`.env.local`](/Users/taknev/Desktop/03_Active_Projects/convolearner_app_version/.env.local):
```env
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-2.5-flash
```
- Backend route:
  - [app/api/chat/route.js](/Users/taknev/Desktop/03_Active_Projects/convolearner_app_version/app/api/chat/route.js)
- The route expects Gemini to return JSON, but it now has a fallback parser so malformed model output does not hard-fail as often.

## Voice State
- We explicitly stopped using paid TTS.
- There is **no** `/api/tts` route anymore.
- Assistant speech now uses browser speech synthesis only.
- The current browser speech strategy:
  - best-effort female-style system voice selection
  - higher pitch to make the voice sound lighter
  - slight rate tuning
- This is implemented in:
  - [components/convo-provider.js](/Users/taknev/Desktop/03_Active_Projects/convolearner_app_version/components/convo-provider.js)
  - [app/subjects/[subjectId]/chat/page.js](/Users/taknev/Desktop/03_Active_Projects/convolearner_app_version/app/subjects/[subjectId]/chat/page.js)

## Important Constraints
- Browser speech cannot guarantee a truly female voice on every machine.
- Voice quality depends on:
  - browser
  - OS
  - installed system voices
- If guaranteed female voice is required later, the project will need a dedicated TTS provider again.

## Recent Decisions
- Built the routed multi-page app in a separate folder instead of modifying the original app.
- Kept subject/document/message data in browser local storage under a new app-version key.
- Switched text chat from OpenAI to Gemini.
- Added a live voice conversation panel with listening / thinking / speaking / ready states.
- Removed the paid OpenAI TTS path after quota issues.
- Replaced it with a browser-only voice fallback.

## Known Issues / Notes
- Browser voice may still sound wrong on some devices.
- Gemini free tier may hit quota/rate limits.
- There may still be occasional hydration warnings caused by browser extensions; one log showed a `data-swiftread-extension-automation-bridge-ready` attribute mismatch, which is not app logic.
- The app is designed as a local MVP and still stores everything in browser storage.

## Best Next Steps
- If continuing voice work:
  - refine browser voice heuristics further
  - optionally add pitch presets like `Soft`, `Natural`, `Bright`
  - or reintroduce dedicated TTS only if a funded provider is acceptable
- If continuing chat quality work:
  - improve Gemini prompt formatting for cleaner line breaks
  - reduce token usage for free-tier stability
- If continuing product work:
  - add multi-chat threads per subject
  - improve conversation history UX
  - add import/export for local data

## Verification Status
- Latest known build status: `npm run build` passed after removing TTS usage.
- If anything seems stale, restart the app with `npm start` and reload `http://localhost:3001`.
