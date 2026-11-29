import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { CLASSES } from '../data/kits';
import type { BookRating } from '../engine/rules';
import { MODEL_NOTES, type Omen, type SimSummary, type Tier, type UnitSummary } from '../engine/sim';
import type { PcDef } from '../engine/types';
import { Term } from './Term';

const pct = (x: number): string => {
  const p = x * 100;
  if (p > 0 && p < 1) return '<1%';
  if (p > 99 && p < 100) return '>99%';
  return `${Math.round(p)}%`;
};

function useWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(Math.round(el.getBoundingClientRect().width));
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/* ---------- the omen ---------- */

const TONE: Record<Omen, string> = { Weal: 'tone-good', 'Weal and Woe': 'tone-warning', Woe: 'tone-critical' };

function OmenMark({ omen }: { omen: Omen }) {
  const common = { width: 30, height: 30, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <div className={`omen-mark ${TONE[omen]}`} aria-hidden>
      {omen === 'Weal' && (
        <svg {...common}>
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      )}
      {omen === 'Weal and Woe' && (
        <svg {...common}>
          <path d="M12 4l9 15.5H3L12 4z" />
          <path d="M12 10v4.5M12 17.2v.3" />
        </svg>
      )}
      {omen === 'Woe' && (
        <svg {...common}>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      )}
    </div>
  );
}

const BOOK_RANK: Record<string, number> = { Trivial: 0, Easy: 1, Medium: 2, Hard: 3, Deadly: 4 };
const TIER_RANK: Record<Tier, number> = { Trivial: 0, Easy: 1, Medium: 2, Hard: 3, Deadly: 4, Lethal: 5, Slaughter: 6 };

function BookLine({ book, tier }: { book: BookRating; tier: Tier }) {
  if (book.label === 'None') return null;
  const gap = TIER_RANK[tier] - BOOK_RANK[book.label];
  const take =
    gap <= -2
      ? 'That’s a lot easier than the official rating says.'
      : gap === -1
        ? 'That’s a bit easier than the official rating says.'
        : gap >= 2
          ? 'That’s a lot harder than the official rating says.'
          : gap === 1 && book.label !== 'Deadly'
            ? 'That’s a bit harder than the official rating says.'
            : gap >= 1
              ? 'The official scale tops out at Deadly, and this is well past it.'
              : 'The two agree.';
  return (
    <div className="book">
      <Term id="by-the-book">By the book</Term> this is <b>{book.label}</b> ({book.adjustedXp.toLocaleString()} adjusted XP, and Deadly starts at{' '}
      {book.thresholds.deadly.toLocaleString()}). Played out, it comes out as <b>{tier}</b>. {take}
    </div>
  );
}

/* ---------- charts ---------- */

function HpRace({ data }: { data: SimSummary['timeline'] }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 196;
  const m = { l: 38, r: 46, t: 12, b: 34 };
  const iw = Math.max(10, w - m.l - m.r);
  const ih = H - m.t - m.b;
  const n = data.length - 1;
  const x = (i: number): number => m.l + (n ? (i / n) * iw : 0);
  const y = (v: number): number => m.t + (1 - v) * ih;
  const path = (k: 'party' | 'monsters'): string =>
    data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`).join('');
  const last = data[n];
  const collide = Math.abs(y(last.party) - y(last.monsters)) < 15;
  const h = hover !== null ? data[hover] : null;

  return (
    <div className="chart" ref={ref}>
      <div className="legend">
        <span>
          <i style={{ background: 'var(--series-1)' }} />
          Party
        </span>
        <span>
          <i style={{ background: 'var(--series-2)' }} />
          Monsters
        </span>
      </div>
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label="Average share of hit points left on each side, round by round">
          {[0, 0.5, 1].map((v) => (
            <g key={v}>
              <line x1={m.l} x2={m.l + iw} y1={y(v)} y2={y(v)} stroke={v === 0 ? 'var(--line-strong)' : 'var(--line)'} />
              <text x={m.l - 8} y={y(v) + 4} textAnchor="end">
                {v * 100}%
              </text>
            </g>
          ))}
          {data.map((d, i) =>
            n <= 8 || i % 2 === 0 ? (
              <text key={i} x={x(i)} y={H - m.b + 16} textAnchor="middle">
                {d.round === 0 ? 'Start' : d.round}
              </text>
            ) : null,
          )}
          <text x={m.l + iw / 2} y={H - 3} textAnchor="middle">
            Round
          </text>
          {h && hover !== null && <line x1={x(hover)} x2={x(hover)} y1={m.t} y2={m.t + ih} stroke="var(--line-strong)" />}
          <path d={path('monsters')} fill="none" stroke="var(--series-2)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          <path d={path('party')} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {(['monsters', 'party'] as const).map((k) => (
            <g key={k}>
              <circle
                cx={x(hover ?? n)}
                cy={y((h ?? last)[k])}
                r={4}
                fill={k === 'party' ? 'var(--series-1)' : 'var(--series-2)'}
                stroke="var(--surface)"
                strokeWidth={2}
              />
              {!collide && hover === null && (
                <text className="val" x={x(n) + 9} y={y(last[k]) + 4}>
                  {pct(last[k])}
                </text>
              )}
            </g>
          ))}
          <rect
            x={m.l - 6}
            y={m.t}
            width={iw + 12}
            height={ih}
            fill="transparent"
            onPointerMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              const t = (e.clientX - box.left - 6) / iw;
              setHover(Math.max(0, Math.min(n, Math.round(t * n))));
            }}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
      )}
      {h && hover !== null && (
        <div className="tip" style={{ left: Math.min(Math.max(x(hover), 90), w - 90), top: m.t + 28 }}>
          <div className="dim">{h.round === 0 ? 'Start of the fight' : `End of round ${h.round}`}</div>
          <div>
            <span className="k" style={{ background: 'var(--series-1)' }} />
            Party {pct(h.party)}
          </div>
          <div>
            <span className="k" style={{ background: 'var(--series-2)' }} />
            Monsters {pct(h.monsters)}
          </div>
        </div>
      )}
      <details className="fold" style={{ marginTop: 6, paddingTop: 6 }}>
        <summary>Show as a table</summary>
        <table className="data" style={{ marginTop: 8 }}>
          <thead>
            <tr>
              <th>Round</th>
              <th>Party HP</th>
              <th>Monster HP</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.round}>
                <td>{d.round === 0 ? 'Start' : d.round}</td>
                <td>{pct(d.party)}</td>
                <td>{pct(d.monsters)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

function columnPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, h, w / 2);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

function DownsBars({ hist }: { hist: number[] }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 196;
  const m = { l: 8, r: 8, t: 22, b: 34 };
  const iw = Math.max(10, w - m.l - m.r);
  const ih = H - m.t - m.b;
  const band = iw / hist.length;
  const bw = Math.min(24, band * 0.6);
  const max = Math.max(...hist, 0.01);
  const cx = (i: number): number => m.l + band * (i + 0.5);

  return (
    <div className="chart" ref={ref}>
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label="Share of fights by how many characters dropped to zero hit points">
          <line x1={m.l} x2={m.l + iw} y1={m.t + ih} y2={m.t + ih} stroke="var(--line-strong)" />
          {hist.map((v, i) => {
            const h = (v / max) * ih;
            return (
              <g key={i} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
                <rect x={cx(i) - band / 2} y={m.t - 16} width={band} height={ih + 16} fill="transparent" />
                {h >= 0.5 && (
                  <path
                    d={columnPath(cx(i) - bw / 2, m.t + ih - h, bw, h)}
                    fill="var(--series-1)"
                    opacity={hover === null || hover === i ? 1 : 0.55}
                  />
                )}
                {v > 0 && (
                  <text className="val" x={cx(i)} y={m.t + ih - h - 6} textAnchor="middle">
                    {pct(v)}
                  </text>
                )}
                <text x={cx(i)} y={H - m.b + 16} textAnchor="middle">
                  {i}
                </text>
              </g>
            );
          })}
          <text x={m.l + iw / 2} y={H - 3} textAnchor="middle">
            Characters dropped
          </text>
        </svg>
      )}
      {hover !== null && (
        <div className="tip" style={{ left: Math.min(Math.max(cx(hover), 100), Math.max(100, w - 100)), top: m.t + 20 }}>
          {hover === 0 ? 'Nobody' : hover === 1 ? '1 character' : `${hover} characters`} dropped in {pct(hist[hover])} of
          fights
        </div>
      )}
    </div>
  );
}

/* ---------- tables ---------- */

function mergeByType(units: UnitSummary[]): (UnitSummary & { count: number })[] {
  const map = new Map<string, UnitSummary & { count: number }>();
  for (const u of units) {
    const key = u.name.replace(/ \d+$/, '');
    const g = map.get(key);
    if (!g) map.set(key, { ...u, name: key, count: 1 });
    else {
      g.count++;
      g.avgDealt += u.avgDealt;
      g.avgTaken += u.avgTaken;
      g.deathRate += u.deathRate;
      g.avgEndHp += u.avgEndHp;
    }
  }
  return [...map.values()].map((g) => ({ ...g, deathRate: g.deathRate / g.count, avgEndHp: g.avgEndHp / g.count }));
}

const Meter = ({ value }: { value: number }) => (
  <span className="meter" aria-hidden>
    <i style={{ width: `${Math.round(Math.min(1, value) * 100)}%` }} />
  </span>
);

/* ---------- the panel ---------- */

interface Props {
  summary: SimSummary;
  book: BookRating;
  party: PcDef[];
  /** monsters in this fight with features the simulator skips */
  blind: { name: string; notes: string[] }[];
  onReroll: () => void;
}

export function Verdict({ summary: s, book, party, blind, onReroll }: Props) {
  const v = s.verdict;
  const monsters = mergeByType(s.monsters);
  const classes = [...new Set(party.map((p) => p.klass))];
  const highLevel = party.some((p) => p.level > 10);

  return (
    <>
      <div className="omen">
        <OmenMark omen={v.omen} />
        <div>
          <div className="omen-word">{v.omen}</div>
          <div className="omen-tier">
            <Term id="verdict">{v.tier} encounter</Term>
          </div>
        </div>
      </div>
      <p className="omen-blurb">{v.blurb}</p>
      <BookLine book={book} tier={v.tier} />
      {(blind.length > 0 || highLevel) && (
        <div className="blind">
          These aren’t counted in the numbers above:
          <ul>
            {blind.map((b) => (
              <li key={b.name}>
                <b>{b.name}</b> is played without: {b.notes.join('; ')}.
              </li>
            ))}
            {highLevel && (
              <li>
                Above level 10 the characters are played without most of their best spells and healing, so the party is
                tougher than this says.
              </li>
            )}
          </ul>
        </div>
      )}

      <div className="tiles">
        {[
          ['Party wins', pct(s.win)],
          ['Total party kill', pct(s.tpk)],
          ['Someone drops', pct(s.anyDown)],
          ['Someone dies', pct(s.anyDeath)],
          ['Rounds', s.avgRounds.toFixed(1)],
          ['Hit points lost', pct(s.hpLost)],
          ['Spell slots spent', pct(s.slotsSpent)],
        ].map(([label, value]) => (
          <div className="tile" key={label}>
            <div className="label">{label}</div>
            <div className="value">{value}</div>
          </div>
        ))}
      </div>

      <div className="charts">
        <div className="chart-card">
          <h3>Hit points left, round by round</h3>
          <div className="sub">The average share each side still has</div>
          <HpRace data={s.timeline} />
        </div>
        <div className="chart-card">
          <h3>How many characters dropped</h3>
          <div className="sub">Share of fights where that many hit 0</div>
          <DownsBars hist={s.downsHist} />
        </div>
      </div>

      <div className="tables">
        <table className="data">
          <thead>
            <tr>
              <th>Character</th>
              <th>Drops</th>
              <th>Dies</th>
              <th>Dealt</th>
              <th>Taken</th>
            </tr>
          </thead>
          <tbody>
            {s.pcs.map((u, i) => (
              <tr key={i}>
                <td>{u.name}</td>
                <td>
                  <Meter value={u.downRate} />
                  {pct(u.downRate)}
                </td>
                <td>{pct(u.deathRate)}</td>
                <td>{u.avgDealt.toFixed(0)}</td>
                <td>{u.avgTaken.toFixed(0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table className="data">
          <thead>
            <tr>
              <th>Monster</th>
              <th>Killed</th>
              <th>Dealt</th>
              <th>HP left</th>
            </tr>
          </thead>
          <tbody>
            {monsters.map((u) => (
              <tr key={u.name}>
                <td>
                  {u.name}
                  {u.count > 1 ? ` × ${u.count}` : ''}
                </td>
                <td>{pct(u.deathRate)}</td>
                <td>{u.avgDealt.toFixed(0)}</td>
                <td>{pct(u.avgEndHp)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <details className="fold">
        <summary>
          Watch a typical fight ({s.sampleOutcome === 'win' ? 'a win' : s.sampleOutcome === 'tpk' ? 'a wipe' : 'a stalemate'})
        </summary>
        <div className="playlog">
          {s.sample.map((line, i) =>
            line.startsWith('—') ? (
              <div key={i} className="round">
                {line.replace(/—/g, '').trim()}
              </div>
            ) : line.startsWith('  ') ? (
              <div key={i} className="line">
                {line.trim()}
              </div>
            ) : (
              <div key={i} className="turn">
                {line}
              </div>
            ),
          )}
        </div>
      </details>

      <details className="fold">
        <summary>What this assumes</summary>
        <ul className="notes">
          {MODEL_NOTES.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
        <ul className="notes">
          {classes.map((k) => (
            <li key={k}>
              <b>{CLASSES[k].label}:</b> {CLASSES[k].build}. Left out: {party.find((p) => p.klass === k)!.unmodeled.join(', ')}.
            </li>
          ))}
        </ul>
      </details>

      <div className="row between hint" style={{ marginTop: 14 }}>
        <span>
          {s.iterations.toLocaleString()} fights simulated in {Math.max(1, Math.round(s.ms))} ms
        </span>
        <button className="btn small ghost" onClick={onReroll} title="Run it again with different dice to see how much the numbers wobble">
          Reroll the dice
        </button>
      </div>
    </>
  );
}
