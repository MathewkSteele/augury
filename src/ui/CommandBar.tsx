import { useEffect, useMemo, useRef, useState } from 'react';
import { CONDITIONS, searchMonsters } from '../data';
import { describeRoll, isDice, roll } from '../engine/dice';
import { tableRng } from '../engine/rng';
import { crLabel } from '../engine/rules';
import { CONDITION_IDS } from '../engine/types';
import { searchTerms } from '../learn/glossary';
import { useLearn } from '../learn/store';
import { newLogId, useStore, type Tab } from '../store';
import { readPrefix } from '../story/campaign';
import { useStory } from '../story/store';
import { preview } from '../story/text';
import { KIND_LABEL } from '../story/types';
import { openPlayerScreen } from './windows';

const GO: [Tab, string][] = [
  ['learn', 'Go to Learn'],
  ['story', 'Go to the story'],
  ['plan', 'Go to Plan a fight'],
  ['table', 'Go to Run a fight'],
];

const clip = (s: string, n = 60): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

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
  const [said, setSaid] = useState('');
  const [rolls, setRolls] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const tab = useStore((s) => s.tab);
  const fighting = useStore((s) => !!s.combat);

  const items = useMemo<Item[]>(() => {
    const s = useStore.getState;
    const out: Item[] = [];
    const needle = q.trim().toLowerCase();

    // A point for the story, from wherever you are: "note the mill burned down".
    const story = (typed: string): Item => {
      const read = readPrefix(typed, 'beat');
      return {
        id: 'note',
        kind: 'Story',
        label: `Add to the story: “${clip(preview(read.raw, useStory.getState().campaign))}”`,
        right: read.kind === 'beat' ? undefined : KIND_LABEL[read.kind],
        run: () => {
          const st = useStory.getState();
          st.addPoint(typed);
          setResult(null);
          setSaid(`Added to session ${st.campaign.session} of the story.`);
          setQ('');
          return true;
        },
      };
    };
    const noted = /^note\s+(\S.*)$/is.exec(q.trim());
    if (noted) return [story(noted[1])];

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
          setSaid('');
          setResult({ total: r.total, label: dice.label, detail });
          setRolls((n) => n + 1);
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
    for (const [to, label] of GO) if (to !== tab) commands.push({ id: to, kind: 'Go', label, run: () => s().setTab(to) });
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
      // Any game word, explained. Enter opens the lesson that teaches it.
      const asked = needle
        .replace(/^(what is|what's|what’s|whats|what are|what does|define|explain|meaning of)\s+(an?\s+|the\s+)?/, '')
        .replace(/\s+mean\??$|\?+$/g, '')
        .trim();
      for (const t of searchTerms(asked, 4)) {
        const lesson = t.lesson;
        out.push({
          id: `t-${t.id}`,
          kind: 'Meaning',
          label: t.term,
          def: t.more ? `${t.short} ${t.more}` : t.short,
          right: lesson ? 'Lesson' : undefined,
          run: lesson
            ? () => {
                useLearn.getState().open(lesson);
                s().setTab('learn');
              }
            : undefined,
        });
      }
      // Anything that is not a roll can also go into the story. It sits last, so it never steals Enter from a match.
      out.push(story(q));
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
          placeholder="2d6+3 · adv+5 · goblin · what is initiative · note the mill burned down"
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
        {said && (
          <div className="cmd-result" aria-live="polite">
            <span className="detail">{said}</span>
          </div>
        )}
        {result && (
          <div className="cmd-result" aria-live="polite">
            {/* Keyed by the roll count, so the die tumbles in again on every roll. */}
            <span key={rolls} className="big">
              {result.total}
            </span>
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
