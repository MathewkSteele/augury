import { useEffect, useState } from 'react';
import { roll, type RollResult } from '../engine/dice';
import { tableRng } from '../engine/rng';
import { newLogId, useStore } from '../store';
import { addDie, canUseMode, poolLabel, poolToExpr, removeDie, SIDES, type Mode, type Pool, type Side } from './dice';
import { Term } from './Term';

interface Rolled {
  id: number;
  label: string;
  result: RollResult;
}

/** A die's outline, drawn roughly the shape of the real thing. */
function DieShape({ sides }: { sides: Side }) {
  const shape: Record<Side, string> = {
    4: 'M16 3 29 27H3Z',
    6: 'M5 5h22v22H5Z',
    8: 'M16 2 29 16 16 30 3 16Z',
    10: 'M16 2 29 13 16 30 3 13Z',
    12: 'M16 2 28 10 25 26H7L4 10Z',
    20: 'M16 2 28 9v14L16 30 4 23V9Z',
    100: 'M16 2 29 13 16 30 3 13Z',
  };
  return (
    <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden>
      <path d={shape[sides]} fill="rgba(217,178,95,0.12)" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      {sides === 20 && <path d="M16 2v8M4 9l12 1 12-1M16 10 8 23h16Z" fill="none" stroke="currentColor" strokeWidth="0.8" opacity="0.6" />}
    </svg>
  );
}

let nextId = 1;

/** The dice, as a panel that slides in from the right. Every roll also goes into the fight log. */
export function DiceTray({ onClose }: { onClose: () => void }) {
  const [pool, setPool] = useState<Pool>({});
  const [bonus, setBonus] = useState(0);
  const [mode, setMode] = useState<Mode>('normal');
  const [history, setHistory] = useState<Rolled[]>([]);
  const latest = history[0];
  const expr = poolToExpr(pool, bonus, mode);
  const singleD20 = canUseMode(pool);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const throwDice = (text: string, label: string) => {
    if (!text) return;
    const result = roll(text, tableRng);
    setHistory((h) => [{ id: nextId++, label, result }, ...h].slice(0, 12));
    const detail = result.parts
      .map((p) => (p.term.sides === 0 ? String(p.term.sign * p.term.count) : `[${p.rolls.map((v, i) => (p.kept[i] ? v : `~${v}~`)).join(', ')}]`))
      .join(' ');
    useStore.getState().pushLog([{ id: newLogId(), kind: 'roll', text: label, total: result.total, detail: `${detail} = ${result.total}`, applied: [] }]);
  };

  return (
    <aside className="tray" role="dialog" aria-label="Dice">
      <div className="tray-head">
        <h2>Dice</h2>
        <button className="x" aria-label="Close the dice" onClick={onClose}>
          ×
        </button>
      </div>

      <div className="tray-quick">
        <button className="btn small" onClick={() => throwDice('1d20', 'd20')}>
          d20
        </button>
        <button className="btn small" onClick={() => throwDice('2d20kh1', 'd20 with advantage')}>
          d20, <Term id="advantage">advantage</Term>
        </button>
        <button className="btn small" onClick={() => throwDice('2d20kl1', 'd20 with disadvantage')}>
          d20, <Term id="disadvantage">disadvantage</Term>
        </button>
      </div>

      <p className="hint">Or build a roll: click a die to add it, right-click to take one away.</p>
      <div className="tray-dice">
        {SIDES.map((s) => (
          <button
            key={s}
            className={`die${pool[s] ? ' on' : ''}`}
            aria-label={`Add a d${s}${pool[s] ? `, ${pool[s]} in the pool` : ''}`}
            onClick={() => setPool((p) => addDie(p, s))}
            onContextMenu={(e) => {
              e.preventDefault();
              setPool((p) => removeDie(p, s));
            }}
          >
            <DieShape sides={s} />
            <span className="die-name">d{s}</span>
            {pool[s] ? <span className="die-count">{pool[s]}</span> : null}
          </button>
        ))}
      </div>

      <div className="tray-row">
        <span className="lf-inline">Add</span>
        <div className="stepper">
          <button aria-label="One less" onClick={() => setBonus((b) => Math.max(-30, b - 1))}>
            −
          </button>
          <span>{bonus > 0 ? `+${bonus}` : bonus}</span>
          <button aria-label="One more" onClick={() => setBonus((b) => Math.min(30, b + 1))}>
            +
          </button>
        </div>
        {singleD20 && (
          <div className="seg" role="group" aria-label="Advantage">
            {(['normal', 'adv', 'dis'] as Mode[]).map((m) => (
              <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>
                {m === 'normal' ? 'Normal' : m === 'adv' ? 'Adv.' : 'Dis.'}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="tray-go">
        <button className="btn primary" disabled={!expr} onClick={() => throwDice(expr, poolLabel(pool, bonus, mode))}>
          {expr ? `Roll ${poolLabel(pool, bonus, mode)}` : 'Pick some dice'}
        </button>
        <button
          className="btn ghost"
          disabled={!expr && !bonus}
          onClick={() => {
            setPool({});
            setBonus(0);
            setMode('normal');
          }}
        >
          Clear
        </button>
      </div>

      {latest && (
        <div className="tray-result" aria-live="polite">
          <span key={latest.id} className="big">
            {latest.result.total}
          </span>
          <div>
            <div className="tray-label">{latest.label}</div>
            <div className="tray-faces">
              {latest.result.parts.map((p, i) =>
                p.term.sides === 0 ? (
                  <span key={i} className="face flat">
                    {p.term.sign < 0 ? '−' : '+'}
                    {p.term.count}
                  </span>
                ) : (
                  p.rolls.map((v, j) => (
                    <span
                      key={`${i}-${j}`}
                      className={`face${p.kept[j] ? '' : ' dropped'}${p.term.sides === 20 && v === 20 && p.kept[j] ? ' crit' : ''}${p.term.sides === 20 && v === 1 && p.kept[j] ? ' fumble' : ''}`}
                      title={`d${p.term.sides}${p.kept[j] ? '' : ', not counted'}`}
                    >
                      {v}
                    </span>
                  ))
                ),
              )}
            </div>
          </div>
        </div>
      )}

      {history.length > 1 && (
        <>
          <div className="section-title" style={{ marginTop: 16 }}>
            Earlier
          </div>
          <ol className="tray-history">
            {history.slice(1).map((h) => (
              <li key={h.id}>
                <span>{h.label}</span>
                <b>{h.result.total}</b>
              </li>
            ))}
          </ol>
        </>
      )}
      <p className="hint" style={{ marginTop: 14 }}>
        Rolls also show up in the Rolls list on Run a fight. You can roll from the Ctrl+K bar too, by typing something like 2d6+3.
      </p>
    </aside>
  );
}
