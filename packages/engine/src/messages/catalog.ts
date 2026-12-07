import { az, type Fmt } from './az';
import { en } from './en';
import type { Lang, Msg, Param } from '../types';

type Az = typeof az;
export type MsgKey = keyof Az;
export type ParamsOf<K extends MsgKey> = Parameters<Az[K]>[0] extends undefined ? Record<string, never> : Parameters<Az[K]>[0];
export type Catalog = { [K in MsgKey]: (p: ParamsOf<K>, f: Fmt) => string };

const CATALOGS: Record<Lang, Catalog> = { az, en };

/** Build a message; params are type-checked against the az template for `key`. */
export function msg<K extends MsgKey>(key: K, ...params: ParamsOf<K> extends Record<string, never> ? [] : [ParamsOf<K>]): Msg {
  return { key, params: (params[0] ?? {}) as Record<string, Param> };
}

export function isMsg(p: Param): p is Msg {
  return typeof p === 'object' && p !== null && !Array.isArray(p) && typeof (p as Msg).key === 'string';
}

export function format(m: Msg, lang: Lang): string {
  const cat = CATALOGS[lang];
  const f: Fmt = (p) => (isMsg(p) ? format(p, lang) : Array.isArray(p) ? p.map(f).join(', ') : String(p));
  const tpl = cat[m.key as MsgKey] as ((p: unknown, f: Fmt) => string) | undefined;
  if (!tpl) throw new Error('Unknown message key: ' + m.key);
  return tpl(m.params, f);
}
