# English Moves roadmap
- [x] Integrate 54 uploaded Trabajo B2 exercises: local correction and reinforcement, original content and completed units preserved; 30 tests pass
- [x] Integrate 54 uploaded Trabajo C1 exercises: local correction and reinforcement, original content and completed units preserved; 33 tests pass, signed-in mobile completion and desktop saved 8/8 answers verified
- [x] Integrate 54 uploaded Trabajo C2 exercises: local correction and reinforcement, original content and completed units preserved; Auditoría CRR3 now has extra practice A1–C2
- [x] Integrate 54 uploaded Trabajo B1 exercises: local correction and reinforcement, original content and completed units preserved; 26 tests pass, signed-in mobile completion and desktop saved 8/8 answers verified
- [x] Integrate 54 uploaded Trabajo A2 exercises: local correction and reinforcement, original content and completed units preserved; 22 tests pass, signed-in mobile completion and desktop saved 8/8 answers verified
- [x] Integrate 54 uploaded Trabajo A1 exercises: local correction, reinforcement, original content and completed units preserved; signed-in mobile 8/8 completion and desktop saved answers verified
- [x] Cloud, auth, schema
- [x] AI server functions (unit generation, correction, TTS, STT)
- [x] Landing, auth, onboarding diagnostic
- [x] Home with adaptive review, 3 blocks, unit lesson player
- [x] Progress, History, Review, Profile + bubble dock
- [x] Mobile-friendly dock, cards and audio controls
- [x] Mic states: permission denied, recording, processing, error + retry
- [x] Home: blocks first, then smart review
- [x] WhatsApp-style chat with Emma (in-app)
- [x] Live speaking call with scenarios + summary
- [x] Notebook: side button, notes page, convert to review card
- [x] Level path + level exam (pass 70%)
- [x] General = imported A1–C1 course (60 units, sequential unlock, exam from course tasks)
- [ ] Subscription payments (later, per user)
- [x] Rename platform and replace logo, favicon and PWA icons with English Moves
- [x] Swap to the new open-book English Moves mark (CDN asset, favicon, apple-touch-icon, PWA icons + maskable)
- [x] Three independent study spaces: picker home, per-space lessons, review, Emma chat, calls, notebook, progress
- [x] Independent level per space (General by exam; Cotidiano and Trabajo with their own level-up)
- [x] Free device audio + browser speech recognition; local correction of exercises (no AI)
- [x] Cotidiano = static "Vida cotidiana" package: 36 units, 3 situations each, recorded audio, context preference
- [x] Cotidiano placement test (reading + listening) and level exam with AI-marked writing and conversation
- [ ] Trabajo as a static catalogue by professional area (waits on Jessica's content package)

## Mobile audio and doubts tutor
- [x] On-device pronunciation starts synchronously; visible errors and shared text playback tested
- [x] Tutor close button and input stay visible; replies scroll inside the panel
- [x] Tests and signed-in mobile verification (including simulated keyboard; 59 tests pass)
- [ ] Confirm audible pronunciation on Jessica’s physical phone after publishing (requires her device)

## Audit as a demanding student (Dec 2026)
- [x] Fix: first pass through a new unit now counts towards vocabulary mastery (review cache refreshed after the unit is created)
- [x] Fix: review no longer shows "nothing to review" when attempts load after the vocabulary
- [x] Extra practice from existing content in the three spaces + failed questions repeated (General sections, extra rounds)
- [x] Integrate uploaded Cotidiano A2 expansion: 90 new items, seven scored questions per situation, optional transfer/bonus, original content/audio and completed progress preserved; mobile recovery 4/7 → 5/7 and saved desktop progress verified
- [x] Integrate uploaded Cotidiano B1 expansion: 108 new items on the 18 real situations, eight scored questions per situation (6 to pass), optional transfer; recorded audio and original texts kept; mobile walk-through verified
- [x] Integrate uploaded Cotidiano B2 expansion: 108 items on 18 real situations; original content/audio and progress preserved; 49 tests pass, signed-in mobile completion 8/8 and desktop saved progress verified
- [x] Integrate uploaded Cotidiano C1 expansion: 108 items on 18 real situations; original content/audio and progress preserved; 55 tests pass, signed-in mobile completion 8/8 and desktop saved progress verified
- [x] Integrate uploaded Cotidiano C2 expansion: 108 items on 18 real situations; original content/audio and progress preserved; 61 tests pass, signed-in mobile completion 8/8 and desktop saved progress verified
- [x] Integrate uploaded Cotidiano A1 expansion: 108 items on 18 real situations; original content/audio and progress preserved; 67 tests pass, signed-in mobile completion 8/8 and desktop saved progress verified

## Improvements agreed after the audit
- [x] Guided mode: units in order, sections/steps in order (three spaces)
- [x] 70 % pass mark + reinforcement round with only the failed questions (General sections, Cotidiano situations, Trabajo units)
- [x] Optional "Revisar con el Tutor" on writing/speaking answers
- [x] Vocabulary: EN→ES first, then ES→EN
- [x] Mobile: compact header in spaces, action button scrolls above the dock, "Pendiente de prueba de nivel", clean greeting

## Full review (13 Dec 2026)
- [x] Walked every screen on mobile and desktop as a new student (onboarding, three spaces, placement, units, review, notebook, Emma, tutor, admin panel): no runtime errors or overflow
- [x] Fixes: space bar says "Cambiar de espacio", Cotidiano progress no longer shows a level before the placement test, onboarding copy, Spanish call errors, default page title on 404
- [ ] Live speaking call could not be verified in the sandbox (voice media does not connect there): Jessica to confirm on her phone
- [x] General level remains editable by hand in Profile: confirmed by Jessica


## Requested improvements (13 Dec 2026)
- [x] Update landing to reflect invitation-only access and static courses; three viewport sizes and access link verified
- [x] Improve General vocabulary choices without changing saved progress: four distinct options, semantic families and stable shuffled order; signed-in answer saved and read back
- [x] Compact empty activity graph; keep chart when there is recent activity; mobile and desktop states verified, 147 tests pass
- [x] Trabajo progression: six completed units and 70 % confirmed by Jessica
