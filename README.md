# Scope & Closures — practice, checker, tutor

Learning site for *You Don't Know JS: Scope & Closures* (ch. 1–2), built around the
"Scope söhbəti" simulator (`legacy/scope-sohbeti.html`). The interpreter is the ground truth:
answers are graded deterministically against its trace.

## Layout

```
legacy/            original single-file simulator (untouched, used as test oracle)
packages/engine    pure-TS interpreter (no DOM), message keys instead of baked-in text
content/questions  question bank (JSON, validated with zod)          [M3]
apps/web           Vite + React + TS site                             [M2]
apps/tutor-proxy   optional Claude tutor proxy (API key server-side)  [M7]
```

## Scripts

```
npm install
npm run check        # lint + typecheck + tests
npm run dev -w @scope/web   # http://localhost:5173
```

The sandbox accepts `?code=…&strict=1&step=N&mode=group|sub|step`, so any run can be linked to
an exact step (the Replay button of the feedback card will use this).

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
