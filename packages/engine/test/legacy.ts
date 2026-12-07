// Loads the two interpreter builds (ScopeSimAZ / ScopeSimEN) from the untouched legacy HTML
// and runs them in a VM context, so tests can compare the TS engine against the original.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import * as acorn from 'acorn';
import type { TextStep } from '../src/localize';

type LegacySim = { simulate(src: string, opts?: { strict?: boolean }): TextStep[] };

const html = readFileSync(fileURLToPath(new URL('../../../legacy/scope-sohbeti.html', import.meta.url)), 'utf8');
const engineScripts = [...html.matchAll(/<script>\n(\(function \(root\) \{[\s\S]*?)<\/script>/g)].map((m) => m[1]!);
if (engineScripts.length !== 2) throw new Error('expected 2 engine <script> blocks in legacy HTML, got ' + engineScripts.length);

const ctx: Record<string, unknown> = { acorn };
vm.createContext(ctx);
for (const code of engineScripts) vm.runInContext(code, ctx);

export const legacy = { az: ctx.ScopeSimAZ as LegacySim, en: ctx.ScopeSimEN as LegacySim };

/** Legacy text fragments intentionally replaced by the "compilation / execution" terminology. */
export const RENAMED: Record<'az' | 'en', [string, string][]> = {
  az: [
    ['çünki 2-ci keçid ümumiyyətlə başlamır', 'çünki icra mərhələsi ümumiyyətlə başlamır'],
    ['Dəyəri 2-ci keçiddə, bu sətrə', 'Dəyəri icra zamanı, bu sətrə'],
    ['2-ci keçid: Engine ↔ Scope Manager', 'İcra: Engine ↔ Scope Manager'],
    ['1-ci keçiddə artıq hazırlanıb', 'Kompilyasiya zamanı artıq hazırlanıb'],
  ],
  en: [
    ['because the second pass never starts', 'because execution never starts'],
    ['It gets its value in the second pass,', 'It gets its value during execution,'],
    ['Second pass: Engine ↔ Scope Manager', 'Execution: Engine ↔ Scope Manager'],
    ['in the first pass, nothing', 'during compilation, nothing'],
  ],
};

export function legacyRun(lang: 'az' | 'en', src: string, strict: boolean): TextStep[] {
  // Round-trip through JSON-like clone so steps are plain data (legacy objects come from another realm).
  const steps = structuredClone(legacy[lang].simulate(src, { strict }));
  for (const s of steps) for (const [from, to] of RENAMED[lang]) s.text = s.text.replace(from, to);
  return steps;
}
