import { format } from './messages/catalog';
import type { Lang, Step } from './types';

/** A step rendered to plain text in one language: the same shape the legacy simulator produced. */
export type TextStep = Omit<Step, 'msg' | 'buckets'> & {
  text: string;
  buckets: (Omit<Step['buckets'][number], 'label'> & { label: string })[];
};

export function localize(steps: Step[], lang: Lang): TextStep[] {
  return steps.map(({ msg, buckets, ...rest }) => ({
    ...rest,
    text: format(msg, lang),
    buckets: buckets.map((b) => ({ ...b, label: format(b.label, lang) })),
  }));
}
