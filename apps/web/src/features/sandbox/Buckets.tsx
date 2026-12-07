import type { BucketSnap } from '@scope/engine';
import { useT } from '../../i18n';

interface Node { b: BucketSnap; kids: Node[] }

export function Buckets({ list, prev }: { list: BucketSnap[] | null; prev: BucketSnap[] | null }) {
  const { t, m } = useT();
  if (!list) return <p className="m-auto max-w-[36ch] text-center text-muted">{t('bucketsLater')}</p>;
  if (!list.length) return <p className="m-auto max-w-[36ch] text-center text-muted">{t('noBuckets')}</p>;

  const prevVals = new Map<string, string>();
  prev?.forEach((b) => b.vars.forEach((v) => prevVals.set(b.id + ':' + v.name, v.display)));
  const byId = new Map<string, Node>(list.map((b) => [b.id, { b, kids: [] }]));
  const roots: Node[] = [];
  list.forEach((b) => {
    const parent = b.parent ? byId.get(b.parent) : undefined;
    (parent ? parent.kids : roots).push(byId.get(b.id)!);
  });

  const draw = ({ b, kids }: Node) => {
    const tag = b.planned ? t('plan') : b.retained ? t('kept') : '';
    return (
      <div key={b.id} className={`bucket c-${b.color}${b.planned ? ' planned' : ''}${b.retained ? ' retained' : ''}`}>
        <div className="bucket-name">
          {b.emoji} {m(b.label)} {tag && <small>{tag}</small>}
        </div>
        {b.vars.length ? (
          <ul className="marbles">
            {b.vars.map((v) => {
              const fresh = prev && prevVals.get(b.id + ':' + v.name) !== v.display;
              return (
                <li key={v.name} className={`marble${v.locked ? ' locked' : ''}${fresh ? ' fresh' : ''}`} title={v.kind}>
                  <span className="dot" aria-hidden="true" />
                  <b>{v.name}</b>
                  <span className="val">{v.display}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="bucket-empty">{t('empty')}</div>
        )}
        {kids.length > 0 && <div className="mt-1">{kids.map(draw)}</div>}
      </div>
    );
  };
  return <div className="bucket-root">{roots.map(draw)}</div>;
}
