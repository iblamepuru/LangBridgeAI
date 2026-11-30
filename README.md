# LangBridge AI

LangBridge AI helps Class 11 students understand physics in English, Tamil, or Hindi and practise explaining it in academic English. The responsive learning workspace brings transcript review, lessons, playback controls, and separate scores into one place.

![LangBridge AI home screen with the mint-green theme and learning and voice setup links](docs/screenshots/home.webp)

## Run locally

Install Docker Desktop with Compose v2, or Docker Engine with the Compose plugin. Extract `LangBridge-AI.zip` and open a terminal in the folder that contains `docker-compose.yml`.

```bash
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). Check the app and database at [http://localhost:3000/api/health](http://localhost:3000/api/health).

**Local Learning Mode** uses the bundled curriculum and assessment rules. It runs without an API key, an `.env` file, or a hosted language model. Docker Compose builds the frontend, serves it through FastAPI, and stores SQLite data in the `langbridge_data` volume. The first build downloads dependencies.

## What you can do

| Feature | How it works |
| --- | --- |
| **Multilingual physics lessons** | Choose English, Tamil, or Hindi for explanations. Ask in one language or use supported Tamil–English and Hindi–English phrasing. |
| **Nine Laws of Motion topics** | Practise Newton’s three laws, action and reaction forces, force, mass, acceleration, momentum, and inertia. Lessons link to OpenStax references. |
| **Dictate, type, or paste** | Optional Wispr Flow inserts text into the focused field. **Voice Setup** has Windows, Mac, iPhone, and Android instructions and a practice field. Set dictation language in Wispr Flow and explanation language in LangBridge. |
| **Confirm or correct your transcript** | Select **Review transcript**, edit the wording if needed, then select **Confirm and send**. Ctrl/Command + Enter advances each step. When a phrase such as “a four” may mean “force,” you can apply the suggestion and review again. |
| **Concept feedback** | A topic rubric awards points for evidence in your answer and shows missing ideas, misconceptions, and revision guidance. |
| **English practice** | Review a model answer and vocabulary, then submit your own English explanation. The separate English Expression score uses the confirmed text to assess vocabulary and sentence features. |
| **Listen or give commands** | Use play, pause/resume, replay, stop, and 0.75×–1.5× speed when your browser has a matching voice. Submit a command such as “Give another example,” “Speak slowly,” “Explain in Hindi,” or “Show my progress” through the same review step. |
| **Progress and draft recovery** | See topic scores, completed sessions, recent activity, and revision suggestions. An unsent draft stays in the browser when the connection drops. Reconnect to submit it. |

## Try the Newton’s third law lesson

Open **Learn**, choose **Tamil** under **Explanation language**, and use the four example buttons in order. Each example fills the editable transcript and goes through the same review and scoring process as typed or dictated text.

| Sample button | What you’ll see |
| --- | --- |
| **Tamil question** | A Tamil explanation and a follow-up about pushing against a wall. |
| **Partial answer** | 25/100 concept score for identifying opposite direction. The rubric points out missing ideas. |
| **Improved answer** | 50/100 concept score after adding equal force. Read the English model answer and key terms. |
| **English answer** | The complete sample earns 100/100 for the concept and 100/100 for English expression. Open **Progress** to find both scores. |

## Screenshots

The screenshots below show the running frontend and backend built from the supplied `LangBridge-AI.zip`. Lesson transcripts are sample inputs.

### Learning workspace

![The desktop Learn page with the editable transcript, sample buttons, lesson settings, playback controls, and score tiles](docs/screenshots/learning-workspace.webp)

### Transcript review

![A ready-to-confirm Tamil–English transcript with Edit transcript and Confirm and send buttons](docs/screenshots/transcript-review.webp)

<details>
<summary>See the Tamil and Hindi lessons and a suggested transcript correction</summary>

**Tamil · Newton’s third law**

![Tamil explanation with an example about pushing a wall and a follow-up question](docs/screenshots/tamil-lesson.webp)

**Hindi · Newton’s second law**

![Hindi explanation of the relationship between net force, mass, and acceleration](docs/screenshots/hindi-lesson.webp)

**Suggested transcript correction**

![The app asks whether “a four” means “force” and offers a Use suggested correction button](docs/screenshots/suggested-correction.webp)

</details>

### Concept and English feedback

**Concept rubric**

![Expanded rubric showing a 25 out of 100 concept score and evidence for opposite direction](docs/screenshots/concept-rubric.webp)

**English practice**

![English practice feedback showing the separate 100 out of 100 expression score and its criteria](docs/screenshots/english-practice.webp)

### Progress

![Progress page with topic scores, misconceptions, recommended revision, and recent activity](docs/screenshots/progress.webp)

### Voice Setup

![Wispr Flow setup with platform tabs, language tips, and the dictation test field](docs/screenshots/voice-setup.webp)

<details>
<summary>See the mobile layout and what happens when the connection drops</summary>

**Mobile transcript review**

![Phone-sized Learn page with transcript review and confirm controls](docs/screenshots/mobile.webp)

**Draft recovery**

![Offline notice with the transcript preserved and the send button disabled](docs/screenshots/offline-draft.webp)

</details>

<details>
<summary>See the two screenshots included in the original ZIP</summary>

![Original landing screenshot supplied in the ZIP](docs/landing.webp)

![Original learning screenshot supplied in the ZIP](docs/learning.webp)

</details>

## Project layout

| Path | Purpose |
| --- | --- |
| `frontend/src/` | React, TypeScript, Tailwind CSS, and Lucide. `App.tsx` handles navigation. `Learn.tsx`, `Progress.tsx`, and `Voice.tsx` implement the main screens. `speech.ts` uses the browser’s speech synthesis. |
| `backend/app/` | FastAPI routes, Pydantic schemas, curriculum matching, rubric scoring, and SQLite storage. |
| `backend/app/knowledge_base/laws_of_motion.json` | Lessons, examples, questions, rubrics, and source links for the nine topics. |
| `backend/tests/`, `frontend/tests/` | Backend tests and Chromium end-to-end checks. |
| `docs/` | Screenshots and build verification notes. |
| `Dockerfile`, `docker-compose.yml` | Multi-stage build and a single service on port 3000 with a persistent database volume. |

The frontend submits confirmed text to the same-origin FastAPI backend. A browser cookie identifies the anonymous profile. SQLite stores confirmed transcripts and scores, and request IDs keep retries from duplicating attempts. Browser storage holds unsent drafts and the session reference. LangBridge processes text and stores no raw audio. **Progress → Clear progress** asks for confirmation before deleting that browser’s learning history.

<details>
<summary>API routes</summary>

| Method and route | Purpose |
| --- | --- |
| `GET /api/health` | Check service and SQLite availability. |
| `GET /api/topics`, `GET /api/topics/{id}` | Load the topic catalogue and lesson detail. |
| `POST /api/session`, `GET /api/session/{id}` | Start or restore an anonymous learning session. |
| `POST /api/learn` | Request a lesson or submit a transcript command. |
| `POST /api/assess` | Score a concept answer and return rubric evidence. |
| `POST /api/english-practice` | Score English expression from the confirmed transcript. |
| `GET /api/progress`, `DELETE /api/progress` | View progress or clear it after confirmation. |

</details>

## Develop and test

Use Node.js 22 and Python 3.12 to match the Docker build. Build the frontend from the project root.

```bash
cd frontend
npm ci
npm run build
cd ..
```

From the project root, create a Python environment, run the backend tests, then serve the app.

```bash
python -m venv .venv
.venv/bin/python -m pip install -r backend/requirements-test.txt
cd backend
../.venv/bin/python -m pytest -q
cd ..
.venv/bin/python -m uvicorn app.main:app --app-dir backend --port 3000
```

On Windows, use `.venv\Scripts\python.exe` in place of `.venv/bin/python`. With the app running, open another terminal for the browser tests.

```bash
cd frontend
npx playwright install chromium
npm run test:browser
```

See the [build verification notes](docs/verification.md) for details from the supplied project.

## Scope and dependencies

- The lesson engine covers the included Laws of Motion topics. Treat rubric results as practice feedback.
- The English score reflects features in the transcript. Pronunciation, accent, and spoken fluency are outside its scope.
- Wispr Flow runs separately. Type or paste if dictation is unavailable. Voice playback depends on installed browser or system voices, and the written lesson remains available.
- SQLite progress belongs to the anonymous profile in the current browser. The Docker volume preserves records across restarts. Removing the volume deletes the stored records.

Source code is released under the [MIT License](LICENSE).
