# CLAUDE.md — Hải trình vạn đảo (Hải Trình {target})

Project guide for Claude sessions. Read this instead of re-reading the codebase; open only the files named for the area you change.
Last full review: 2026-12-02 (HEAD `4f16b8e`, 121 commits). `README.md` is stale (it still describes the early "Hải Trình 5.5" version), so trust this file.

## 1. What it is

- A personal English-learning web app for **Vietnamese learners** aiming at **IELTS** (A1 up to the band they pick). Small closed group: max 9 learners plus admin.
- **All UI copy is Vietnamese**. Every English sentence should have 🔊 audio + Vietnamese translation. IPA is British (`/.../`).
- Header title is `Hải Trình {P.settings.target}` (e.g. "Hải Trình 6.5"). Firebase project / Vercel site: `voyage-of-a-thousand-isles`.
- Ocean/voyage theme: weeks are islands, a boat sails to the target band; dark theme by default.

## 2. Stack and commands

| Area | Tech |
|---|---|
| UI | React 18.3 + TypeScript 5.9 (strict, `noUnusedLocals`), Vite 5, `motion` (framer-motion successor), `recharts` (Stats only) |
| CSS | Hand-written `src/styles.css` (~1200 lines, CSS vars, `max-width` media queries) + Tailwind 4 utilities only (`src/tw.css`, **no preflight**) |
| State | Custom tiny store (`useSyncExternalStore`), no Redux/router library |
| Backend | Vercel Functions in `api/*.ts` (Web `Request`/`Response` handlers `GET`/`POST`) |
| Data | Firebase Auth (Google) + Firestore. Client SDK is loaded at runtime from gstatic (not bundled); server uses `firebase-admin` |
| AI | Google **Gemini free tier** only (no paid APIs). Fallback grammar checks via public LanguageTool |

```bash
npm run dev          # vite on :5173 (api/* does NOT run here; use `vercel dev` to test functions)
npm run build        # bank-meta → build-lex → tsc -b → vite build → tratu  (see §7)
npm run preview
npm run check-level -- src/data/levels/b1.ts
node tools/check-vocab.cjs data/vocab/<file>.json
node tools/check-drills.cjs [NN ...]
```

- Deploy: **Vercel** auto-builds on push to `main` (`vercel.json`: `npm ci`, `npm run build`, output `dist`, SPA rewrite for everything except `api/`, `assets/`, `tratu/`; `/tratu/*` has CORS `*` + 1-day cache).
- Firestore rules: `firebase deploy --only firestore:rules --project voyage-of-a-thousand-isles`. `firebase.json` also has a hosting block, but production hosting is Vercel.
- Env vars (Vercel, server-side; names only): `GEMINI_API_KEY` (required for AI), `GEMINI_MODEL` (optional model to try first), `FIREBASE_SERVICE_ACCOUNT` (service-account JSON; enables quota/bank/hourly), `ADMIN_EMAIL` (comma/space separated admin emails). Client: `VITE_TEST_HOOK=1` exposes `window.__app` for Playwright (`src/testHook.ts`; also on in dev).
- Firebase web config is in `src/config.ts` (public by design; set `firebase: null` to disable login).
- No .env file in the repo. Never print secret values.

## 3. Architecture map

| Path | Purpose |
|---|---|
| `src/main.tsx` | Boot: `initApp()`, auto-reload once on `vite:preloadError` (stale chunks after deploy), splash hide, test hook |
| `src/App.tsx` | Shell: Sidebar, Header, `PAGES` map screen→component, global overlays (Toast, Search, ConfirmDialog, Celebrate, WeekSheet, NickModal, LoginPrompt, Drawer, ExamDock). Lazy pages: Stats, Fun, Habits, IeltsTest, FullMock |
| `src/state/store.ts` | `app` singleton (P progress, scr screen, arg, S session, R review, W words…), `emit()`, `useApp()`, URL routing (`SLUG`, `SUB`, `readHash`, `getParam/setParam`), `go/tab/withLeave/askConfirm/toast/goWeek`, `save()`/`addXP()`, time tracking (15 s ticks per skill, idle >90 s ignored) |
| `src/state/session.ts` | Unit lesson / legacy quick-test runner (steps, answers, mic, passage playback) |
| `src/state/exam.ts` | AI exam lifecycle, shared exam bank, auto-stocking, grading (`submitExam`, `pctToBand`) |
| `src/state/words.ts` | Daily new-words flow (groups of 10: learn cards → quiz) |
| `src/state/resume.ts` | Saves unfinished session/chunk/exam; on reopen asks "▶ Làm tiếp / 🏠 Về trang chủ" |
| `src/state/prefs.ts` | Shared practice prefs `ht.genpref.v1`: CEFR level + topic (src is forced to `'ai'`) |
| `src/state/actions.ts` | Small actions: review cards, journal, settings setters, login/logout, reset, mic test |
| `src/lib/progress.ts` | `Progress` type (the whole saved state), load/persist (guest vs logged-in), `mergeProgress` (cloud merge rules per field), helpers (`levelNow`, `weekNow`, `bankLearned`, `tallySkill`, `addMistake`) |
| `src/lib/roadmap.ts` | Weeks computed from target band + words/day; `LOCK_BAND = 7.5`, `weekLocked` |
| `src/lib/cloud.ts` | Firebase auth, `saves/{uid}` pull/push (debounced 4 s), leaderboard `board/{uid}`, `Cloud.token()` |
| `src/lib/ai.ts` | `aiFetch()` (adds Firebase ID token, toasts limit errors), `quota` + `refreshQuota()` (sets `perm.admin/unlock`) |
| `src/lib/perm.ts` | `perm` flags, `ADMIN_ONLY` screens, `visible(scr)` |
| `src/lib/speech.ts` | TTS + speech recognition + recording (see §6) |
| `src/lib/gen.ts` | `TOPICS` (24 fields × angles), `LEVELS_GEN`, `generate()` (POST /api/gen), `hourly()`; history `ht55.gen.v1` |
| `src/lib/lex.ts` | Loads `data/extra/{ipa,same,dict}.json` (`?url`), `wordIpa`, `sentenceIpa`, `sameAs`, `lookup`, `lemma` |
| `src/lib/{text,sentence,aicheck,coach,grammar,grammarLessons,quizHelp,familyHelp,srs,exercises,chunkQueue,nick,level,util,route}.ts` | Scoring/typo tolerance; sentence rules + LanguageTool; `/api/check` smart check; rule-based IELTS coach; grammar explainer + lessons; SRS; unit exercise builders; chunk regrade queue; nickname moderation/cost; XP levels; helpers; `useRouteParam/useRouteNum` |
| `src/pages/*.tsx` | One file per screen (see §4) |
| `src/components/*.tsx` | Shared UI (see §5); `components/steps/*` = one component per lesson step type, run by `SessionRunner` via `STEP_VIEWS` |
| `src/data/` | Static content: `a1.ts` (weeks 1–4 units, `WEEK_GOALS`, `ROADMAP`, `DAILY_PLAN`, `JOURNAL_PROMPTS`), `units/a2.ts` (weeks 5–8, lazy), `levels/{a2..c2}.ts` (`LEVELS`: reading/listening/writing/speaking sets), `drills/NN.json` (45 grammar drills × 20), `speak.ts`, `speakTopics.ts`, `task2.ts`, `linking.ts`, `bank.ts` + `bank-meta.json` |
| `api/` | Serverless endpoints (see §8). Files starting with `_` are helpers, not routes |
| `tools/` | Build and content scripts (see §7) |
| `data/` | Word bank JSON, sources, lexicons, pre-made exams, generated `extra/` |
| `.vocab-work/` | Gitignored scratch area for vocab generation jobs |
| `public/` | Icons, logo, `tratu/tratu.js` (bookmarklet) |

### Routing

- Path-based, like breadcrumbs: `/` home, `/tuan-N` (week), `/tuan-N/<unitId>`, `/<slug>/<sub-slug>`, `/de-thi/<key>`. Extra params go in `?query`.
- `SLUG` (screen → slug) and `SUB` (sub-tabs with slug + label) live in `store.ts`. Sub-tab state uses `useRouteParam('t', default)`; it always writes `t` to the path so the breadcrumb has every level.
- Old `#/...` links are converted automatically. Leaving an unfinished session goes through `withLeave()` (confirm dialog).

### Navigation

- `TABS` in `components/Tabs.tsx`: home 🏠 Học, words 📗 Từ mới, skills 🎯 Luyện tập, fun 🎮 Giải trí, habits 📅, grammar 📐, ipa 🔊, stats 🏆, plan 🗺️. On phones only the first 4 + "☰ Thêm" show (`d-only`/`m-only` classes); the rest is in `Drawer.tsx` (`ITEMS`).
- Desktop (≥1100px): `Sidebar.tsx` shows week cards with MiniRing/MiniBar and a "📝 Kiểm tra tuần N · best%" button.
- Practice (`skills`, `speak`, `journal`, `review`) is one tab with `PracticeBar` (dropdown of `ACTS` + LevelPicker + TopicPicker).

## 4. Feature inventory

Progress lives in `P` (`Progress`, localStorage `ht55.progress.v1` → Firestore `saves/{uid}`) unless noted. "AI" means Gemini through `/api/*`.

### 🏠 Học (Home, weekly lessons)
| Feature | Files | Data | Saved |
|---|---|---|---|
| Dashboard: greeting, level ring, quick tiles, voyage map (islands per week), quiz of the day, PronTip | `components/Dashboard.tsx`, `pages/Home.tsx` | roadmap | P |
| Week banners (CEFR, band, goal, grammar focus, "sau tuần này bạn làm được"), weekly vocab row, unit cards; WeekCarousel for weeks without units; week details in a Sheet | `Home.tsx`, `WeekDetail.tsx` (`WeekSheet`, `WeekOutcome`), `WeekCarousel.tsx`, `UnitCard.tsx` | `a1.ts`, `units/a2.ts`, `roadmap.ts` | — |
| Unit page: 5 parts (📚 Từ vựng, 🎧 Nghe, 🗣️ Nói, 📖 Đọc, ✍️ Viết), word list, sample sentences with GrammarNotes, "⚡ Kiểm tra nhanh chủ đề" | `pages/Unit.tsx`, `pages/Session.tsx`, `SessionRunner.tsx`, `steps/*`, `lib/exercises.ts` (`BUILD`) | static units (16 words each; vocab taught in groups of ~6) | `P.units[id][kind]`, `P.sk` |
| Weekly / topic exam (Kiểm tra tuần / chủ đề) → AI exam page (below) | `state/exam.ts`, `pages/Exam.tsx` | — | `P.tests['w3'/'u<id>']` |
| Units: weeks 1–4 (A1, 12 units) bundled; weeks 5–8 (A2, 12 units) lazy-loaded via `loadMoreUnits()` with LoadBar. Weeks with band ≥7.5 are locked unless `perm.unlock` | `data/index.ts` | | |

### 📝 Exam (Đề kiểm tra, `/de-thi/<key>`, keys `wN` or `u<unitId>`)
- 5 sections: Listening (max 3 plays), Reading, Vocab & Grammar, Writing, Speaking (record up to 5 tries per question). Submit once: multiple choice is auto-scored and converted to a band (`pctToBand`), Writing + Speaking graded by AI in one call (bands, errors, corrected + upgraded text).
- Exam source order (`requestExam`): today's unfinished exam → pre-made `data/exams/wNN-k.json` (weeks 1–2 only so far) → shared bank (`/api/bank`, Firestore `exbank`) → AI generates a new one (3 calls `lr`/`vg`/`ws`) in the background (`ExamDock` shows progress on any page), then saves it to the bank.
- `prefetchNext` keeps ≥1 unused exam; `autoStock` silently fills the current and next week to 3 exams (max 2/day, when the user is idle).
- After submitting: transcript/passage with the evidence sentence highlighted and the question number; "Xem dịch" only after submit; type-answer hints (letter count + first/last sound).
- If AI fails: "⚡ Bài kiểm tra cũ" = legacy rule-based quick test (`startQuickTest`, must be 100%).
- Local: `ht.exam.v1` (today's exams), `P.exd` (done bank ids), `P.tests`.

### 📗 Từ mới (Words: `/tu-moi`)
| Sub-tab | What | Files | Data | Saved |
|---|---|---|---|---|
| 📗 Học từ mới mỗi ngày | 10-word groups from the ~10,012-word bank in frequency order (rare/archaic words last); 3-step card (word → example → write your own sentence, graded by `/api/check`); quiz (meaning / listen / type recall, accepts synonyms via `same.json`); SwipeStack cards; daily quota `wpd` | `pages/Words.tsx`, `state/words.ts`, `data/bank.ts`, `lib/aicheck.ts`, `VerdictCard.tsx` | `data/vocab/*.json` (lazy per file) | `P.srs`, `P.vs`, `P.days[d].nw`, `P.vStart` |
| 🧩 Học theo cụm | Translate AI sentences/paragraphs (~10 words, ≤20) that contain target words (half new, half recent). Round 1 EN→VI, round 2 VI→EN with *different* sentences, same words. One AI grading call for everything; a sentence passes when both directions ≥80 → its words count as learned. AI busy → saved to a queue and regraded later | `ChunkPractice.tsx`, `lib/chunkQueue.ts`, `api/chunk.ts` (`gen`, `gradeall`) | AI, fallback bank examples | `ht.chunk.v1`, `ht.chunkq.v1`, P |
| 🏁 Kiểm tra mốc 100 từ | Every 100 learned words: translate EN→VI and VI→EN paragraphs using those words, recall words, write sentences on grammar focus; AI grades once; pass ≥70 | `Milestone.tsx`, `api/chunk.ts` (`msgen`, `msgrade`) | AI | `P.ms`, `ht.ms.v1` |
| 🔁 Ôn từ (in Practice) | Spaced repetition flashcards (`SRS_DAYS` 0,1,2,4,7,14,30,60) | `pages/Review.tsx`, `lib/srs.ts` | P.srs | P.srs |

### 🎯 Luyện tập (Practice; `PracticeBar` `ACTS`)
| Activity | What | Files | Data |
|---|---|---|---|
| 📰 Đọc báo mỗi ngày (`/ky-nang/doc-bao`) | 18 sources: Wikipedia (featured + most-read), NYT sections, Medium tags, 15 RSS feeds (BBC, Aeon, Psyche, Big Think, Marginalian, Greater Good, Mindful, Tiny Buddha, Zen Habits, Smithsonian, Atlas Obscura, NASA, TED, NPR Health). Detail page: full text in app only for Wikipedia (API, CC BY-SA) and NASA (public domain); others show summary + "Đọc bài gốc" + "📋 Dán đoạn". Tap any word → TapText popover (meaning, IPA, audio, Oxford link). Listen to whole article or per paragraph. Read counter for today (+2 ⭐). Comprehension check: 🤖 AI IELTS quiz (`/api/gen kind=quiz`, filtered by `validQs`) or 📝 offline cloze; fixed result card | `DailyReading.tsx`, `TapText.tsx`, `api/feed.ts` | RSS, Wikipedia REST/API; cache `ht.news.c.*` (2 h) + CDN `s-maxage=7200`; `ht.news.read`, `ht.news.days` |
| 🧩 Tra từ trên mọi trang | Bookmarklet guide inside Đọc báo; `public/tratu/tratu.js` loads `/tratu/dict.json` + `ipa.json`, Shadow DOM UI, tap word = meaning/IPA/audio/Oxford (+ irregular verb base form), select phrase = MyMemory translation + per-word IPA | `public/tratu/tratu.js`, `tools/tratu.cjs` | dict |
| 📖 Đọc hiểu / 🎧 Nghe hiểu (`/ky-nang/doc-hieu`, `nghe-hieu`) | Always a fresh AI lesson: on open, uses the shared **hourly lesson** if not done yet, otherwise generates a new one (`GenBar`). ReadingTutor: tap-to-translate passage, questions with evidence + explanation. ListeningTutor: highlighted current line, per-line replay, speed, hide/show text, 🔁 loop, gap fill, questions; each speaker gets a voice; translations hidden until answered | `pages/Skills.tsx`, `GenBar.tsx`, `Cast.tsx`, `lib/gen.ts` | `/api/gen` |
| 🗣️ Nói (`/giao-tiep/...`) | 🎤 Nói theo chủ đề: prompt by level (instant, no AI wait), vocab + outline, speak one take (3 s silence stops), fix misheard text, one AI grading (`/api/assess`: 3 criteria, per-sentence errors, corrected + model answer). 💬 Mẫu câu: situational phrases with SpeakCheck. 🧑‍🏫 Hỏi đáp giám khảo: AI examiner reads question, replies + asks follow-up, detects echoing the question (`/api/talk`) + rule coach | `pages/Speak.tsx`, `TopicTalk.tsx`, `data/speak.ts`, `speakTopics.ts`, `lib/coach.ts` | `P.coach` |
| ✍️ Viết (`/viet/viet-bai`) | Write diary/IELTS prompt (static `LEVELS` prompts or AI prompt via GenBar); graded by **rule-based** `coachWriting` (rules + LanguageTool, 4 criteria); AI model answer (`ModelAnswer`, `/api/gen kind=sample`, cached `ht55.sample.v1`); save/copy journal | `pages/Journal.tsx`, `lib/coach.ts`, `ModelAnswer.tsx` | `P.journal`, `P.coach` |
| 📘 Cẩm nang Writing Task 2 (`/viet/cam-nang-task-2`) | Colour-coded model essay, 4-paragraph structure, question types, 4 ways to develop ideas, subject switching, hedging, anti-repetition, 6-aspect brainstorm exercise (saved), checklist (+1 ⭐ each) | `Task2Guide.tsx`, `data/task2.ts` | `P.t2` |
| 📊 Kỹ năng yếu (default) | Accuracy per skill from `P.sk`, weakest skill tips + jump button | `Skills.tsx` | `P.sk` |

### 📐 Ngữ pháp (Grammar: `/ngu-phap/...`)
- 📚 Thư viện (default, shown first): lessons in groups (formula → simple explanation → right/wrong → notes → try now), "chưa hiểu? hỏi AI" opens Claude/ChatGPT/Gemini with a ready-made prompt (`aiPrompt`), plus **Luyện 20 câu** drills for 45 lessons (900 items: MCQ, gap, fix; options reshuffled; wrong items repeated at the end and logged to the mistakes notebook). Files: `pages/Grammar.tsx`, `GrammarNotes.tsx`, `Drill.tsx`, `lib/grammarLessons.ts`, `data/drills/`. Saved: `P.gram`, `P.drill`.
- 🔍 Phân tích câu: StepProgress (LanguageTool → AI `/api/check` → summary), POS per word, sentence IPA, grammar explanation.
- 📒 Sổ lỗi sai: retype wrong sentences; 3 correct fixes = learned (`P.mist`).
- 🧩 Từ loại: lesson + guess POS + choose the right word form, with evidence (`lib/familyHelp.ts`).

### 🔊 Phát âm (Pron: `/phat-am/...`)
- Tabs: Bảng IPA (44 sounds; tap opens a Sheet with ← → between sounds), Cặp âm dễ nhầm, Đọc phiên âm, Trọng âm, Từ đồng âm, Cụm phụ âm, Nối âm (8 rules, practice sentences, quiz). Data: `data/pronunciation.json` (fetched via `?url`), `src/data/linking.ts`. Learning IPA first is suggested, not forced (`P.tips.pron`).

### 🎮 Giải trí (Fun, lazy)
- Games by CEFR level using bank ranges: 🧩 Ghép cặp, ⚡ Đua tốc độ (60 s, best score per level in `ht.fun.*`), 🔤 Xếp chữ, 👂 Nghe đoán từ, 📸 Nhìn ảnh điền từ (Simple English Wikipedia extract + image), 🎧 Nghe điền từ (voice changes each round). Revealed answers show replay (normal/slow), POS, meaning, example sentence with translation.
- Points balance = XP − `P.spent` (rename costs, profile-card effects). File `pages/Fun.tsx`.

### 📅 Thói quen (Habits, lazy)
- Monthly grid / weekly view, daily and weekly progress charts, Goal · Done · Left, monthly % ring, per-habit analysis. Study habits tick themselves from `P.days` (new words, review/listen/speak minutes…); custom habits are toggled by hand (+1 ⭐). File `pages/Habits.tsx`; saved `P.habits` (merged by union of done days).


### 🏆 Thành tựu / 🗺️ Lộ trình / ⚙️ Cài đặt / 🛡️ Quản lý / 🎤 Test micro
- Stats (lazy, recharts): XP level + title, skill map, 14-day chart, estimated Speaking/Writing band from `P.coach`, badges, leaderboard (top 30 by words; Firestore `board`, publishes own entry when logged in).
- Plan: roadmap phases grouped by CEFR, daily timetable (`DAILY_PLAN`), free resources.
- Settings: Google account, mic, voice + rate, display name (first free, then 500/1000/2000… points, moderated in `lib/nick.ts`), IELTS target (`TargetPicker`), daily minutes + words/day, reset progress, AI quota card.
- Admin (`/quan-ly`, admin only): learner list (today/total usage, last active), change per-user limit, toggle "unlock 7.5+" per account, remove user, exam bank counts per group with "+1" generate.
- MicTest: pick microphone, read the sample, see what was heard, play back.
- Global: 🔍 search (Ctrl+K) across words (EN/VI), grammar lessons and sections (`SearchModal.tsx`); breadcrumbs with estimated level; guest chip "Chưa lưu"; AI chip "🤖 73/100" (admin "🤖 admin · 12").

## 5. Shared components (reuse, don't re-create)

| Component | Path | Use for |
|---|---|---|
| `Sheet` | `components/Sheet.tsx` | Any "view details" panel (bottom sheet on phone, centered modal on desktop, Esc/overlay closes) |
| `LoadBar` / `StepProgress` | `components/Progress.tsx` | **Every** loading state (% + seconds left, `est` in seconds) / multi-step grading |
| `celebrate()`, `at(e)`, `<Celebrate/>`, `CountUp` | `components/Celebrate.tsx` | +⭐ text and canvas confetti (`big` = fireworks); animated numbers |
| `SpeakCheck`, `RecordBack`, `ListenBack`, `MicResult`, `MicMeter`, `LiveText`, `Playback` | `components/MicRecorder.tsx` | Read-aloud scoring + record & playback (works on phones via recording) |
| `AudioButton`, `SayBoth` (`size="xs"`, `role`) | `components/AudioButton.tsx` | 🔊 + 🐢 slow; limited plays inside tests |
| `Dictate` | `components/Dictate.tsx` | "🎤 Nói thay viết" for text inputs (`en-US`/`vi-VN`) |
| `TopicPicker`, `LevelPicker`, `topicAngle` | `components/TopicPicker.tsx` | Topic/level choice for AI content (`SrcTabs` there is unused) |
| `GenBar` | `components/GenBar.tsx` | AI lesson bar with hourly lesson + history |
| `PracticeBar`, `ACTS`, `openAct` | `components/PracticeBar.tsx` | Register a new practice activity |
| `Cast` | `components/Cast.tsx` | "Hội thoại giữa A và B" line for listening scripts (no gender) |
| `SwipeStack` | `components/SwipeStack.tsx` | Draggable stacked cards |
| `TapText` (+ `posVi`) | `components/TapText.tsx` | Tap-a-word dictionary popover (portal, auto-flips near bottom) |
| `MiniBar`, `MiniRing`, `Ring`, `Bar`, `toneCls`/`toneOf`, `Section`, `Pills`, `CoachReport` | `components/ui.tsx` | Progress colours: 0 faded, 1 orange, 2 yellow, 3 blue, 4 green |
| `Dropdown`, `ChoiceList`, `Card`, `ProgressBar`, `Ipa`/`Senses`, `VerdictCard`, `GrammarNotes`, `ModelAnswer`, `WordsHit`, `ConfirmDialog` (`askConfirm`), `Toast` (`toast`) | `components/` | Custom select, MCQ list, cards, IPA line, sentence verdict, grammar "why", model essay, word hit map, dialogs |

## 6. Voice, mic and audio (`src/lib/speech.ts`)

- TTS = Web Speech API. `speak(text, slow?, role?, rate?)`; roles `{g:'f'|'m', lang}` pick a voice by accent + gender (pitch adjusted if no matching voice). `scriptRoles()`: each speaker has their own voice; speaker 2 is always the opposite gender of speaker 1; 3rd+ speakers use another accent. Passages rotate voice by id (`roleFor`).
- Fallback to `/api/tts` mp3 (Google Translate TTS proxy) for in-app browsers (Zalo/FB/Messenger…), Android without English voices, or when speech doesn't start in 1.8 s. Slow network voices → use local voices instead of switching to mp3 for good (fixed double-reading bug).
- Recognition = `SpeechRecognition` (Chrome/Edge). `hear()` returns alternatives + audio; on mobile (`NEED_CLIP`) use `recordClip()` (MediaRecorder) so the mic isn't shared. `scoreSpeech()` in `lib/text.ts`.

## 7. Content and data pipeline

- **Word bank**: `data/vocab/*.json` (21 files, 10,012 words: NGSL 2,809 + AWL + `ext-01…14`), spec in `data/vocab/SPEC.md` (`w, r, pos, vi, ipa (British), ex, exvi, forms, awl`). Order = study order. `MILESTONES`: 4.0→2,000, 5.5→3,000, 6.5→5,000, 7.5→7,000, 9.0→10,000 words.
- Build steps: `tools/bank-meta.cjs` runs `check-vocab` on every file and writes `src/data/bank-meta.json` (failing files are skipped silently, so check the build log). `tools/build-lex.cjs` writes `data/extra/ipa.json`, `same.json` (same-meaning words), `dict.json` (`{word: [first meaning, pos, awl]}`) from vocab + `data/lexicon-*.json`; these are committed. `tools/tratu.cjs` copies dict/ipa to `dist/tratu/` after the Vite build.
- `tools/salvage-ext.cjs` merges half-finished batch outputs into `ext-XX.json`; `.vocab-work/` holds jobs.
- **Roadmap** (`lib/roadmap.ts`): weeks 1–12 from `WEEK_GOALS` (to 5.5); above 5.5 each 0.5 band adds 2–4 weeks with unique `FOCUS_AT` focus + ⭐ special challenge; words per week are weighted by CEFR. Week w covers bank range `[start, start+words)`.
- **Add a unit**: add to `UNITS` in `src/data/a1.ts` (weeks 1–4) or a file in `src/data/units/*.ts` (auto lazy-loaded via `import.meta.glob`; export default `Unit[]`, 16 words, sentences use the week's grammar, reading/dialogue, questions).
- **Add a level set**: `src/data/levels/*.ts`, then `npm run check-level -- <file>`.
- **Add grammar drills**: `src/data/drills/NN.json` (exactly 20 items) + `index.json`, then `node tools/check-drills.cjs NN`.
- **Pre-made exams**: `tools/gen-exams.ts` calls the deployed `/api/exam` (~50 calls/hour to leave room for users; needs `npx esbuild` to bundle) and writes `data/exams/<id>.json` (`w01-1`…`w12-3`, `b6.0-1`…). Only weeks 1–2 exist now.

## 8. AI and API layer (`api/`)

- All Gemini calls go through `api/_gemini.ts`: `guard(req, perHour, cost)` (origin must be `https://*.vercel.app` or localhost, per-IP hourly limit, login + quota when `FIREBASE_SERVICE_ACCOUNT` is set) and `gemini(system, user, schema, temp, fast, perModelMs, budgetMs)` (JSON schema output; model fallback list `gemini-3.8-flash` / `3.6-flash` / `3.5-flash-lite` / `3.1-flash-lite` / `flash-latest`, `fast=true` puts Lite first; models that return 429 cool down 1 min or 1 h; 404 models skipped for 24 h).
- Quota (`api/_quota.ts`, Firestore `quota/{uid}`): max **9 learners × 100 calls/day** (`LIMIT`, per-user override), admin unlimited, day = Pacific time (resets 15:00 VN), users idle 3 days are removed. `TOTAL_FREE = 1040`.
- **Prompts are inline at the top of each endpoint file** (`SYSTEM`/`BASE`/`*_SYS` + `SCHEMA`). Server-side imports must end with `.js` (ESM on Vercel).

| Endpoint | Purpose | Limit/cost |
|---|---|---|
| `POST /api/check` | Grade one sentence (status correct/unnatural/context/incorrect, fixes, teacher-style explanation, related lessons) | 120/h, 1 |
| `POST /api/chunk` | `part`: `gen`, `grade`, `gradeall` (chunk learning), `msgen`, `msgrade` (milestone) | 120/h, 1 |
| `POST /api/gen` | `kind`: reading/listening/speaking/writing/sample/quiz | 60/h, 1 |
| `GET /api/gen?hourly=1&kind&cefr` | Shared **lesson of the hour** (VN time), stored in Firestore `hourly`, generated once per hour/kind/level, free for users; docs >48 h deleted | 0 |
| `POST /api/exam` | `part`: `lr` (costs 1), `vg`, `ws` (free), `grade` (1); `stock` generation free while the bank group has <3 exams | 60/h |
| `GET/POST /api/bank` | Shared exam bank `exbank` (groups `wNN`, `bX.X`, `u<id>`), keeps 3 newest per group | login for POST |
| `POST /api/assess` | Grade a long speaking answer | 40/h, 1 |
| `POST /api/talk` | IELTS examiner reply + feedback | 120/h, 1 |
| `GET/POST /api/admin` | `?me=1` own usage/perm; admin list; POST `limit`/`unlock`/`remove` | admin |
| `GET /api/feed` | RSS titles + summaries (whitelist only, 15 items, strips "Continue reading on Medium"), NASA full text, CDN cache 2 h | none |
| `GET /api/tts` | mp3 proxy, referer-checked, 1-year cache | none |

- Firestore collections: `saves/{uid}` and `board/{uid}` (client, see `firestore.rules`; save doc is a JSON string <900 KB), `quota`, `exbank`, `hourly` (server only, all client access denied).
- Client-side free APIs: LanguageTool (`lib/sentence.ts`), Wikipedia REST + Action API, Simple English Wikipedia, MyMemory (bookmarklet only).

## 9. Product rules to keep (from commit history)

- **Celebrate only real success**: reading/cloze ≥70% (all correct = big fireworks), speed game only on a new record, scramble only if ≥70% completed; low scores get encouragement + "review" hints. Comprehension results use a fixed result card, not flying text. Confetti is canvas particles, not emoji.
- **Hide translations until answered** (gap sentences and questions in Listening/Reading); in exams, question translations appear only after submitting ("Xem dịch").
- **No gender labels** on voices or speaker lines (only "giọng Anh/Úc/Mỹ"); no gender-based questions (prompt forbids them, `GENDER_Q` filter drops them while keeping chosen answers). Two speakers are always one male + one female so they sound different.
- **Practice Đọc/Nghe/Nói/Viết is always fresh AI** (no "Bài có sẵn" tab): open the hourly lesson if unseen, otherwise generate a new one; avoid repeating titles (`avoid` = last 10).
- **AI output must be reliable**: drop unsure questions (answer index invalid, duplicate options, evidence not in text except Not Given); explanations are teacher-style with evidence quotes; explanation directly under the answer.
- No proper names as typed answers in exams. Exams need ≥1 unused exam ready; 1 exam = 1 AI turn.
- Copyright: feeds show title + summary only; full text only for Wikipedia (CC BY-SA, via API) and NASA (public domain). The bookmarklet runs in the user's browser and never copies articles into the app.
- Free AI only: Gemini free tier; "Hỏi AI" opens external chat with a prompt instead of a paid API.
- Admin powers: open all weeks/milestones, manage page; weeks with band ≥7.5 are locked for others unless admin unlocks per account.
- Guests: login prompt popup, "Chưa lưu" chip, progress kept only in sessionStorage until the tab closes; logout resets local progress (cloud copy is safe).
- Chunk learning: round 2 must use different sentences; pass needs both directions ≥80; grade everything in one AI call; AI busy → queue, don't lose work.
- Save unfinished work and offer "Làm tiếp / Về trang chủ" on reopen. Mid-session exit asks for confirmation.
- Speak or type: any answer box gets a 🎤 option; every speaking place has record & playback (also on phones).
- Mobile-first checks: no horizontal overflow even with large system fonts (cards shrink, buttons wrap), compact header, active tab scrolls to center, sticky page header (`.pagehead`, `--toph`) must not cover text, result bar "Tiếp tục" button on its own full-width row on phones.
- Roadmap: every week has its own focus + ⭐ challenge (no repeats); words per week scale with the level.
- One-time progress reset on 26/11/2026 (`RESET_AT`); data older than the latest `resetAt` is ignored when merging.

## 10. Known gaps, dead code, ideas

- `src/data/listenDaily.ts` is used again only for `LINK_REAL` (DayLesson, ConnectedSpeech); `P.ld` is a leftover field. Dead `.ld-steps/.ld-explain/.ld-mark` CSS removed in v1.49 (`.ld-hide`, `.ld-blurbox` are used by ListenLadder).
- `SrcTabs` and every `src === 'lib'` branch (Skills/Speak/Journal static sets) are unreachable because `prefs.ts` forces `src: 'ai'`. `LEVELS` is still used for static writing/speaking prompts and the Speak level picker.
- Legacy rule-based quick tests (`session.ts startTest/startQuickTest`, `exercises.buildTest`) are only reachable from the exam error screen and the test hook.
- Pre-made exams exist only for weeks 1–2; `tools/gen-exams.ts` can produce w03–w12 and b6.0–b9.0.
- `PracticeBar` says Viết is "AI chấm 4 tiêu chí", but `Journal.tsx` grades with rule-based `coachWriting` (only the model answer uses AI).
- `guard()`/`tts` accept only `*.vercel.app` and localhost origins, so a custom domain would get 403 until the regex is updated.
- `npm run dev` cannot serve `api/*`; feeds show "Chỉ chạy trên web đã deploy".
- `README.md` is outdated (name, page list, storage notes).
- No automated tests in the repo; the Playwright hook exists but no specs are committed.

## 11. Conventions

- Commits: **Vietnamese, one line, describing the user-visible change**, often `Khu vực: thay đổi; thay đổi 2` (e.g. `Đọc báo: cache 2 tiếng (trên máy + CDN)…`). Commit to `main` (Vercel deploys from it). Only commit or push when the user asks.
- Code comments are Vietnamese; keep that style. Code is dense (long single lines), so match the surrounding style.
- New user-facing text is Vietnamese; English content always has audio + translation; IPA British.
- State: mutate `app.P` then `save()` (persist + cloud push) and `emit()`; `addXP(n)` does both. New `Progress` fields must be optional and get an explicit rule in `mergeProgress` (otherwise the newer side wins whole).
- New storage keys: prefix `ht.` (localStorage, device-only) or put in `P` (synced).
- Heavy pages/sections: `lazy()` + `<Suspense fallback={<LoadBar …/>}>` like Fun/Habits/Stats; big data via `import.meta.glob` or `?url` fetch.
- Use `aiFetch` (never raw `fetch`) for `/api/*` AI calls so the token and quota toasts work; show `LoadBar`/`StepProgress` while waiting and give a no-AI fallback when possible.
- CSS: classes in `styles.css` with theme vars (`--pri`, `--ink`, `--muted`, `--card`, `--line`, `--good`, `--bad`); Tailwind utilities are fine for layout. Avoid Tailwind class names clashing with custom ones (a `.fixed` clash once broke layouts). Check phone width.

## 12. How to add a feature quickly

1. **New screen**: add to `Screen` union, `SLUG` (+ `SUB` for tabs, `DEFAULT_SUB`) in `state/store.ts`; add to `PAGES` in `App.tsx` (lazy if heavy); add to `TABS` (`Tabs.tsx`) and `ITEMS` (`Drawer.tsx`); admin-only → `ADMIN_ONLY` in `lib/perm.ts`. Copy `pages/Habits.tsx` (lazy, self-contained, synced via P).
2. **New practice activity**: add an `ACTS` row in `PracticeBar.tsx` (+ screen/sub-tab), render `<PracticeBar/>` at the top; AI content → `GenBar` + new `kind` in `api/gen.ts` `SPEC`.
3. **New AI endpoint**: copy `api/talk.ts` (SYSTEM + SCHEMA + `guard` + `gemini`), import helpers with `.js`; client calls `aiFetch`. Validate AI output on the client (see `validQs`).
4. **Sub-tabs**: `useRouteParam('t', default)` + `Pills` + `SUB` entry.
5. **Details popup**: `Sheet`. **Loading**: `LoadBar`. **Reward**: `addXP` + `celebrate()` only on success (§9). **Speaking**: `SpeakCheck`/`RecordBack`. **Audio**: `SayBoth`.
6. **Synced data**: optional field in `Progress` + merge rule; local-only data: `ht.*` key with try/catch.
7. Run `npm run build` (type check + content checks), test at phone width, commit with a Vietnamese one-line message when asked.

## 13. Next session — start here (updated 2026-12-07)
Latest work (all pushed to `main`, Vercel auto-deploys):
- `src/components/CourseSeed.tsx` — 🌱 whole-course tree, 6 stages by total XP, shown on Home under Dashboard (idea from forumflashstudy.com).
- 📰 Đọc báo (`src/components/DailyReading.tsx`, `api/feed.ts`): 18 sources, 2h cache (client localStorage + CDN `s-maxage=7200`). Full text in-app ONLY for licensed sources (Wikipedia CC BY-SA via API, NASA public domain). NYT/Medium/BBC… = title + summary + "Bài gốc" (copyright — do NOT scrape/republish full text). Reading quiz: 🤖 AI (`api/gen.ts` kind `quiz`, validated by `validQs`) or 📝 offline cloze.
- 🧩 Bookmarklet `public/tratu/tratu.js` (tap word / select phrase on any site); `tools/tratu.cjs` copies dict+ipa into `dist/tratu/` at build; CORS header in `vercel.json`.
- `LoadBar` (`src/components/Progress.tsx`) = shared loading bar (% + seconds left) — use it for every loading state.
- Celebrate rule: confetti only when score ≥ 70% (perfect = big), speed game only on new record; results are inline cards, not floating text.
- Garden (Khu vườn) was DELETED at user request (old `P.garden` data ignored).

TODO ideas from forumflashstudy.com (user asked "làm hết", not done yet — quota ran out):
1. ✅ DONE (src/components/HistoryLog.tsx, bottom of Habits page) 🕘 Lịch sử học — timeline of what was studied/read/answered per day (data: `P.days`, `P.journal`, `P.coach`, `P.tests`, news read list in localStorage `ht.news.read`).
2. 🔁 Ôn tập tập trung — one place for wrong words, grammar mistakes (`P.mist`), wrong reading answers.
3. ✅ DONE (src/components/Library.tsx, Luyện tập → Học liệu) 📚 Học liệu A1–C2 — numbered library of grammar/vocab lessons filterable by CEFR (`src/data/levels/*` packs are still unused).
4. Simplify nav like ForumFlash: Trang chủ · Lộ trình · Ôn tập · Học liệu · Công cụ · Lịch sử.
5. ✅ DONE 2026-12-10 (src/data/units/b1.ts, 12 units work…goals) Weeks 9–12 units (B1) — was missing — same format as `src/data/units/a2.ts`, new file `src/data/units/b1.ts` (auto lazy-loaded).

User prefs: Vietnamese replies, reuse components/styles, UX clean (no layout shift, inline explanations), free tools only, push before quota runs out, keep token use low (Sonnet subagents for bulk content).
- 🎧 IELTS-style AI voice (2026-12-10): `api/voice.ts` (Gemini TTS, multi-speaker Woman=Kore / Man=Charon, accent from exam, style prompt = official IELTS recording: natural pace, word stress, linking) → WAV; client `src/lib/voiceAI.ts` caches audio in Cache API (`ht-voice-v1`), falls back to browser TTS. Used for whole-script playback in Exam listening and Skills ListeningTutor (from start, normal speed). Browser fallback now prefers en-GB Natural/Neural voices. NOT verified against live Gemini yet (no key locally) — if model name 404s, update `MODELS` in api/voice.ts.
- 🪜 Nghe theo cụm (`src/components/ListenLadder.tsx`, Luyện tập → Nghe theo cụm): ladder 3→4→5→6→8→10→12 words→sentence (P.ladder), sources 🎓 IELTS chunks (`src/data/ieltsChunks.ts`, 200 items Section 1–4 + AI extras via api/gen kind `chunks`, stored localStorage `ht.ielts.extra`) or 📗 bank words. User rule: EVERYTHING must be IELTS-standard, natural and varied.
- 👄 `src/components/MouthDiagram.tsx` — animated sagittal mouth section per IPA sound (tongue/lips/velum/vocal folds poses, diphthong glide, speed 0.5–2×, YouTube BBC search link) shown in IPA sound sheet. 🔍 `src/lib/connected.ts` + `src/components/ConnectedSpeech.tsx` (Phát âm → Phân tích câu nói): per-word IPA, weak forms, linking (j/w/r), elision, assimilation, whole-sentence spoken IPA.
- 📝 `src/pages/IeltsTest.tsx` + `api/ielts.ts` (tab Đề IELTS, slug de-ielts): official-format parts L1–L4, R1–R3, W1–W2, S; scoring /40 → band table.
- 🔊 `speak()` now routes every phrase/sentence (≥2 words) through Gemini TTS (`voiceAI.ts`, cached) when `settings.aiVoice !== false`; single words use device voice. api/voice costs 0 user AI quota (IP limit 300/h). USER RULE (repeated many times): ALL four skills must follow official IELTS format, voices and accuracy — default to IELTS-standard everywhere.
- 📝 IELTS everywhere: `IeltsTest` takes `only='L'|'R'|'W'|'S'` and is embedded in Kỹ năng → Đọc/Nghe hiểu (default "Theo format đề thật", old drill kept as "Luyện từng câu"), Viết → `de-writing`, Giao tiếp → tab `exam`. `api/_gemini.ts` appends `IELTS_RULE` to EVERY system prompt. `api/ielts.ts` `VAR` randomly swaps in other official question types (matching information/features, summary with word list, table/notes completion). Weekly exam (`Exam.tsx` `officialHead`) shows "Questions x–y" + official instructions per same-type group, writing time/word limits, Part 2 cue-card instructions; api/exam: no TFNG in listening, same-type grouped. Not done: map/diagram labelling (needs images), pie/table/process charts in W1.
- 🏁 Main tab `ielts` (/de-ielts, IeltsTest: practice per part, unlimited replays); separate main tab `mock` (/thi-ielts, `FullMock.tsx`: full test L1–4 → R1–3 → W1–2, each listening part played ONCE with 20s reading gap, timers auto-submit, band per skill + overall rounded to .5, W = (T1+2·T2)/3, history in localStorage `ht.ielts.mock.hist`). Shared UI in `components/IeltsParts.tsx` (fetchPart, QGroups, Transcript, playPart, Chart, bandOf). api/ielts enforces required fields per part + 1 retry.
- 🔒 Global audio lock (`lib/audioLock.ts`, installed in App): `speak`/`speakScriptAI`/mp3 are wrapped with `track()` (speech.ts); while playing, the clicked button shows ⏹ (click = stop) and other play buttons (data-act=say, .play, labels 🔊 ▶ 🐢 Nghe…) are disabled; nav/pills/dropdowns ignored.
- ⏳ Background jobs (`lib/jobs.ts` + `components/JobBell.tsx`): IeltsTest & FullMock generation run via `runJob({label,key}, fn)` which writes results straight to localStorage[key]; user can leave the page; bell card bottom-right → click opens saved path, ✕ = hide + delete unopened data next day (`purgeJobs` on app start). vercel.json sets maxDuration 300 for api/ielts & api/exam (gemini per-model 110s). Audio lock: 1-sentence audio → source button disabled "🔊 Đang nghe…"; long AI audio → ⏸ Pause / ▶ Play resume (voiceAI pauseAI/resumeAI).
- Background jobs now also cover: weekly exam generation (`state/exam.ts` `startJob`, key `exam:<key>`, path `/de-thi/<key>`, preloads listening audio before 'ready'; replaced the old askConfirm popup), every `GenBar` (key `ht.genjob.<kind>`, result parked in localStorage until the page takes it), ListenLadder "Thêm 20 câu" (`ht.ladder.job`). Rule: anything slow → job + 🔔; if the user stays on the page the result appears by itself and the bell is auto-hidden (`seenKey`). Skills read/listen mode (exam vs drill) persisted in `ht.skills.fmt`.
- AI prompts (api/ielts SYS + _gemini IELTS_RULE) target the MOST RECENT format: Cambridge IELTS 17–20 / real tests 2022–2026. `openJob` forces remount (app.nav++) so clicking a 🔔 card on the same screen works.
- 🎧 Listening audio: `voiceAI` splits scripts into chunks (≤22 lines / ≤2400 chars; api/voice accepts ≤24 lines / 3000 chars — the old 40-line/5000-char cap CUT the end of IELTS scripts → answers didn't match). `preloadVoice` + `useAudioReady`/`AudioLoading` (IeltsParts) preload ALL audio with real progress before enabling play/questions (IeltsTest L, FullMock L, weekly Exam listening); background jobs preload too. `playPart` = one tracked playback; ⏹ stops the whole script (no continuing to next line). Timers start only on user action (Listening: first play; R/W/S: "▶ Bắt đầu làm bài"; FullMock R/W ready screens).
- 🎴 Profile card shop: Thành tựu → `/thanh-tuu/cua-hang-the` (`CardShop.tsx`, `ProfileCard.tsx`, 15 CSS effects tiered basic/mid/pro, priced in ⭐ = XP − P.spent). `P.card {own,on}`, `P.best` (best mock overall). Leaderboard rows open others' cards (Sheet). Board doc gets card/sk/best/days — firestore.rules published by the user via the console (2026-12-11); `publishBoard` still falls back to basic fields on error.
- Test harness: `~/.cache/ht-pw/s50.mjs` (mocked /api/ielts + /api/voice) runs ~26 checks over IeltsTest L/R/W/S + FullMock (each mock part has its own script).
- Listening flow (user decision 2026-12-11): NO narrator intro / NO reading-time countdown — the learner reads the questions on screen and presses Play themselves. `playPart(T)` just plays the script. Practice (IeltsTest/Exam): unlimited replay. FullMock: per-part button "▶ Play Part n (chỉ nghe 1 lần)", locked while playing (`data-nostop`), each part once (`S.heard` count), auto-submit at time-out.
- `ieltsSay()` (lib/speech.ts) applied to all TTS: spelled letters "L-A-S-T-T-I-E-L" → "L, A, S, double T, …"; phone numbers starting with 0 → digit words with "oh" and "double". api/ielts prompt has the spelling-convention rule. Voice failures show "(mã lỗi: …)" from `voiceErr()` (api/voice returns the last model error) — prod AI voice was failing ("đang bận"), cause still unknown.
- ListenLadder: context sentence blurred (`ld-hide`) until tapped; full sentence auto-plays first, chunk on demand.
- Voice loading state (2026-12-11): `voiceAI` exposes `isVoiceLoading/onVoiceLoading` (set when an AI voice chunk isn't cached after 150ms). `audioLock` shows the clicked button as "⏳ Đang tải giọng…" (class `is-loading`, disabled, sweep animation) and keeps other play buttons locked; when audio starts → "🔊 Đang nghe…" / ⏸ Pause. Test: `~/.cache/ht-pw/s54.mjs`.
- ListenLadder: auto-played full sentence uses `data-auto` on "▶ Nghe lại cả câu" so audioLock shows loading/playing on it even without a click; blurred context sentence wrapped in `.ld-blurbox` with pulsing "👆 Chạm để hiện chữ" badge (`.ld-tap`).
- Voice load-once (2026-12-11): `fetchVoice` = RAM Map (80 blobs, instant replay) → Cache API → API; in-flight requests shared; failed key not retried for 10 min and 401/403/429/5xx → 2-min cool-down (device voice immediately, no waiting). Test: `~/.cache/ht-pw/s57.mjs` (counts /api/voice calls).
- 🎙️ **Voice chain (2026-12-11, user: "giống chuẩn IELTS nhất, cái nào hết thì fallback cái tiếp")** — applies to EVERY spoken thing (sentences, chunks, single words; `speak()` routes all ≥2-letter text through `speakScriptAI`):
  1. Server `api/voice` tries in order, skipping engines without a key and resting 10 min after 401/402/403/429: **ElevenLabs** (`ELEVENLABS_API_KEY`; multilingual_v2, British Alice f / Daniel m, override `ELEVENLABS_VOICE_F/M`) → **Deepgram Aura-2** (`DEEPGRAM_API_KEY`; voices auto-picked from `/v1/models` metadata accent=British, fallback aura-2-pandora-en / aura-2-draco-en, override `DEEPGRAM_VOICE_F/M`) → **Cartesia Sonic-3** (`CARTESIA_API_KEY`; sonic-2 is SUNSET → 400; British default Cora f `c46cf1f6…` / Clive m `b24f41fd…`, AU/US auto-picked by `country` + native accent, override `CARTESIA_VOICE_F/M`, `CARTESIA_MODEL`) → **Gemini**. (Azure removed 2026-12-11 — user doesn't use it.) Per-turn engines synthesize each line with f/m voice and concatenate MP3 (2 concurrent calls).
  2. Client fallback **Kokoro-82M** in a Web Worker (`lib/kokoroWorker.ts`, `lib/kokoro.ts`, npm `kokoro-js`, q8 wasm ~90 MB one-time download with `VoicePackBar`; bf_emma / bm_george). Slow: ~2.4× audio length on wasm single-thread, so it's fallback only. Disable with localStorage `ht.voice.local=0` (tests do this).
  3. Device voice last.
  Admin → 🎙️ VoiceCheck lists engines (GET /api/voice) with ▶ test buttons per engine + Kokoro, sample includes spelling "double T" and a phone number. Keys go in Vercel env vars only (never in chat). Tests: s50/s54/s57 (Kokoro off), s58 (real Kokoro, needs network), scratchpad vt3.mts (server chain with mocked fetch).
  - Verified live 2026-12-11 with real keys + Deepgram STT round-trip: Deepgram (Pandora/Draco = the only British aura-2 voices) and Cartesia both read the ieltsSay-transformed text word-for-word ("double t", "o seven… double one five"). Per-turn MP3 concat strips ID3 headers from segments 2..n.
- Every playback path goes through `speak()`/`speakScriptAI` → voice chain (audited 2026-12-12; only exception = MicRecorder "Giọng bạn" = user recording). `speak()` no longer has a 1200-char limit: long text is split into ≤400-char sentence groups (`sentencesOf`) and sent as multiple same-gender lines. Admin VoiceCheck simplified to status list + one "▶ Nghe thử (như người học)" button that shows which engine answered (X-Voice-Engine); learners never choose a voice.
- RULE (user, 2026-12-12): IELTS-standard voice is ALWAYS ON for every feature — no on/off toggle anywhere (Settings toggle removed; store forces `ai: true`; ListenLadder "🤖 Giọng AI chuẩn" button removed as redundant). Busy/out-of-quota engines just fall back down the chain. Device voice dropdown in Settings is labelled "Giọng máy dự phòng".
- UI copy rule (user, 2026-12-12): play buttons stay short ("▶ Play"/"🔊"…); NO captions like "giọng AI chuẩn IELTS" anywhere (removed Skills/Exam aiNote, the ai-voice-wait toast, IeltsTest/FullMock "giọng AI bận" warnings, Settings paragraph). Only the on-button state "⏳ Đang tải giọng…" and the small "⏳ Đang tải giọng đọc: N%" pack bar remain.
- 2026-12-12 (commit 706846f) voice accuracy pass 1 — DONE: `src/lib/ieltsSay.ts` (`sayTokens` = per-word spoken form, `ieltsSay` = joined) reads like the IELTS tape: times 7.30→"seven thirty", codes TR7492/CB2 3QZ letter-by-letter, phones by group (0="oh", pair="double", 555="five five five"), e.g./i.e./etc., 10-15→"10 to 15". Measured with Deepgram STT: both engines misread those raw (7.30 "seven point three", CB2 3QZ lost Z, Deepgram "e g"); on 14 real IELTS_CHUNKS sentences both read 100% word-for-word. Engine order now Cartesia (~0.8 s/sentence, fastest — user asked "dùng AI nhanh nhất") → Deepgram (~1.9 s) → ElevenLabs (never verified; `<break>` tag removed) → Gemini. Voice cache bumped to `ht-voice-v2` (old v1 deleted on load: it held audio from old engines/rules).
- RULE (user, 2026-12-12): listening audio must match the text EXACTLY — no extra/missing words, and a replayed part must be identical ("khớp từng frame") to the same words inside the full audio.
- 2026-12-12 voice pass 2 — DONE: measured that LLM-style TTS hallucinates on short inputs (Cartesia "boat trip, which" → "level at boat trip which", "boat" → "quote"; Deepgram also misreads isolated words). So:
  1. `api/voice.ts` verifies EVERY result: Deepgram STT (nova-3, keyterm hints for ≤12 words) → Levenshtein vs the spoken tokens → error count; > 1 error per 10 words → next engine (short texts get the fastest engine a 2nd try); best result kept. Headers `X-Voice-Words` (per spoken token "start,end" in 1/100 s, `;`-joined) + `X-Voice-Check` (errors). Cartesia single line ≤600 chars uses `/tts/sse` (raw PCM → WAV) with NATIVE word timestamps (exact); otherwise STT times.
  2. Client `voiceAI.ts`: cache `ht-voice-v3` stores the times as a header; `speakSliceAI` decodes the full audio and cuts the PCM at the quietest point near each word boundary (energy snap) → WAV → plays (pitch-preserving rate). `speak(text, slow, role, rate, within)` with `within = { text: fullSentence, at: [tokenFrom, tokenTo) }` maps screen tokens → spoken tokens via `sayTokens`. ListenLadder chunk buttons + SayBoth use it, so a chunk is the exact frames of the sentence. New speak stops the audio already playing (no overlap); ladder autoplay skipped if something is already playing.
  3. Skills `ListeningTutor`: whole script = one AI file at 1× (slow = same file 0.7×), `onLine` moves the highlight from the word times, `from` seeks; clicking a line = `speakLineAI` slice of the script file (1 request for the whole lesson).
  4. AI voice speed is always natural 1× unless the learner picks a speed (settings rate no longer scales AI audio).
  Tests: ~/.cache/ht-pw/s61.mjs (ladder: capture played audio → Deepgram STT vs text), s62.mjs (Nghe hiểu: highlight sequence + line slices; mocks a GenItem via localStorage `ht.genjob.listening`), local real voice server = scratchpad vserver.mts on :4192 (Node fetch refuses :4190).
- User pasted the Deepgram + Cartesia keys in chat (2026-12-11) → they should rotate both keys and update Vercel env.
- 2026-12-12: user compared engines in Admin (so sánh giọng) and chose Gemini then ElevenLabs as most IELTS-like → ENGINES = gemini, elevenlabs, deepgram, cartesia (all STT-verified). Pace reference measured from the user's Cambridge IELTS 19 tapes (E:\IETLS-5.5, local only, copyrighted — never upload): 136–145 wpm, ~0.3 s turn gap, 0.4–0.7 s between sentences. No autoplay anywhere (learner presses Play). Version tag (commit + build time) shows at the bottom of the sidebar and Settings.
- 2026-12-12 IELTS accuracy audit (16 findings). FIXED: Reading uses the official Academic Reading table (`src/lib/band.ts` BAND_R; Listening BAND_L; `bandOf(ok, n, sk)` + `pctToBand(p, sk)` share it); plural/singular no longer accepted as the same answer (exam.ts typedOk); Writing ≤ 20 words = band 1 (blank = 0); criteria names Task Achievement (T1) / Task Response (T2), Coherence and Cohesion, Grammatical Range and Accuracy; removed false "First, you have some time…" caption.
  ✅ v1.3: `src/lib/answer.ts` gapOk() = shared IELTS answer checking (word limit from group instructions via instrOf(), numbers = words, UK = US spelling, article only at start, plural/singular strict) used by IeltsParts right(), FullMock, IeltsTest, exam typedOk.
  ⏭️ TODO: mocks must have exactly 10 Listening Qs per part and 13/13/14 Reading (api/ielts.ts:61,67); Speaking add Pronunciation criterion (coach.ts:69-77, api/assess.ts:7-8, TopicTalk "3 tiêu chí"); FullMock overall without Speaking is not official; Writing labels say "AI chấm" but coachWriting is rule-based (IeltsTest.tsx:150, FullMock.tsx:128); weekly exam A1–A2 GT letter 80–100 words (api/exam.ts:61); missing question types (map/plan labelling, sentence/short-answer, flow-chart; Task 1 pie/table/process/map); verbatim YES/NO/NOT GIVEN + TRUE/FALSE/NOT GIVEN instructions (api/ielts.ts:39,45); word-limit counter counts "NO MORE THAN TWO WORDS" as 3 (api/ielts.ts:94). Also pending: code clean-up audit + UX overview (beginner→advanced path) — audits were stopped to save quota.
- Version label (user request 2026-12-12): bottom of the sidebar + Settings show `v 1.2 · HH:MM DD/MM` (package.json "version" → __APP_SEMVER__; commit sha only in the tooltip). Keep that spot/format; bump the minor (1.3, 1.4…) on each notable update.
- v1.4: Speaking label "Fluency and Coherence"; Y/N/NG instruction verbatim official; mismatch() word-limit now exact (NO MORE THAN TWO WORDS = 2; AND/OR A NUMBER allows 1 extra number). Still TODO: Pronunciation criterion, mock question counts, missing question types.
- v1.5: mock generator enforces exact question counts (Listening 10/part, Reading 13/13/14) via schema min/maxItems + retry feedback.
- v1.6: weekly exam GT letter = official 150 words + verbatim rubric; Speaking part1 4–5 Qs, part3 3–4 Qs.
- v1.7: Speaking adds 4th criterion Pronunciation (estimated from Web Speech confidence, hear() returns conf; skipped when browser gives 0); TopicTalk overall = avg of 4 with IELTS rounding.
- v1.8: more official question types (L2 short-answer + Choose TWO, L3 sentence/flow-chart, R1 short-answer/flow-chart); Writing Task 1 adds pie + table (Chart component). Map/plan labelling still TODO (needs image).
- v1.9: Speak tab "🎯 10 đề của thầy" (src/data/teacherSpeaking.ts, components/TeacherSpeaking.tsx): 10 fixed topics from the class PDF (questions verbatim), 4 model answers each (P1×2, P2, P3; band ~6, Wh-words technique), EN/VI, vocab, listen/slow, "đã thuộc" progress in localStorage. Persona: HCMC, software developer — user may want to personalise.
- v1.10: Tab "10 đề của thầy" đổi sang 4 BÀI NÓI MẪU liền mạch/đề (đọc cho thầy nghe), theo khung thầy: Now I'm gonna tell you about… → thông tin (Wh-) → câu chuyện/ví dụ → What I like most… not only… but also / Regarding the former + quan điểm Part 3 (AREC) → All in all. Data: src/data/teacherTalks*.ts (TALKS_n: Record<số đề, TTalk[]>). Đủ 40 bài (10 đề × 4, 214–250 từ, 5 đoạn EN khớp 5 đoạn VI). Đã bỏ dữ liệu Q&A cũ (TAnswer). Tiến độ "đã thuộc" dùng key mới ht.teacher.speak.v2.
- v1.11: Cá nhân hoá bài nói mẫu theo user (tên Quang Thịnh): đề 1 Hometown = Vũng Tàu / Quảng Bình / Huế / Đà Nẵng; đề 2 Work = SEO (Đà Nẵng) / giáo viên toán (Huế, "Mr. Thinh") / sale ô tô (Đà Nẵng) / marketing resort (Vũng Tàu). Đề khác: TP.HCM → Đà Nẵng (quán phở, lẩu, bố, bạn Minh); ô nhiễm không khí = TP.HCM "nơi từng học đại học"; ngập lụt → bão lũ Quảng Bình (2020).
- v1.12: Tab 10 đề: nút 🎲 Bốc đề (random đề khác đề đang xem, như thầy bốc); mỗi bài mẫu có 🎤 Đọc thử cả bài = SpeakCheck (MicRecorder.tsx) dùng lại, thêm prop `timed` hiện ⏱ thời gian đọc; silence 4s, max 4 phút; tô màu từ đọc đúng/sai + % + nghe lại giọng.
- v1.13: Listening Part 2 thêm dạng MAP/PLAN LABELLING (api/ielts.ts const MAP trong VAR.L2): group.map.cells = lưới 3×4 (8 ô chữ A–H + 4 ô mốc), lối đi ngang giữa các hàng + lối đi dọc giữa, Main entrance ở dưới; mapBad() kiểm tra 12 ô/đủ A–H/đáp án có trên map → bắt AI soạn lại. FE: MapPlan (IeltsParts.tsx) vẽ SVG, ẩn hộp options khi có map. Nút chấm Writing đổi "AI chấm" → "Chấm nhanh" (coachWriting là luật, không AI). Test: ~/.cache/ht-pw/s74.mjs (stub /api/ielts, chặn voice + huggingface).
  (clean-up xong ở v1.15)
- v1.14: Chấm Writing bằng AI thật: api/assess.ts nhận kind 'writing' (SYSTEM_W: TA/TR, CC, LR, GRA theo band descriptors; Task 1 gửi kèm dữ liệu chart để kiểm số liệu; thiếu từ trừ TA/TR). src/lib/writeGrade.ts gradeWriting() → {ai, rule}; AI lỗi → coachWriting (luật) + ghi chú. Dùng ở IeltsTest (W1/W2) và FullMock (2 task chấm song song; asGrade() đọc được bài lưu từ bản cũ). AssessView (TopicTalk.tsx) export + prop `writing`. Test: ~/.cache/ht-pw/s75.mjs.
- v1.15: Dọn code: xoá 13 hàm/biến không ai gọi (randomPhrase, isGuest, kokoroWarm, openJob, dismissJob, pendingChunks, hasAIVoice, checkSentence, genExams, bankIds, useProgress, leaveOk, SrcTabs) + import thừa. GIỮ REDUCTIONS/WEAK (listenDaily.ts ghi rõ giữ để dùng lại). knip bị chặn → quét bằng script Python tại chỗ. "Giao tiếp" mặc định mở tab 🎯 10 đề của thầy. Test toàn bộ 50 route/tab: ~/.cache/ht-pw/s76.mjs (routes.json sinh từ SLUG/SUB trong store.ts) → 0 lỗi.
- v1.16: Rà soát UX (chụp 16 trang mobile 390px bằng ~/.cache/ht-pw/s78.mjs, ghép lưới): (1) popup "Đăng nhập để lưu tiến độ" hiện lại MỖI lần tải trang cho khách → nhớ đã hỏi trong sessionStorage 'ht.loginAsked' (hỏi 1 lần/phiên). (2) PracticeBar prop `fixed`: tab 10 đề của thầy ẩn Mức độ/Chủ đề (không ảnh hưởng). Đã kiểm: popup hỏi tên chỉ 1 lần (OK); lớp mờ "HẢI TRÌNH 9.0" trong ảnh chỉ là splash đang fade (tự gỡ sau ~2s, OK).
- v1.17: MỌI NÚT PHÁT có trạng thái tải (yêu cầu user: biết chờ bao lâu, xong mới bấm, KHÔNG tự phát). speech.ts preloadSpeak() (chia câu y hệt speak → cùng key cache; hàng đợi tối đa 2 lượt) + speakFallback(). lib/useVoiceReady.ts: idle/load/ready/fail, % (số đoạn hoặc % tải Kokoro) hoặc số giây; quá 25s → fail (bấm được bằng giọng máy, nền vẫn tải tiếp). AudioButton: tải khi nút hiện trên màn hình (IntersectionObserver); đang tải → khoá + "⏳ 40%"/"⏳ Đang tải 3s" + thanh tiến độ CSS (.v-loading, --vp); bài dài > 1200 ký tự: không tải sẵn (tốn lượt AI), bấm mới tải rồi tự phát. Props mới: rate, auto (data-auto). Đã chuyển sang AudioButton: ListenLadder, DailyReading (3), Fun, SpeechAnalysis, Pron (Nghe lại/Chậm), TapText, Settings Thử giọng. IPA: mở thẻ âm KHÔNG tự phát nữa (trước đó autoplay + 401 khách → rơi về Kokoro 80MB → nút ▶ Phát bị audioLock khoá "vĩnh viễn"); MouthDiagram hiện .vload "⏳ Đang tải âm thanh 40%". Test: ~/.cache/ht-pw/s82.mjs (IPA), s83.mjs (nút loa + bài dài).
- v1.18: SỬA ĐỌC SAI CHỮ (user: "She can speak English." đọc sai "speak"). api/voice.ts check(): bỏ keyterm cho từ thường (keyterm làm máy nghe 'nghe ra' đúng chữ dù giọng đọc lệch) — chỉ gợi ý tên riêng/số; near() chỉ cho lệch 1 ký tự với từ ≥ 7 chữ (trước ≥ 5 → 'speck' lọt). Header mới X-Voice-Ok: 1 khi đúng (câu ≤ 9 chữ phải đúng 100%). voiceAI.ts: Cache 'ht-voice-v11' (xoá v10 → bỏ file cũ đọc lệch); CHỈ lưu lâu file có X-Voice-Ok, Kokoro không lưu lâu (chỉ trong phiên). Đã đo: Deepgram đọc đúng 36/36 câu mẫu ngữ pháp; giả lập đọc 'speck'/'spike' → bị bắt. Câu sai ngữ pháp cố ý ('She goed home') máy nghe tự sửa → không lưu lâu, mỗi phiên tải lại (chấp nhận). Lúc kiểm: Gemini + ElevenLabs đang nghỉ (hết lượt), Cartesia 402 hết credit → prod đang chạy Deepgram.
- v1.19: 🎓 HỌC KÈM 1-1 TỪ SỐ 0 (user: chưa biết gì tiếng Anh, cần lộ trình + kèm 1-1, thấy tiến bộ từng ngày). Trang mới `coach` (/hoc-kem, ?buoi=N; tab thứ 2 'Kèm 1-1' + Drawer + Breadcrumbs). data/zero.ts: 10 buổi nền tảng trước Tuần 1 (chào hỏi → tên → số → to be → gia đình → a/an → màu/tính từ → quê/nghề → hiện tại đơn → ôn + nói 1 phút), mỗi buổi 3 ý thầy giảng (so sánh tiếng Việt) + 8 từ + 5 câu nói + bài về nhà; zeroNow/zeroPassed. pages/Coach.tsx: 5 bước ① ôn 4 câu 2 buổi trước ② thầy giảng ③ học từ (emoji, IPA lex, 🔊/🐢) ④ nghe & nói theo (SpeakCheck) ⑤ kiểm tra 8 câu (nghĩa / chọn tiếng Anh / nghe / xếp câu TileBuilder), ≥ 80% qua buổi, mở buổi sau; bảng 📈 Tiến bộ (lần đầu → tốt nhất, số từ, số câu). Progress.zero {best, first, d, tries} + merge (max best). Home: thẻ .zcard mời học tới khi xong 10 buổi. Test: ~/.cache/ht-pw/s84.mjs (cả buổi 1), s85.mjs (qua buổi 1 → buổi 2 có bước ôn), s76 54 trang 0 lỗi. TODO pass 2: kèm tiếp theo ngày sau buổi 10 (giao bài mỗi ngày từ Tuần 1), thầy AI nhận xét bài nói bằng tiếng Việt, nhắc ôn theo SRS các từ buổi đã học.
- v1.20: LỘ TRÌNH 2 GIỜ/NGÀY TỪ 2.0 (user so với ChatGPT: muốn plan cụ thể; user ~2.0, đã biết HTĐ/QKĐ/tiếp diễn; mục tiêu 7.0–8.0, 2h/ngày). data/plan2.ts: PHASES (2.0→4.0 T1–4 A2, 4.0→5.5 T5–9 B1, 5.5→6.5 T10–15 B2, 6.5→7.5–8.0 T16–24 C1; ~200 giờ/bậc), BLOCKS (Từ 20′ · Ngữ pháp 25′ · Nghe 25′ · Nói 20′ · Đọc/Viết 20′ · Ôn 10′), MONTH1 24 ngày (ngữ pháp đúng tên LESSONS/drills, đề thầy, đọc lẻ/viết chẵn có đề cụ thể, ngày 6/12/18/24 kiểm tra), tasksOf() → việc + link. Coach.tsx PlanView: tick từng khối (P.plan merge union), khối ngữ pháp tự tick khi mọi drill ≥ 16/20, ?ngay=N; 10 buổi nền tảng thành <details> tuỳ chọn. store.openPath(path) mở link trong app. Home ZeroCard → 'Ngày X/24'. Tab '🎯 Lộ trình 1-1'. Test s86. TODO: tháng 2+ sinh theo kết quả kiểm tra tháng; tự tick khối khác (từ, nghe, viết) theo dữ liệu.
- v1.21: SỬA GIỌNG ĐỌC TỪ VỰNG (user: phần từ vựng nghe bị sai). Đo: máy nghe (Deepgram nova-3) KHÔNG kiểm được từ đơn (to→two, know→no, see→c, nhiều từ ra rỗng; 19–20/60 từ 'sai' dù đọc đúng) → v1.18 siết kiểm tra làm từ đơn rơi sang Gemini/ElevenLabs (giọng tạo sinh hay đọc lệch khi 1 từ). api/voice.ts: tiny (≤ 2 chữ) → chuỗi Deepgram trước, bỏ Gemini, Deepgram tin luôn (X-Voice-Ok, không qua máy nghe; đo 0 lần thừa chữ); từ đơn gợi ý keyterm cho các giọng khác; câu dài: tất cả chưa đạt → Deepgram thử lại 1 lần. ieltsSay SOLO: từ đứng một mình 'read' → 'reed' (Deepgram đọc 'read' thành /red/; 'reed' → /riːd/ 4/4). Đo lại: 60/60 từ NGSL đầu qua Deepgram có Ok; 26/30 câu ví dụ đạt lần 1, 4 câu còn lại thử lại đúng 100%. TODO: các từ 2 cách đọc khác (live, close, use, lead…) cần đo thêm.
- v1.22: LỘ TRÌNH THÀNH BUỔI HỌC LIỀN MẠCH (user: checklist nhảy trang không hiệu quả, muốn gọn + thấy tiến bộ từng ngày; phần nghe phải chuẩn IELTS có nối âm). components/DayLesson.tsx: 1 màn hình, 6 bước tự chấm ① 10 từ (bỏ 300 từ đầu NGSL vì người học ~2.0 đã biết; nút 'Đã biết' đổi từ khác; thẻ → quiz; vào SRS) ② ngữ pháp LessonBody + Drill (onDrill; bỏ qua nếu drill cũ ≥ 18) ③ nghe chép chính tả 5 câu tốc độ thật (3 câu ngữ pháp + 1 ví dụ từ + 1 câu nối âm LINK_REAL), chấm từng chữ + SpeechAnalysis (‿ nối âm, từ yếu, nuốt âm) ④ nói: 3 câu SpeakCheck (onScore) + 2 câu Part 1 của đề thầy (RecordBack) ⑤ viết + LanguageTool (lỗi mạng → báo rõ, không giả 'không lỗi') ⑥ kiểm tra: từ hôm nay + từ ngày trước (ôn ngắt quãng) + quiz ngữ pháp → Báo cáo so với buổi trước (↑↓). P.planR[ngày] = DayRes {step, words, v,g,l,s,w,t,d} + merge theo step. Coach PlanView: thẻ Hôm nay + nút lớn, 📈 Tiến bộ 7 ngày, tháng 1 / cả lộ trình / nền tảng gập trong <details>. Tách components/QuizRun.tsx (dùng chung). Bỏ checklist khối + openPath + tasksOf/BLOCKS. nextBankWords skip(w, entry). Test ~/.cache/ht-pw/s87.mjs (cả ngày 1), s76 56 trang (routes.json giờ ở ~/.cache/ht-pw).
- v1.23: (1) 'Từ này mình biết rồi' ở Lộ trình lưu ĐÃ THUỘC như tab Từ mới: srs.markKnown(P, w, f) = {b:5, due +10 năm, k:1} (không vào Ôn từ, không lặp lại; dùng chung cho words.knowWord) + toast; migration 1 lần trong load() (tips.mk) cho từ bấm ở v1.22 (b 2, due 26–27/12/2026). (2) Phiên âm câu dưới câu ví dụ / câu nghe chép / câu nói (dùng lại components/Ipa). (3) SỬA PHIÊN ÂM SAI: ipa.json thiếu từ thông dụng (was, my, has, her, went, children…) và quy tắc tự suy sai (is→/aɪz/, his→/haɪz/, does→/duːɪz/). Thêm Britfone (từ điển phát âm Anh-Anh, MIT, data/sources/britfone-LICENSE.txt) đổi sang kiểu Oxford bằng tools/britfone.py → data/sources/britfone-uk.json (15.212 từ; ɛ→e, ɹ→r, ɐ→ʌ, trọng âm dời về đầu âm tiết theo cụm phụ âm đầu hợp lệ, bỏ trọng âm phụ sau trọng âm chính); build-lex chỉ THÊM từ thiếu (ipa 10k → 17.8k từ, 472KB). lex.wordIpa: -es → /ɪz/ chỉ sau s/x/z/ch/sh; -s cần gốc > 3 chữ.
- v1.24: Kiểm tra từ vựng ở Lộ trình = ĐIỀN TỪ VÀO CÂU (components/ClozeQuiz.tsx): api/chunk part "cloze" (Gemini) soạn mỗi từ 1 câu MỚI khác câu ví dụ (có loading); câu AI lỗi/trùng → câu ví dụ trong kho. Người học gõ thẳng vào chỗ trống trong câu (input inline .cz-in), KHÔNG hiện danh sách từ; nút 💡 Gợi ý, 🤔 Mình không nhớ, 📖 Học lại 10 từ. Vòng 1 quên ≥2/10 từ → bắt học lại 10 từ (về thẻ 1, xoá R.cloze, thầy soạn đề mới). Quên 1 từ → cuối lượt soạn câu KHÁC cho từ đó (tránh câu đã dùng, tối đa 3 vòng soạn mới). Điểm = % đúng ngay lần đầu; đề cache ở planR[n].cloze. Test s89.
- v1.25: Bài điền từ = ĐOẠN 2 CÂU kiểu IELTS (CLOZE_SYS: chủ đề IELTS quen thuộc + topic, 16–32 từ, Anh-Anh, B1, đúng nghĩa + collocation, tự kiểm ngữ pháp, temp 0.4). Client chỉ nhận đoạn AI khi: đúng 2 câu, 12–40 từ, từ xuất hiện đúng 1 lần, khác câu đã dùng; không đạt → câu ví dụ trong kho. Nhãn '✨ đoạn IELTS · <topic>'.
- v1.26: Bài điền từ ẩn bản dịch tiếng Việt; chỉ hiện khi bấm 💡 Gợi ý (kèm chữ cái đầu) hoặc sau khi chấm.
- v1.27: (1) Bài điền từ XÁO thứ tự câu mỗi vòng (util.shuffle) để không điền theo thứ tự thẻ. (2) srs.seenWord(P,w): từ đã vào SRS (đã học/đã thuộc) HOẶC đang nằm trong buổi Lộ trình chưa xong → không bao giờ ra làm TỪ MỚI nữa (Lộ trình, tab Từ mới, ChunkPractice). Ôn từ (SRS) vẫn nhắc lại để nhớ lâu. Test s90.
- v1.28: Bước Nghe = đoạn IELTS Listening có NGỮ CẢNH: api/chunk part "listen" (LISTEN_SYS: 3 câu 1 người nói, xoay Part 1–4, ctx 'Part 2 · A museum guide', văn nói Anh-Anh có rút gọn, câu giấu 6–14 từ có nối âm, không số/tên riêng). DayLesson.composeListen lọc (3 câu, gap 0|2, không số, 5–16 từ), thiếu → câu lẻ cũ; cache planR[n].listen. UI: hiện 2 câu ngữ cảnh + ✍️ chỗ câu giấu; 🔊 Nghe cả đoạn / 🔁 Câu cần chép / 🐢 Chậm; bản dịch sau khi chấm. Sửa chấm chính tả: I'm/they're (norm tách 'i am') không còn bị tính sai. Test s91.
- v1.29: Nói & Viết ở Lộ trình có ĐÁP ÁN / CẢI THIỆN. (1) components/AnswerCoach.tsx (Part 1): 🎤 trả lời → hear() ra chữ → api/talk sửa lỗi + câu trả lời tốt hơn dựa trên ý mình (🔊, IPA, dịch, SpeakCheck đọc theo); 💡 Xem câu trả lời mẫu = api/talk sample:true (chưa nói). Talk/askExaminer/isEcho dời sang lib/examiner.ts (Speak.tsx dùng chung). (2) WriteStep: chấm song song LanguageTool + gradeWriting (api/assess writing) → AssessView (lỗi + giải thích, ✅ Bài đã sửa, ⭐ Bài mẫu nâng cấp); AI bận → CoachReport + danh sách lỗi LanguageTool. AssessView ẩn mục Từ vựng trống khi writing. Test s92.
- v1.30: Viết & Nói ở Lộ trình CHỈ AI chấm (bỏ LanguageTool / máy chấm cơ bản ở WriteStep). AI bận / lỗi mạng → lib/retry.untilOk tự gọi lại (đợi 5s, 10s… tối đa 30s, đếm ngược trên LoadBar 'Thầy đang bận, tự chấm lại sau Ns (lần k)') tới khi được; sửa bài / nói lại thì huỷ lượt cũ. writeGrade.assessWriting = chỉ AI (gradeWriting dùng lại). Test s92.
- v1.31: THANH TUA chung cho mọi bài nghe dài > 8 giây (components/PlayerBar.tsx, gắn ở App trên thanh tab, class .plbar — KHÔNG dùng .pbar vì đã có): thanh kéo + thời gian 2 đầu + vạch đầu câu, ⏮ đầu câu/câu trước · ↺10s · ▶/⏸ (nút tròn) · ↻10s · ⏭ câu sau · tốc độ 1×/0.85×/0.7×. voiceAI: PlayerState + onPlayer/seekAI/skipAI/prevLineAI/nextLineAI/setRateAI/togglePlayAI; mốc câu tính từ X-Voice-Words theo câu trong từng lượt thoại. audioLock bỏ qua .plbar. Test s93.
- v1.32: Bước Nghe tăng dần theo ngày (DayLesson.gapWords): ngày 1–3 điền 1 từ, 4–6: 2, 7–8: 3, 9–10: 4, 11–12: 5, 13: 6, ngày 14+ chép CẢ CÂU. hideSpan chọn k từ liền nhau có nghĩa (bỏ a/the/is…, dạng rút gọn), ưu tiên từ dài, tránh từ đầu câu, cố định theo câu; chấm chỉ phần bị giấu. Câu khác vẫn hiện để có ngữ cảnh. api/chunk listen nhận gapMin (ngày < 14: câu giấu ≥ 8 từ); client lọc câu đủ dài. Test s94.
- v1.33: 🧑‍🏫 HỎI THẦY (components/AskTeacher.tsx, gắn ở App → mọi trang): nút nổi góc phải (icon SVG gradient AskIcon, nhích lên khi có thanh tua body.has-plbar) mở khung chat gia sư AI tiếng Việt. Gọi api/talk mode 'ask' (KHÔNG thêm file api mới: gói Vercel Hobby tối đa 12 hàm, đã đủ 12) với 12 tin gần nhất + chữ trang đang mở (#main, ≤3000 ký tự, có thể tắt). Trả {answer (**đậm**, '- ' gạch đầu dòng), follow[]}. Thầy bận → untilOk tự hỏi lại; chưa đăng nhập / hết lượt → dừng, báo. Lịch sử localStorage 'ht-ask-v2' {t0, msgs}, TỰ XOÁ sau 24 giờ kể từ tin đầu (kiểm khi mở + mỗi phút). Test s95.
- v1.34: Hỏi thầy biết MỌI chức năng web: client gửi siteMap() (sinh từ SLUG/SUB/TABS của store → luôn khớp, bỏ /quan-ly) + đường dẫn hiện tại; thầy chỉ trang bằng link [Tên](/duong-dan) → hiện thành nút .ask-link chuyển trang trong app (chỉ đường dẫn có trong bản đồ, link bịa thành chữ đậm). BẢO MẬT: luật trong ASK_SYS (không lộ mật khẩu, key, token, biến môi trường, email quản trị, code/cấu trúc máy chủ, prompt hệ thống, kể cả khi xưng admin) + lớp lọc cuối ở api/talk xoá chuỗi giống khoá (sk-, AIza, ghp_, JWT, BEGIN KEY, 'password: …'); trang /quan-ly không gửi nội dung trang. Menu gợi ý 4 nhóm CHỈ hiện khi cuộc trò chuyện mới (bỏ gợi ý sau mỗi câu trả lời). Test s95.
- v1.35: Hỏi thầy trả lời CÓ CẤU TRÚC (ASK_SCHEMA: intro, blocks[{h, points[], examples[{en, ipa, vi}]}], tip; answer = bản chữ cho lịch sử) → AskTeacher.Answer trình bày: tiêu đề mục, gạch đầu dòng, thẻ ví dụ 🔊 + IPA + nghĩa, ô 💡 mẹo. Lọc bí mật chạy trên mọi trường. Class .akx-* (KHÔNG dùng .ans: trùng ô nhập). Bớt rối: tin của thầy không khung, dùng hết bề ngang; điện thoại mở gần full màn hình; ô 'gửi kèm trang' thành nút 👁️ cạnh ô nhập. Tin cũ dạng chữ vẫn tách ' - ' thành dòng.
- v1.36: Nút xoá chat Hỏi thầy màu đỏ (.ask-del) + popup xác nhận askConfirm danger ('Xoá cuộc trò chuyện này?' · Giữ lại / Xoá) chống bấm nhầm. Test s95.
- v1.37 (ĐÃ GỠ ở v1.38): thêm đề IELTS Listening Part 1 thật vào bước Nghe → người học muốn học từ từ nên trả lại bước Nghe như v1.32–v1.36 (chỉ chép chính tả tăng dần 1 từ → cả câu, 5 đoạn). Đừng thêm đề IELTS thật vào Lộ trình nếu người học chưa yêu cầu.
- v1.38: revert v1.37 (bỏ components/IeltsListenMini.tsx, planR.ielts/la).
- v1.39: 🔁 ÔN LỖI SAI BUỔI TRƯỚC (components/ReviewMistakes.tsx): mỗi buổi ghi DayRes.miss {w: từ điền sai lần đầu (ClozeQuiz onEnd trả missed), l: câu nghe sót (DictStep, ≤5), wr: câu viết sai → câu đúng (WriteStep, lỗi AI ≤5)}. Đầu buổi sau (step 0, chưa R.rev, buổi trước đã xong có lỗi) hiện 3–6 câu ôn: nhìn nghĩa gõ từ / nghe gõ cả câu (≥80% chữ) / sửa lại câu viết sai; không tính điểm, có Bỏ qua; xong → R.rev = 1. Test s97.
- v1.40: 📈 BIỂU ĐỒ TIẾN BỘ (components/ProgressChart.tsx) ở Lộ trình 1-1 → thẻ "📈 Tiến bộ": small multiples, mỗi kỹ năng (Từ vựng v, Ngữ pháp g, Nghe l, Nói s, Kiểm tra t) 1 đường nhỏ SVG 1 màu (--pri, 2px) trên 14 ngày xong gần nhất, gạch ngang mốc 80%, điểm mới nhất + ▲▼ so với buổi trước, chạm/rê điểm hiện "N4: 80%". Dưới có <details> "📋 Bảng điểm từng ngày" (đủ các ngày, cột ✍️ lỗi viết), bấm 1 dòng mở lại buổi đó. Chỉ vẽ dữ liệu thật (ngày step ≥ 6). Test: s98.
- v1.41: 🗓️ LỘ TRÌNH THÁNG 2 (ngày 25–48, tuần 5–8, A2 → B1) trong data/plan2.ts: MONTH2 + PLAN = [...MONTH1, ...MONTH2] + MONTHS (thẻ tháng ở Coach). Mọi chỗ trước dùng MONTH1 (Coach, Home, DayLesson) giờ dùng PLAN. 17 bài ngữ pháp mới (grammarLessons + quizHelp + drills 46–62.json 20 câu/bài + nhóm "🚀 Tháng 2" trong Thư viện). Ngày ôn điểm yếu (PlanDay.weak: 31 = tháng 1, 43 = mọi bài, 47 = tháng 2): weakGram() chọn 3 bài điểm thấp nhất (P.drill×5, chưa luyện thì điểm g của buổi đó), resolveDay() gắn vào day.gram; DayLesson chốt danh sách vào DayRes.wg khi mở ngày (không đổi giữa buổi). Test: s99.
- v1.42: 🗣️ BƯỚC NÓI (DayLesson SpeakStep, từ stash speak-step-wip): khung trả lời A-R-E (Answer → Reason → Example) + gợi ý dùng ngữ pháp/từ hôm nay, 3 câu IELTS Speaking Part 1; AnswerCoach gửi `use` cho examiner (api/talk.ts trả band/tiêu chí/used_vi) → .ac-band; điểm Nói = 40% đọc theo + 60% band, lưu DayRes.sb. Drill: gõ nguyên câu đúng cũng được chấm đúng (bỏ gợi ý trong ngoặc như "(buy)" khi so).
- v1.43: ⚡ TẢI NHANH: App.tsx `lazyPage()`: mọi trang trừ Home chỉ tải khi mở (Suspense + LoadBar). Gói chính 1227 → 711 KB (gzip 416 → 249 KB); LCP trang chủ trên 4G chậm + CPU×4: 4,1 s → 2,5 s (đo bằng ~/.cache/ht-pw/s100.mjs). Phần lớn còn lại là motion + react-dom.
- v1.44: 🔒 KHOÁ NỘI DUNG THEO ĐĂNG NHẬP (user: "bắt buộc đăng nhập mới tải được bài học"):
  - Build: `tools/vaultPlugin.ts` (chỉ khi build, có CONTENT_SECRET || GEMINI_API_KEY; trên Vercel thiếu thì build lỗi) mã hoá 114 module nội dung (src/data/**, data/vocab, data/exams, grammarLessons, quizHelp): deflate-raw → AES-256-GCM → base64; module chỉ còn `await __open(...)` (top-level await → build.target es2022). Module có import()/import.meta (bank.ts, exam.ts) để nguyên. Dung lượng nén chỉ +4%. Thêm modulepreload cho boot chunk vào index.html.
  - Client: `src/main.tsx` (mới, nhỏ) → có chìa (localStorage 'ht.ck') thì import('./boot') ngay; chưa có → Cloud.start() chờ Firebase, đã đăng nhập thì xin chìa; không thì `components/LockGate.tsx` (nút Đăng nhập Google, © bản quyền). `src/boot.tsx` = main cũ. `lib/vault.ts`: __open (WebCrypto + DecompressionStream, máy cũ dùng fflate tải riêng), sai chìa → xoá + reload 1 lần (ht.ckfail). Đăng xuất → xoá chìa + reload. `Cloud.start()` tách khỏi `Cloud.init(hooks)` (init sau vẫn pull/changed nếu Firebase đã trả lời).
  - API: `GET /api/admin?ck` → chỉ người có vé Firebase hợp lệ, 30 lần/giờ/IP, no-store → {k = HMAC-SHA256(secret,'ht-content-v1') base64}. Đổi CONTENT_SECRET trên Vercel = đổi chìa (mọi người xin lại tự động).
  - Còn công khai: file ?url (ipa/dict/same/pronunciation.json), dict cho bookmarklet /tratu, tên bài ngữ pháp trong menu. Dev (`npm run dev`) và build không có secret: không khoá.
  - Test: s101 (khoá/sai chìa/đúng chìa), s104 (máy cũ không DecompressionStream), mọi script nhận env HT_CK; ~/.cache/ht-pw/run-all.sh chạy cả bộ.
- v1.45: 🔒 CHE NỘI DUNG GỌI API (user: "che và ẩn khi fetch hay post"): `api/_seal.ts` `sealed(handler)` bọc GET/POST của admin, assess, bank, check, chunk, exam, gen, ielts, talk, voice (feed/tts công khai để nguyên). Có header `x-seal: 1` → thân {s} AES-GCM giải mã trước khi vào handler; phản hồi JSON → deflate-raw + AES-GCM → {s, z:1} (audio để nguyên); sai/sửa dữ liệu → 400 bad_seal. Client: `aiFetch` (lib/ai.ts) dùng `seal/unseal` (lib/vault.ts) khi `canSeal()` (bản khoá + có chìa); đề trong kho (state/exam.ts) chuyển sang aiFetch. Chìa = chìa nội dung (`contentKeyBuf()` dùng chung với /api/admin?ck). Test: s105 (server), ~/.cache/ht-pw/seal-helper.mjs bọc page.route cho mọi test khi có HT_CK (s95 in sealedReq/plainLeak).
- v1.46: 📱 CÀI NHƯ APP: public/manifest.webmanifest (standalone, theme #060d24, icon 192/512 + maskable, shortcut Học hôm nay / Từ mới) + meta apple-mobile-web-app (status bar "black" để không đè tai thỏ). Không dùng service worker (tránh kẹt bản cũ khi deploy). Test: s106 (Page.getInstallabilityErrors = []).
- v1.47: 🎯 ÔN TẬP TẬP TRUNG (components/FocusReview.tsx, đầu trang 🔁 Ôn tập /on-tu): gom 3 nguồn lỗi — từ đến hạn (thẻ nhớ), lỗi Lộ trình 1-1 của MỌI buổi (planR[*].miss w/l/wr, `allMisses(P)`), Sổ lỗi sai (P.mist ok<3, nút Mở sổ → /ngu-phap/so-loi-sai). "▶ Ôn lỗi" = ≤7 câu trộn (3 từ, 2 nghe, 1 viết, 2 sổ lỗi) chạy bằng ReviewMistakes (giờ nhận `items/title/doneText/skipText/onResult`, `missItems(prev)` cho đầu buổi). Câu đúng → gạch: xoá khỏi miss mọi buổi / sổ lỗi ok+1. Test: s107.
- v1.48: 🧭 MENU GỌN (Drawer): 4 nhóm "Học mỗi ngày (Lộ trình 1-1, 🔁 Ôn tập mới thêm, Trang chính) · Học liệu (Từ vựng, Ngữ pháp, Phát âm) · Luyện & thi (Luyện tập, Đề IELTS, Thi IELTS) · Khác (Thói quen, Giải trí, Thành tựu, Kế hoạch tuần)". Đổi tên 'plan' "Lộ trình" → "Kế hoạch tuần" (khỏi nhầm với Lộ trình 1-1), Luyện tập 🎯 → 🏋️. Thanh dưới điện thoại giữ nguyên. Test: s108.
- v1.49: 🧹 DỌN CODE: không còn file nguồn nào bị bỏ rơi (kiểm bằng scratch script unref); xoá 47 luật CSS chết (35 class không dùng ở đâu, xác nhận không ghép tên động) bằng postcss, giữ các class ghép động (`t-*` IPA, `tone-*`, `tg-*`, `k-*`, `fx-*` thẻ hồ sơ, recharts). styles.css 133 → 130 KB.
- v1.50: 🏠 TRANG CHỦ GỌN (10.584 → 1.967 px trên điện thoại): nút chính hero = "▶ Học hôm nay: Ngày N · …" (Lộ trình 1-1, mở /hoc-kem?ngay=N; còn dở thì "Học tiếp hôm nay · bước x/6"), nút phụ "🔁 Ôn tập (số việc)" (allMisses + từ đến hạn). Bỏ ZeroCard + ReviewToday (xoá file). Giáo trình 12 tuần + "Các tuần tiếp theo" gói trong <details class="wk-all"> đóng sẵn, kèm nút Học tiếp bài cũ; tự mở khi app.scrollReq = 'wk-N' (đảo trên bản đồ, /tuan-N). PronTip bản compact. Ô mục học 3 cột nhỏ trên điện thoại, "Ôn từ" → "Ôn tập". Lời chào lần đầu nói về Lộ trình 1-1. Test: s110.
- v1.51: 🎯 CHUẨN IELTS CHẤM ĐIỂM: (1) api/assess.ts: prompt Writing/Speaking chấm MỖI TIÊU CHÍ là band NGUYÊN 0–9 (band descriptors chỉ có band nguyên; 0.5 chỉ ở điểm tổng) + `whole()` hậu kiểm ở server: làm tròn từng tiêu chí, overall = TB làm tròn 0.5. `pronBand` (lib/coach.ts) → 7/6/5/4/3. (2) Nói dài kiểu Part 2 tối đa đúng 2 phút (giám khảo dừng ở 2:00): TopicTalk C2 "2 phút", ghi âm TopicTalk/IeltsTest/Speak/Exam maxMs 120000.
- v1.52: Kỹ năng yếu tính cả buổi Lộ trình 1-1 (Nghe/Nói/Ngữ pháp/Viết) + nút "Học buổi hôm nay"; thống nhất tên mục: Luyện tập / Ôn tập / Kế hoạch tuần / Phát âm (IPA).
- v1.53: Âm thanh: ưu tiên Gemini cho mọi từ/câu (từ đơn: Gemini → Deepgram → ElevenLabs); bỏ đường "tin luôn" Deepgram từ đơn (đo được file im lặng "general", đọc lệch âm đầu) — mọi file đều qua máy nghe, file im lặng bị loại; Deepgram từ đơn gửi dạng "Word." (đúng 19/30 → 25/30); cache giọng v12 xoá file cũ lỗi. Cartesia hết lượt free (402).
- v1.54: Tải SẴN giọng cả buổi học ở nền (usePreloadAll trong useVoiceReady.ts): Lộ trình 1-1 bước Từ vựng (10 từ + 10 câu ví dụ) và bài Coach — tải lần lượt, chừa 1 lượt cho nút đang hiện → chỉ chờ từ đầu, các từ sau bấm nghe ngay.
- v1.55: Học xong buổi → PrepNext chọn sẵn 10 từ buổi sau (pickWords dùng chung, không trùng buổi này) + tải sẵn giọng → hôm sau vào học không phải chờ.
