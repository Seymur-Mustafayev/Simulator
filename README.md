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
```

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
- **Terminology:** "compilation" / "execution" (az: "kompilyasiya" / "icra") replace the legacy
  "1-ci / 2-ci keçid"; "elan", "istinad". These are the only intended text differences from legacy.
