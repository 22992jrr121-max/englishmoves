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
- Work expansions use local checks and stable WorkState ids to preserve progress.
- AI text calls (chat correction, call summary, Cotidiano exam marking) live in `src/lib/ai.server.ts` and are exposed only via authenticated server functions — keeps the gateway key server-side. Audio and microphone never call AI: `src/lib/speech.ts` uses the device voice and browser speech recognition.
- The doubts tutor is `TutorFab` (mounted in the `_authenticated` layout, exercise screens only, never exams) calling the `askTutor` server function; `src/lib/tutor.server.ts` uses the `@lovable.dev/ai-gateway` SDK. It reads the visible text of `[data-tutor-screen]` as context and stores nothing — exercise components need no wiring.
- Lessons are never AI-generated: every space is a static package; its vocabulary becomes `learned_items` rows — review and history read those rows. Older AI-made Trabajo rows still open in `unit.$id.tsx`.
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
- Cotidiano loads static level JSON via `daily.ts`; `units.content` stores DailyState. Additive `extraPractice` uses `daily-practice.ts`: preserve original audio/content and completed progress; reopen only outdated unfinished language steps.
- `src/content/daily/*.private.json` (placement and exam keys, models, transcripts) are imported only from `src/lib/daily.server.ts`; `daily.functions.ts` returns projections without answers — never import them from client code.
- Cotidiano rules (placement routing, exam cut-offs, form rotation, unit progress) are pure functions in `src/lib/daily-rules.ts`, tested in `src/test/daily-rules.test.ts`.
- `profiles.level_daily` is written only by server functions with the admin client (placement, exam); a trigger ignores student edits. Attempts live in `daily_attempts` (student read-only; one open attempt per kind, claimed as `grading` before marking to stop double promotion).
- Package audio is MP3 on the assets CDN (`src/assets/daily-audio`, `daily-eval-audio`); the content JSON stores the resolved URLs.
- Exercises with several valid wordings (translate, open question) are checked locally by `checkLocal` and otherwise self-assessed against the model — do not add AI correction back.
- Trabajo is a catalogue of static packages per professional area: `src/content/work/index.json` (areas, unit list, orientation test) plus `src/content/work/<area>/<LEVEL>.json`, loaded on demand via `src/lib/work.ts` — a new area needs only its folder and index entries. Progress is a `units` row (`topic` = package unit id, `content` = WorkState with attempts keyed by exercise id).
- Trabajo rules (unit completion, level opening, orientation test, end-of-level summary) are pure functions in `src/lib/work-rules.ts`, tested in `src/test/work-rules.test.ts`.
- `profiles.work_area` holds the chosen area and `level_work` is the student's own choice (no exam); `work_topics` and `job_description` are deprecated. Emma and the live relay get the job from `jobOf` in `src/lib/work-job.ts`, which uses relative imports only because the dev relay loads outside the app bundle.
- Trabajo open answers go through `OpenTask` (`src/components/work.tsx`): local match, then self-assessment against the model, optional second attempt — no AI.
- Access is by permission: an account needs a role in `user_roles` (`admin` or `student`, checked with `has_role`; never stored on `profiles`). `allowed_emails` (admin-only RLS; holds name, phone, note) is the list; triggers on `auth.users` grant `student` only to a verified email on it.
- Every server entry point enforces access itself: server functions use `requireAccess`/`requireAdmin` from `src/lib/access-middleware.ts` (not bare `requireSupabaseAuth`), and `verifyAccessToken` (chat route, live relay) returns null without a role. The `_authenticated` layout only shows the no-access screen.
- Admin actions live in `src/lib/admin.functions.ts`: `requireAdmin` first, then the admin client only to read account state and grant or remove the `student` role. Pure access rules are in `src/lib/access.ts`, tested in `src/test/access.test.ts`.

- All device-voice playback uses `speakEnglish` without awaiting voices before the first utterance — mobile browsers require playback to remain inside the user gesture.
- The doubts tutor uses the shared accessible Sheet and follows the visual viewport; only its message list scrolls — keyboard and long replies must not hide the close control.
- Extra practice is generated locally by pure functions in `src/lib/practice.ts` (tested in `src/test/practice.test.ts`) and rendered by `ExtraPractice` with the shared `ExerciseCard` — units gain practice from their own vocabulary and sentences without new content or AI; failed questions are re-queued with `requeue`.
- Unit pages refresh the `items` query after `ensure*Unit`, because the vocabulary rows are created on first open and answers must link to them for mastery.
- Guided mode and the pass mark are pure rules in `src/lib/guided.ts` (tested in `src/test/guided.test.ts`): `PASS_MARK`, `openInOrder`/`unitOpenInLevel` (units and steps open in order), `recoveredScore` (reinforcement round with only the failed questions) and `progressiveVocab` (EN→ES first, then ES→EN). Unit pages and catalogues of the three spaces lock with these — never re-implement the order or the mark in a component; a unit already `done` is never set back to in progress.
- Writing/speaking answers get AI feedback only on demand: `TutorReview` calls the `reviewAnswer` server function (`src/lib/tutor.server.ts`) when the student presses the button — never call it automatically.
- Mobile first: `Page` shows no logo inside a space (the `SpaceBar` already names it), sticky step tabs sit under the space bar (`top-12`), and the button that appears after answering is wrapped in `Reveal` (`src/components/Page.tsx`) so it scrolls above the bottom dock.
