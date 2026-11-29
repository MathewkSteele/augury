import { useEffect, useState, type MouseEvent } from 'react';
import { CONDITIONS, MONSTER_BY_ID } from '../data';
import { buildPc, CLASSES } from '../data/kits';
import { isDice, roll } from '../engine/dice';
import { die, tableRng } from '../engine/rng';
import { crLabel } from '../engine/rules';
import { CONDITION_IDS, type CombatantDef } from '../engine/types';
import { newLogId, useStore, type Combat, type Combatant, type LogEntry } from '../store';
import { fightLine } from '../story/fight';
import { useStory } from '../story/store';
import { rollAction, SAVE_ABBR } from './rolls';
import { Term } from './Term';
import { StatBlock } from './StatBlock';

const stop = (e: MouseEvent) => e.stopPropagation();
const act = () => useStore.getState();

function Pips({
  total,
  filled,
  kind = '',
  label,
  onSet,
}: {
  total: number;
  filled: number;
  kind?: string;
  label: string;
  onSet?: (n: number) => void;
}) {
  return (
    <span className="pips" role="group" aria-label={`${label}: ${filled} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <button
          key={i}
          className={`pip ${kind}${i < filled ? ' full' : ''}`}
          disabled={!onSet}
          aria-label={`${label} ${i + 1}`}
          onClick={() => onSet?.(i < filled ? i : i + 1)}
        />
      ))}
    </span>
  );
}

function Row({ c, active, selected }: { c: Combatant; active: boolean; selected: boolean }) {
  const [val, setVal] = useState('');
  const [menu, setMenu] = useState(false);

  const amount = (): number => {
    const v = val.trim();
    if (!v) return 0;
    if (isDice(v)) return Math.max(0, roll(v, tableRng).total);
    const n = Math.floor(Number(v));
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  };
  const hit = () => {
    const n = amount();
    if (n) act().damage(c.id, n);
    setVal('');
  };
  const mend = () => {
    const n = amount();
    if (n) act().heal(c.id, n);
    setVal('');
  };
  const rollDeathSave = () => {
    const r = die(tableRng, 20);
    const base = { id: newLogId(), kind: 'note' as const, who: c.name, applied: [] };
    if (r === 20) {
      act().heal(c.id, 1);
      act().pushLog([{ ...base, text: 'rolls a natural 20 on a death save and is back up with 1 HP!' }]);
    } else if (r === 1) {
      act().deathSave(c.id, false);
      act().deathSave(c.id, false);
      act().pushLog([{ ...base, text: 'rolls a natural 1 on a death save: two failures.' }]);
    } else {
      act().deathSave(c.id, r >= 10);
      act().pushLog([{ ...base, text: `death save: ${r}, ${r >= 10 ? 'a success' : 'a failure'}.` }]);
    }
  };

  const frac = c.maxHp ? c.hp / c.maxHp : 0;
  const cls = ['c-row', c.side, active ? 'active' : '', selected ? 'selected' : '', c.dead ? 'dead' : ''].join(' ');

  return (
    <div className={cls} onClick={() => act().select(c.id)} aria-current={active ? 'true' : undefined}>
      <input
        key={c.init}
        className="field c-init"
        type="number"
        aria-label={`Initiative for ${c.name}`}
        defaultValue={c.init}
        onClick={stop}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onBlur={(e) => {
          const n = Math.round(Number(e.target.value));
          if (Number.isFinite(n) && n !== c.init) act().setInit(c.id, n);
        }}
      />
      <div className="c-main">
        <button className="c-name">
          {c.name}
          {c.dead ? ' (dead)' : ''}
        </button>
        {(c.conditions.length > 0 || c.concentrating || c.hidden || c.temp > 0) && (
          <div className="c-tags" onClick={stop}>
            {c.concentrating && (
              <button className="chip on" title="Concentrating on a spell. Click to end it." onClick={() => act().patch(c.id, { concentrating: false })}>
                concentrating
              </button>
            )}
            {c.conditions.map((k) => (
              <button key={k} className="chip on" title={`${CONDITIONS[k]} Click to remove.`} onClick={() => act().toggleCondition(c.id, k)}>
                {k}
              </button>
            ))}
            {c.temp > 0 && <span className="chip">{c.temp} temp HP</span>}
            {c.hidden && <span className="chip">hidden from players</span>}
          </div>
        )}
      </div>
      <div className="c-ac">
        <small>AC</small>
        {c.ac}
      </div>
      <div className="hp">
        <div className="nums">
          <b>{c.hp}</b>
          <span>of {c.maxHp}</span>
        </div>
        <div className="bar">
          <i className={frac <= 0.25 ? 'crit' : frac <= 0.5 ? 'warn' : ''} style={{ width: `${Math.round(frac * 100)}%` }} />
        </div>
      </div>
      <div className="c-ops" onClick={stop}>
        <input
          className="field"
          placeholder="2d6+3"
          aria-label={`Damage or healing for ${c.name}`}
          title="A number or dice. Enter deals damage, Shift+Enter heals."
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.shiftKey ? mend : hit)();
          }}
        />
        <button className="btn small danger" onClick={hit}>
          Hit
        </button>
        <button className="btn small" onClick={mend}>
          Heal
        </button>
        <div className="pop">
          <button className="btn small ghost" aria-label={`More for ${c.name}`} aria-expanded={menu} onClick={() => setMenu(!menu)}>
            ⋯
          </button>
          {menu && (
            <>
              <div className="pop-back" onClick={() => setMenu(false)} />
              <div className="pop-menu">
                {CONDITION_IDS.map((k) => (
                  <button
                    key={k}
                    className={`chip${c.conditions.includes(k) ? ' on' : ''}`}
                    title={CONDITIONS[k]}
                    onClick={() => act().toggleCondition(c.id, k)}
                  >
                    {k}
                  </button>
                ))}
                <div className="sep" />
                <button className={`chip${c.concentrating ? ' on' : ''}`} onClick={() => act().patch(c.id, { concentrating: !c.concentrating })}>
                  concentrating
                </button>
                <button className={`chip${c.hidden ? ' on' : ''}`} onClick={() => act().patch(c.id, { hidden: !c.hidden })}>
                  hidden from players
                </button>
                <button
                  className="chip"
                  onClick={() => {
                    const n = amount();
                    act().patch(c.id, { temp: n });
                    setVal('');
                    setMenu(false);
                  }}
                  title="Type a number in the box first"
                >
                  set temp HP{val.trim() ? ` to ${val.trim()}` : ''}
                </button>
                <button
                  className="chip"
                  onClick={() => {
                    setMenu(false);
                    act().removeCombatant(c.id);
                  }}
                >
                  remove from fight
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      {c.side === 'pc' && c.hp === 0 && !c.dead && (
        <div className="ds" onClick={stop}>
          <span>
            <Term id="death-save">Death saves</Term>
          </span>
          <Pips total={3} filled={c.dsPass} kind="pass" label="Successes" />
          <Pips total={3} filled={c.dsFail} kind="fail" label="Failures" />
          <button className="btn small" onClick={rollDeathSave}>
            Roll
          </button>
          <button className="btn small ghost" onClick={() => act().deathSave(c.id, true)}>
            Pass
          </button>
          <button className="btn small ghost" onClick={() => act().deathSave(c.id, false)}>
            Fail
          </button>
        </div>
      )}
    </div>
  );
}

function Detail({ c }: { c: Combatant }) {
  const party = useStore((s) => s.party);
  const condition = useStore((s) => s.condition);
  let def: CombatantDef | null = null;
  let subtitle: string | undefined;
  if (c.monsterId) {
    const m = MONSTER_BY_ID.get(c.monsterId);
    if (m) {
      def = m;
      subtitle = `${m.size} ${m.type} · CR ${crLabel(m.cr)} · ${m.xp.toLocaleString()} XP`;
    }
  } else {
    const spec = party.find((p) => p.id === c.id);
    if (spec) {
      def = buildPc(spec, condition);
      subtitle = `Level ${spec.level} ${CLASSES[spec.klass].label} · ${CLASSES[spec.klass].build}`;
    }
  }
  if (!def) return <p className="hint">No stat block on file for {c.name}.</p>;
  const named: CombatantDef = { ...def, name: c.name };
  const legendary = def.legendary?.perRound ?? 0;
  const lr = def.traits.legendaryResistance ?? 0;

  return (
    <StatBlock
      def={named}
      subtitle={subtitle}
      spent={c.spent}
      onRoll={(a, mode) => {
        act().pushLog(rollAction(c.name, named, a, mode));
        if (a.recharge && !c.spent.includes(a.name)) act().patch(c.id, { spent: [...c.spent, a.name] });
      }}
      onLegendary={(cost) => act().patch(c.id, { legendaryLeft: Math.max(0, c.legendaryLeft - cost) })}
    >
      {(legendary > 0 || lr > 0) && (
        <dl>
          {legendary > 0 && (
            <>
              <dt>Legendary actions</dt>
              <dd>
                <Pips total={legendary} filled={c.legendaryLeft} label="Legendary actions left" onSet={(n) => act().patch(c.id, { legendaryLeft: n })} />
              </dd>
            </>
          )}
          {lr > 0 && (
            <>
              <dt>Legendary Resistance</dt>
              <dd>
                <Pips total={lr} filled={c.lrLeft} label="Legendary Resistances left" onSet={(n) => act().patch(c.id, { lrLeft: n })} />
              </dd>
            </>
          )}
        </dl>
      )}
    </StatBlock>
  );
}

function Entry({ e, combat, fresh }: { e: LogEntry; combat: Combat | null; fresh: boolean }) {
  if (e.kind === 'note') {
    return (
      <div className="entry note">
        {e.who && <b>{e.who} </b>}
        {e.text}
      </div>
    );
  }
  if (e.kind === 'roll') {
    return (
      <div className="entry">
        <div className="head">
          <span className="big">{e.total}</span>
          <b>{e.text}</b>
          <span className="detail">{e.detail}</span>
        </div>
      </div>
    );
  }
  const targets =
    combat && fresh
      ? combat.order.map((id) => combat.byId[id]).filter((t) => t && !t.dead && t.side !== e.whoSide)
      : [];
  const apply = (id: string, amount: number) => {
    if (amount > 0) act().damage(id, amount);
    act().markApplied(e.id, id);
  };

  return (
    <div className="entry">
      <div className="who">{e.who}</div>
      <div className="head">
        <b>{e.text}</b>
        {e.kind === 'save' && e.save ? (
          <>
            <span className="big">DC {e.save.dc}</span>
            <span className="detail">{SAVE_ABBR[e.save.ability]} save</span>
          </>
        ) : e.autoHit ? (
          <span className="badge">HITS AUTOMATICALLY</span>
        ) : (
          <>
            <span className="big">{e.total}</span>
            <span className="detail">to hit · {e.detail}</span>
          </>
        )}
        {e.crit && <span className="badge tone-warning">CRIT</span>}
        {e.fumble && <span className="badge tone-critical">NATURAL 1</span>}
      </div>
      {e.damage !== undefined && (
        <div>
          <b>{e.damage}</b> damage <span className="detail">({e.damageText})</span>
          {e.save?.half ? <span className="detail"> · half on a save</span> : null}
        </div>
      )}
      {e.rider && <div className="detail">{e.rider}</div>}
      {targets.length > 0 && e.kind === 'attack' && (
        <div className="apply">
          <span className="lbl">Apply to</span>
          {targets.map((t) => {
            const done = e.applied.includes(t.id);
            const hits = !!e.autoHit || !!e.crit || (!e.fumble && (e.total ?? 0) >= t.ac);
            return (
              <button
                key={t.id}
                className={`chip ${done ? 'done' : hits ? 'hit' : 'miss'}`}
                disabled={done}
                title={hits ? `Hits AC ${t.ac}. Click to deal ${e.damage}.` : `Misses AC ${t.ac}. Click to apply anyway.`}
                onClick={() => apply(t.id, e.damage ?? 0)}
              >
                {t.name}
                {hits ? '' : ' · miss'}
              </button>
            );
          })}
        </div>
      )}
      {targets.length > 0 && e.kind === 'save' && (
        <div className="apply">
          {targets.map((t) => {
            const done = e.applied.includes(t.id);
            const full = e.damage ?? 0;
            const saved = e.save?.half ? Math.floor(full / 2) : 0;
            return (
              <span key={t.id} className={`pair${done ? ' done' : ''}`}>
                <span>{t.name}</span>
                <button disabled={done} title={`Failed the save: ${full} damage`} onClick={() => apply(t.id, full)}>
                  failed
                </button>
                <button disabled={done} title={`Made the save: ${saved} damage`} onClick={() => apply(t.id, saved)}>
                  saved
                </button>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function TableView({ onCommand }: { onCommand: () => void }) {
  const combat = useStore((s) => s.combat);
  const selectedId = useStore((s) => s.selectedId);
  const log = useStore((s) => s.log);
  const setTab = useStore((s) => s.setTab);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'n' || e.key === 'ArrowRight') act().nextTurn();
      else if (e.key === 'p' || e.key === 'ArrowLeft') act().prevTurn();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!combat) {
    return (
      <main className="table" style={{ gridTemplateColumns: '1fr' }}>
        <section className="panel">
          <div className="empty">
            <h3>No fight is running</h3>
            <p>Choose the monsters on “Plan a fight”, check the verdict, then press “Run this fight”.</p>
            <button className="btn primary" style={{ marginTop: 14 }} onClick={() => setTab('plan')}>
              Build an encounter
            </button>
          </div>
        </section>
      </main>
    );
  }

  const rows = combat.order.map((id) => combat.byId[id]).filter(Boolean);
  const active = combat.turnId ? combat.byId[combat.turnId] : undefined;
  const selected = (selectedId && combat.byId[selectedId]) || active;
  const at = active ? combat.order.indexOf(active.id) : -1;
  let onDeck: Combatant | undefined;
  for (let i = 1; i <= rows.length; i++) {
    const cand = rows[(at + i) % rows.length];
    if (cand && !(cand.side === 'monster' && cand.dead)) {
      onDeck = cand;
      break;
    }
  }

  return (
    <main className="table">
      <section className="panel">
        <div className="turnbar">
          <span className="round">
            <Term id="round">Round</Term> {combat.round}
          </span>
          <span className="who">
            {active ? (
              <>
                <b>{active.name}</b> is up
                {onDeck && onDeck.id !== active.id ? `, then ${onDeck.name}` : ''}
              </>
            ) : (
              'Nobody is in the fight'
            )}
          </span>
          <span className="spacer" />
          <button className="btn" onClick={() => act().prevTurn()} title="Previous turn (P)">
            Back
          </button>
          <button className="btn primary" onClick={() => act().nextTurn()} title="Next turn (N)">
            Next turn <kbd>N</kbd>
          </button>
        </div>
        <div className="init-list">
          {rows.map((c) => (
            <Row key={c.id} c={c} active={c.id === combat.turnId} selected={c.id === selected?.id} />
          ))}
        </div>
        <div className="row between" style={{ marginTop: 14 }}>
          <button className="btn small" onClick={onCommand}>
            Add a monster…
          </button>
          <button
            className="btn small ghost danger"
            onClick={() => {
              const line = fightLine(combat);
              const ask = line ? 'End this fight and clear the table? A line about it is added to the story.' : 'End this fight and clear the table?';
              if (!window.confirm(ask)) return;
              if (line) useStory.getState().addPoint(line, 'beat');
              act().endCombat();
            }}
          >
            End the fight
          </button>
        </div>
      </section>

      <div className="side">
        <section className="panel">{selected ? <Detail c={selected} /> : <p className="hint">Pick someone to see their stat block.</p>}</section>
        <section className="panel">
          <h2>
            Rolls
            {log.length > 0 && (
              <button className="btn small ghost" onClick={() => act().clearLog()}>
                Clear
              </button>
            )}
          </h2>
          {log.length === 0 && <p className="hint">Click an action on a stat block, or press Ctrl+K and type 2d6+3.</p>}
          <div className="log">
            {log.slice(0, 40).map((e, i) => (
              <Entry key={e.id} e={e} combat={combat} fresh={i < 10} />
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
