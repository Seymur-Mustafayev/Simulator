import { describe, expect, it } from 'vitest';
import { runCode, show } from './codeRunnerCore';

describe('code runner core', () => {
  it('formats values like the engine console', () => {
    expect(show([1, 'a', { x: 1 }])).toBe("[1, 'a', {x: 1}]");
    expect(show(function f() {})).toBe('ƒ f()');
  });

  it('captures console output and ends with the uncaught error kind', async () => {
    expect(await runCode("console.log('a', 1);\nconsole.log(x);\nlet x = 1;", false)).toBe('a 1\nReferenceError');
  });

  it('runs timers in order and waits for them', async () => {
    expect(await runCode('for (var i = 0; i < 3; i++) setTimeout(function () { console.log(i); }, 0);\nconsole.log("sync");', false)).toBe('sync\n3\n3\n3');
  });

  it('an error inside a timer stops the run', async () => {
    expect(await runCode('setTimeout(() => { console.log(1); null.x; console.log(2); }, 0);', false)).toBe('1\nTypeError');
  });

  it('strict mode turns accidental globals into ReferenceError; syntax errors are reported', async () => {
    expect(await runCode('function f() { zz9 = 1; }\nf();', true)).toBe('ReferenceError');
    expect(await runCode('let = ;', false)).toBe('SyntaxError');
  });
});
