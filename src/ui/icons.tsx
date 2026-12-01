import type { Tab } from '../store';
import type { PointKind } from '../story/types';

/** Small line drawings. All are decoration beside a text label, so they are hidden from screen readers. */

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** The mark beside the name: an eye inside an astrolabe ring. */
export function Sigil() {
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return `M${(16 + c * 12.2).toFixed(2)} ${(16 + s * 12.2).toFixed(2)}L${(16 + c * 14.6).toFixed(2)} ${(16 + s * 14.6).toFixed(2)}`;
  }).join('');
  return (
    <svg className="sigil" width="34" height="34" viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="14.6" fill="none" stroke="currentColor" strokeWidth="0.8" opacity="0.55" />
      <path d={ticks} stroke="currentColor" strokeWidth="1" opacity="0.8" />
      <circle cx="16" cy="16" r="10.6" fill="none" stroke="currentColor" strokeWidth="0.6" opacity="0.4" />
      <path d="M7 16s3.2-5.4 9-5.4S25 16 25 16s-3.2 5.4-9 5.4S7 16 7 16z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="16" cy="16" r="2.5" fill="currentColor" />
    </svg>
  );
}

const TAB_PATHS: Record<Tab, string> = {
  // an open book
  learn: 'M10 5.4C8.2 4.2 5.8 3.8 3 4.2v10.6c2.8-.4 5.2 0 7 1.2 1.8-1.2 4.2-1.6 7-1.2V4.2c-2.8-.4-5.2 0-7 1.2ZM10 5.4V16',
  // a quill
  story: 'M16.6 3.4C11 3.8 7 7.2 5.6 12.6L4 16.6M6 12.8c3.4.4 6.6-1.2 8.2-4.4M8.6 10.4l5-5',
  // a candle: the session itself
  night: 'M10 2.6c1.6 1.8 2.6 3.2 2.6 4.6a2.6 2.6 0 0 1-5.2 0c0-1.4 1-2.8 2.6-4.6ZM7.4 10.4h5.2V17H7.4ZM5 17h10',
  // an eye: reading how the fight will go
  plan: 'M2.8 10s2.6-4.6 7.2-4.6S17.2 10 17.2 10s-2.6 4.6-7.2 4.6S2.8 10 2.8 10ZM10 8.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6Z',
  // crossed swords
  table: 'M4 3.6l8.6 8.6M11 13.8l3-3M13.8 13.8l2.4 2.4M16 3.6l-8.6 8.6M9 13.8l-3-3M6.2 13.8l-2.4 2.4',
};

export function TabIcon({ tab }: { tab: Tab }) {
  return (
    <svg width="17" height="17" viewBox="0 0 20 20" aria-hidden {...line}>
      <path d={TAB_PATHS[tab]} />
    </svg>
  );
}

const KIND_PATHS: Record<PointKind, string> = {
  // a diamond: something happened
  beat: 'M8 3l5 5-5 5-5-5Z',
  // a fork in the road
  choice: 'M8 14V8.6M8 8.6L3.6 3.4M8 8.6l4.4-5.2M3.4 6V3.2h2.8M12.6 6V3.2H9.8',
  // a magnifying glass
  clue: 'M6.8 2.6a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4ZM10 10l3.8 3.8',
  // a thread left trailing
  loose: 'M2.6 13.4c1.6-5.2 8.8-2 7.4-6.6A2.5 2.5 0 1 0 5.8 8.2M10.2 8.4l3.4 4.8',
  // a coin
  reward: 'M8 2.4a5.6 5.6 0 1 0 0 11.2A5.6 5.6 0 0 0 8 2.4ZM8 5.2l2 2.8-2 2.8-2-2.8Z',
  // a crescent moon: while the party slept
  meanwhile: 'M12.2 10.6A5.6 5.6 0 1 1 6.6 2.6a4.6 4.6 0 0 0 5.6 8Z',
  // a candle flame
  idea: 'M8 1.8c2.4 2.6 4 4.6 4 7a4 4 0 0 1-8 0c0-2.4 1.6-4.4 4-7ZM8 8.8c.9 1 1.4 1.7 1.4 2.5a1.4 1.4 0 0 1-2.8 0c0-.8.5-1.5 1.4-2.5Z',
};

export function KindIcon({ kind }: { kind: PointKind }) {
  return (
    <svg className={`kind-icon k-${kind}`} width="15" height="15" viewBox="0 0 16 16" aria-hidden {...line}>
      <path d={KIND_PATHS[kind]} />
    </svg>
  );
}

export function D20Icon() {
  return (
    <svg width="17" height="17" viewBox="0 0 20 20" aria-hidden {...line}>
      <path d="M10 1.8 17.4 6v8L10 18.2 2.6 14V6ZM10 1.8v4.6M2.6 6l7.4.4 7.4-.4M10 6.4 5.2 14h9.6Z" />
    </svg>
  );
}

export function Quill() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden {...line}>
      <path d={TAB_PATHS.story} />
    </svg>
  );
}

/** A countdown clock drawn as a dial of wedges, filled clockwise from the top. */
export function ClockDial({ filled, of, size = 30 }: { filled: number; of: number; size?: number }) {
  const r = 12.5;
  const gap = of > 1 ? 0.07 : 0;
  const at = (a: number): string => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  const wedges = Array.from({ length: of }, (_, i) => {
    const a0 = (i / of) * Math.PI * 2 - Math.PI / 2 + gap;
    const a1 = ((i + 1) / of) * Math.PI * 2 - Math.PI / 2 - gap;
    return `M0 0L${at(a0)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${at(a1)}Z`;
  });
  return (
    <svg className={`dial${filled >= of ? ' full' : ''}`} width={size} height={size} viewBox="-16 -16 32 32" aria-hidden>
      <circle r="15" className="rim" />
      {wedges.map((d, i) => (
        <path key={i} d={d} className={i < filled ? 'on' : 'off'} />
      ))}
      <circle r="2.2" className="hub" />
    </svg>
  );
}

/** The slow-turning circle behind everything. Pure decoration. */
export function ArcaneCircle() {
  const ring = (n: number, r0: number, r1: number, every = 1): string =>
    Array.from({ length: n }, (_, i) => {
      if (i % every) return '';
      const a = (i / n) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      return `M${(c * r0).toFixed(1)} ${(s * r0).toFixed(1)}L${(c * r1).toFixed(1)} ${(s * r1).toFixed(1)}`;
    }).join('');
  const star = (points: number, skip: number, r: number): string =>
    Array.from({ length: points }, (_, i) => {
      const a = ((i * skip) / points) * Math.PI * 2 - Math.PI / 2;
      return `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
    }).join('') + 'Z';
  const nodes = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.cos(a) * 214, y: Math.sin(a) * 214 };
  });
  return (
    <svg viewBox="-300 -300 600 600" aria-hidden fill="none" stroke="currentColor">
      <circle r="294" strokeWidth="1.4" />
      <circle r="276" strokeWidth="0.8" />
      <path d={ring(72, 276, 284)} strokeWidth="0.8" />
      <path d={ring(72, 276, 294, 6)} strokeWidth="1.6" />
      <circle r="214" strokeWidth="1" />
      <path d={star(7, 3, 214)} strokeWidth="1.1" />
      <path d={star(7, 2, 214)} strokeWidth="0.6" opacity="0.6" />
      {nodes.map((n, i) => (
        <circle key={i} cx={n.x.toFixed(1)} cy={n.y.toFixed(1)} r="9" strokeWidth="1.2" />
      ))}
      <circle r="92" strokeWidth="1" />
      <path d={star(3, 1, 92)} strokeWidth="1" />
      <circle r="30" strokeWidth="1.2" />
    </svg>
  );
}
