import { describe, expect, it } from 'vitest';
import { localize, simulate } from '../src';
import { CORPUS } from './corpus';
import { legacy, legacyRun, RENAMED } from './legacy';

describe('parity with legacy/scope-sohbeti.html', () => {
  it('every terminology rename is exercised by the corpus', () => {
    for (const lang of ['az', 'en'] as const) {
      const texts = CORPUS.flatMap(({ code }) => legacy[lang].simulate(code).map((s) => s.text)).join('\n');
      for (const [from] of RENAMED[lang]) expect(texts).toContain(from);
    }
  });

  for (const { name, code } of CORPUS) {
    for (const lang of ['az', 'en'] as const) {
      for (const strict of [false, true]) {
        it(`${name} [${lang}${strict ? ', strict' : ''}]`, () => {
          expect(localize(simulate(code, { strict }), lang)).toEqual(legacyRun(lang, code, strict));
        });
      }
    }
  }
});
