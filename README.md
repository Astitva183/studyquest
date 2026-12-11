# StudyQuest

**Turn your syllabus into an RPG.** StudyQuest is a gamified exam-prep web app built by Team Super Code.

> Passive traditional studying lacks the exciting feedback of games, causing student boredom, weak memory retention, and severe exam stress.

Paste your notes or upload a PDF, set your exam date, and an AI draws your syllabus as a hand-drawn quest map:

- **Worlds and boss nodes:** every topic is a boss, and the exam is the castle at the end of the trail.
- **Picture flashcards** with 3D flips, swipe and a "tough card" flag.
- **XP quiz battles:** boss HP, combos up to ×2, damage numbers, and missed questions coming back at the end of the fight.
- **Redemption rounds:** topics under 60% accuracy are marked weak and pay 1.5× XP to win back.
- **Spaced review patrols** after 1, 3 and 7 days, plus daily quests sized to the days left before the exam.
- **AI co-pilot:** Socratic hints that cost XP and never give away the answer. It runs on Claude, Gemini or DeepSeek, and falls back to a no-key demo mode.
- **Levels, ranks, streaks and trophies.**

**Stack:** React 19 + Vite + Tailwind 4 + Motion · Node.js + Express 5 · PostgreSQL via Drizzle (embedded PGlite by default) · Claude / Gemini / DeepSeek.

The pitch decks are in [`docs/`](docs/).

## Run it

```bash
npm install
cp .env.example server/.env      # optional: add AI keys
npm run dev                      # API on :4000 + game on http://localhost:5173
npm test                         # 57 backend tests (engine, API, AI)
npm run build                    # typecheck + production build of the client
npm run ai:check                 # one quest + one hint per configured AI provider (uses your keys)
```

Open http://localhost:5173, press **Play as a guest**, then **Try the Cell Biology demo** for the quickest tour.

### On Windows

No Docker or WSL is needed. It runs natively on Windows 10/11.

1. Install **Node.js 22 LTS or newer** from https://nodejs.org (the default installer options are fine), and **Git** from https://git-scm.com.
2. In PowerShell:
   ```powershell
   git clone https://github.com/Astitva183/studyquest.git
   cd studyquest
   npm install
   Copy-Item .env.example server\.env   # optional: add AI keys
   npm run dev
   ```
3. Open http://localhost:5173. If Windows Firewall asks about Node.js, "Private networks" is enough.

- **Database:** embedded Postgres (PGlite) in `server/.data/` by default. To use a real Postgres instead,
  `docker compose up -d` and set `DATABASE_URL=postgres://studyquest:studyquest@localhost:5432/studyquest`.
- **AI:** any of `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `DEEPSEEK_API_KEY`. With none, demo mode serves a built-in Cell Biology quest
  and rule-based hints. If a provider fails, the next configured one is tried, then demo mode.
- **Game rules** live in `shared/src/rules.ts`; the engine is `server/src/engine/rules.ts`.

## Layout

```
shared/src/rules.ts        tunable numbers (XP, HP, hint cost, review days, trophies)
server/src/engine/         pure game rules (unit-tested)
server/src/services/       quest/map, daily quests, battles, cards, hints, profile
server/src/ai/             provider interface, Claude / Gemini / DeepSeek / demo, prompts, validation
server/src/routes/         Express routes (auth, game)
server/src/db/             Drizzle schema + PGlite/pg client; migrations in server/drizzle/
client/src/screens/        Title, Setup, Quest log, Map, Flashcards, Battle, Trophies, Settings
client/src/map/            hand-drawn SVG quest map (procedural islands, trail, fog, nodes)
client/src/components/     HUD shell, XP bar, seals, particle bursts, celebrations, toasts
client/src/lib/            Web Audio sound effects, zustand store, icons
```

## Controls

- **Battle:** 1–4 (or A–D) to answer, Enter for the next question, H to open the co-pilot.
- **Flashcards:** Space to turn a card over, ← → to move, T to mark a card as tough; swipe on touch screens.
- Sound can be muted from the speaker icon in the top bar. Animations respect the system's reduced-motion setting.

## API

All under `/api`. The session is an httpOnly cookie (`Authorization: Bearer` also works). Errors are `{ error: { code, message } }`.

| Method & path | What it does |
|---|---|
| `POST /auth/register` `{name,email,password}` | Create an account |
| `POST /auth/login` `{email,password}` | Log in |
| `POST /auth/guest` `{name?}` | One-click guest play |
| `POST /auth/claim` `{email,password}` | Turn a guest save into an account |
| `POST /auth/logout`, `GET /auth/me` | Session |
| `POST /quests` JSON or multipart `{subject?, examDate, notes?, demo?, file?}` | Build a quest map (AI or demo) from notes/PDF |
| `GET /quests`, `GET /map` | Quest list; current map with node states, readiness, countdown |
| `GET /today` | Daily quest, redemption rounds, review patrols, daily streak |
| `GET /topics/:id/cards` | Flashcards for an open topic |
| `POST /cards/:id/seen`, `POST /cards/:id/tough` `{tough}` | +2 XP per new card (max 20/topic); flag tough cards |
| `POST /topics/:id/questions/generate` `{count?}` | AI writes more questions for a topic |
| `POST /battles` `{kind: boss\|redemption\|review\|final, topicId?}` | Start a fight |
| `GET /battles/active`, `GET /battles/:id` | Battle state + current question (no answer) |
| `POST /battles/:id/answer` `{questionId, choice}` | Score: XP, damage, combo, level-up, trophies, daily bonus |
| `POST /battles/:id/hint` `{message?}` | Buy the next hint tier (−20 XP, max 3) |
| `POST /battles/:id/retreat` | Leave the fight (XP kept) |
| `GET /profile` | Stats, XP per day (14 days), per-topic accuracy, trophies |
| `GET /ai/providers`, `PATCH /settings` `{aiProvider?, name?}` | Pick the AI co-pilot |
