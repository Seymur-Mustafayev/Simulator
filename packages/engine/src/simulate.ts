/* eslint-disable @typescript-eslint/no-explicit-any -- the interpreter walks raw acorn ESTree nodes and JS values of any shape */
// Ported from legacy/scope-sohbeti.html (ScopeSimAZ). Logic is kept line-for-line; every text is a Msg.
import * as acorn from 'acorn';
import { msg } from './messages/catalog';
import type { BucketSnap, ColorKey, DeclKind, Msg, Range, SimulateOptions, Speaker, Step, StepKind } from './types';

interface Color { key: ColorKey; emoji: string }
const COLORS: Color[] = [
  { key: 'red', emoji: '🔴' },
  { key: 'blue', emoji: '🔵' },
  { key: 'green', emoji: '🟢' },
  { key: 'orange', emoji: '🟠' },
  { key: 'purple', emoji: '🟣' },
  { key: 'brown', emoji: '🟤' },
];
export const LOOP_MAX = 60;
export const MAX_STEPS = 900;
const MAX_CALL_DEPTH = 40;

class SimError {
  constructor(public kind: string, public message: Msg, public line: number) {}
}
class ReturnSignal { constructor(public value: unknown) {} }
class BreakSignal { value?: unknown }
class ContinueSignal { value?: unknown }
class StopSignal {}
const CHAIN = { chain: true };

interface Lex { id: number; kind: 'global' | 'function' | 'block'; label: Msg; parent: Lex | null; node: any; color: Color; decls: Decl[] }
interface Decl { name: string; kind: DeclKind; line: number; node?: any }
interface Binding { kind: DeclKind; value: unknown; init: boolean }
interface Inst { id: string; lex: Lex; n: number; parent: Inst | null; vars: Map<string, Binding>; strict: boolean; alive: boolean; retained: boolean; thisVal?: unknown }
class Closure { constructor(public node: any, public scope: Inst, public name: string) {} }

const raw = (text: string) => msg('raw', { text });

function translateSyntax(m: string): Msg | null {
  const r = m.match(/Identifier '(.+)' has already been declared/);
  if (r) return msg('syntax.redeclared', { name: r[1] ?? '' });
  if (/Argument name clash/.test(m)) return msg('syntax.argClash');
  if (/Unexpected token/.test(m)) return msg('syntax.unexpectedToken');
  if (/Unterminated string/.test(m)) return msg('syntax.unterminatedString');
  if (/Unexpected character/.test(m)) return msg('syntax.unexpectedChar');
  if (/Assigning to rvalue/.test(m)) return msg('syntax.rvalue');
  if (/'with' in strict mode/.test(m)) return msg('syntax.withStrict');
  if (/reserved word/.test(m)) return msg('syntax.reserved');
  if (/Unexpected end of input/.test(m)) return msg('syntax.unexpectedEnd');
  return null;
}

export function simulate(src: string, opts: SimulateOptions = {}): Step[] {
  const steps: Step[] = [];
  let section = 'intro', secStart: number | null = null, secEnd: number | null = null, sub = 0, subLine: number | null = null;
  let hl: Range | null = null, subHl: Range | null = null;
  function bump(l: number) { sub++; subLine = l; subHl = hl; }
  function rng(n: any): Range | null {
    if (!n || !n.loc) return null;
    const st = n.loc.start;
    let e = n.loc.end, b: any = null;
    switch (n.type) {
      case 'ForStatement': case 'ForOfStatement': case 'ForInStatement': case 'WhileStatement':
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': b = n.body; break;
      case 'IfStatement': b = n.consequent; break;
      case 'BlockStatement': e = { line: st.line, column: st.column + 1 }; break;
    }
    if (b && b.type === 'BlockStatement') e = b.loc.start;
    return { a: st.line, b: st.column, c: e.line, d: e.column };
  }
  let phase: 1 | 2 = 1;
  let lastLine = 1;
  let snapshot: () => BucketSnap[] = () => [];

  function push(speaker: Speaker, m: Msg, line?: number, kind?: StepKind) {
    if (line) lastLine = line;
    steps.push({ speaker, msg: m, line: line || lastLine, kind: kind || null, phase, section, secStart, secEnd, sub, subLine, hl, shl: subHl, buckets: snapshot() });
    if (steps.length > MAX_STEPS) throw new StopSignal();
  }
  function divider(m: Msg) {
    steps.push({ speaker: 'divider', msg: m, line: lastLine, phase, section, secStart, secEnd, sub, subLine, hl, shl: subHl, buckets: snapshot() });
  }
  function L(n: any): number { return n && n.loc ? n.loc.start.line : lastLine; }

  // ---------------- Parse ----------------
  let strictGlobal = !!opts.strict;
  push('Compiler', msg('compiler.hello'), 1);
  let ast: any;
  try {
    ast = acorn.parse(src, { ecmaVersion: 2022, sourceType: strictGlobal ? 'module' : 'script', locations: true });
  } catch (e: any) {
    const eline = e.loc ? e.loc.line : 1;
    const hint = translateSyntax(e.message || '');
    push('Compiler', msg('compiler.syntaxError', { line: eline, message: String(e.message).replace(/\s*\(\d+:\d+\)$/, ''), hint }), eline, 'error');
    push('Compiler', msg('compiler.syntaxAbort'), eline, 'error');
    return steps;
  }
  if (ast.body[0] && ast.body[0].directive === 'use strict') strictGlobal = true;

  // ---------------- Compilation: Compiler <-> Scope Manager ----------------
  const lexScopes: Lex[] = [];
  const nodeLex = new Map<any, Lex>();
  let colorCounter = 0;

  function newLex(kind: Lex['kind'], label: Msg, parent: Lex | null, node: any): Lex {
    const color = kind === 'global' ? COLORS[0]! : COLORS[1 + (colorCounter++ % (COLORS.length - 1))]!;
    const lex: Lex = { id: lexScopes.length, kind, label, parent, node, color, decls: [] };
    lexScopes.push(lex);
    if (node) nodeLex.set(node, lex);
    return lex;
  }
  const lexRef = (lex: Lex) => msg('ref.bucket', { id: 'L' + lex.id, emoji: lex.color.emoji, label: lex.label, n: null });

  snapshot = () =>
    lexScopes.map((l) => ({
      id: 'L' + l.id, label: l.label, color: l.color.key, emoji: l.color.emoji,
      parent: l.parent ? 'L' + l.parent.id : null, planned: true, retained: false,
      vars: l.decls.map((d) => {
        const locked = d.kind === 'let' || d.kind === 'const' || d.kind === 'class';
        const display = d.kind === 'var' ? 'undefined' : d.kind === 'function' ? 'ƒ' : d.kind === 'param' ? '…' : '🔒';
        return { name: d.name, kind: d.kind, display, locked };
      }),
    }));

  function patternNames(p: any, out: any[] = []): any[] {
    if (!p) return out;
    switch (p.type) {
      case 'Identifier': out.push(p); break;
      case 'ArrayPattern': p.elements.forEach((e: any) => { patternNames(e, out); }); break;
      case 'ObjectPattern': p.properties.forEach((pr: any) => { patternNames(pr.type === 'RestElement' ? pr.argument : pr.value, out); }); break;
      case 'AssignmentPattern': patternNames(p.left, out); break;
      case 'RestElement': patternNames(p.argument, out); break;
    }
    return out;
  }
  function hasLexicalDecl(stmts: any[]) {
    return stmts.some((s) => (s.type === 'VariableDeclaration' && s.kind !== 'var') || s.type === 'ClassDeclaration' || s.type === 'FunctionDeclaration');
  }

  function declare(lex: Lex, name: string, kind: DeclKind, line: number, fnNode?: any) {
    bump(line);
    const where = lexRef(lex);
    if (kind === 'param') {
      push('Compiler', msg('compiler.param', { name, where, line }), line);
      lex.decls.push({ name, kind, line });
      push('SM', msg('sm.paramNoted', { name }), line);
      return;
    }
    push('Compiler', msg('compiler.decl', { name, declKind: kind, where, line }), line);
    let ex: Decl | null = null;
    for (const d of lex.decls) if (d.name === name) ex = d;
    if (ex) {
      if (kind === 'var') { push('SM', msg('sm.decl.varExists', { name }), line); return; }
      if (kind === 'function') { ex.kind = 'function'; ex.node = fnNode; push('SM', msg('sm.decl.fnOverride', { name }), line); return; }
    }
    lex.decls.push({ name, kind, line, node: fnNode });
    if (kind === 'var') push('SM', msg('sm.decl.varNew', { name }), line);
    else if (kind === 'function') push('SM', msg('sm.decl.fnNew', { name }), line);
    else push('SM', msg('sm.decl.lockedNew', { name, declKind: kind }), line);
  }

  function openScope(kind: Lex['kind'], label: Msg, parent: Lex, node: any, line: number): Lex {
    bump(line);
    const lex = newLex(kind, label, parent, node);
    push('Compiler', msg('compiler.newScope', { label, line }), line);
    push('SM', msg('sm.scopeOpened', { bucket: lexRef(lex), emoji: lex.color.emoji, color: lex.color.key, parent: lexRef(parent) }), line);
    return lex;
  }

  function markBody(n: any, label: Msg) { if (n && n.type === 'BlockStatement') n.__label = label; }

  function visitFunction(node: any, parentLex: Lex, label: Msg) {
    const line = L(node);
    const flex = openScope('function', label, parentLex, node, line);
    node.params.forEach((p: any) => { patternNames(p).forEach((id) => { const sv = hl; hl = rng(id); declare(flex, id.name, 'param', L(id)); hl = sv; }); });
    node.params.forEach((p: any) => { if (p.type === 'AssignmentPattern') visit(p.right, flex, flex); });
    if (node.body.type === 'BlockStatement') {
      node.body.__fnBody = true;
      node.body.body.forEach((s: any) => visit(s, flex, flex));
    } else visit(node.body, flex, flex);
    const svp = hl; hl = { a: node.loc.end.line, b: node.loc.end.column - 1, c: node.loc.end.line, d: node.loc.end.column };
    push('Compiler', msg('compiler.planReady', { bucket: lexRef(flex) }), node.loc.end.line); hl = svp;
  }

  function nameFunction(target: string, fn: any) {
    if (fn && (fn.type === 'ArrowFunctionExpression' || fn.type === 'FunctionExpression') && !fn.__name) fn.__name = target;
  }

  function visit(node: any, lex: Lex, fnLex: Lex): void {
    const sv = hl; hl = rng(node) || sv;
    try { visit0(node, lex, fnLex); } finally { hl = sv; }
  }
  function visit0(node: any, lex: Lex, fnLex: Lex): void {
    if (!node || typeof node.type !== 'string') return;
    const line = L(node);
    switch (node.type) {
      case 'VariableDeclaration':
        node.declarations.forEach((d: any) => {
          if (d.id.type === 'Identifier') nameFunction(d.id.name, d.init);
          patternNames(d.id).forEach((id) => { const sv = hl; hl = rng(id); declare(node.kind === 'var' ? fnLex : lex, id.name, node.kind, L(id)); hl = sv; });
        });
        node.declarations.forEach((d: any) => visit(d.init, lex, fnLex));
        return;
      case 'FunctionDeclaration': {
        const svd = hl; hl = rng(node.id); declare(lex, node.id.name, 'function', line, node); hl = svd;
        visitFunction(node, lex, msg('label.fn', { name: node.id.name }));
        return;
      }
      case 'FunctionExpression':
      case 'ArrowFunctionExpression': {
        const nm = node.id ? node.id.name : node.__name;
        visitFunction(node, lex, nm ? msg('label.fn', { name: nm }) : node.type === 'ArrowFunctionExpression' ? msg('label.arrowFn') : msg('label.anonFn'));
        return;
      }
      case 'BlockStatement':
        if (hasLexicalDecl(node.body)) {
          const blex = openScope('block', node.__label || msg('label.block'), lex, node, line);
          node.body.forEach((s: any) => visit(s, blex, fnLex));
        } else node.body.forEach((s: any) => visit(s, lex, fnLex));
        return;
      case 'ForStatement': {
        markBody(node.body, msg('label.loopBody'));
        let target = lex;
        if (node.init && node.init.type === 'VariableDeclaration' && node.init.kind !== 'var') target = openScope('block', msg('label.forLoop'), lex, node, line);
        visit(node.init, target, fnLex); visit(node.test, target, fnLex); visit(node.update, target, fnLex); visit(node.body, target, fnLex);
        return;
      }
      case 'ForOfStatement':
      case 'ForInStatement': {
        markBody(node.body, msg('label.loopBody'));
        visit(node.right, lex, fnLex);
        let t2 = lex;
        if (node.left.type === 'VariableDeclaration' && node.left.kind !== 'var') t2 = openScope('block', node.type === 'ForOfStatement' ? msg('label.forOf') : msg('label.forIn'), lex, node, line);
        visit(node.left, t2, fnLex); visit(node.body, t2, fnLex);
        return;
      }
      case 'IfStatement':
        visit(node.test, lex, fnLex);
        markBody(node.consequent, msg('label.ifBlock')); visit(node.consequent, lex, fnLex);
        if (node.alternate) { markBody(node.alternate, msg('label.elseBlock')); visit(node.alternate, lex, fnLex); }
        return;
      case 'ClassDeclaration': {
        const svc = hl; hl = rng(node.id); declare(lex, node.id.name, 'class', line); hl = svc;
        return;
      }
      case 'Property':
        if (node.key && node.key.type === 'Identifier') nameFunction(node.key.name, node.value);
        visit(node.value, lex, fnLex);
        return;
      case 'AssignmentExpression':
        if (node.left.type === 'Identifier') nameFunction(node.left.name, node.right);
        visit(node.left, lex, fnLex); visit(node.right, lex, fnLex);
        return;
      default:
        Object.keys(node).forEach((key) => {
          if (key === 'loc' || key === 'type' || key === 'start' || key === 'end' || key.indexOf('__') === 0) return;
          const v = node[key];
          if (Array.isArray(v)) v.forEach((c) => { if (c && typeof c.type === 'string') visit(c, lex, fnLex); });
          else if (v && typeof v.type === 'string') visit(v, lex, fnLex);
        });
    }
  }

  const globalLex = newLex('global', msg('label.global'), null, ast);
  push('Compiler', msg('compiler.astReady'), 1);
  push('SM', msg('sm.globalReady', { bucket: lexRef(globalLex) }), 1);
  ast.body.forEach((s: any, i: number) => { section = 'c' + i; secStart = L(s); secEnd = s.loc.end.line; visit(s, globalLex, globalLex); });
  const endLine: number = ast.loc.end.line;
  push('Compiler', msg('compiler.planDone'), endLine);

  // ---------------- Execution: Engine <-> Scope Manager ----------------
  phase = 2;
  const insts: Inst[] = [];
  const instCount = new Map<number, number>();
  let idCounter = 0;
  let cur!: Inst;
  let curLine = 1;
  let callDepth = 0;
  interface Timer { fn: Closure; ms: number; order: number; args: unknown[]; line: number; node: any; done: boolean }
  const timers: Timer[] = [];

  function newInst(lex: Lex, parent: Inst | null, strict: boolean): Inst {
    const n = (instCount.get(lex.id) || 0) + 1;
    instCount.set(lex.id, n);
    const inst: Inst = { id: 'I' + idCounter++, lex, n, parent, vars: new Map(), strict, alive: true, retained: false };
    insts.push(inst);
    return inst;
  }
  const instN = (inst: Inst) => (inst.lex.kind !== 'global' ? inst.n : null);
  const instRef = (inst: Inst) => msg('ref.bucket', { id: inst.id, emoji: inst.lex.color.emoji, label: inst.lex.label, n: instN(inst) });

  const consoleObj: Record<string, (...a: unknown[]) => void> = {};
  ['log', 'info', 'warn', 'error'].forEach((k) => {
    consoleObj[k] = (...args: unknown[]) => {
      const parts = args.map(fmtConsole);
      push('Konsol', msg('console.out', { text: parts.join(' '), method: k }), curLine, k === 'error' || k === 'warn' ? 'console-warn' : 'console');
    };
  });
  const setTimeoutFn: any = function (node: any, fn: unknown, ms: unknown, ...rest: unknown[]) {
    if (!(fn instanceof Closure)) throw new SimError('TypeError', msg('err.setTimeoutFn'), L(node));
    const t: Timer = { fn, ms: Number(ms) || 0, order: timers.length, args: rest, line: L(node), node, done: false };
    timers.push(t);
    push('Engine', msg('engine.setTimeout', { ms: t.ms }), L(node));
    return timers.length;
  };
  setTimeoutFn.__raw = true;
  const builtins = new Map<string, unknown>([
    ['console', consoleObj], ['Math', Math], ['JSON', JSON], ['Number', Number], ['String', String],
    ['Boolean', Boolean], ['Array', Array], ['Object', Object], ['parseInt', parseInt], ['parseFloat', parseFloat],
    ['isNaN', isNaN], ['setTimeout', setTimeoutFn], ['NaN', NaN], ['Infinity', Infinity],
  ]);
  const builtinNames = new Map<unknown, string>();
  builtins.forEach((v, k) => { if (v && (typeof v === 'object' || typeof v === 'function')) builtinNames.set(v, k); });

  function fmt(v: any, depth = 0): string {
    if (v instanceof Closure) return 'ƒ ' + (v.name || 'anonim') + '()';
    if (typeof v === 'function') {
      if (v.__closure) return fmt(v.__closure, depth);
      return 'ƒ ' + (builtinNames.get(v) || v.name || 'native') + '()';
    }
    if (typeof v === 'string') return '"' + (v.length > 22 ? v.slice(0, 22) + '…' : v) + '"';
    if (v === undefined) return 'undefined';
    if (v === null) return 'null';
    if (Array.isArray(v)) {
      if (depth > 1) return '[…]';
      return '[' + v.slice(0, 4).map((x) => fmt(x, depth + 1)).join(', ') + (v.length > 4 ? ', …' : '') + ']';
    }
    if (typeof v === 'object') {
      if (builtinNames.has(v)) return builtinNames.get(v) + ' {…}';
      if (v instanceof RegExp) return String(v);
      if (depth > 1) return '{…}';
      const ks = Object.keys(v);
      return '{' + ks.slice(0, 3).map((k) => k + ': ' + fmt(v[k], depth + 1)).join(', ') + (ks.length > 3 ? ', …' : '') + '}';
    }
    return String(v);
  }
  function fmtConsole(v: unknown) { return typeof v === 'string' ? v : fmt(v); }

  snapshot = () =>
    insts.filter((i) => i.alive).map((i) => {
      const vars: BucketSnap['vars'] = [];
      i.vars.forEach((b, name) => vars.push({ name, kind: b.kind, display: b.init ? fmt(b.value) : '🔒', locked: !b.init }));
      return {
        id: i.id, label: msg('ref.name', { label: i.lex.label, n: instN(i) }), color: i.lex.color.key, emoji: i.lex.color.emoji,
        parent: i.parent && i.parent.alive ? i.parent.id : null, planned: false, retained: i.retained, vars,
      };
    });

  function fail(kind: string, m: Msg, node?: any): never { throw new SimError(kind, m, node ? L(node) : curLine); }

  function findBinding(name: string): { inst: Inst | null; path: Inst[] } {
    const path: Inst[] = [];
    let s: Inst | null = cur;
    while (s) { path.push(s); if (s.vars.has(name)) return { inst: s, path }; s = s.parent; }
    return { inst: null, path };
  }
  const chainFound = (path: Inst[], found: Inst) => msg('chain.found', { path: path.map(instRef), found: instRef(found) });
  const chainMiss = (path: Inst[]) => msg('chain.miss', { path: path.map(instRef) });

  function readVar(name: string, node: any): unknown {
    const line = L(node);
    push('Engine', msg('engine.source.ask', { name }), line);
    const r = findBinding(name);
    if (r.inst) {
      const b = r.inst.vars.get(name)!;
      if (!b.init) {
        push('SM', msg('sm.source.tdz', { name, chain: chainFound(r.path, r.inst) }), line);
        fail('ReferenceError', raw("Cannot access '" + name + "' before initialization"), node);
      }
      push('SM', msg('sm.source.found', { name, chain: chainFound(r.path, r.inst), value: fmt(b.value) }), line);
      return b.value;
    }
    if (builtins.has(name)) {
      push('SM', msg('sm.source.builtin', { name }), line);
      return builtins.get(name);
    }
    push('SM', msg('sm.source.miss', { name, chain: chainMiss(r.path) }), line);
    fail('ReferenceError', raw(name + ' is not defined'), node);
  }

  function resolveTarget(name: string, node: any): Inst {
    const line = L(node);
    push('Engine', msg('engine.target.ask', { name }), line);
    const r = findBinding(name);
    if (r.inst) { push('SM', msg('sm.target.found', { name, chain: chainFound(r.path, r.inst) }), line); return r.inst; }
    if (cur.strict) {
      push('SM', msg('sm.target.strictMiss', { name, chain: chainMiss(r.path) }), line);
      fail('ReferenceError', raw(name + ' is not defined'), node);
    }
    const g = insts[0]!;
    g.vars.set(name, { kind: 'var', value: undefined, init: true });
    push('SM', msg('sm.target.accidentalGlobal', { name, chain: chainMiss(r.path) }), line);
    return g;
  }

  function assignTo(inst: Inst, name: string, value: unknown, node: any, isDecl: boolean) {
    const b = inst.vars.get(name)!;
    if (!isDecl && b.kind === 'const' && b.init) {
      push('SM', msg('sm.constAssign', { name }), L(node));
      fail('TypeError', raw('Assignment to constant variable.'), node);
    }
    if (!isDecl && !b.init) fail('ReferenceError', raw("Cannot access '" + name + "' before initialization"), node);
    const wasLocked = !b.init;
    b.value = value; b.init = true;
    push('Engine', msg('engine.assigned', { name, value: fmt(value), unlocked: wasLocked }), L(node));
  }

  function hoistInto(inst: Inst, lex: Lex): Msg[] {
    const out: Msg[] = [];
    lex.decls.forEach((d) => {
      if (d.kind === 'param') { if (!inst.vars.has(d.name)) inst.vars.set(d.name, { kind: 'param', value: undefined, init: true }); return; }
      if (d.kind === 'var') {
        if (!inst.vars.has(d.name)) inst.vars.set(d.name, { kind: 'var', value: undefined, init: true });
        out.push(msg('hoist.var', { name: d.name }));
      } else if (d.kind === 'function') {
        inst.vars.set(d.name, { kind: 'function', value: new Closure(d.node, inst, d.name), init: true });
        out.push(msg('hoist.fn', { name: d.name }));
      } else {
        inst.vars.set(d.name, { kind: d.kind, value: undefined, init: false });
        out.push(msg('hoist.locked', { name: d.name }));
      }
    });
    return out;
  }

  function chainHas(scope: Inst | null, inst: Inst) { while (scope) { if (scope === inst) return true; scope = scope.parent; } return false; }
  function collectClosures(v: any, out: Closure[], depth = 0, seen = new Set<unknown>()) {
    if (v instanceof Closure) { out.push(v); return; }
    if (typeof v === 'function' && v.__closure) { out.push(v.__closure); return; }
    if (v && typeof v === 'object' && depth < 3 && !seen.has(v) && !builtinNames.has(v)) {
      seen.add(v);
      Object.keys(v).forEach((k) => collectClosures(v[k], out, depth + 1, seen));
    }
  }
  function isReachable(inst: Inst, extra: unknown) {
    const cl: Closure[] = [];
    collectClosures(extra, cl);
    insts.forEach((s) => {
      if (s.alive && s !== inst && !chainHas(s, inst)) s.vars.forEach((b) => collectClosures(b.value, cl));
    });
    timers.forEach((t) => { if (!t.done) cl.push(t.fn); });
    return cl.some((c) => chainHas(c.scope, inst));
  }
  function releaseInst(inst: Inst, extra: unknown, line: number) {
    if (isReachable(inst, extra)) {
      inst.retained = true;
      push('SM', msg('sm.retained', { bucket: instRef(inst) }), line);
    } else {
      inst.alive = false;
      push('SM', msg('sm.released', { bucket: instRef(inst) }), line);
    }
  }

  function exprName(n: any): string {
    if (!n) return 'funksiya';
    if (n.type === 'Identifier') return n.name;
    if (n.type === 'MemberExpression') return exprName(n.object) + (n.computed ? '[…]' : '.' + n.property.name);
    return 'funksiya';
  }
  function propKey(n: any): any { return n.computed ? evaluate(n.property) : n.property.name; }
  function getProp(obj: any, key: any, node: any): any {
    if (obj === null || obj === undefined) fail('TypeError', raw('Cannot read properties of ' + obj + " (reading '" + String(key) + "')"), node);
    if (obj instanceof Closure) return key === 'name' ? obj.name : undefined;
    return obj[key];
  }
  function toNative(v: unknown) {
    if (v instanceof Closure) {
      const f: any = (...a: unknown[]) => callClosure(v, a, undefined, v.name || 'callback', null);
      f.__closure = v;
      return f;
    }
    return v;
  }

  function makeClosure(node: any) {
    const name: string = node.id ? node.id.name : node.__name || '';
    const c = new Closure(node, cur, name || (node.type === 'ArrowFunctionExpression' ? 'arrow' : 'anonim'));
    push('Engine', msg('engine.makeClosure', { name, bucket: instRef(cur) }), L(node));
    return c;
  }

  function callClosure(fn: Closure, args: unknown[], thisVal: unknown, _calleeName: string, callNode: any): unknown {
    if (++callDepth > MAX_CALL_DEPTH) { callDepth--; fail('RangeError', raw('Maximum call stack size exceeded'), callNode); }
    const node = fn.node;
    const lex = nodeLex.get(node)!;
    const line = callNode ? L(callNode) : L(node); bump(line);
    const prevCur = cur;
    const bodyStrict = node.body.type === 'BlockStatement' && node.body.body[0] && node.body.body[0].directive === 'use strict';
    try {
      const inst = newInst(lex, fn.scope, fn.scope.strict || !!bodyStrict);
      if (node.type !== 'ArrowFunctionExpression') inst.thisVal = thisVal;
      push('Engine', msg('engine.call', { name: fn.name }), line);
      push('SM', msg('sm.callBucket', { bucket: instRef(inst), parent: instRef(fn.scope), caller: prevCur !== fn.scope ? instRef(prevCur) : null }), line);
      cur = inst;
      const hoisted = hoistInto(inst, lex);
      if (hoisted.length) push('SM', msg('sm.hoisted', { items: hoisted }), line);
      node.params.forEach((p: any, i: number) => {
        if (p.type === 'RestElement') bindPattern(p.argument, args.slice(i), 'param');
        else bindPattern(p, args[i], 'param');
      });
      let result: unknown;
      if (node.body.type === 'BlockStatement') {
        try { execStatements(node.body.body); } catch (e) { if (e instanceof ReturnSignal) result = e.value; else throw e; }
      } else result = evaluate(node.body);
      bump(callNode ? L(callNode) : node.loc.end.line);
      push('Engine', msg('engine.returns', { name: fn.name, value: fmt(result) }), callNode ? L(callNode) : node.loc.end.line);
      cur = prevCur;
      releaseInst(inst, result, callNode ? L(callNode) : node.loc.end.line);
      return result;
    } finally { cur = prevCur; callDepth--; }
  }

  function binop(op: string, a: any, b: any, node: any): any {
    switch (op) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': return a / b;
      case '%': return a % b;
      case '**': return Math.pow(a, b);
      case '==': return a == b;
      case '!=': return a != b;
      case '===': return a === b;
      case '!==': return a !== b;
      case '<': return a < b;
      case '>': return a > b;
      case '<=': return a <= b;
      case '>=': return a >= b;
      case '&&': return a && b;
      case '||': return a || b;
      case '??': return a !== null && a !== undefined ? a : b;
      case '&': return a & b;
      case '|': return a | b;
      case '^': return a ^ b;
      case '<<': return a << b;
      case '>>': return a >> b;
      case '>>>': return a >>> b;
      case 'in': if (b === null || typeof b !== 'object') fail('TypeError', raw("Cannot use 'in' operator"), node); return a in b;
      case 'instanceof': return typeof b === 'function' ? a instanceof b : false;
    }
    fail('Unsupported', msg('err.unsupportedOp', { op }), node);
  }

  function unary(node: any): any {
    if (node.operator === 'typeof' && node.argument.type === 'Identifier' && node.argument.name !== 'undefined') {
      const name = node.argument.name;
      const r = findBinding(name);
      if (!r.inst && !builtins.has(name)) {
        push('Engine', msg('engine.typeof.ask', { name }), L(node));
        push('SM', msg('sm.typeof.undeclared', { name, chain: chainMiss(r.path) }), L(node));
        return 'undefined';
      }
    }
    if (node.operator === 'delete') {
      if (node.argument.type === 'MemberExpression') { const o = evaluate(node.argument.object); return delete o[propKey(node.argument)]; }
      return true;
    }
    const v = evaluate(node.argument);
    switch (node.operator) {
      case 'typeof': return v instanceof Closure || typeof v === 'function' ? 'function' : typeof v;
      case '!': return !v;
      case '-': return -v;
      case '+': return +v;
      case '~': return ~v;
      case 'void': return undefined;
    }
  }

  function update(node: any): any {
    const inc = node.operator === '++';
    if (node.argument.type === 'Identifier') {
      const name = node.argument.name;
      const inst = resolveTarget(name, node.argument);
      const b = inst.vars.get(name)!;
      if (!b.init) fail('ReferenceError', raw("Cannot access '" + name + "' before initialization"), node);
      const old = Number(b.value);
      push('Engine', msg('engine.update', { name, value: fmt(b.value), inc }), L(node));
      assignTo(inst, name, inc ? old + 1 : old - 1, node.argument, false);
      return node.prefix ? (inc ? old + 1 : old - 1) : old;
    }
    if (node.argument.type === 'MemberExpression') {
      const obj = evaluate(node.argument.object);
      const key = propKey(node.argument);
      const o2 = Number(getProp(obj, key, node));
      obj[key] = inc ? o2 + 1 : o2 - 1;
      push('Engine', msg('engine.propUpdate', { target: exprName(node.argument), value: fmt(obj[key]) }), L(node));
      return node.prefix ? obj[key] : o2;
    }
    fail('Unsupported', msg('err.unsupportedExpr'), node);
  }

  function assignment(node: any): any {
    const op = node.operator;
    if (node.left.type === 'Identifier') {
      const name = node.left.name;
      const inst = resolveTarget(name, node.left);
      let value;
      if (op === '=') value = evaluate(node.right);
      else {
        const b = inst.vars.get(name)!;
        if (!b.init) fail('ReferenceError', raw("Cannot access '" + name + "' before initialization"), node);
        push('Engine', msg('engine.compound', { name, value: fmt(b.value) }), L(node));
        value = binop(op.slice(0, -1), b.value, evaluate(node.right), node);
      }
      assignTo(inst, name, value, node.left, false);
      return value;
    }
    if (node.left.type === 'MemberExpression') {
      const obj = evaluate(node.left.object);
      const key = propKey(node.left);
      if (obj === null || obj === undefined) fail('TypeError', raw('Cannot set properties of ' + obj + " (setting '" + key + "')"), node);
      const v = op === '=' ? evaluate(node.right) : binop(op.slice(0, -1), obj[key], evaluate(node.right), node);
      obj[key] = v;
      push('Engine', msg('engine.propAssign', { target: exprName(node.left), value: fmt(v) }), L(node));
      return v;
    }
    const val = evaluate(node.right);
    bindPattern(node.left, val, null);
    return val;
  }

  function bindPattern(p: any, value: any, kind: DeclKind | null): void {
    switch (p.type) {
      case 'Identifier': {
        if (kind === 'param') {
          cur.vars.get(p.name)!.value = value;
          push('Engine', msg('engine.param', { name: p.name, value: fmt(value) }), L(p));
          return;
        }
        const inst = resolveTarget(p.name, p);
        assignTo(inst, p.name, value, p, !!kind);
        return;
      }
      case 'AssignmentPattern':
        return bindPattern(p.left, value === undefined ? evaluate(p.right) : value, kind);
      case 'ArrayPattern': {
        if (value === null || value === undefined) fail('TypeError', raw(fmt(value) + ' is not iterable'), p);
        const arr = Array.from(value);
        p.elements.forEach((e: any, i: number) => {
          if (!e) return;
          if (e.type === 'RestElement') bindPattern(e.argument, arr.slice(i), kind);
          else bindPattern(e, arr[i], kind);
        });
        return;
      }
      case 'ObjectPattern': {
        if (value === null || value === undefined) fail('TypeError', raw("Cannot destructure '" + fmt(value) + "'"), p);
        const used: unknown[] = [];
        p.properties.forEach((pr: any) => {
          if (pr.type === 'RestElement') {
            const rest = Object.assign({}, value);
            used.forEach((k: any) => { delete rest[k]; });
            bindPattern(pr.argument, rest, kind);
            return;
          }
          const key = pr.computed ? evaluate(pr.key) : pr.key.type === 'Identifier' ? pr.key.name : pr.key.value;
          used.push(key);
          bindPattern(pr.value, value[key], kind);
        });
        return;
      }
      case 'MemberExpression': {
        const obj = evaluate(p.object);
        obj[propKey(p)] = value;
        return;
      }
    }
    fail('Unsupported', msg('err.unsupportedPattern', { type: p.type }), p);
  }

  function callExpr(node: any): any {
    let fn: any, thisVal: any;
    const calleeName = exprName(node.callee);
    if (node.callee.type === 'MemberExpression') {
      thisVal = evaluate(node.callee.object);
      if (node.callee.optional && (thisVal === null || thisVal === undefined)) throw CHAIN;
      fn = getProp(thisVal, propKey(node.callee), node.callee);
    } else fn = evaluate(node.callee);
    if (node.optional && (fn === null || fn === undefined)) throw CHAIN;
    const args: unknown[] = [];
    node.arguments.forEach((a: any) => {
      if (a.type === 'SpreadElement') args.push(...Array.from(evaluate(a.argument) as Iterable<unknown>));
      else args.push(evaluate(a));
    });
    curLine = L(node);
    if (fn instanceof Closure) return callClosure(fn, args, thisVal, calleeName, node);
    if (typeof fn === 'function') {
      if (fn.__raw) return fn.apply(thisVal, [node].concat(args));
      if (fn.__closure) return callClosure(fn.__closure, args, thisVal, calleeName, node);
      try { return fn.apply(thisVal, args.map(toNative)); }
      catch (e: any) {
        if (e instanceof SimError || e instanceof StopSignal || e instanceof ReturnSignal) throw e;
        fail(e && e.name ? e.name : 'Error', raw(e && e.message ? e.message : String(e)), node);
      }
    }
    fail('TypeError', raw(calleeName + ' is not a function'), node);
  }

  function evaluate(node: any): any {
    const sv = hl; hl = rng(node) || sv;
    try { return evaluate0(node); } finally { hl = sv; }
  }
  function evaluate0(node: any): any {
    curLine = L(node);
    switch (node.type) {
      case 'Literal': return node.regex ? new RegExp(node.regex.pattern, node.regex.flags) : node.value;
      case 'TemplateLiteral': {
        let s = '';
        node.quasis.forEach((q: any, i: number) => {
          s += q.value.cooked;
          if (i < node.expressions.length) { const v = evaluate(node.expressions[i]); s += v instanceof Closure ? fmt(v) : String(v); }
        });
        return s;
      }
      case 'Identifier':
        if (node.name === 'undefined') return undefined;
        return readVar(node.name, node);
      case 'ArrayExpression': {
        const a: unknown[] = [];
        node.elements.forEach((e: any) => {
          if (!e) a.push(undefined);
          else if (e.type === 'SpreadElement') a.push(...Array.from(evaluate(e.argument) as Iterable<unknown>));
          else a.push(evaluate(e));
        });
        return a;
      }
      case 'ObjectExpression': {
        const o: any = {};
        node.properties.forEach((p: any) => {
          if (p.type === 'SpreadElement') { Object.assign(o, evaluate(p.argument)); return; }
          const key = p.computed ? evaluate(p.key) : p.key.type === 'Identifier' ? p.key.name : p.key.value;
          o[key] = evaluate(p.value);
        });
        return o;
      }
      case 'FunctionExpression':
      case 'ArrowFunctionExpression':
        return makeClosure(node);
      case 'BinaryExpression': return binop(node.operator, evaluate(node.left), evaluate(node.right), node);
      case 'LogicalExpression': {
        const l = evaluate(node.left);
        if (node.operator === '&&') return l ? evaluate(node.right) : l;
        if (node.operator === '||') return l ? l : evaluate(node.right);
        return l !== null && l !== undefined ? l : evaluate(node.right);
      }
      case 'UnaryExpression': return unary(node);
      case 'UpdateExpression': return update(node);
      case 'AssignmentExpression': return assignment(node);
      case 'ConditionalExpression': return evaluate(node.test) ? evaluate(node.consequent) : evaluate(node.alternate);
      case 'SequenceExpression': { let sv; node.expressions.forEach((e: any) => { sv = evaluate(e); }); return sv; }
      case 'MemberExpression': {
        const obj = evaluate(node.object);
        if (node.optional && (obj === null || obj === undefined)) throw CHAIN;
        return getProp(obj, propKey(node), node);
      }
      case 'ChainExpression':
        try { return evaluate(node.expression); } catch (e) { if (e === CHAIN) return undefined; throw e; }
      case 'CallExpression': return callExpr(node);
      case 'ThisExpression': {
        let sc: Inst | null = cur;
        while (sc && !('thisVal' in sc)) sc = sc.parent;
        return sc ? sc.thisVal : undefined;
      }
      case 'NewExpression': {
        const C = evaluate(node.callee);
        if (typeof C !== 'function' || C.__raw) fail('Unsupported', msg('err.newBuiltinOnly'), node);
        const cargs = node.arguments.map(evaluate);
        return Reflect.construct(C, cargs);
      }
    }
    fail('Unsupported', msg('err.unsupportedSyntax', { type: node.type }), node);
  }

  function execStatements(stmts: any[]) { stmts.forEach(exec); }
  function execBranch(n: any) { return n.type === 'BlockStatement' ? execBlock(n) : exec(n); }

  function withScope(inst: Inst, node: any, fn: () => void) {
    const prev = cur;
    cur = inst;
    try { fn(); }
    catch (e: any) {
      cur = prev;
      if (e instanceof ReturnSignal || e instanceof BreakSignal || e instanceof ContinueSignal) releaseInst(inst, e.value, node.loc.end.line);
      throw e;
    }
    cur = prev;
    releaseInst(inst, undefined, node.loc.end.line);
  }

  function execBlock(node: any) {
    const lex = node.__fnBody ? null : nodeLex.get(node);
    if (!lex) return execStatements(node.body);
    const inst = newInst(lex, cur, cur.strict);
    const items = hoistInto(inst, lex);
    push('SM', msg('sm.blockStart', { bucket: instRef(inst), items }), L(node));
    withScope(inst, node, () => execStatements(node.body));
  }

  function execVarDecl(node: any) {
    node.declarations.forEach((d: any) => {
      if (!d.init) {
        if (node.kind === 'var') {
          push('Engine', msg('engine.varNoInit', { names: patternNames(d.id).map((i) => i.name).join(', ') }), L(d));
          return;
        }
        bindPattern(d.id, undefined, node.kind);
        return;
      }
      const v = evaluate(d.init);
      bindPattern(d.id, v, node.kind);
    });
  }

  const loopLimit = (node: any) => fail('Limit', msg('err.loopLimit', { max: LOOP_MAX }), node);

  function execFor(node: any) {
    const lex = nodeLex.get(node);
    let n = 0;
    if (!lex) {
      if (node.init) { if (node.init.type === 'VariableDeclaration') exec(node.init); else evaluate(node.init); }
      while (node.test ? evaluate(node.test) : true) {
        if (++n > LOOP_MAX) loopLimit(node);
        try { execBranch(node.body); }
        catch (e) { if (e instanceof BreakSignal) break; if (!(e instanceof ContinueSignal)) throw e; }
        if (node.update) evaluate(node.update);
      }
      return;
    }
    const outer = cur;
    let inst = newInst(lex, outer, outer.strict);
    hoistInto(inst, lex);
    push('SM', msg('sm.loopStart', { bucket: instRef(inst) }), L(node));
    cur = inst;
    try {
      exec(node.init);
      while (true) {
        if (node.test && !evaluate(node.test)) break;
        if (++n > LOOP_MAX) loopLimit(node);
        let brk = false;
        try { execBranch(node.body); }
        catch (e) { if (e instanceof BreakSignal) brk = true; else if (!(e instanceof ContinueSignal)) throw e; }
        if (brk) break;
        const next = newInst(lex, outer, inst.strict);
        inst.vars.forEach((b, k) => next.vars.set(k, { kind: b.kind, value: b.value, init: b.init }));
        cur = outer;
        push('SM', msg('sm.loopNext', { bucket: instRef(next) }), L(node));
        releaseInst(inst, undefined, L(node));
        inst = next;
        cur = inst;
        if (node.update) evaluate(node.update);
      }
    } finally { cur = outer; }
    releaseInst(inst, undefined, node.loc.end.line);
  }

  function execForOf(node: any) {
    const iterable = evaluate(node.right);
    let items: unknown[];
    if (node.type === 'ForOfStatement') {
      if (iterable === null || iterable === undefined) fail('TypeError', raw(fmt(iterable) + ' is not iterable'), node);
      items = Array.from(iterable);
    } else items = Object.keys(iterable || {});
    const lex = nodeLex.get(node);
    const decl = node.left.type === 'VariableDeclaration' ? node.left : null;
    const pattern = decl ? decl.declarations[0].id : node.left;
    for (let i = 0; i < items.length; i++) {
      if (i + 1 > LOOP_MAX) loopLimit(node);
      let brk = false;
      const item = items[i];
      bump(L(node)); hl = rng(node);
      const run = () => {
        try { hl = rng(node.left); bindPattern(pattern, item, decl ? decl.kind : null); execBranch(node.body); }
        catch (e) { if (e instanceof BreakSignal) brk = true; else if (!(e instanceof ContinueSignal)) throw e; }
      };
      if (lex) {
        const inst = newInst(lex, cur, cur.strict);
        hoistInto(inst, lex);
        push('SM', msg('sm.iteration', { i: i + 1, bucket: instRef(inst) }), L(node));
        withScope(inst, node, run);
      } else run();
      if (brk) break;
    }
  }

  function exec(node: any): void {
    const sv = hl; hl = rng(node) || sv;
    try { exec0(node); } finally { hl = sv; }
  }
  function exec0(node: any): void {
    curLine = L(node); bump(curLine);
    switch (node.type) {
      case 'VariableDeclaration': return execVarDecl(node);
      case 'FunctionDeclaration':
        push('Engine', msg('engine.fnDecl', { name: node.id.name }), L(node));
        return;
      case 'ExpressionStatement':
        if (node.directive) { push('Engine', msg('engine.directive', { directive: node.directive }), L(node)); return; }
        evaluate(node.expression);
        return;
      case 'ReturnStatement': throw new ReturnSignal(node.argument ? evaluate(node.argument) : undefined);
      case 'IfStatement': {
        const t = evaluate(node.test);
        push('Engine', msg('engine.condition', { value: !!t, hasElse: !!node.alternate }), L(node));
        if (t) execBranch(node.consequent); else if (node.alternate) execBranch(node.alternate);
        return;
      }
      case 'BlockStatement': return execBlock(node);
      case 'ForStatement': return execFor(node);
      case 'ForOfStatement':
      case 'ForInStatement': return execForOf(node);
      case 'WhileStatement': {
        let n = 0;
        while (evaluate(node.test)) {
          if (++n > LOOP_MAX) loopLimit(node);
          try { execBranch(node.body); }
          catch (e) { if (e instanceof BreakSignal) break; if (!(e instanceof ContinueSignal)) throw e; }
        }
        return;
      }
      case 'DoWhileStatement': {
        let m = 0;
        do {
          if (++m > LOOP_MAX) loopLimit(node);
          try { execBranch(node.body); }
          catch (e) { if (e instanceof BreakSignal) break; if (!(e instanceof ContinueSignal)) throw e; }
        } while (evaluate(node.test));
        return;
      }
      case 'BreakStatement': throw new BreakSignal();
      case 'ContinueStatement': throw new ContinueSignal();
      case 'EmptyStatement': return;
      case 'ThrowStatement': {
        const tv = evaluate(node.argument);
        fail('Error', raw(tv && tv.message ? tv.message : fmtConsole(tv)), node);
      }
    }
    fail('Unsupported', msg('err.unsupportedSyntax', { type: node.type }), node);
  }

  // ---------------- Run ----------------
  try {
    section = 'einit'; secStart = secEnd = null;
    divider(msg('divider.execution'));
    const g = newInst(globalLex, null, strictGlobal);
    const gh = hoistInto(g, globalLex);
    cur = g;
    push('SM', msg('sm.welcome', { items: gh }), 1);
    if (strictGlobal) push('Engine', msg('engine.strictOn'), 1);
    ast.body.forEach((s: any, i: number) => { section = 'e' + i; secStart = L(s); secEnd = s.loc.end.line; exec(s); });
    if (timers.length) {
      section = 'tdiv'; secStart = secEnd = null;
      divider(msg('divider.timers'));
      timers.slice().sort((a, b) => a.ms - b.ms || a.order - b.order).forEach((tm) => {
        tm.done = true;
        section = 't' + tm.order; secStart = tm.fn.node.loc.start.line; secEnd = tm.fn.node.loc.end.line;
        cur = g;
        push('Engine', msg('engine.timerFired', { ms: tm.ms }), tm.line);
        callClosure(tm.fn, tm.args, undefined, tm.fn.name, tm.node);
      });
    }
    push('Engine', msg('engine.done'), endLine, 'done');
  } catch (e: any) {
    if (e instanceof StopSignal) {
      steps.push({ speaker: 'Engine', msg: msg('engine.tooManySteps', { max: MAX_STEPS }), line: lastLine, kind: 'error', phase, buckets: snapshot() });
    } else if (e instanceof SimError) {
      if (e.kind === 'Unsupported' || e.kind === 'Limit') push('Engine', msg('engine.stopped', { errorKind: e.kind, message: e.message }), e.line, 'error');
      else push('Engine', msg('engine.uncaught', { errorKind: e.kind, message: e.message }), e.line, 'error');
    } else if (e instanceof ReturnSignal || e instanceof BreakSignal || e instanceof ContinueSignal) {
      push('Engine', msg('engine.misplacedJump'), lastLine, 'error');
    } else {
      push('Engine', msg('engine.internalError', { message: e && e.message ? e.message : String(e) }), lastLine, 'error');
    }
  }
  return steps;
}
