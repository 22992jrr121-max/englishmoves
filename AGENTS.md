<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- AI text calls (Trabajo unit generation, chat correction, call summary, Cotidiano exam marking) live in `src/lib/ai.server.ts` and are exposed only via authenticated server functions — keeps the gateway key server-side. Audio and microphone never call AI: `src/lib/speech.ts` uses the device voice and browser speech recognition.
- Lesson content is AI-generated once per unit and stored as JSON in `units.content`; vocabulary cards become `learned_items` rows — review and history read those rows, not regenerated content.
- Pure learning rules (diagnostic scoring, mastery, answer checks) live in `src/lib/learning.ts` with tests in `src/test/learning.test.ts`.
- Signed-in pages live under `src/routes/_authenticated/`, whose layout renders the bubble dock.
- Chat with Emma streams from the `/api/chat` server route (`src/lib/chat.server.ts`, AI SDK Responses); it verifies the bearer token itself and persists each `UIMessage` in `chat_messages` — a server route because the AI SDK UI stream needs a raw HTTP response.
- Live speaking calls use the persistent WebSocket relay `src/lib/live-relay.server.ts`, dispatched from `src/server.ts` (published) and `live-vite-plugin.ts` (dev); the browser sends scenario + access token in `app.start` and the relay verifies the user before opening a paid session.
- Level-up exams are graded/recorded only by the `submitExam` server function (admin insert into `level_exams`, profile level update), so students cannot write exam results directly.
- General English is the student's own static course in `src/content/course/` (per-level JSON loaded on demand via `src/lib/course.ts`); progress lives in a `units` row per course unit (`topic` = unit code, `content` = CourseState) so review/history keep working — no AI generation for this block.
- The level exam uses `content/course/exam-tasks.json` only on the server (`generateExam` strips answers, `submitExam` grades) so solutions never reach the browser.
- Each study space (`daily`, `general`, `work`) is isolated: its pages are children of `src/routes/_authenticated/block.$block.tsx` (lessons, review, chat, speaking, notes, progress, history) and every list filters rows with `ofBlock` — so vocabulary, notes, Emma's conversation and stats never mix between spaces.
- The current space comes from `useSpace()` (`src/hooks/use-space.ts`, derived from the URL); the layout shows the space bar, dock and notebook only inside a space, and `/home` is the space picker.
- `notes.block` and `chat_messages.block` store the space; `/api/chat` requires `block` in the body and picks Emma's topic focus from it; speaking scenarios carry their `block` in `SCENARIOS`.
- Levels are per space: `profiles.level` (General, changed only by the exam), `level_daily`, `level_work`; always read them with `levelFor(profile, block)`.
- Cotidiano is the static "Vida cotidiana" package: practice in `src/content/daily/<LEVEL>.json` loaded on demand via `src/lib/daily.ts`; progress is a `units` row (`topic` = unit id, `content` = DailyState per situation) so review/history keep working — no AI generation.
- `src/content/daily/*.private.json` (placement and exam keys, models, transcripts) are imported only from `src/lib/daily.server.ts`; `daily.functions.ts` returns projections without answers — never import them from client code.
- Cotidiano rules (placement routing, exam cut-offs, form rotation, unit progress) are pure functions in `src/lib/daily-rules.ts`, tested in `src/test/daily-rules.test.ts`.
- `profiles.level_daily` is written only by server functions with the admin client (placement, exam); a trigger ignores student edits. Attempts live in `daily_attempts` (student read-only; one open attempt per kind, claimed as `grading` before marking to stop double promotion).
- Package audio is MP3 on the assets CDN (`src/assets/daily-audio`, `daily-eval-audio`); the content JSON stores the resolved URLs.
- Exercises with several valid wordings (translate, open question) are checked locally by `checkLocal` and otherwise self-assessed against the model — do not add AI correction back.
