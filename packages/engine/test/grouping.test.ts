import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { simulate } from '../src';
import { buildGroups } from '../src/grouping';
import { CORPUS } from './corpus';

// Oracle: the legacy UI's own buildGroups(), lifted out of the HTML and run on the same steps.
const html = readFileSync(fileURLToPath(new URL('../../../legacy/scope-sohbeti.html', import.meta.url)), 'utf8');
const fnSrc = html.match(/ {2}function buildGroups\(\) \{[\s\S]*?\n {2}\}\n/)![0];
function legacyGroups(steps: unknown[]) {
  const ctx: Record<string, unknown> = { steps };
  vm.createContext(ctx);
  vm.runInContext('var groups, groupOf, subs, subOf;\n' + fnSrc + 'buildGroups(); result = { groups, groupOf, subs, subOf };', ctx);
  return structuredClone(ctx.result);
}

describe('buildGroups', () => {
  for (const { name, code } of CORPUS) {
    it(`matches legacy: ${name}`, () => {
      const steps = simulate(code);
      expect(buildGroups(steps)).toEqual(legacyGroups(steps));
    });
  }
});
