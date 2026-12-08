import { useEffect, useRef } from 'react';
import { basicSetup } from 'codemirror';
import { EditorView, Decoration, keymap, type DecorationSet } from '@codemirror/view';
import { Compartment, EditorState, RangeSetBuilder, StateEffect, StateField } from '@codemirror/state';
import { javascript } from '@codemirror/lang-javascript';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import type { Range } from '@scope/engine';

export interface Highlight { lo: number; hi: number; range: Range | null }

const setHighlight = StateEffect.define<Highlight | null>();
const lineDeco = Decoration.line({ class: 'cm-cur' });
const markDeco = Decoration.mark({ class: 'cm-frag' });

/** Current lines + exact fragment; the fragment is trimmed of whitespace per line like the legacy paint(). */
function build(state: EditorState, h: Highlight | null): DecorationSet {
  const b = new RangeSetBuilder<Decoration>();
  if (!h) return b.finish();
  const doc = state.doc;
  for (let ln = Math.max(1, h.lo); ln <= Math.min(doc.lines, h.hi); ln++) {
    const line = doc.line(ln);
    b.add(line.from, line.from, lineDeco);
    const r = h.range;
    if (!r || ln < r.a || ln > r.c) continue;
    let from = ln === r.a ? r.b : 0;
    let to = ln === r.c ? r.d : line.length;
    while (from < to && /\s/.test(line.text.charAt(from))) from++;
    while (to > from && /\s/.test(line.text.charAt(to - 1))) to--;
    if (to > from) b.add(line.from + from, line.from + to, markDeco);
  }
  return b.finish();
}

const highlightField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    for (const e of tr.effects) if (e.is(setHighlight)) return build(tr.state, e.value);
    return deco.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});

const theme = EditorView.theme({
  '&': { height: '100%', backgroundColor: 'var(--code-bg)', color: 'var(--ink)', fontSize: '13px' },
  '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '21px' },
  '.cm-gutters': { backgroundColor: 'var(--code-bg)', color: 'var(--muted)', borderRight: '1px solid var(--line)' },
  '.cm-cur': { backgroundColor: 'var(--hl)', boxShadow: 'inset 3px 0 0 var(--hl-edge)' },
  '.cm-frag': { backgroundColor: 'var(--hl-edge)', color: '#1A2130', borderRadius: '3px' },
  '.cm-frag *': { color: '#1A2130 !important' }, // syntax colours are unreadable on the yellow fragment
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'transparent' },
  '&.cm-focused': { outline: 'none' },
});

// Token colours from the bucket palette; CSS variables make them follow the light/dark theme.
const syntax = syntaxHighlighting(HighlightStyle.define([
  { tag: [tags.keyword, tags.definitionKeyword, tags.modifier, tags.controlKeyword], color: 'var(--c-purple)' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--syn-str)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--syn-num)' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: 'var(--c-blue)' },
  { tag: tags.comment, color: 'var(--muted)', fontStyle: 'italic' },
]));

interface Props {
  value: string;
  onChange?: (v: string) => void;
  readOnly: boolean;
  highlight: Highlight | null;
  onRun?: () => void;
  label: string;
}

export function CodeView({ value, onChange, readOnly, highlight, onRun, label }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const ro = useRef(new Compartment());
  const aria = useRef(new Compartment());
  const cb = useRef({ onChange, onRun });
  cb.current = { onChange, onRun };

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          keymap.of([{ key: 'Mod-Enter', run: () => { cb.current.onRun?.(); return true; } }]),
          basicSetup,
          javascript(),
          syntax,
          theme,
          highlightField,
          ro.current.of([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]),
          aria.current.of(EditorView.contentAttributes.of({ 'aria-label': label })),
          EditorView.updateListener.of((u) => { if (u.docChanged) cb.current.onChange?.(u.state.doc.toString()); }),
        ],
      }),
    });
    view.current = v;
    return () => v.destroy();
  }, []); // created once; props are pushed in by the effects below

  useEffect(() => {
    const v = view.current!;
    if (v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
  }, [value]);

  useEffect(() => {
    view.current!.dispatch({ effects: ro.current.reconfigure([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]) });
  }, [readOnly]);

  useEffect(() => {
    view.current!.dispatch({ effects: aria.current.reconfigure(EditorView.contentAttributes.of({ 'aria-label': label })) });
  }, [label]);

  useEffect(() => {
    const v = view.current!;
    v.dispatch({ effects: setHighlight.of(highlight) });
    if (highlight && highlight.lo <= v.state.doc.lines) {
      v.dispatch({ effects: EditorView.scrollIntoView(v.state.doc.line(Math.max(1, highlight.lo)).from, { y: 'nearest' }) });
    }
  }, [highlight]);

  return <div ref={host} className="h-full min-h-0 overflow-hidden" />;
}
