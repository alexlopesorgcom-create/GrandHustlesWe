import { Fragment, type CSSProperties, type ReactNode } from 'react';

/**
 * Editorial emphasis: the copy marks words with asterisks ('Eleven divisions. *One system.*') and
 * they are set in the italic of the editorial serif. The text itself does not change, so headings
 * keep the same accessible name.
 */
export function Emph({ text }: { text: string }) {
  const parts = text.split(/\*([^*]+)\*/g);
  return <>{parts.map((p, i) => (i % 2 ? <em key={i}>{p}</em> : p))}</>;
}

/**
 * A title split into words for a scroll reveal: each word is a span that carries its index (--i), and
 * the words between asterisks are set in the editorial italic. Spaces stay plain text, so the
 * heading reads and copies as one sentence.
 */
export function Words({ text, className = 'site-word' }: { text: string; className?: string }) {
  let i = 0;
  const out: ReactNode[] = [];
  text.split(/\*([^*]+)\*/g).forEach((chunk, k) => {
    if (!chunk) return;
    const words = chunk
      .split(/(\s+)/)
      .filter(Boolean)
      .map((w) =>
        /^\s+$/.test(w) ? (
          w
        ) : (
          <span key={i} className={className} style={{ '--i': i++ } as CSSProperties}>
            {w}
          </span>
        ),
      );
    out.push(k % 2 ? <em key={k}>{words}</em> : <Fragment key={k}>{words}</Fragment>);
  });
  return <>{out}</>;
}
