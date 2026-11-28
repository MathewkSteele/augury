import { useEffect, useMemo, useRef, useState } from 'react';
import { CONDITIONS, searchMonsters } from '../data';
import { describeRoll, isDice, roll } from '../engine/dice';
import { tableRng } from '../engine/rng';
import { crLabel } from '../engine/rules';
import { CONDITION_IDS } from '../engine/types';
import { newLogId, useStore } from '../store';
import { openPlayerScreen } from './windows';

interface Item {
  id: string;
  kind: string;
  label: string;
  right?: string;
  def?: string;
  /** return true to keep the bar open */
  run?: () => boolean | void;
}

function toDice(q: string): { expr: string; label: string } | null {
  const s = q.trim().toLowerCase();
  if (!s) return null;
  let m = /^(adv|dis)(?:advantage|antage)?\s*([+-]\s*\d+)?$/.exec(s);
  if (m) {
    const bonus = (m[2] ?? '').replace(/\s/g, '');
    return {
      expr: `2d20k${m[1] === 'adv' ? 'h' : 'l'}1${bonus}`,
      label: `d20${bonus} with ${m[1] === 'adv' ? 'advantage' : 'disadvantage'}`,
    };
  }
  m = /^([+-]\s*\d+)$/.exec(s);
  if (m) {
    const bonus = m[1].replace(/\s/g, '');
    return { expr: `1d20${bonus}`, label: `d20${bonus}` };
  }
  return isDice(s) ? { expr: s, label: s } : null;
}

export function CommandBar({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const [result, setResult] = useState<{ total: number; label: string; detail: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const tab = useStore((s) => s.tab);
  const fighting = useStore((s) => !!s.combat);

  const items = useMemo<Item[]>(() => {
    const s = useStore.getState;
    const out: Item[] = [];
    const needle = q.trim().toLowerCase();

    const dice = toDice(q);
    if (dice) {
      out.push({
        id: 'dice',
        kind: 'Roll',
        label: dice.label,
        right: 'Enter',
        run: () => {
          const r = roll(dice.expr, tableRng);
          const detail = describeRoll(r);
          setResult({ total: r.total, label: dice.label, detail });
          s().pushLog([{ id: newLogId(), kind: 'roll', text: dice.label, total: r.total, detail, applied: [] }]);
          input.current?.select();
          return true;
        },
      });
    }

    const commands: Item[] = [];
    if (fighting) {
      commands.push({ id: 'next', kind: 'Do', label: 'Next turn', right: 'N', run: () => s().nextTurn() });
      commands.push({ id: 'prev', kind: 'Do', label: 'Previous turn', right: 'P', run: () => s().prevTurn() });
    }
    commands.push({ id: 'player', kind: 'Do', label: 'Open the player screen', run: openPlayerScreen });
    commands.push(
      tab === 'plan'
        ? { id: 'table', kind: 'Go', label: 'Go to the table', run: () => s().setTab('table') }
        : { id: 'plan', kind: 'Go', label: 'Go to the omens', run: () => s().setTab('plan') },
    );
    commands.push({ id: 'clear', kind: 'Do', label: 'Clear the roll log', run: () => s().clearLog() });
    for (const c of commands) if (!needle || c.label.toLowerCase().includes(needle)) out.push(c);

    if (needle && !dice) {
      const toFight = tab === 'table' && fighting;
      for (const m of searchMonsters(needle, 8)) {
        out.push({
          id: `m-${m.id}`,
          kind: 'Monster',
          label: `Add ${m.name} to the ${toFight ? 'fight' : 'encounter'}`,
          right: `CR ${crLabel(m.cr)}`,
          run: () => {
            if (toFight) s().addToCombat(m.id);
            else s().addMonster(m.id);
            input.current?.select();
            return true;
          },
        });
      }
      for (const c of CONDITION_IDS) {
        if (c.startsWith(needle)) out.push({ id: `c-${c}`, kind: 'Rule', label: c, def: CONDITIONS[c] });
      }
    }
    return out;
  }, [q, tab, fighting]);

  useEffect(() => setIdx(0), [q]);
  useEffect(() => input.current?.focus(), []);

  const run = (item: Item | undefined) => {
    if (!item?.run) return;
    if (item.run() !== true) onClose();
  };

  return (
    <div className="scrim" onClick={onClose}>
      <div className="modal" role="dialog" aria-label="Roll dice, add monsters, run commands" onClick={(e) => e.stopPropagation()}>
        <input
          ref={input}
          className="cmd-input"
          placeholder="2d6+3 · adv+5 · goblin · prone · next"
          aria-label="Command"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose();
            else if (e.key === 'ArrowDown') {
              e.preventDefault();
              setIdx((i) => Math.min(items.length - 1, i + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setIdx((i) => Math.max(0, i - 1));
            } else if (e.key === 'Enter') run(items[idx]);
          }}
        />
        {result && (
          <div className="cmd-result" aria-live="polite">
            <span className="big">{result.total}</span>
            <span className="detail">
              {result.label} → {result.detail}
            </span>
          </div>
        )}
        <div className="cmd-list">
          {items.length === 0 && <div className="hint" style={{ padding: 12 }}>Nothing matches. Try dice like 4d6kh3, a monster name, or a condition.</div>}
          {items.map((it, i) => (
            <button key={it.id} className={`cmd-item${i === idx ? ' active' : ''}`} onMouseEnter={() => setIdx(i)} onClick={() => run(it)}>
              <span className="kind">{it.kind}</span>
              <span>
                {it.label}
                {it.def && <div className="def">{it.def}</div>}
              </span>
              {it.right && <span className="right">{it.right}</span>}
            </button>
          ))}
        </div>
        <div className="cmd-foot">
          <span>↑↓ to move</span>
          <span>Enter to run</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
