import type { Catalog } from './catalog';
import type { Fmt } from './az';
import type { Msg } from '../types';

const COLOR: Record<string, string> = {
  red: 'red', blue: 'blue', green: 'green', orange: 'orange', purple: 'purple', brown: 'brown',
};
const KIND_TEXT: Record<string, string> = {
  var: 'var', let: 'let', const: 'const', function: 'function', param: 'parameter', class: 'class',
};
const hoistTail = (items: Msg[], f: Fmt) => items.map(f).join(', ');
const notIn = (path: Msg[], f: Fmt) => path.map((r, i) => (i ? 'not in ' : 'Not in ') + f(r)).join(' → ');

export const en: Catalog = {
  raw: (p) => p.text,

  'label.global': () => 'global',
  'label.fn': (p) => p.name + ' function',
  'label.arrowFn': () => 'arrow function',
  'label.anonFn': () => 'anonymous function',
  'label.block': () => 'block',
  'label.loopBody': () => 'loop body',
  'label.forLoop': () => 'for loop',
  'label.forOf': () => 'for...of loop',
  'label.forIn': () => 'for...in loop',
  'label.ifBlock': () => 'if block',
  'label.elseBlock': () => 'else block',
  'ref.bucket': (p, f) => p.emoji + ' ' + f(p.label) + (p.n !== null ? ' #' + p.n : ''),
  'ref.name': (p, f) => f(p.label) + (p.n !== null ? ' #' + p.n : ''),
  'chain.found': (p, f) =>
    p.path.length === 1
      ? 'Found it in the ' + f(p.found) + ' bucket'
      : notIn(p.path.slice(0, -1), f) + ' → found it in ' + f(p.found),
  'chain.miss': (p, f) => notIn(p.path, f),
  'hoist.var': (p) => '`' + p.name + '` = undefined',
  'hoist.fn': (p) => '`' + p.name + '` = ƒ',
  'hoist.locked': (p) => '`' + p.name + '` 🔒',

  'syntax.redeclared': (p) =>
    '`' + p.name + '` is already declared in this bucket. let/const do not allow redeclaration in the same bucket.',
  'syntax.argClash': () => 'a duplicate parameter name. Strict mode does not allow it.',
  'syntax.unexpectedToken': () => 'this symbol was not expected here.',
  'syntax.unterminatedString': () => 'a string was never closed, a quote is missing.',
  'syntax.unexpectedChar': () => 'an unknown character.',
  'syntax.rvalue': () => 'you cannot assign a value to this expression.',
  'syntax.withStrict': () => 'with is forbidden in strict mode.',
  'syntax.reserved': () => 'a reserved word cannot be used as a variable name.',
  'syntax.unexpectedEnd': () => 'the code ends too early, probably a bracket is not closed.',

  'compiler.hello': () =>
    'Hi, Scope Manager! I am starting to read the code: first I tokenize it, then I build the AST. No line gets executed in this phase.',
  'compiler.syntaxError': (p, f) =>
    'I found a SyntaxError (line ' + p.line + '): ' + p.message + '.' + (p.hint ? ' In other words: ' + f(p.hint) : ''),
  'compiler.syntaxAbort': () =>
    'The code is invalid, so I will not hand it to Engine. Note: even the lines before the error will not run, because execution never starts.',
  'compiler.param': (p, f) => 'I found the parameter `' + p.name + '` for the ' + f(p.where) + ' bucket (line ' + p.line + ').',
  'sm.paramNoted': () => 'Noted. The parameter gets its value when the function is called.',
  'compiler.decl': (p, f) =>
    'I found a ' + KIND_TEXT[p.declKind] + ' declaration for `' + p.name + '` in the ' + f(p.where) + ' bucket (line ' + p.line + '). Have you heard of it?',
  'sm.decl.varExists': (p) =>
    'Yes, `' + p.name + '` already exists. var allows redeclaration, so I will not create a new one: both are the SAME variable.',
  'sm.decl.fnOverride': () => 'Yes, that name already exists. The function declaration wins, I set its value to the function.',
  'sm.decl.varNew': () => 'No. Creating it. Since it is a var, its initial value is `undefined`.',
  'sm.decl.fnNew': () =>
    'No. Creating it, and I set its value to the function right away. That is why you can call this function before its declaration (hoisting).',
  'sm.decl.lockedNew': (p) =>
    'No. Creating it, but since it is a ' + p.declKind + ', I keep it locked (TDZ). It gets its value during execution, when execution reaches this line.',
  'compiler.newScope': (p, f) => 'A new bucket starts here: ' + f(p.label) + ' (line ' + p.line + ').',
  'sm.scopeOpened': (p, f) =>
    'I opened the ' + p.emoji + ' ' + COLOR[p.color] + ' bucket. Its parent is the ' + f(p.parent) + ' bucket, because this code is written inside it.',
  'compiler.planReady': (p, f) =>
    'The plan for the ' + f(p.bucket) + ' bucket is ready. This bucket is not real yet: it will be created fresh every time the function is called.',
  'compiler.astReady': () =>
    'The syntax is valid and the AST is ready. Now I am planning the buckets: which name belongs to which bucket.',
  'sm.globalReady': (p, f) => 'The ' + f(p.bucket) + ' bucket, the global scope, is ready. Tell me whenever you find a declaration.',
  'compiler.planDone': () =>
    'The plan is done: every bucket and every name is known. No value has been computed yet. Handing the code over to Engine.',

  'divider.execution': () => 'Execution: Engine ↔ Scope Manager',
  'divider.timers': () => 'Event loop: the main code is done, timers fire',
  'sm.welcome': (p, f) =>
    'Welcome, Engine! I prepared the 🔴 global bucket from the plan' + (p.items.length ? ': ' + hoistTail(p.items, f) + '.' : '. It is empty.'),
  'engine.strictOn': () => 'Strict mode is on: assigning to an undeclared variable will throw an error.',
  'console.out': (p) => p.text,
  'engine.setTimeout': (p) =>
    'setTimeout: handing the callback to a ' + p.ms + ' ms timer. It will not run now, only after all the code has finished.',
  'engine.source.ask': (p) => 'I need `' + p.name + '`. Looking it up as a SOURCE: I will read its value.',
  'sm.source.tdz': (p, f) => f(p.chain) + ', but it is locked (TDZ): its declaration line has not run yet.',
  'sm.source.found': (p, f) => f(p.chain) + '. Its value: ' + p.value,
  'sm.source.builtin': (p) => 'Not in any bucket, but `' + p.name + '` is a built-in (global) JavaScript object. Here you go.',
  'sm.source.miss': (p, f) => f(p.chain) + '. I have never heard of this name.',
  'engine.target.ask': (p) => 'I am going to assign to `' + p.name + '`. Looking it up as a TARGET.',
  'sm.target.found': (p, f) => f(p.chain) + '.',
  'sm.target.strictMiss': (p, f) => f(p.chain) + '. We are in strict mode, so I will not create a new variable.',
  'sm.target.accidentalGlobal': (p, f) =>
    f(p.chain) +
    '. This is sloppy (non-strict) mode, so I create a NEW variable in the 🔴 global bucket. That is an accidental global, usually caused by a typo.',
  'sm.constAssign': (p) => '`' + p.name + '` is a const, it cannot be reassigned.',
  'engine.assigned': (p) => (p.unlocked ? 'Unlocked: ' : 'Assigned ') + '`' + p.name + '` = ' + p.value,
  'sm.retained': (p, f) =>
    'I am NOT removing the ' + f(p.bucket) + ' bucket: a function still holds on to it (closure). Its variables stay alive.',
  'sm.released': (p, f) => 'Nobody needs the ' + f(p.bucket) + ' bucket anymore, removing it.',
  'engine.makeClosure': (p, f) =>
    'Creating a new function value' + (p.name ? ' (`' + p.name + '`)' : '') + '. It remembers the ' + f(p.bucket) +
    ' bucket where it was created: wherever it is called later, it will look up variables FROM THERE.',
  'engine.call': (p) => 'Calling the function `' + p.name + '`.',
  'sm.callBucket': (p, f) =>
    'Opening a new bucket for it: ' + f(p.bucket) + '. Its parent is ' + f(p.parent) + ', where the function was WRITTEN' +
    (p.caller ? ', not ' + f(p.caller) + ', where it was called from (lexical scope)' : '') + '.',
  'sm.hoisted': (p, f) => 'Following the plan, I pre-filled the bucket (hoisting): ' + hoistTail(p.items, f) + '.',
  'engine.returns': (p) => '`' + p.name + '` finished and returns ' + p.value + '.',
  'engine.typeof.ask': (p) => 'typeof `' + p.name + '`: looking it up as a SOURCE.',
  'sm.typeof.undeclared': (p, f) =>
    f(p.chain) + '. No such name exists (undeclared). But typeof is special: it does not throw, it returns "undefined".',
  'engine.update': (p) =>
    'Reading the current value of `' + p.name + '` (' + p.value + '), ' + (p.inc ? 'adding 1' : 'subtracting 1') +
    ' and writing it back. Here `' + p.name + '` is both a SOURCE and a TARGET.',
  'engine.propUpdate': (p) => p.target + ' = ' + p.value + ' assigned (an object property, not a variable in a bucket).',
  'engine.compound': (p) =>
    'Also reading the current value of `' + p.name + '`: ' + p.value + '. Here `' + p.name + '` is both a SOURCE and a TARGET.',
  'engine.propAssign': (p) =>
    p.target + ' = ' + p.value + ' assigned. This is an object property, not a variable in a bucket, so I do not need Scope Manager.',
  'engine.param': (p) => 'Parameter `' + p.name + '` = ' + p.value + ' (implicit assignment, TARGET).',
  'sm.blockStart': (p, f) =>
    'A block starts: opening a new bucket, ' + f(p.bucket) + '.' + (p.items.length ? ' Pre-filled with: ' + hoistTail(p.items, f) + '.' : ''),
  'engine.varNoInit': (p) =>
    '`' + p.names + '` has no initial value. As a var it is already undefined from hoisting, nothing to do.',
  'sm.loopStart': (p, f) => 'The loop starts: opening a new bucket for the let variable, ' + f(p.bucket) + '.',
  'sm.loopNext': (p, f) =>
    'A new bucket for the next iteration: ' + f(p.bucket) + '. let creates a fresh variable on every iteration, and the current values are copied into it.',
  'sm.iteration': (p, f) => 'Iteration ' + p.i + ': opening a new bucket, ' + f(p.bucket) + '.',
  'engine.fnDecl': (p) =>
    '`' + p.name + '` is a function declaration. It was already prepared during compilation, nothing to do here.',
  'engine.directive': (p) => '"' + p.directive + '" is a directive, skipping it.',
  'engine.condition': (p) =>
    'The condition is ' + (p.value ? 'true.' : 'false' + (p.hasElse ? ', going to the else branch.' : ', skipping the block.')),
  'engine.timerFired': (p) => p.ms + ' ms passed, the timer fired. Calling the callback.',
  'engine.done': () => 'The code finished without errors.',
  'engine.tooManySteps': (p) =>
    'Too many steps (' + p.max + '+), maybe there is an infinite loop. The simulation stopped here.',
  'engine.stopped': (p, f) => f(p.message) + '. The simulation stopped here.',
  'engine.uncaught': (p, f) => 'Uncaught ' + p.errorKind + ': ' + f(p.message).replace(/\.$/, '') + '. The program stopped here.',
  'engine.misplacedJump': () => 'return/break/continue is in the wrong place.',
  'engine.internalError': (p) => 'Unexpected simulator error: ' + p.message,

  'err.setTimeoutFn': () => 'setTimeout needs a function',
  'err.unsupportedOp': (p) => 'The simulator does not support this operator: ' + p.op,
  'err.unsupportedExpr': () => 'The simulator does not support this expression',
  'err.unsupportedPattern': (p) => 'The simulator does not support this pattern: ' + p.type,
  'err.newBuiltinOnly': () => 'The simulator only supports new with built-in constructors',
  'err.unsupportedSyntax': (p) => 'The simulator does not support this syntax yet: ' + p.type,
  'err.loopLimit': (p) => 'The loop ran more than ' + p.max + ' times',
};
