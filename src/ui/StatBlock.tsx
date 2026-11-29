import type { ReactNode } from 'react';
import type { D20Mode } from '../engine/dice';
import { crLabel, mod, signed } from '../engine/rules';
import { ABILITY_KEYS, type Action, type CombatantDef, type MonsterDef, type Traits } from '../engine/types';
import { damageText, describeAction } from './rolls';

const isMonster = (d: CombatantDef): d is MonsterDef => d.side === 'monster' && 'cr' in d;

function traitLines(t: Traits): string[] {
  const out: string[] = [];
  if (t.packTactics) out.push('Pack Tactics: advantage on attacks while an ally is up.');
  if (t.magicResistance) out.push('Magic Resistance: advantage on saves against spells.');
  if (t.regeneration) {
    out.push(`Regeneration: regains ${t.regeneration.amount} each turn unless it took ${t.regeneration.stoppedBy.join(' or ')} damage.`);
  }
  if (t.undeadFortitude) out.push('Undead Fortitude: Con save (DC 5 + damage) to drop to 1 instead of 0, unless radiant or a crit.');
  if (t.legendaryResistance) out.push(`Legendary Resistance: ${t.legendaryResistance} per day.`);
  if (t.oncePerTurn) out.push(`Once per turn, +${damageText(t.oncePerTurn)} on a hit while an ally is up.`);
  if (t.critRange && t.critRange < 20) out.push(`Crits on ${t.critRange}–20.`);
  if (t.reckless) out.push('Reckless: attacks in melee with advantage, and is attacked with advantage.');
  if (t.uncannyDodge) out.push('Uncanny Dodge: halves one hit each round.');
  if (t.evasion) out.push('Evasion: no damage on a successful Dex save, half on a failure.');
  if (t.shieldSpell) out.push('Shield: +5 AC as a reaction, for a spell slot.');
  if (t.actionSurge) out.push(`Action Surge: ${t.actionSurge} per fight.`);
  if (t.auraOfProtection) out.push(`Aura of Protection: +${t.auraOfProtection} to saves for nearby allies.`);
  if (t.auraOfCourage) out.push("Aura of Courage: the paladin and nearby allies can't be frightened.");
  if (t.divineSmite) out.push('Divine Smite: spends slots for 2d8 or more radiant on a hit.');
  if (t.stunningStrike) out.push(`Stunning Strike: DC ${t.stunningStrike} Con or stunned, for 1 ki.`);
  return out;
}

interface Props {
  def: CombatantDef;
  subtitle?: string;
  /** recharge abilities currently used up */
  spent?: string[];
  onRoll?: (a: Action, mode: D20Mode) => void;
  /** called with the cost when a legendary action is rolled */
  onLegendary?: (cost: number) => void;
  children?: ReactNode;
}

export function StatBlock({ def, subtitle, spent = [], onRoll, onLegendary, children }: Props) {
  const monster = isMonster(def) ? def : null;
  const saves = ABILITY_KEYS.filter((k) => def.saves[k] !== mod(def.abilities[k]));
  const traits = traitLines(def.traits);
  const regular = def.actions.filter((a) => a.timing !== 'legendary');

  const action = (a: Action, key: string, label = a.name, legendaryCost = 0) => {
    const used = spent.includes(a.name);
    const inner = (
      <>
        <b>
          {label}
          {a.timing === 'bonus' ? ' · bonus action' : ''}
          {used ? ' · spent' : ''}
        </b>
        <span>{describeAction(a)}</span>
      </>
    );
    return onRoll ? (
      <button
        key={key}
        className={`act${used ? ' spent' : ''}`}
        onClick={(e) => {
          onRoll(a, e.shiftKey ? 'adv' : e.altKey || e.ctrlKey ? 'dis' : 'normal');
          if (legendaryCost) onLegendary?.(legendaryCost);
        }}
      >
        {inner}
      </button>
    ) : (
      <div key={key} className="act">
        {inner}
      </div>
    );
  };

  return (
    <div className="sb">
      <h3>{def.name}</h3>
      <div className="meta">
        {subtitle ??
          (monster ? `${monster.size} ${monster.type} · CR ${crLabel(monster.cr)} · ${monster.xp.toLocaleString()} XP` : '')}
      </div>
      <div className="vitals">
        <span>
          AC <b>{def.ac}</b>
        </span>
        <span>
          HP <b>{def.hp}</b>
          {def.hpDice ? ` (${def.hpDice})` : ''}
        </span>
        {monster && (
          <span>
            Speed <b>{monster.speed}</b>
          </span>
        )}
        <span>
          Initiative <b>{signed(def.initBonus)}</b>
        </span>
      </div>
      <div className="abilities">
        {ABILITY_KEYS.map((k) => (
          <div key={k}>
            <div className="k">{k.toUpperCase()}</div>
            <div className="v">{signed(mod(def.abilities[k]))}</div>
            <div className="s">{def.abilities[k]}</div>
          </div>
        ))}
      </div>
      <dl>
        {saves.length > 0 && (
          <>
            <dt>Saves</dt>
            <dd>{saves.map((k) => `${k[0].toUpperCase()}${k.slice(1)} ${signed(def.saves[k])}`).join(', ')}</dd>
          </>
        )}
        {def.vulnerable.length > 0 && (
          <>
            <dt>Vulnerable</dt>
            <dd>{def.vulnerable.join(', ')}</dd>
          </>
        )}
        {(def.resist.length > 0 || def.nonmagicalPhysical === 'resist') && (
          <>
            <dt>Resists</dt>
            <dd>
              {[...def.resist, ...(def.nonmagicalPhysical === 'resist' ? ['nonmagical weapons'] : [])].join(', ')}
            </dd>
          </>
        )}
        {(def.immune.length > 0 || def.nonmagicalPhysical === 'immune') && (
          <>
            <dt>Immune</dt>
            <dd>
              {[...def.immune, ...(def.nonmagicalPhysical === 'immune' ? ['nonmagical weapons'] : [])].join(', ')}
            </dd>
          </>
        )}
        {def.conditionImmune.length > 0 && (
          <>
            <dt>Can't be</dt>
            <dd>{def.conditionImmune.join(', ')}</dd>
          </>
        )}
        {def.slots && def.slots.some((n) => n > 0) && (
          <>
            <dt>Slots</dt>
            <dd>
              {def.slots
                .map((n, l) => (n > 0 ? `L${l} × ${n}` : ''))
                .filter(Boolean)
                .join(' · ')}
            </dd>
          </>
        )}
      </dl>

      {children}

      {traits.length > 0 && (
        <>
          <h4>Traits</h4>
          <ul className="notes" style={{ marginTop: 0 }}>
            {traits.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </>
      )}

      <h4>Actions{onRoll ? ' · click to roll, Shift for advantage, Alt for disadvantage' : ''}</h4>
      {regular.map((a, i) => action(a, `a${i}`))}

      {def.legendary && (
        <>
          <h4>Legendary actions · {def.legendary.perRound} per round</h4>
          {def.legendary.options.map((o, i) => {
            const a = def.actions.find((x) => x.name === o.use);
            return a ? action(a, `l${i}`, o.cost > 1 ? `${o.use} (costs ${o.cost})` : o.use, o.cost) : null;
          })}
        </>
      )}

      {def.unmodeled.length > 0 && (
        <div className="unmodeled">
          <b>Not simulated</b>
          <ul>
            {def.unmodeled.map((n) => (
              <li key={n}>{labelled(n)}</li>
            ))}
          </ul>
        </div>
      )}
      {def.asides && def.asides.length > 0 && (
        <div className="unmodeled">
          <b>Also on the sheet</b> · no bearing on a straight fight
          <ul>
            {def.asides.map((n) => (
              <li key={n}>{labelled(n)}</li>
            ))}
          </ul>
        </div>
      )}
      {monster?.auto && (
        <div className="origin">Imported automatically from the SRD text and not checked by hand.</div>
      )}
    </div>
  );
}

/** "Nimble Escape: can Disengage…" with the feature's name picked out. */
function labelled(note: string): ReactNode {
  const at = note.indexOf(': ');
  if (at <= 0 || at > 48) return note;
  return (
    <>
      <b>{note.slice(0, at)}.</b> {note.slice(at + 2)}
    </>
  );
}
