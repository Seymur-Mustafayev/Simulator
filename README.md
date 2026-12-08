# Scope & Closures — practice, checker, tutor

Learning site for *You Don't Know JS: Scope & Closures* (ch. 1–2), built around the
"Scope söhbəti" simulator (`legacy/scope-sohbeti.html`). The interpreter is the ground truth:
answers are graded deterministically against its trace.

## Layout

```
legacy/            original single-file simulator (untouched, used as test oracle)
packages/engine    pure-TS interpreter (no DOM), message keys instead of baked-in text
content/           misconception taxonomy + question bank (JSON, zod)
apps/web           Vite + React + TS site; question types in src/question-types
apps/tutor-proxy   optional Claude tutor proxy (credentials stay server-side)
```

## Scripts

```
npm install
npm run check        # lint + typecheck + tests
npm run dev -w @scope/web   # http://localhost:5173
npm run e2e          # Playwright smoke + axe; starts the dev server if it isn't running
```

`npm run e2e` needs a browser: run `npx playwright install chromium` once, or use an installed
one with `PW_CHANNEL=msedge` (or `chrome`).

Pages: Home, Practice (`?q=id`), Review, Question bank (`/bank?type=&mc=&ch=` filters), Sandbox, Settings.

Optional AI tutor (Settings → AI tutor). The site works fully without it.

```
ant auth login   # or set ANTHROPIC_API_KEY
npm start -w @scope/tutor-proxy   # http://127.0.0.1:8787, Vite proxies /api/tutor to it
```

Proxy env: `PORT`, `HOST`, `ALLOWED_ORIGINS` (comma-separated, default `http://localhost:5173`).

### Deploy (Vercel)

`vercel.json` makes one Vercel project with two services: `web` (Vite static site, public at `/`,
with an `index.html` fallback for client routes) and `tutor-proxy` (Node function
`apps/tutor-proxy/src/handler.ts`, public at `/api/tutor` only). There are no service bindings:
the browser calls `/api/tutor` on the same domain, and the proxy calls only the Claude API.
Set `ANTHROPIC_API_KEY` in the Vercel project's environment variables. Without it, the tutor
answers "not connected" and the rest of the site works. `vercel dev` runs both services locally.

The sandbox accepts `?code=…&strict=1&step=N&mode=group|sub|step`, so any run can be linked to
an exact step; the feedback card's Replay button uses this.

## Decisions

- **npm workspaces**, no Turborepo/pnpm: three packages don't need a task runner, and npm ships with Node.
- **One engine, message keys as structured events.** The legacy file has two copies of the
  interpreter (AZ/EN) that differ only in text. The TS engine emits `{key, params}` per step;
  the same keys drive i18n *and* the graders (e.g. which bucket a SOURCE lookup resolved in),
  so there is no separate event system.
- **Legacy file as parity oracle.** Tests load the legacy `<script>` blocks in `node:vm` and compare
  every step (speaker, line, phase, ranges, bucket snapshots, rendered text) with the new engine.
- **Interpreter internals stay loosely typed.** `simulate.ts` walks raw acorn nodes and arbitrary JS
  values, so it uses `any` there (file-level lint exception); the public API (`Step`, `Msg`,
  `BucketSnap`, trace helpers) is strictly typed, and message params are type-checked per key.
- **acorn pinned to 8.12.1**, the version the legacy page loads from the CDN, so parse errors and
  locations match exactly.
- **Graders read the trace through `packages/engine/src/trace.ts`** (`consoleOutput`, `outcome`,
  `compilationPlan`, `lookups`) instead of parsing text.
- **Sandbox reuses the legacy CSS** for the conversation and buckets (`sandbox.css`) and the legacy
  palette as design tokens (CSS variables exposed to Tailwind v4 via `@theme inline`), so the look
  matches the original in both themes. Layout and new pages use Tailwind utilities.
- **No web fonts are loaded** (the legacy page used Google Fonts); the font stack falls back to system fonts.
- **Engine runs in a Web Worker** (`apps/web/src/lib/engineClient.ts`), a fresh worker per run,
  terminated after 4 s. The engine's own loop/step limits still apply inside it.
- **Grouping** (`by part` / `small parts`) lives in `packages/engine/src/grouping.ts`; its test runs the
  legacy UI's own `buildGroups()` from the HTML as the oracle.
- **Terminology:** "compilation" / "execution" (az: "kompilyasiya" / "icra") replace the legacy
  "1-ci / 2-ci keçid"; "elan", "istinad". These are the only intended text differences from legacy.
- **Question types are plugins** (`apps/web/src/question-types/registry.ts`): each is
  `{ schema (zod), View, grade, initial, complete }`. Graders are pure: `grade(question, answer, steps)`
  returns `{ correct, firstMistake, misconceptionIds, expectedTrace, userTrace }`, where `steps` is the
  engine trace. Answers are derived from the engine, never typed into the content by hand, except
  `predict-output.expected`, which is kept as an authored check that the engine and the book agree.
- **Misconception diagnosis** comes from the shape of the mistake, not from free text:
  predict-output picks multiple choice and each distractor names its misconceptions; bucket-map
  diagnoses each extra/missing name (var in a block bucket, let left out, assigned-only name, …);
  lookup-trace diagnoses each wrong row (wrong role, TDZ, accidental global, a bucket on the lexical
  chain vs. one that is only on the call stack). With no specific signal, the question's own
  `misconceptionIds` are used.
- **Bucket choices for lookups use runtime buckets** (`I0`, `I1`… as alive when the Scope Manager
  answers), so "the caller's bucket" is a real, pickable wrong answer.
- **The question bank is a test.** `apps/web/src/content/bank.test.ts` parses every question,
  runs it through the engine (no Unsupported/limit/syntax errors), and checks the expected answer
  grades as correct. The zod record over the misconception enum makes the taxonomy exhaustive.
- **Step-order (type 4)** grades a sequence of event tokens (`source:x`, `target:x`, `out:…`, `err:…`)
  with an LCS diff, so each card is marked ok / missing / extra / out of place. A SOURCE and TARGET
  swapped next to each other is diagnosed as target-vs-source.
- **Spot-the-error (type 5)** asks for the error kind and the line only (not the exact fragment).
  Each question maps the wrong kinds to misconceptions (`kindMisconceptions`).
- **Complete-the-conversation (type 7)** blanks the Scope Manager's real replies to lookups. The
  options are the distinct real replies plus authored distractor lines. Picking another blank's
  real reply is diagnosed like a wrong lookup-trace row.
- **Hint ladder:** two hints, then "show the answer". This fills in the type's `solution` and grades
  it, marked as revealed. The hint count is shown on the feedback card; M6 will persist it.
- **Feedback card:** your answer vs. the correct one (each type's `describe` writes it in the
  learner's language), the misconceptions with why and a metaphor, the question's explanation,
  **Replay** (opens `/sandbox?code=…&step=<first mistake step>&mode=sub`), and a follow-up question:
  the next one in the bank that shares a misconception.
- **Write-code (type 6) runs learner code only in `apps/web/src/lib/codeRunner.worker.ts`.** That is
  the one place `new Function` is allowed (an eslint-disable with the reason). There is a fresh worker
  per test run and a 2 s timeout that ends with `worker.terminate()`, so infinite loops end as
  `Timeout`. Before any learner code runs, the worker removes `fetch`, `XMLHttpRequest`,
  `WebSocket`, `EventSource`, `importScripts`, nested workers, `indexedDB`, `caches`,
  `BroadcastChannel` and its own `postMessage` and `close`. Workers have no DOM, cookies or
  localStorage anyway. `console` and `setTimeout` are passed in as captured fakes; the run ends
  when no timers are left.
- **Write-code expected outputs come from the engine running the reference `solution`**, plus each
  test's snippet appended. Any code with the same output passes. The bank test runs every solution
  in both the engine and real JS (`codeRunnerCore`) and requires identical output. It also checks
  that the starter code fails, so no task is solved before the learner starts.
- **Write-code grading stays pure:** the view runs the tests and stores the outputs in the answer
  (tagged with the code they ran for), and the grader only compares. Editing the code makes the
  runs stale, so "Check" needs a fresh run.
- **Progress** (`apps/web/src/progress/`): the pure model (`model.ts`) is separate from storage.
  `ProgressRepository` is the one seam; `LocalProgressRepository` uses localStorage (`scope-progress`),
  validates with zod and falls back to empty progress on corrupt data or an unknown `version`.
  A backend is a new repository.
- **Spaced repetition = Leitner boxes 1–5**, due again after 1/2/4/8/16 days. A clean answer moves
  up a box; a correct answer with hints stays in its box; a wrong or revealed answer goes back to
  box 1. Only the first verdict per visit counts, so "try again" is practice and not a promotion.
- **Practice picks the next question:** a due card first (most overdue), else an unseen question
  on the weakest misconception, else the card that is due soonest. `?q=id` still opens a specific one.
- **Mastery per misconception** is a moving average (rate 0.3): clean = 1, with hints = 0.5,
  wrong/revealed = 0. A misconception diagnosed from a wrong answer moves toward 0.
- **Streak** counts consecutive local calendar days with at least one answer, and shows 0 once a
  day is missed.
- **Tutor proxy on `node:http`**, not Hono: one POST route doesn't need a framework. Credentials
  are read only by the server (`new Anthropic()`), never shipped to the browser.
- **Tutor model** `claude-opus-5-5`, effort `low` (short Socratic replies). Server-side fallback
  is on (`fallbacks: "default"`): if the model declines, the API retries on a fallback model
  instead of failing; a real refusal still gets a fixed Azerbaijani reply.
- **No answer on the first try:** on attempt 1 the proxy leaves the correct answer and the
  explanation out of the prompt entirely, so the model can't leak it; later attempts include them
  with an instruction to guide, not dictate. The question context is marked as data, not instructions.
- **Abuse limits:** zod-validated, size-capped body (32 KB), JSON only, Origin allow-list,
  30 req/hour per IP and 300/hour total. Missing credentials → 503, which the panel shows as
  "not connected".
- **Plain `fetch`** in the tutor panel instead of TanStack Query: one mutation with no caching.
  Nothing is sent while the toggle is off (the panel isn't rendered).
- **Route-level code splitting** (react-router `lazy`): CodeMirror and the question views load only
  on Practice/Sandbox. The main chunk still holds the engine + acorn (~200 kB gzip) because Home
  and the question bank need them; not worth more work for a learning site.
- **Contrast fixes from axe:** syntax strings/numbers have their own darker light-mode tokens
  (`--syn-str`, `--syn-num`) so the bucket palette stays as it was; bucket names mix their colour
  toward the text colour; the faded past messages in the conversation are no longer faded
  (0.72 opacity fell to ~2.7:1); tokens inside the yellow fragment highlight are forced dark.
- **e2e scope:** one smoke path per page, one question of each type through the hint ladder,
  a real right and wrong answer, Replay into the sandbox, the language switch, and axe (WCAG 2.2 AA)
  on every page plus the feedback card and a sandbox run in light and dark.
- **Engine timeout 10 s** (was 4 s): the engine caps its own steps and loops, so the timeout only
  catches a hung worker; 4 s was too tight for loading the worker on a slow or busy machine.
- **Vercel services:** the proxy's handler is a plain `(req, res)` export, which Vercel runs as a function
  and `server.ts` wraps for local runs. The site's own origin is always allowed (Origin host =
  request host), so no per-deployment `ALLOWED_ORIGINS` is needed. Behind Vercel, the client IP
  for rate limiting comes from `x-forwarded-for`. Rate limits are per function instance.
