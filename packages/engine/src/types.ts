/** A localizable message. `key` names a template in the az/en catalogs; `params` carry the
 *  structured data (names, bucket refs, values) that both the text and the graders use. */
export interface Msg {
  key: string;
  params: Record<string, Param>;
}
export type Param = string | number | boolean | null | Msg | Msg[];

export type Speaker = 'Compiler' | 'Engine' | 'SM' | 'Konsol' | 'divider';
export type StepKind = 'error' | 'done' | 'console' | 'console-warn' | null;
export type DeclKind = 'var' | 'let' | 'const' | 'function' | 'param' | 'class';
export type ColorKey = 'red' | 'blue' | 'green' | 'orange' | 'purple' | 'brown';

/** Highlight range: line a, column b → line c, column d (acorn loc, 1-based lines, 0-based columns). */
export interface Range {
  a: number;
  b: number;
  c: number;
  d: number;
}

export interface VarSnap {
  name: string;
  kind: DeclKind;
  display: string;
  locked: boolean;
}

export interface BucketSnap {
  id: string;
  label: Msg;
  color: ColorKey;
  emoji: string;
  parent: string | null;
  planned: boolean;
  retained: boolean;
  vars: VarSnap[];
}

export interface Step {
  speaker: Speaker;
  msg: Msg;
  line: number;
  kind?: StepKind;
  phase: 1 | 2;
  section?: string;
  secStart?: number | null;
  secEnd?: number | null;
  sub?: number;
  subLine?: number | null;
  hl?: Range | null;
  shl?: Range | null;
  buckets: BucketSnap[];
}

export interface SimulateOptions {
  strict?: boolean;
}

export type Lang = 'az' | 'en';
